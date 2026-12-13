-- Passwordless sign-in for the admin console: an email address, then a code.
--
-- The code has to be enforced HERE. The console is a browser bundle holding a
-- public anon key, so anyone can skip its screens and call GoTrue and PostgREST
-- directly, and an admin account may still have a password from before this. So
-- is_admin() — which every admin policy and function already asks — requires
-- that THIS login session was opened by a code. Signing in any other way gives
-- an ordinary session with no admin powers.
--
-- "This session" is the JWT's `session_id` claim: stable across token refresh,
-- new on every sign-in, signed by GoTrue.
--
--   1. Edge Function admin-login-code, send   -> start_admin_login(), emails it
--   2. Edge Function admin-login-code, verify -> check_admin_login(), opens a
--      session, and records it in admin_sessions for 12 hours
--
-- The code is the only factor, hence eight digits rather than six: at the
-- limits below, six could be guessed by someone patient.
--
-- Students and institutions are untouched. Recovery, if email is ever down:
-- the SQL editor does not go through is_admin().

create table admin_login_codes (
  -- Doubles as the challenge: handed to the browser that asked, and needed
  -- alongside the code. A stranger requesting codes for the same address
  -- therefore cannot use up the admin's attempts.
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles (id) on delete cascade,
  code_hash  text not null,
  attempts   int not null default 0,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '10 minutes',
  used_at    timestamptz
);
create index on admin_login_codes (profile_id, created_at desc);

create table admin_sessions (
  session_id  uuid primary key,
  profile_id  uuid not null references profiles (id) on delete cascade,
  verified_at timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '12 hours'
);
create index on admin_sessions (profile_id);

alter table admin_login_codes enable row level security;
alter table admin_sessions enable row level security;
revoke all on admin_login_codes, admin_sessions from public, anon, authenticated;
grant select, insert, update, delete on admin_login_codes, admin_sessions to service_role;

comment on table admin_login_codes is
  'SERVICE-ROLE ONLY. Hashed one-time codes for admin sign-in. No policies by '
  'design: start_admin_login() and check_admin_login() are the only paths in.';
comment on table admin_sessions is
  'SERVICE-ROLE ONLY. Login sessions opened with an admin code; is_admin() '
  'reads it. No policies by design: a client able to insert here could make '
  'any session of an admin account an admin session.';

-- Issues a code for the Edge Function to email. Null when the address is not an
-- admin's. Returns the account's own address, so the email never goes to
-- whatever spelling the caller typed.
create or replace function start_admin_login(p_email text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile uuid;
  v_email   text;
  v_code    text;
  v_id      uuid := gen_random_uuid();
begin
  select p.id, u.email into v_profile, v_email
    from auth.users u join profiles p on p.id = u.id
   where lower(u.email) = lower(trim(p_email)) and p.role = 'admin';
  if not found then
    return null;
  end if;

  -- Serialises concurrent requests so the limit below cannot be raced.
  perform pg_advisory_xact_lock(hashtextextended(v_profile::text, 62));
  if (select count(*) from admin_login_codes
       where profile_id = v_profile and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Too many codes requested. Please try again in an hour.';
  end if;

  -- gen_random_uuid() is cryptographically random; random() is not.
  v_code := lpad(
    ((('x' || left(gen_random_uuid()::text, 8))::bit(32)::bigint) % 100000000)::text, 8, '0');

  insert into admin_login_codes (id, profile_id, code_hash)
  values (v_id, v_profile, encode(sha256(convert_to(v_id::text || v_code, 'UTF8')), 'hex'));

  return jsonb_build_object('challenge', v_id, 'code', v_code, 'email', v_email);
end;
$$;

-- Spends a code. Returns a result rather than raising: an exception would roll
-- back the attempt it just counted, and guesses would be unlimited.
create or replace function check_admin_login(p_challenge uuid, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row   admin_login_codes;
  v_email text;
begin
  select * into v_row from admin_login_codes
   where id = p_challenge and used_at is null and expires_at > now()
   for update;

  -- Also the answer for an address that is not an admin's, which was given a
  -- challenge that does not exist.
  if not found or v_row.attempts >= 5 then
    return jsonb_build_object('ok', false, 'error',
      'That code is wrong or has expired. Check it, or request a new one.');
  end if;

  if v_row.code_hash is distinct from
     encode(sha256(convert_to(v_row.id::text || trim(p_code), 'UTF8')), 'hex') then
    update admin_login_codes set attempts = attempts + 1 where id = v_row.id;
    return jsonb_build_object('ok', false, 'error',
      'That code is wrong or has expired. Check it, or request a new one.');
  end if;

  update admin_login_codes set used_at = now() where id = v_row.id;

  select u.email into v_email
    from auth.users u join profiles p on p.id = u.id
   where p.id = v_row.profile_id and p.role = 'admin';
  if not found then
    return jsonb_build_object('ok', false, 'error', 'This account is not an administrator.');
  end if;

  return jsonb_build_object('ok', true, 'profile_id', v_row.profile_id, 'email', v_email);
end;
$$;

revoke all on function start_admin_login(text), check_admin_login(uuid, text)
  from public, anon, authenticated;
grant execute on function start_admin_login(text), check_admin_login(uuid, text)
  to service_role;

create or replace function is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
      from profiles p
      join admin_sessions s on s.profile_id = p.id
     where p.id = auth.uid()
       and p.role = 'admin'
       and s.expires_at > now()
       and s.session_id = nullif(
         nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'session_id', '')::uuid
  );
$$;

-- Two fair functions read profiles.role themselves instead of calling
-- is_admin(), so a session without a code would still have been an admin there.
-- Patched in place to avoid restating 150 unrelated lines; a miss is an error.
do $$
declare
  v_fn  regprocedure;
  v_old text;
  v_new text;
begin
  for v_fn in
    select p.oid::regprocedure from pg_proc p
     where p.pronamespace = 'public'::regnamespace
       and p.proname in ('record_booth_visit', 'fair_report')
  loop
    v_old := pg_get_functiondef(v_fn);
    v_new := regexp_replace(v_old,
      'not exists \(\s*select 1 from profiles where id = auth\.uid\(\) and role = ''admin''\s*\)',
      'not is_admin()');
    if v_new = v_old then
      raise exception 'admin check not found in %', v_fn;
    end if;
    execute v_new;
  end loop;
end $$;
