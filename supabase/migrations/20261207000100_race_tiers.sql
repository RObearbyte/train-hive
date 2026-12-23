-- TrainHive: race tiers (owner request 2026-12-23).
--
-- A race carries a tier: A (main goal, shown red), B (yellow) or C (light blue). The colors are
-- app theme tokens; the database stores only the letter.
--
--   * training_sessions.race_tier public.race_tier, null for every other kind (table check).
--     Races created before this migration keep null ("no tier") until an organizer edits them.
--   * create_training: a race needs `race_tier` ('A' | 'B' | 'C') in p_input, else
--     validation_failed:race_tier. Any other kind must not send a non-null tier (same error).
--   * update_training: `race_tier` absent = keep the stored value (older app builds never send
--     it); present = full replace with the same rules (a race cannot clear its tier).
--   * Every other rule, lock, error and grant of both functions is unchanged: the existing
--     bodies move to private.create_event_core / private.update_event_core (no API role can
--     execute them) and the public functions call them first, then apply the tier to the row
--     they just wrote, still holding its lock. The tier update matches no WHEN clause of the
--     notification trigger, so it adds no notification.
--   * Race calendar: no new function. Members read races with the existing select policy on
--     training_sessions (event_kind = 'race', not cancelled, not yet ended).

create type public.race_tier as enum ('A', 'B', 'C');

alter table public.training_sessions
  add column race_tier public.race_tier,
  add constraint training_sessions_race_tier_kind_check
    check (race_tier is null or event_kind = 'race');

comment on column public.training_sessions.race_tier is
  'Races only: A (red), B (yellow), C (light blue). Null for other kinds and for races created before tiers.';

-- The existing bodies become private cores ---------------------------------------------------------

alter function public.create_training(uuid, jsonb) set schema private;
alter function private.create_training(uuid, jsonb) rename to create_event_core;
alter function public.update_training(uuid, jsonb) set schema private;
alter function private.update_training(uuid, jsonb) rename to update_event_core;

revoke all on function private.create_event_core(uuid, jsonb)
  from public, anon, authenticated, service_role;
revoke all on function private.update_event_core(uuid, jsonb)
  from public, anon, authenticated, service_role;

-- The tier in p_input: absent -> (false, null); present -> (true, value). A value that is not
-- null, 'A', 'B' or 'C' raises validation_failed:race_tier.
create function private.input_race_tier(p_input jsonb, out present boolean, out tier public.race_tier)
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_value jsonb;
begin
  present := p_input is not null and jsonb_typeof(p_input) = 'object' and p_input ? 'race_tier';
  tier := null;
  if not present then
    return;
  end if;
  v_value := p_input -> 'race_tier';
  if jsonb_typeof(v_value) = 'null' then
    return;
  end if;
  if jsonb_typeof(v_value) <> 'string' or (v_value #>> '{}') not in ('A', 'B', 'C') then
    perform private.fail_validation('race_tier');
  end if;
  tier := (v_value #>> '{}')::public.race_tier;
end;
$$;

revoke all on function private.input_race_tier(jsonb) from public, anon, authenticated, service_role;

-- create_training -----------------------------------------------------------------------------------

create function public.create_training(p_community_id uuid, p_input jsonb)
returns public.training_sessions
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_session public.training_sessions;
  v_tier record;
begin
  -- Authorization and every other validation first (unchanged order and errors).
  v_session := private.create_event_core(p_community_id, p_input);
  select * into v_tier from private.input_race_tier(p_input);

  if v_session.event_kind = 'race' then
    if v_tier.tier is null then
      perform private.fail_validation('race_tier');
    end if;
  elsif v_tier.tier is not null then
    perform private.fail_validation('race_tier');
  end if;

  if v_tier.tier is not null then
    update public.training_sessions s
    set race_tier = v_tier.tier
    where s.id = v_session.id
    returning * into v_session;
  end if;

  return v_session;
end;
$$;

-- update_training -----------------------------------------------------------------------------------

create function public.update_training(p_session_id uuid, p_input jsonb)
returns public.training_sessions
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_session public.training_sessions;
  v_tier record;
begin
  -- Takes the session row lock and applies every existing rule; the lock is held until commit.
  v_session := private.update_event_core(p_session_id, p_input);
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

revoke all on function public.create_training(uuid, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.update_training(uuid, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.create_training(uuid, jsonb) to authenticated;
grant execute on function public.update_training(uuid, jsonb) to authenticated;
