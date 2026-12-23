-- TrainHive: community logo and accent colour (owner request 2026-12-23).
--
--   * communities.accent text: a preset key, null = the default (teal). The colours themselves are
--     app theme tokens (src/ui/theme/accents.ts), each pair checked for WCAG AA in both themes.
--   * communities.logo_path text: the logo's object name in the private Storage bucket
--     `community-logos`, always `<community_id>/<uuid>.<png|jpg|webp>`; null = no logo.
--   * Storage (policies on storage.objects, bucket `community-logos`, private, 1 MiB, PNG / JPEG /
--     WebP): active members of the community read its files (signed URLs); active organizers
--     upload and delete files, only under their community's folder and only with the name pattern
--     above. Nobody can overwrite a file (no update policy): a new logo is a new name.
--   * set_community_appearance(p_community_id, p_input) is the only way to change the two
--     columns: organizers only; a logo path must have the pattern, belong to this community and
--     exist in the bucket. It returns the previous logo path so the app can delete that file.
--   * Removing the community deletes the rows; the files in Storage cannot be deleted from SQL on
--     hosted Supabase (the Storage API owns them). See docs/API_CONTRACT.md (known limit).

alter table public.communities
  add column accent text,
  add column logo_path text,
  add constraint communities_accent_check
    check (accent is null or accent in ('teal', 'blue', 'green', 'purple', 'magenta', 'navy')),
  add constraint communities_logo_path_check
    check (
      logo_path is null
      or (
        logo_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$'
        and split_part(logo_path, '/', 1) = id::text
      )
    );

comment on column public.communities.accent is
  'Accent preset chosen by organizers (teal | blue | green | purple | magenta | navy); null = teal.';
comment on column public.communities.logo_path is
  'Object name of the logo in the private storage bucket community-logos; null = no logo.';

-- Bucket ------------------------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community-logos', 'community-logos', false, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- The community id of a logo object name, or null when the name does not have the pattern.
-- Never raises (a bad name in a policy must not turn into an error). Pure parsing, so the policies
-- (which run as the requesting user) can call it.
create function public.community_logo_folder(p_name text) returns uuid
language sql
immutable
security definer
set search_path = ''
as $$
  select case
    when p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$'
      then split_part(p_name, '/', 1)::uuid
  end
$$;

revoke all on function public.community_logo_folder(text) from public, anon, authenticated, service_role;
grant execute on function public.community_logo_folder(text) to authenticated;

create policy community_logos_select_members on storage.objects
  for select to authenticated
  using (
    bucket_id = 'community-logos'
    and public.is_active_member(public.community_logo_folder(name))
  );

create policy community_logos_insert_organizers on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'community-logos'
    and public.community_logo_folder(name) is not null
    and public.is_organizer(public.community_logo_folder(name))
  );

create policy community_logos_delete_organizers on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'community-logos'
    and public.is_organizer(public.community_logo_folder(name))
  );

-- set_community_appearance ----------------------------------------------------------------------
-- p_input keys (absent = keep, null = clear):
--   accent     one of the presets, else validation_failed:accent
--   logo_path  a name with the pattern, under this community's folder, existing in the bucket,
--              else validation_failed:logo_path
-- Returns { community: communities row, previous_logo_path: text | null } (previous is set only
-- when the logo changed). Errors: not_authenticated, forbidden (not an active organizer, unknown
-- community; re-checked after the community row lock), validation_failed:input.

create function public.set_community_appearance(p_community_id uuid, p_input jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.communities;
  v_accent text;
  v_logo text;
  v_value jsonb;
  v_previous text;
begin
  if v_uid is null then
    raise exception using errcode = 'P0001', message = 'not_authenticated';
  end if;
  if p_community_id is null or not public.is_organizer(p_community_id) then
    raise exception using errcode = 'P0001', message = 'forbidden';
  end if;
  if p_input is null or jsonb_typeof(p_input) <> 'object' then
    perform private.fail_validation('input');
  end if;

  -- Same lock order as update_community: the community row, then the caller's membership.
  select c.* into v_row from public.communities c where c.id = p_community_id for update;
  perform 1
  from public.memberships m
  where m.community_id = p_community_id
    and m.user_id = v_uid
    and m.status = 'active'
    and m.role = 'organizer'
  for share;
  if not found or v_row.id is null then
    raise exception using errcode = 'P0001', message = 'forbidden';
  end if;

  v_accent := v_row.accent;
  if p_input ? 'accent' then
    v_value := p_input -> 'accent';
    if jsonb_typeof(v_value) = 'null' then
      v_accent := null;
    elsif jsonb_typeof(v_value) <> 'string'
       or (v_value #>> '{}') not in ('teal', 'blue', 'green', 'purple', 'magenta', 'navy') then
      perform private.fail_validation('accent');
    else
      v_accent := v_value #>> '{}';
    end if;
  end if;

  v_logo := v_row.logo_path;
  if p_input ? 'logo_path' then
    v_value := p_input -> 'logo_path';
    if jsonb_typeof(v_value) = 'null' then
      v_logo := null;
    elsif jsonb_typeof(v_value) <> 'string'
       or public.community_logo_folder(v_value #>> '{}') is distinct from p_community_id
       or not exists (
         select 1
         from storage.objects o
         where o.bucket_id = 'community-logos'
           and o.name = v_value #>> '{}'
       ) then
      perform private.fail_validation('logo_path');
    else
      v_logo := v_value #>> '{}';
    end if;
  end if;

  if v_logo is distinct from v_row.logo_path then
    v_previous := v_row.logo_path;
  end if;

  if v_accent is distinct from v_row.accent or v_logo is distinct from v_row.logo_path then
    update public.communities c
    set accent = v_accent,
        logo_path = v_logo
    where c.id = p_community_id
    returning * into v_row;
  end if;

  return jsonb_build_object('community', to_jsonb(v_row), 'previous_logo_path', v_previous);
end;
$$;

revoke all on function public.set_community_appearance(uuid, jsonb) from public, anon, authenticated, service_role;
grant execute on function public.set_community_appearance(uuid, jsonb) to authenticated;
