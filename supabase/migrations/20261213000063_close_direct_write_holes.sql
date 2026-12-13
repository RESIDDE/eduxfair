-- Closes ways round the rules that a signed-in (or, for the first, signed-out)
-- user had by writing to the API directly instead of through the app.
--
-- 1. grant_passport_share() took any student and any institution and checked
--    neither, and anon could call it.
-- 2. Institutions could open a student's passport by booking a meeting with
--    them, by re-pointing an application at them, or by moving the stage of an
--    application after the student had revoked the share.
-- 3. Row policies say WHOSE row may be written, not WHICH columns. Users could
--    mark their own passport and documents verified, attach themselves to a
--    verified university, invent follower counts and restore a removed post.
-- 4. A restricted account could still send messages.

-- --------------------------------------------------------- 1. the functions

-- Supabase grants every new function to anon and authenticated by name, so
-- revoking from public alone changes nothing. Callers inside the database are
-- security definer and are unaffected.
revoke execute on function grant_passport_share(uuid, uuid, text)
  from public, anon, authenticated;
revoke execute on function refresh_matches_for_student(uuid)
  from public, anon, authenticated;
revoke execute on function refresh_matches_for_program(uuid) from public, anon;

grant execute on function grant_passport_share(uuid, uuid, text) to service_role;
grant execute on function refresh_matches_for_student(uuid) to service_role;
grant execute on function refresh_matches_for_program(uuid)
  to authenticated, service_role;

-- --------------------------------------- 2. consent comes from the student

create or replace function share_on_application()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- A null auth.uid() is a trusted server-side write.
  if new.stage <> 'draft'
     and (auth.uid() is null or auth.uid() = new.profile_id) then
    perform grant_passport_share(
      new.profile_id, new.institution_id, 'You applied to this institution');
  end if;
  return new;
end;
$$;

create or replace function share_on_appointment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or auth.uid() = new.student_id then
    perform grant_passport_share(
      new.student_id, new.institution_id, 'You requested a meeting');
  end if;
  return new;
end;
$$;

-- An appointment counts as contact in institution_may_message(), so without
-- this an institution could book a meeting to unlock messaging a minor.
create or replace function guard_appointment_insert()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('anon', 'authenticated')
     or new.student_id = auth.uid()
     or is_admin() then
    return new;
  end if;
  if not institution_may_message(new.student_id, new.institution_id) then
    raise exception
      'This student has not been in touch with you yet, so you cannot book a '
      'meeting with them.';
  end if;
  return new;
end;
$$;

drop trigger if exists appointments_guard_insert on appointments;
create trigger appointments_guard_insert
  before insert on appointments
  for each row execute function guard_appointment_insert();

-- guard_application_stage() covers updates only.
create or replace function guard_application_insert()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('anon', 'authenticated')
     and not is_admin()
     and new.stage not in ('draft', 'submitted') then
    raise exception 'an application starts as a draft or submitted';
  end if;
  return new;
end;
$$;

drop trigger if exists applications_guard_insert on applications;
create trigger applications_guard_insert
  before insert on applications
  for each row execute function guard_application_insert();

-- ------------------------------------------ 3. columns the owner may not set

/**
 * Refuses a direct change to the columns named in the trigger's arguments.
 *
 * Deliberately NOT security definer: current_user is then `authenticated` for
 * a write from the API and the owner's name for one made by a security definer
 * function, which is how the counters and remove_post() keep working.
 */
create or replace function lock_columns()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_col text;
  v_old jsonb;
  v_new jsonb;
begin
  if current_user not in ('anon', 'authenticated') or is_admin() then
    return new;
  end if;

  v_old := to_jsonb(old);
  v_new := to_jsonb(new);
  foreach v_col in array tg_argv loop
    if v_new -> v_col is distinct from v_old -> v_col then
      raise exception '% cannot be changed', replace(v_col, '_', ' ')
        using errcode = '42501';
    end if;
  end loop;
  return new;
end;
$$;

-- Named to sort first, so it sees the row before other triggers adjust it.
drop trigger if exists a_lock_columns on social_profiles;
create trigger a_lock_columns before update on social_profiles
  for each row execute function lock_columns(
    'profile_id', 'kind', 'institution_id', 'is_minor',
    'follower_count', 'following_count', 'post_count');

drop trigger if exists a_lock_columns on student_passports;
create trigger a_lock_columns before update on student_passports
  for each row execute function lock_columns(
    'profile_id', 'verified_at', 'verified_by');

drop trigger if exists a_lock_columns on passport_documents;
create trigger a_lock_columns before update on passport_documents
  for each row execute function lock_columns(
    'profile_id', 'storage_path', 'verification_status',
    'reviewed_by', 'review_note', 'reviewed_at');

drop trigger if exists a_lock_columns on posts;
create trigger a_lock_columns before update on posts
  for each row execute function lock_columns(
    'author_id', 'institution_id', 'repost_of', 'created_at', 'deleted_at',
    'like_count', 'comment_count', 'repost_count');

drop trigger if exists a_lock_columns on comments;
create trigger a_lock_columns before update on comments
  for each row execute function lock_columns(
    'author_id', 'post_id', 'parent_id', 'created_at', 'deleted_at',
    'like_count');

drop trigger if exists a_lock_columns on applications;
create trigger a_lock_columns before update on applications
  for each row execute function lock_columns(
    'profile_id', 'institution_id', 'program_id', 'created_at');

drop trigger if exists a_lock_columns on appointments;
create trigger a_lock_columns before update on appointments
  for each row execute function lock_columns(
    'student_id', 'institution_id', 'created_at');

drop trigger if exists a_lock_columns on conversations;
create trigger a_lock_columns before update on conversations
  for each row execute function lock_columns(
    'student_id', 'institution_id', 'created_at');

drop trigger if exists a_lock_columns on booth_visits;
create trigger a_lock_columns before update on booth_visits
  for each row execute function lock_columns(
    'fair_id', 'exhibitor_id', 'profile_id', 'created_at');

drop trigger if exists a_lock_columns on institutions;
create trigger a_lock_columns before update on institutions
  for each row execute function lock_columns(
    'verified_at', 'follower_count', 'created_at');

-- The same claims, made on the way in.
create or replace function guard_unverified_insert()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('anon', 'authenticated')
     and not is_admin()
     and new.verification_status not in ('unverified', 'pending') then
    raise exception 'verification status is set by review, not by the subject'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists a_guard_insert on student_passports;
create trigger a_guard_insert before insert on student_passports
  for each row execute function guard_unverified_insert();

drop trigger if exists a_guard_insert on educators;
create trigger a_guard_insert before insert on educators
  for each row execute function guard_unverified_insert();

drop trigger if exists a_guard_insert on passport_documents;
create trigger a_guard_insert before insert on passport_documents
  for each row execute function guard_unverified_insert();

create or replace function guard_social_profile_insert()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user not in ('anon', 'authenticated') or is_admin() then
    return new;
  end if;
  if new.institution_id is not null and not is_member_of(new.institution_id) then
    raise exception 'that institution is not yours' using errcode = '42501';
  end if;
  new.follower_count  := 0;
  new.following_count := 0;
  new.post_count      := 0;
  return new;
end;
$$;

drop trigger if exists a_guard_insert on social_profiles;
create trigger a_guard_insert before insert on social_profiles
  for each row execute function guard_social_profile_insert();

-- ------------------------------------------------ 4. restrictions and messages

-- Posting and commenting call assert_can_write(); messages are inserted
-- directly, so a restricted account could still send them. Restrictive, so it
-- adds to the existing policies instead of replacing them.
drop policy if exists messages_not_restricted on messages;
create policy messages_not_restricted on messages
  as restrictive for insert with check (not is_restricted());

drop policy if exists space_messages_not_restricted on space_messages;
create policy space_messages_not_restricted on space_messages
  as restrictive for insert with check (not is_restricted());

drop policy if exists conversations_not_restricted on conversations;
create policy conversations_not_restricted on conversations
  as restrictive for insert with check (not is_restricted());
