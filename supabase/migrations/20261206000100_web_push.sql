-- Web push for the installed web app. A browser subscription is stored as one token in
-- device_push_tokens, so consent withdrawal, sign-out, account deletion, the 10-device cap,
-- the data export and the stale-device purge apply to it without further changes:
--
--   webpush:<p256dh, base64url, 87 chars>:<auth secret, base64url, 22 chars>:<endpoint URL>
--
-- The dispatcher sends to the endpoint, so only the push services of the browsers are accepted
-- (otherwise a signed-in user could make the server call any address). The Edge Function checks
-- the same list (supabase/functions/dispatch-notifications/webpush.ts).

create function private.is_push_token(p_token text, p_platform text) returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    (char_length(p_token) <= 200
       and p_token ~ '^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_:.-]+\]$')
    or (p_platform is distinct from 'ios'
       and p_platform is distinct from 'android'
       and char_length(p_token) <= 700
       and p_token ~ ('^webpush:[A-Za-z0-9_-]{87}:[A-Za-z0-9_-]{22}:https://'
         || '(fcm\.googleapis\.com'
         || '|([a-z0-9-]+\.)*push\.services\.mozilla\.com'
         || '|([a-z0-9-]+\.)*push\.apple\.com'
         || '|([a-z0-9-]+\.)*notify\.windows\.com'
         || ')/[A-Za-z0-9_.~%:/?=&+-]+$')),
    false)
$$;

revoke all on function private.is_push_token(text, text) from public, anon, authenticated, service_role;

alter table public.device_push_tokens drop constraint device_push_tokens_token_check;
alter table public.device_push_tokens
  add constraint device_push_tokens_token_check check (private.is_push_token(token, platform));

-- As 20261123000100_consents.sql; only the token check changed.
create or replace function public.register_push_token(
  p_token text,
  p_platform text,
  p_device_label text default null
) returns public.device_push_tokens
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_token text := btrim(coalesce(p_token, ''));
  v_platform text := lower(btrim(coalesce(p_platform, '')));
  v_label text := nullif(btrim(regexp_replace(coalesce(p_device_label, ''), '\s+', ' ', 'g')), '');
  v_now timestamptz;
  v_row public.device_push_tokens;
begin
  if v_uid is null then
    raise exception using errcode = 'P0001', message = 'not_authenticated';
  end if;
  -- An invalid platform is reported below; here it only must not reject a well formed Expo token.
  if not private.is_push_token(v_token, v_platform) then
    raise exception using errcode = 'P0001', message = 'validation_failed:token';
  end if;
  if v_platform not in ('ios', 'android', 'web') then
    raise exception using errcode = 'P0001', message = 'validation_failed:platform';
  end if;
  if char_length(v_label) > 80 then
    raise exception using errcode = 'P0001', message = 'validation_failed:device_label';
  end if;

  perform private.lock_consents(v_uid);

  -- Serializes the caller's registrations (the 10-token cap). Profile first, then token rows:
  -- the order of an account deletion.
  perform 1 from public.profiles p where p.id = v_uid for no key update;
  if not found then
    raise exception using errcode = 'P0001', message = 'not_a_member';
  end if;
  if not private.has_consent(v_uid, 'push_notifications') then
    raise exception using errcode = 'P0001', message = 'consent_required';
  end if;
  v_now := clock_timestamp();

  insert into public.device_push_tokens (user_id, token, platform, device_label, created_at, last_seen_at)
  values (v_uid, v_token, v_platform, v_label, v_now, v_now)
  on conflict (token) do update
    set user_id = excluded.user_id,
        platform = excluded.platform,
        device_label = excluded.device_label,
        created_at = case
          when public.device_push_tokens.user_id = excluded.user_id
            then public.device_push_tokens.created_at
          else excluded.created_at
        end,
        last_seen_at = excluded.last_seen_at,
        invalidated_at = null,
        last_error = null
  returning * into v_row;

  delete from public.device_push_tokens t
  where t.user_id = v_uid
    and t.id not in (
      select k.id
      from public.device_push_tokens k
      where k.user_id = v_uid
      order by k.last_seen_at desc, k.id
      limit 10
    );

  return v_row;
end;
$$;
