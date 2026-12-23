-- +1 guests and the organizers' going list.
--
-- Owner's request (2026-12-23): a member who is going to an event can bring one guest (+1) and
-- write down the guest's name. Organizers see the current list of people going plus their guests,
-- can share it (for example with the venue), and the +1 is marked "+1 to <member>". A +1 takes a
-- place when the event has a maximum number of participants.
--
--   * public.event_guests: at most one guest per member and event. Select-only under RLS: the
--     member who added it and the community's organizers. Written only through set_event_guest.
--   * training_sessions.guest_count, kept by triggers; places taken = going_count + guest_count,
--     checked by the table (training_sessions_places_check) and by the RPCs.
--   * A guest leaves with its member: when the member's answer stops being "going" (own change,
--     removal from the community, account deletion) the guest row is deleted.
--   * set_rsvp: "going" is refused with session_full when going_count + guest_count reaches the
--     maximum (was going_count alone). Everything else as 20261126000100_events.sql.
--   * update_training: lowering max_participants below the places taken fails with
--     validation_failed:max_participants (was a check violation from the table).
--   * get_going_list: organizers only; the current going members and their guests.
--   * export_my_data: adds extensions.event_guests (the guests the caller added).

-- Table changes ---------------------------------------------------------------------------------

alter table public.training_sessions
  add column guest_count integer not null default 0,
  add constraint training_sessions_guest_count_check check (guest_count >= 0),
  add constraint training_sessions_places_check
    check (max_participants is null or going_count + guest_count <= max_participants);

create table public.event_guests (
  session_id uuid not null,
  community_id uuid not null references public.communities (id) on delete cascade,
  host_user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint event_guests_pkey primary key (session_id, host_user_id),
  constraint event_guests_name_check check (char_length(name) between 1 and 60),
  constraint event_guests_session_fkey
    foreign key (session_id, community_id)
    references public.training_sessions (id, community_id) on delete cascade
);

create index event_guests_host_user_id_idx on public.event_guests (host_user_id);
create index event_guests_community_id_idx on public.event_guests (community_id);

revoke all on table public.event_guests from public, anon, authenticated, service_role;
grant select on table public.event_guests to authenticated;

alter table public.event_guests enable row level security;

create policy event_guests_select_host_or_organizer on public.event_guests
  for select to authenticated
  using (host_user_id = (select auth.uid()) or public.is_organizer(community_id));

-- guest_count -----------------------------------------------------------------------------------
-- Every writer of event_guests already holds the session row lock (set_event_guest, set_rsvp, the
-- removed-member release), or deletes the session itself (cascade), so this update never waits.

create function private.count_event_guest() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.training_sessions
    set guest_count = guest_count + 1
    where id = new.session_id;
  else
    update public.training_sessions
    set guest_count = guest_count - 1
    where id = old.session_id;
  end if;
  return null;
end;
$$;

create trigger event_guests_count
  after insert or delete on public.event_guests
  for each row execute function private.count_event_guest();

-- A guest leaves with its member ----------------------------------------------------------------

create function private.drop_guest_of_member_not_going() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' or new.response <> 'going' then
    delete from public.event_guests g
    where g.session_id = old.session_id
      and g.host_user_id = old.user_id;
  end if;
  return null;
end;
$$;

create trigger training_rsvps_drop_guest
  after update of response or delete on public.training_rsvps
  for each row
  when (old.response = 'going')
  execute function private.drop_guest_of_member_not_going();

-- set_rsvp --------------------------------------------------------------------------------------
-- As 20261126000100_events.sql; the full check counts guests too.

create or replace function public.set_rsvp(p_session_id uuid, p_response public.rsvp_response)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_community_id uuid;
  v_session public.training_sessions;
  v_previous public.rsvp_response;
  v_delta integer;
begin
  if v_uid is null then
    raise exception using errcode = 'P0001', message = 'not_authenticated';
  end if;
  if p_response is null then
    raise exception using errcode = 'P0001', message = 'validation_failed:response';
  end if;

  -- community_id never changes, so it is safe to read it before locking.
  select s.community_id into v_community_id
  from public.training_sessions s
  where s.id = p_session_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;

  -- Lock order profile -> membership -> session (see 20261114000400_trainings_rpcs.sql).
  perform 1 from public.profiles p where p.id = v_uid for key share;
  if not found then
    raise exception using errcode = 'P0001', message = 'not_a_member';
  end if;

  perform 1
  from public.memberships m
  where m.community_id = v_community_id
    and m.user_id = v_uid
    and m.status = 'active'
  for share;
  if not found then
    raise exception using errcode = 'P0001', message = 'not_a_member';
  end if;

  -- Everything below is serialized per session.
  select s.* into v_session
  from public.training_sessions s
  where s.id = p_session_id
  for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;

  -- clock_timestamp(): the real time after any lock wait, not the transaction start time.
  if not (
       v_session.status = 'scheduled'
       or (v_session.status = 'confirmed' and v_session.event_kind <> 'training')
     )
     or clock_timestamp() >= v_session.rsvp_deadline then
    raise exception using errcode = 'P0001', message = 'rsvp_closed';
  end if;

  select r.response into v_previous
  from public.training_rsvps r
  where r.session_id = p_session_id
    and r.user_id = v_uid;
  v_previous := coalesce(v_previous, 'no_response');

  if v_previous <> p_response then
    if p_response = 'going'
       and v_session.max_participants is not null
       and v_session.going_count + v_session.guest_count >= v_session.max_participants then
      raise exception using errcode = 'P0001', message = 'session_full';
    end if;

    -- Leaving "going" also deletes the member's guest (trigger training_rsvps_drop_guest).
    insert into public.training_rsvps (session_id, community_id, user_id, response)
    values (p_session_id, v_community_id, v_uid, p_response)
    on conflict (session_id, user_id) do update
      set response = excluded.response,
          responded_at = now(),
          updated_at = now();

    v_delta := (p_response = 'going')::integer - (v_previous = 'going')::integer;
    if v_delta <> 0 then
      update public.training_sessions
      set going_count = going_count + v_delta
      where id = p_session_id;
    end if;

    select s.going_count, s.guest_count into v_session.going_count, v_session.guest_count
    from public.training_sessions s
    where s.id = p_session_id;
  end if;

  return jsonb_build_object(
    'response', p_response,
    'going_count', v_session.going_count,
    'guest_count', v_session.guest_count,
    'status', v_session.status
  );
end;
$$;

-- set_event_guest -------------------------------------------------------------------------------
-- The caller adds, renames (p_name) or removes (p_name null or blank) their own +1 for an event.
-- Same window, locks and membership rules as set_rsvp. Errors: not_authenticated, not_found,
-- not_a_member, rsvp_closed, not_going (adding or renaming while the caller is not going),
-- session_full (adding when no place is left), validation_failed:guest_name.

create function public.set_event_guest(p_session_id uuid, p_name text) returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_community_id uuid;
  v_session public.training_sessions;
  v_name text;
  v_going boolean;
  v_existing public.event_guests;
begin
  if v_uid is null then
    raise exception using errcode = 'P0001', message = 'not_authenticated';
  end if;

  if p_name is not null and p_name !~ '^\s*$' then
    v_name := private.clean_required_text(p_name, 'guest_name', 60, false);
  end if;

  select s.community_id into v_community_id
  from public.training_sessions s
  where s.id = p_session_id;
  if not found then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;

  perform 1 from public.profiles p where p.id = v_uid for key share;
  if not found then
    raise exception using errcode = 'P0001', message = 'not_a_member';
  end if;

  perform 1
  from public.memberships m
  where m.community_id = v_community_id
    and m.user_id = v_uid
    and m.status = 'active'
  for share;
  if not found then
    raise exception using errcode = 'P0001', message = 'not_a_member';
  end if;

  select s.* into v_session
  from public.training_sessions s
  where s.id = p_session_id
  for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;

  if not (
       v_session.status = 'scheduled'
       or (v_session.status = 'confirmed' and v_session.event_kind <> 'training')
     )
     or clock_timestamp() >= v_session.rsvp_deadline then
    raise exception using errcode = 'P0001', message = 'rsvp_closed';
  end if;

  select * into v_existing
  from public.event_guests g
  where g.session_id = p_session_id
    and g.host_user_id = v_uid;

  if v_name is null then
    if v_existing.session_id is not null then
      delete from public.event_guests g
      where g.session_id = p_session_id
        and g.host_user_id = v_uid;
    end if;
  else
    select exists (
      select 1 from public.training_rsvps r
      where r.session_id = p_session_id
        and r.user_id = v_uid
        and r.response = 'going'
    ) into v_going;
    if not v_going then
      raise exception using errcode = 'P0001', message = 'not_going';
    end if;

    if v_existing.session_id is null then
      if v_session.max_participants is not null
         and v_session.going_count + v_session.guest_count >= v_session.max_participants then
        raise exception using errcode = 'P0001', message = 'session_full';
      end if;
      insert into public.event_guests (session_id, community_id, host_user_id, name)
      values (p_session_id, v_community_id, v_uid, v_name);
    elsif v_existing.name is distinct from v_name then
      update public.event_guests g
      set name = v_name,
          updated_at = now()
      where g.session_id = p_session_id
        and g.host_user_id = v_uid;
    end if;
  end if;

  select s.going_count, s.guest_count into v_session.going_count, v_session.guest_count
  from public.training_sessions s
  where s.id = p_session_id;

  return jsonb_build_object(
    'guest_name', v_name,
    'going_count', v_session.going_count,
    'guest_count', v_session.guest_count,
    'max_participants', v_session.max_participants
  );
end;
$$;

-- update_training -------------------------------------------------------------------------------
-- As 20261207000100_race_tiers.sql. A maximum below the places taken (members going plus their
-- guests) now fails with validation_failed:max_participants instead of a table check violation.

create or replace function public.update_training(p_session_id uuid, p_input jsonb)
returns public.training_sessions
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_session public.training_sessions;
  v_tier record;
  v_constraint text;
begin
  -- Takes the session row lock and applies every existing rule; the lock is held until commit.
  begin
    v_session := private.update_event_core(p_session_id, p_input);
  exception
    when check_violation then
      get stacked diagnostics v_constraint = constraint_name;
      if v_constraint = 'training_sessions_places_check' then
        perform private.fail_validation('max_participants');
      end if;
      raise;
  end;
  select * into v_tier from private.input_race_tier(p_input);

  if not v_tier.present then
    return v_session;
  end if;

  if v_session.event_kind = 'race' then
    if v_tier.tier is null then
      perform private.fail_validation('race_tier');
    end if;
  elsif v_tier.tier is not null then
    perform private.fail_validation('race_tier');
  end if;

  if v_tier.tier is distinct from v_session.race_tier then
    update public.training_sessions s
    set race_tier = v_tier.tier,
        updated_at = now()
    where s.id = v_session.id
    returning * into v_session;
  end if;

  return v_session;
end;
$$;

-- get_going_list --------------------------------------------------------------------------------
-- Organizers of the event's community only (forbidden otherwise, also for an unknown id). The
-- current answer: active members whose RSVP is "going", by name, each with their guest's name or
-- null. Display names and guest names only: nothing else about a member is in it.

create function public.get_going_list(p_session_id uuid) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_session public.training_sessions;
  v_entries jsonb;
begin
  if v_uid is null then
    raise exception using errcode = 'P0001', message = 'not_authenticated';
  end if;

  select s.* into v_session
  from public.training_sessions s
  where s.id = p_session_id;
  if not found or not public.is_organizer(v_session.community_id) then
    raise exception using errcode = 'P0001', message = 'forbidden';
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'user_id', r.user_id,
        'display_name', p.display_name,
        'guest_name', g.name
      )
      order by p.display_name, r.user_id
    ),
    '[]'::jsonb
  ) into v_entries
  from public.training_rsvps r
  join public.memberships m
    on m.community_id = r.community_id
   and m.user_id = r.user_id
   and m.status = 'active'
  join public.profiles p on p.id = r.user_id
  left join public.event_guests g
    on g.session_id = r.session_id
   and g.host_user_id = r.user_id
  where r.session_id = p_session_id
    and r.response = 'going';

  return jsonb_build_object(
    'session_id', v_session.id,
    'status', v_session.status,
    'going_count', v_session.going_count,
    'guest_count', v_session.guest_count,
    'max_participants', v_session.max_participants,
    'entries', v_entries
  );
end;
$$;

-- export_my_data --------------------------------------------------------------------------------
-- The previous body (20261205000100_personal_records.sql) moves to private.export_my_data_core
-- unchanged; the public function adds extensions.event_guests: the guests the caller added
-- [ { session_id, event_title, event_starts_at, guest_name, created_at, updated_at } ], newest
-- event first, at most 5000, with truncated.event_guests and one README sentence.

alter function public.export_my_data() set schema private;
alter function private.export_my_data() rename to export_my_data_core;
revoke all on function private.export_my_data_core() from public, anon, authenticated, service_role;

create function public.export_my_data() returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c_limit constant integer := 5000;
  v_uid uuid := auth.uid();
  v_result jsonb;
  v_guests jsonb;
  v_total integer;
begin
  -- Authentication, the hourly limit and the log of downloads are the core's.
  v_result := private.export_my_data_core();

  select count(*) into v_total
  from public.event_guests g
  where g.host_user_id = v_uid;

  select coalesce(jsonb_agg(x.j order by x.starts_at desc, x.session_id), '[]'::jsonb)
  into v_guests
  from (
    select g.session_id,
           s.starts_at,
           jsonb_build_object(
             'session_id', g.session_id,
             'event_title', s.title,
             'event_starts_at', s.starts_at,
             'guest_name', g.name,
             'created_at', g.created_at,
             'updated_at', g.updated_at
           ) as j
    from public.event_guests g
    join public.training_sessions s on s.id = g.session_id
    where g.host_user_id = v_uid
    order by s.starts_at desc, g.session_id
    limit c_limit
  ) x;

  v_result := jsonb_set(v_result, '{extensions,event_guests}', v_guests, true);
  v_result := jsonb_set(
    v_result,
    '{README}',
    to_jsonb(coalesce(v_result ->> 'README', '')
      || ' extensions.event_guests: the names of the +1 guests you added to events.'),
    true
  );
  v_result := jsonb_set(v_result, '{truncated,event_guests}', to_jsonb(v_total > c_limit), true);
  return v_result;
end;
$$;

-- Grants ----------------------------------------------------------------------------------------

revoke all on function private.count_event_guest() from public, anon, authenticated, service_role;
revoke all on function private.drop_guest_of_member_not_going()
  from public, anon, authenticated, service_role;
revoke all on function public.set_rsvp(uuid, public.rsvp_response)
  from public, anon, authenticated, service_role;
revoke all on function public.set_event_guest(uuid, text) from public, anon, authenticated, service_role;
revoke all on function public.update_training(uuid, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.get_going_list(uuid) from public, anon, authenticated, service_role;
revoke all on function public.export_my_data() from public, anon, authenticated, service_role;
grant execute on function public.set_rsvp(uuid, public.rsvp_response) to authenticated;
grant execute on function public.set_event_guest(uuid, text) to authenticated;
grant execute on function public.update_training(uuid, jsonb) to authenticated;
grant execute on function public.get_going_list(uuid) to authenticated;
grant execute on function public.export_my_data() to authenticated;
