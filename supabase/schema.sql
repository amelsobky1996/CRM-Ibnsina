-- =====================================================================
-- Digital Team Tasks Tracker — full database setup
-- Exported from the live Supabase project (schema only, no data) on 2026-11-16.
--
-- How to use: new Supabase project → SQL Editor → paste this whole file → Run (once).
-- Then follow section 9 at the bottom (push notification keys) and README.md.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) Extensions, schemas, settings
-- ---------------------------------------------------------------------
create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_net with schema extensions;   -- web push from the database
create extension if not exists pg_cron;                         -- daily "due tomorrow" reminders

create schema if not exists private;                            -- server-only settings (not exposed by the API)
revoke all on schema private from public, anon, authenticated;

set check_function_bodies = off;
set search_path = public, extensions;
-- ---------------------------------------------------------------------
-- 2) Tables (defaults & constraints are added in section 4)
-- ---------------------------------------------------------------------
create table private.app_config (
  key text not null,
  value text not null
);
create table public.attendance (
  day date not null,
  user_id uuid not null,
  status text not null
);
create table public.attendance_sessions (
  day date not null,
  taken_by uuid,
  taken_at timestamp with time zone not null,
  updated_by uuid,
  updated_at timestamp with time zone not null
);
create table public.attendance_takers (
  user_id uuid not null,
  added_by uuid,
  created_at timestamp with time zone not null
);
create table public.chat_group_members (
  group_id uuid not null,
  user_id uuid not null,
  role text not null,
  joined_at timestamp with time zone not null,
  last_read_at timestamp with time zone not null,
  cleared_at timestamp with time zone
);
create table public.chat_groups (
  id uuid not null,
  name text not null,
  color text not null,
  created_by uuid,
  created_at timestamp with time zone not null
);
create table public.group_messages (
  id uuid not null,
  group_id uuid not null,
  sender_id uuid,
  body text not null,
  created_at timestamp with time zone not null,
  deleted_at timestamp with time zone
);
create table public.messages (
  id uuid not null,
  sender_id uuid not null,
  recipient_id uuid not null,
  body text not null,
  created_at timestamp with time zone not null,
  read_at timestamp with time zone,
  deleted_for_sender boolean not null,
  deleted_for_recipient boolean not null,
  deleted_at timestamp with time zone
);
create table public.notifications (
  id uuid not null,
  user_id uuid not null,
  task_id uuid,
  actor_id uuid,
  type text not null,
  data jsonb not null,
  dedupe text,
  read_at timestamp with time zone,
  created_at timestamp with time zone not null
);
create table public.points_awards (
  id uuid not null,
  user_id uuid not null,
  points integer not null,
  reason text,
  given_by uuid,
  created_at timestamp with time zone not null
);
create table public.profiles (
  id uuid not null,
  username text not null,
  full_name text not null,
  job_title text,
  avatar_url text,
  manager_id uuid,
  is_admin boolean not null,
  active boolean not null,
  created_at timestamp with time zone not null,
  gender text,
  pref_lang text,
  pref_theme text
);
create table public.projects (
  id uuid not null,
  name text not null,
  description text,
  color text not null,
  status text not null,
  lead_id uuid,
  created_by uuid,
  created_at timestamp with time zone not null,
  "position" integer not null
);
create table public.push_subscriptions (
  id uuid not null,
  user_id uuid not null,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamp with time zone not null
);
create table public.report_periods (
  id uuid not null,
  name text not null,
  start_date date not null,
  end_date date not null,
  created_by uuid,
  created_at timestamp with time zone not null
);
create table public.standup_settings (
  id integer not null,
  weekdays integer[] not null,
  updated_by uuid,
  updated_at timestamp with time zone not null
);
create table public.task_activity (
  id uuid not null,
  task_id uuid not null,
  actor_id uuid,
  action text not null,
  details jsonb not null,
  created_at timestamp with time zone not null
);
create table public.task_assignees (
  task_id uuid not null,
  user_id uuid not null,
  assigned_by uuid,
  assigned_at timestamp with time zone not null
);
create table public.task_comments (
  id uuid not null,
  task_id uuid not null,
  user_id uuid,
  body text not null,
  created_at timestamp with time zone not null,
  mentions uuid[] not null
);
create table public.task_delete_requests (
  id uuid not null,
  task_id uuid not null,
  requested_by uuid not null,
  reason text,
  status text not null,
  decided_by uuid,
  decided_at timestamp with time zone,
  created_at timestamp with time zone not null
);
create table public.task_files (
  id uuid not null,
  task_id uuid not null,
  uploaded_by uuid,
  file_name text not null,
  storage_path text not null,
  size_bytes bigint,
  mime_type text,
  created_at timestamp with time zone not null
);
create table public.task_links (
  id uuid not null,
  task_id uuid not null,
  other_id uuid not null,
  kind text not null,
  created_by uuid,
  created_at timestamp with time zone not null
);
create table public.task_statuses (
  id uuid not null,
  project_id uuid not null,
  name text not null,
  color text not null,
  kind text not null,
  "position" integer not null,
  created_at timestamp with time zone not null
);
create table public.task_subtasks (
  id uuid not null,
  task_id uuid not null,
  title text not null,
  done boolean not null,
  "position" integer not null,
  created_by uuid,
  created_at timestamp with time zone not null
);
create table public.tasks (
  id uuid not null,
  title text not null,
  description text,
  status text not null,
  priority text not null,
  progress integer not null,
  deadline date,
  created_by uuid,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  completed_at timestamp with time zone,
  project_id uuid,
  status_id uuid,
  task_no bigint generated always as identity not null,
  start_date date,
  mentions uuid[] not null,
  archived_at timestamp with time zone,
  archived_by uuid,
  archive_kind text
);
create table public.weekly_updates (
  id uuid not null,
  project_id uuid not null,
  week_start date not null,
  user_id uuid not null,
  highs text not null,
  lows text not null,
  sprint text not null,
  bugs text not null,
  created_at timestamp with time zone not null,
  updated_at timestamp with time zone not null,
  project_update text not null
);
-- ---------------------------------------------------------------------
-- 3) Functions
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._set_archived(p_task uuid, p_kind text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform set_config('app.archive_ok', '1', true);
  update public.tasks set archived_at = case when p_kind is null then null else now() end,
                          archived_by = case when p_kind is null then null else auth.uid() end,
                          archive_kind = p_kind
   where id = p_task;
  perform set_config('app.archive_ok', '', true);
  perform public.log_activity(p_task, coalesce(p_kind, 'restored'), '{}'::jsonb);
end $function$
;
CREATE OR REPLACE FUNCTION public.add_group_members(p_group uuid, p_members uuid[])
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n int;
begin
  if not public.is_group_owner(p_group) then raise exception 'not allowed' using errcode = '42501'; end if;
  insert into chat_group_members (group_id, user_id)
    select p_group, m from unnest(p_members) m where exists (select 1 from profiles p where p.id = m and p.active)
    on conflict do nothing;
  get diagnostics n = row_count; return n;
end $function$
;
CREATE OR REPLACE FUNCTION public.archive_task(p_task uuid, p_kind text DEFAULT 'archived'::text, p_reason text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t public.tasks;
begin
  if auth.uid() is null or p_kind not in ('archived', 'deleted') then raise exception 'not allowed'; end if;
  select * into t from public.tasks where id = p_task;
  if not found or not public.can_work_task(p_task) then raise exception 'not allowed'; end if;
  if t.archived_at is not null then return t.archive_kind; end if;

  if p_kind = 'archived' or public.can_delete_task(p_task) then
    perform public._set_archived(p_task, p_kind);
    update public.task_delete_requests set status = 'cancelled', decided_at = now(), decided_by = auth.uid()
     where task_id = p_task and status = 'pending';
    return p_kind;
  end if;

  if exists (select 1 from public.task_delete_requests where task_id = p_task and status = 'pending') then
    return 'requested';
  end if;
  insert into public.task_delete_requests (task_id, requested_by, reason)
  values (p_task, auth.uid(), nullif(trim(p_reason), ''));
  perform public.log_activity(p_task, 'delete_requested', jsonb_build_object('reason', nullif(trim(p_reason), '')));
  perform public.notify(coalesce(t.created_by, (select id from public.profiles where is_admin and active order by created_at limit 1)),
    p_task, 'delete_request',
    jsonb_build_object('title', t.title, 'reason', nullif(trim(p_reason), ''), 'by', auth.uid()));
  return 'requested';
end $function$
;
CREATE OR REPLACE FUNCTION public.assignees_audit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_title text;
begin
  if tg_op = 'INSERT' then
    select title into v_title from public.tasks where id = new.task_id;
    perform public.log_activity(new.task_id, 'assigned', jsonb_build_object('user_id', new.user_id));
    perform public.notify(new.user_id, new.task_id, 'assigned', jsonb_build_object('title', v_title));
    return new;
  else
    perform public.log_activity(old.task_id, 'unassigned', jsonb_build_object('user_id', old.user_id));
    return old;
  end if;
end $function$
;
CREATE OR REPLACE FUNCTION public.can_delete_task(p_task uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.is_admin() or exists (
    select 1 from public.tasks t where t.id = p_task
      and (t.created_by = auth.uid() or public.is_ancestor(auth.uid(), t.created_by)))
$function$
;
CREATE OR REPLACE FUNCTION public.can_edit_profile(p_user uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select p_user = auth.uid() or public.is_admin() or public.is_ancestor(auth.uid(), p_user);
$function$
;
CREATE OR REPLACE FUNCTION public.can_engage_task(p_task uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.can_work_task(p_task)
    or exists (select 1 from public.tasks t where t.id = p_task and auth.uid() = any(t.mentions));
$function$
;
CREATE OR REPLACE FUNCTION public.can_see_task(p_task uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select auth.uid() is not null
     and exists (select 1 from public.profiles where id = auth.uid() and active);
$function$
;
CREATE OR REPLACE FUNCTION public.can_work_task(p_task uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.is_admin()
    or exists (select 1 from public.tasks t
               where t.id = p_task
                 and (t.created_by = auth.uid() or public.is_ancestor(auth.uid(), t.created_by)))
    or exists (select 1 from public.task_assignees a
               where a.task_id = p_task
                 and (a.user_id = auth.uid() or public.is_ancestor(auth.uid(), a.user_id)));
$function$
;
CREATE OR REPLACE FUNCTION public.cancel_delete_request(p_req uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  update public.task_delete_requests set status = 'cancelled', decided_by = auth.uid(), decided_at = now()
   where id = p_req and status = 'pending' and requested_by = auth.uid();
  if not found then raise exception 'not allowed'; end if;
end $function$
;
CREATE OR REPLACE FUNCTION public.clear_conversation(p_partner uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); n integer := 0; k integer;
begin
  if uid is null then raise exception 'not authenticated'; end if;
  perform set_config('app.msg_rpc', '1', true);
  update messages set deleted_for_sender = true where sender_id = uid and recipient_id = p_partner and not deleted_for_sender;
  get diagnostics k = row_count; n := n + k;
  update messages set deleted_for_recipient = true where recipient_id = uid and sender_id = p_partner and not deleted_for_recipient;
  get diagnostics k = row_count; n := n + k;
  perform set_config('app.msg_rpc', '', true);
  return n;
end $function$
;
CREATE OR REPLACE FUNCTION public.comments_notify()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_title text; v_creator uuid; v_mentions uuid[]; r record; m uuid;
begin
  select title, created_by, mentions into v_title, v_creator, v_mentions from public.tasks where id = new.task_id;
  foreach m in array coalesce(new.mentions, '{}') loop
    if exists (select 1 from profiles where id = m and is_admin)
       or m = v_creator or exists (select 1 from task_assignees where task_id = new.task_id and user_id = m)
       or public.is_ancestor(m, v_creator)
       or exists (select 1 from task_assignees a where a.task_id = new.task_id and public.is_ancestor(m, a.user_id))
       or m = any(coalesce(v_mentions, '{}')) then
      perform public.notify(m, new.task_id, 'mention', jsonb_build_object('title', v_title, 'excerpt', left(new.body, 140)));
    end if;
  end loop;
  for r in
    select user_id as uid from public.task_assignees where task_id = new.task_id
    union select v_creator
  loop
    if not (r.uid = any(coalesce(new.mentions, '{}'))) then
      perform public.notify(r.uid, new.task_id, 'comment', jsonb_build_object('title', v_title, 'excerpt', left(new.body, 140)));
    end if;
  end loop;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.create_chat_group(p_name text, p_members uuid[], p_color text DEFAULT '#0B6FC4'::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); gid uuid;
begin
  if uid is null then raise exception 'not authenticated'; end if;
  insert into chat_groups (name, color, created_by) values (btrim(p_name), coalesce(p_color, '#0B6FC4'), uid) returning id into gid;
  insert into chat_group_members (group_id, user_id, role) values (gid, uid, 'owner');
  insert into chat_group_members (group_id, user_id)
    select gid, m from unnest(p_members) m where m <> uid and exists (select 1 from profiles p where p.id = m and p.active)
    on conflict do nothing;
  return gid;
end $function$
;
CREATE OR REPLACE FUNCTION public.decide_delete_request(p_req uuid, p_approve boolean)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r public.task_delete_requests; t public.tasks;
begin
  select * into r from public.task_delete_requests where id = p_req;
  if not found or r.status <> 'pending' or not public.can_delete_task(r.task_id) then raise exception 'not allowed'; end if;
  select * into t from public.tasks where id = r.task_id;
  update public.task_delete_requests
     set status = case when p_approve then 'approved' else 'rejected' end, decided_by = auth.uid(), decided_at = now()
   where id = p_req;
  if p_approve and t.archived_at is null then perform public._set_archived(r.task_id, 'deleted'); end if;
  if not p_approve then perform public.log_activity(r.task_id, 'delete_rejected', '{}'::jsonb); end if;
  perform public.notify(r.requested_by, r.task_id, 'delete_decision',
    jsonb_build_object('title', t.title, 'approved', p_approve));
  return case when p_approve then 'approved' else 'rejected' end;
end $function$
;
CREATE OR REPLACE FUNCTION public.delete_chat_group(p_group uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.is_group_owner(p_group) then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from chat_groups where id = p_group;
end $function$
;
CREATE OR REPLACE FUNCTION public.delete_group_message(p_id uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n int;
begin
  update group_messages set body = '', deleted_at = now() where id = p_id and sender_id = auth.uid() and deleted_at is null;
  get diagnostics n = row_count; return n;
end $function$
;
CREATE OR REPLACE FUNCTION public.delete_messages(p_ids uuid[], p_for_everyone boolean DEFAULT false)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); n integer := 0; k integer;
begin
  if uid is null then raise exception 'not authenticated'; end if;
  perform set_config('app.msg_rpc', '1', true);
  if p_for_everyone then
    update messages set body = '', deleted_at = now()
     where id = any(p_ids) and sender_id = uid and deleted_at is null;
    get diagnostics n = row_count;
  else
    update messages set deleted_for_sender = true where id = any(p_ids) and sender_id = uid;
    get diagnostics k = row_count; n := n + k;
    update messages set deleted_for_recipient = true where id = any(p_ids) and recipient_id = uid;
    get diagnostics k = row_count; n := n + k;
  end if;
  perform set_config('app.msg_rpc', '', true);
  return n;
end $function$
;
CREATE OR REPLACE FUNCTION public.delete_task_status(p_id uuid, p_move_to uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare src record; dst record; n int;
begin
  if not public.is_manager() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into src from task_statuses where id = p_id;
  select * into dst from task_statuses where id = p_move_to;
  if src.id is null or dst.id is null or src.project_id <> dst.project_id or src.id = dst.id then raise exception 'عمود غير صالح'; end if;
  update tasks set status_id = dst.id where status_id = src.id;
  get diagnostics n = row_count;
  delete from task_statuses where id = src.id;
  return n;
end $function$
;
CREATE OR REPLACE FUNCTION public.files_audit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if tg_op = 'INSERT' then
    perform public.log_activity(new.task_id, 'file_added', jsonb_build_object('name', new.file_name));
    return new;
  else
    perform public.log_activity(old.task_id, 'file_removed', jsonb_build_object('name', old.file_name));
    return old;
  end if;
end $function$
;
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_username text := lower(coalesce(nullif(new.raw_user_meta_data->>'username',''), split_part(new.email,'@',1)));
  v_first    boolean := not exists (select 1 from public.profiles);
begin
  insert into public.profiles (id, username, full_name, job_title, manager_id, is_admin)
  values (
    new.id,
    v_username,
    coalesce(nullif(new.raw_user_meta_data->>'full_name',''), v_username),
    nullif(new.raw_user_meta_data->>'job_title',''),
    nullif(new.raw_user_meta_data->>'manager_id','')::uuid,
    v_first
  );
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$function$
;
CREATE OR REPLACE FUNCTION public.is_ancestor(p_manager uuid, p_emp uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with recursive chain(mid) as (
    select manager_id from public.profiles where id = p_emp
    union
    select p.manager_id from public.profiles p join chain c on p.id = c.mid
    where c.mid is not null
  )
  select p_manager is not null and exists (select 1 from chain where mid = p_manager);
$function$
;
CREATE OR REPLACE FUNCTION public.is_attendance_taker(uid uuid DEFAULT auth.uid())
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((select is_admin from profiles where id = uid), false)
      or exists (select 1 from attendance_takers where user_id = uid);
$function$
;
CREATE OR REPLACE FUNCTION public.is_group_member(p_group uuid, p_user uuid DEFAULT auth.uid())
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from chat_group_members where group_id = p_group and user_id = p_user);
$function$
;
CREATE OR REPLACE FUNCTION public.is_group_owner(p_group uuid, p_user uuid DEFAULT auth.uid())
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from chat_group_members where group_id = p_group and user_id = p_user and role = 'owner');
$function$
;
CREATE OR REPLACE FUNCTION public.is_manager()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select public.is_admin() or exists (select 1 from public.profiles where manager_id = auth.uid());
$function$
;
CREATE OR REPLACE FUNCTION public.linked_tasks_brief(p_ids uuid[])
 RETURNS TABLE(id uuid, task_no bigint, title text, status text, deadline date)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select t.id, t.task_no, t.title, t.status, t.deadline
  from public.tasks t
  where auth.uid() is not null
    and t.id = any(p_ids)
    and exists (select 1 from public.task_links l
                where (l.other_id = t.id and public.can_see_task(l.task_id))
                   or (l.task_id = t.id and public.can_see_task(l.other_id)))
$function$
;
CREATE OR REPLACE FUNCTION public.log_activity(p_task uuid, p_action text, p_details jsonb DEFAULT '{}'::jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if exists (select 1 from public.tasks where id = p_task) then
    insert into public.task_activity(task_id, actor_id, action, details) values (p_task, auth.uid(), p_action, coalesce(p_details, '{}'::jsonb));
  end if;
end $function$
;
CREATE OR REPLACE FUNCTION public.mark_group_read(p_group uuid, p_clear boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  update chat_group_members set last_read_at = now(), cleared_at = case when p_clear then now() else cleared_at end
   where group_id = p_group and user_id = auth.uid();
end $function$
;
CREATE OR REPLACE FUNCTION public.messages_guard_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is not null and coalesce(current_setting('app.msg_rpc', true), '') <> '1' then
    new.id := old.id; new.sender_id := old.sender_id; new.recipient_id := old.recipient_id;
    new.body := old.body; new.created_at := old.created_at;
    new.deleted_for_sender := old.deleted_for_sender; new.deleted_for_recipient := old.deleted_for_recipient;
    new.deleted_at := old.deleted_at;
  end if;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.notify(p_user uuid, p_task uuid, p_type text, p_data jsonb, p_dedupe text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if p_user is null or p_user = auth.uid() then return; end if;
  if not exists (select 1 from public.profiles where id = p_user and active) then return; end if;
  insert into public.notifications(user_id, task_id, actor_id, type, data, dedupe)
  values (p_user, p_task, auth.uid(), p_type, coalesce(p_data, '{}'::jsonb), p_dedupe)
  on conflict (dedupe) do nothing;
end $function$
;
CREATE OR REPLACE FUNCTION public.notify_absent()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.status = 'absent' then
    insert into notifications (user_id, actor_id, type, data, dedupe)
    values (new.user_id, auth.uid(), 'absent', jsonb_build_object('day', new.day), 'absent:' || new.user_id || ':' || new.day)
    on conflict (dedupe) do nothing;
  end if;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.notify_due_soon()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_tomorrow date := ((now() at time zone 'Africa/Cairo')::date + 1); n int := 0; r record;
begin
  for r in
    select t.id, t.title, t.deadline, a.user_id
    from public.tasks t join public.task_assignees a on a.task_id = t.id
    where t.status <> 'done' and t.deadline = v_tomorrow and t.archived_at is null
  loop
    insert into public.notifications(user_id, task_id, type, data, dedupe)
    values (r.user_id, r.id, 'due_soon', jsonb_build_object('title', r.title, 'deadline', r.deadline),
            'due:' || r.id || ':' || r.user_id || ':' || r.deadline)
    on conflict (dedupe) do nothing;
    n := n + 1;
  end loop;
  return n;
end $function$
;
CREATE OR REPLACE FUNCTION public.notify_task_mentions()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid;
begin
  for uid in
    select unnest(new.mentions)
    except select unnest(case when tg_op = 'UPDATE' then old.mentions else '{}'::uuid[] end)
  loop
    if uid is distinct from auth.uid() then
      perform public.notify(uid, new.id, 'mention',
        jsonb_build_object('title', new.title, 'excerpt', left(coalesce(new.description, ''), 140)));
    end if;
  end loop;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.notify_thanks()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into notifications (user_id, actor_id, type, data)
  values (new.user_id, new.given_by, 'thanks', jsonb_build_object('points', new.points, 'reason', coalesce(new.reason, '')));
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.points_cycle_start(d date)
 RETURNS date
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case when extract(day from d) >= 16 then make_date(extract(year from d)::int, extract(month from d)::int, 16)
              else (make_date(extract(year from d)::int, extract(month from d)::int, 16) - interval '1 month')::date end;
$function$
;
CREATE OR REPLACE FUNCTION public.points_summary(p_start date DEFAULT NULL::date)
 RETURNS TABLE(user_id uuid, total integer, present integer, absent integer, penalty integer, thanks integer, cycle_start date, cycle_end date)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  with c as (
    select public.points_cycle_start(coalesce(p_start, (now() at time zone 'Africa/Cairo')::date)) s
  ), cc as (select s, (s + interval '1 month' - interval '1 day')::date e from c),
  a as (
    select at.user_id, count(*) filter (where status = 'present')::int pr, count(*) filter (where status = 'absent')::int ab
    from attendance at, cc where at.day between cc.s and cc.e group by at.user_id),
  t as (
    select pa.user_id, sum(points)::int th from points_awards pa, cc
    where (pa.created_at at time zone 'Africa/Cairo')::date between cc.s and cc.e group by pa.user_id)
  -- 100 each cycle; absent -3; every 3rd absence in the cycle -10; + thank-you points. Attending adds nothing.
  select p.id,
         100 - coalesce(a.ab, 0) * 3 - (coalesce(a.ab, 0) / 3) * 10 + coalesce(t.th, 0),
         coalesce(a.pr, 0), coalesce(a.ab, 0), (coalesce(a.ab, 0) / 3) * 10, coalesce(t.th, 0),
         cc.s, cc.e
  from profiles p cross join cc
  left join a on a.user_id = p.id
  left join t on t.user_id = p.id;
$function$
;
CREATE OR REPLACE FUNCTION public.projects_lock_created_by()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  if new.created_by is distinct from old.created_by and auth.uid() is not null then
    new.created_by := old.created_by;
  end if;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.projects_position_default()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.position is null or new.position = 0 then
    select coalesce(max(position), 0) + 1 into new.position from public.projects;
  end if;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.projects_seed_statuses()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin perform public.seed_project_statuses(new.id); return new; end $function$
;
CREATE OR REPLACE FUNCTION public.protect_profile()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_service boolean := auth.uid() is null;
  v_priv    boolean := v_service or public.is_admin() or public.is_ancestor(auth.uid(), new.id);
begin
  new.username := old.username;
  if not v_priv then
    new.manager_id := old.manager_id;
    new.job_title  := old.job_title;
    new.active     := old.active;
  end if;
  if not (v_service or public.is_admin()) then
    new.is_admin := old.is_admin;
  end if;
  if new.manager_id is not null
     and (new.manager_id = new.id or public.is_ancestor(new.id, new.manager_id)) then
    raise exception 'لا يمكن أن يكون الموظف مديرًا لمديره';
  end if;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.push_config()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'private'
AS $function$
  select jsonb_object_agg(key, value) from private.app_config where key in ('push_secret', 'vapid_public', 'vapid_private', 'vapid_subject');
$function$
;
CREATE OR REPLACE FUNCTION public.push_on_group_message()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare g text; who text; r record;
begin
  select name into g from chat_groups where id = new.group_id;
  select full_name into who from profiles where id = new.sender_id;
  for r in select user_id from chat_group_members where group_id = new.group_id and user_id <> new.sender_id loop
    perform public.send_push(r.user_id, coalesce(g, 'Group'),
      coalesce(who, '') || ': ' || case when char_length(new.body) > 120 then left(new.body, 120) || '…' else new.body end,
      '/#/chat?group=' || new.group_id, 'group-' || new.group_id);
  end loop;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.push_on_message()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare who text;
begin
  select full_name into who from profiles where id = new.sender_id;
  perform public.send_push(new.recipient_id, coalesce(who, 'رسالة جديدة'),
    case when char_length(new.body) > 140 then left(new.body, 140) || '…' else new.body end,
    '/#/chat?with=' || new.sender_id, 'chat-' || new.sender_id);
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.remove_group_member(p_group uuid, p_user uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); next_owner uuid;
begin
  if p_user <> uid and not public.is_group_owner(p_group) then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from chat_group_members where group_id = p_group and user_id = p_user;
  if not exists (select 1 from chat_group_members where group_id = p_group) then
    delete from chat_groups where id = p_group; return;
  end if;
  if not exists (select 1 from chat_group_members where group_id = p_group and role = 'owner') then
    select user_id into next_owner from chat_group_members where group_id = p_group order by joined_at limit 1;
    update chat_group_members set role = 'owner' where group_id = p_group and user_id = next_owner;
  end if;
end $function$
;
CREATE OR REPLACE FUNCTION public.reorder_projects(p_ids uuid[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.projects p set position = o.n
  from unnest(p_ids) with ordinality as o(id, n)
  where p.id = o.id;
end $function$
;
CREATE OR REPLACE FUNCTION public.report_period_moved()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.start_date <> old.start_date then
    update public.weekly_updates set week_start = new.start_date where week_start = old.start_date;
  end if;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.retract_absent_notifs()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  delete from notifications where type = 'absent' and data->>'day' = old.day::text;
  return old;
end $function$
;
CREATE OR REPLACE FUNCTION public.save_attendance(p_day date, p_rows jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); n int;
begin
  if not public.is_attendance_taker(uid) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_day > (now() at time zone 'Africa/Cairo')::date then raise exception 'لا يمكن تسجيل غياب ليوم في المستقبل'; end if;
  insert into attendance_sessions (day, taken_by, updated_by) values (p_day, uid, uid)
    on conflict (day) do update set updated_by = uid, updated_at = now();
  delete from attendance where day = p_day;
  insert into attendance (day, user_id, status)
    select p_day, (r->>'user_id')::uuid, r->>'status'
    from jsonb_array_elements(p_rows) r
    where exists (select 1 from profiles p where p.id = (r->>'user_id')::uuid);
  get diagnostics n = row_count;
  delete from notifications nt
   where nt.type = 'absent' and nt.data->>'day' = p_day::text
     and not exists (select 1 from attendance a where a.day = p_day and a.user_id = nt.user_id and a.status = 'absent');
  return n;
end $function$
;
CREATE OR REPLACE FUNCTION public.seed_project_statuses(p_project uuid)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  insert into task_statuses (project_id, name, color, kind, position)
  select p_project, v.name, v.color, v.kind, v.pos from (values
    ('جديدة', '#64748B', 'todo', 0), ('قيد التنفيذ', '#0B6FC4', 'in_progress', 1), ('مراجعة', '#7A4FD0', 'review', 2),
    ('مكتملة', '#17996A', 'done', 3), ('متوقفة', '#D13B47', 'blocked', 4)) v(name, color, kind, pos)
  where not exists (select 1 from task_statuses where project_id = p_project);
$function$
;
-- Web push: calls the push-send Edge Function. The project URL is read from private.app_config ('project_url'),
-- so this works on any Supabase project (see section 9 at the end of this file).
CREATE OR REPLACE FUNCTION public.send_push(p_user uuid, p_title text, p_body text, p_url text, p_tag text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare sec text; base text;
begin
  if not exists (select 1 from push_subscriptions where user_id = p_user) then return; end if;
  select value into sec from private.app_config where key = 'push_secret';
  select value into base from private.app_config where key = 'project_url';
  if sec is null or base is null then return; end if;
  perform net.http_post(
    url := rtrim(base, '/') || '/functions/v1/push-send',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', sec),
    body := jsonb_build_object('user_id', p_user, 'title', p_title, 'body', p_body, 'url', p_url, 'tag', p_tag),
    timeout_milliseconds := 5000
  );
exception when others then
  raise warning 'send_push failed: %', sqlerrm;
end $function$
;
CREATE OR REPLACE FUNCTION public.set_group_owner(p_group uuid, p_user uuid, p_owner boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.is_group_owner(p_group) then raise exception 'not allowed' using errcode = '42501'; end if;
  if not p_owner and not exists (select 1 from chat_group_members where group_id = p_group and role = 'owner' and user_id <> p_user) then
    raise exception 'لازم يفضل مشرف واحد على الأقل';
  end if;
  update chat_group_members set role = case when p_owner then 'owner' else 'member' end where group_id = p_group and user_id = p_user;
end $function$
;
CREATE OR REPLACE FUNCTION public.subtasks_sync()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_task uuid := coalesce(new.task_id, old.task_id); v_total int; v_done int;
begin
  if not exists (select 1 from public.tasks where id = v_task) then return null; end if;
  if tg_op = 'INSERT' then
    perform public.log_activity(v_task, 'subtask_added', jsonb_build_object('title', new.title));
  elsif tg_op = 'UPDATE' and new.done is distinct from old.done then
    perform public.log_activity(v_task, case when new.done then 'subtask_done' else 'subtask_undone' end, jsonb_build_object('title', new.title));
  end if;
  select count(*), count(*) filter (where done) into v_total, v_done from public.task_subtasks where task_id = v_task;
  if v_total > 0 then
    update public.tasks set progress = round(v_done * 100.0 / v_total)
      where id = v_task and status <> 'done' and progress is distinct from round(v_done * 100.0 / v_total)::int;
  end if;
  return null;
end $function$
;
CREATE OR REPLACE FUNCTION public.tasks_audit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if tg_op = 'INSERT' then
    perform public.log_activity(new.id, 'created', jsonb_build_object('title', new.title));
    return new;
  end if;
  if new.status is distinct from old.status then
    perform public.log_activity(new.id, 'status', jsonb_build_object('from', old.status, 'to', new.status));
    if new.status = 'done' then
      perform public.notify(new.created_by, new.id, 'completed', jsonb_build_object('title', new.title));
    end if;
  elsif new.progress is distinct from old.progress then
    perform public.log_activity(new.id, 'progress', jsonb_build_object('from', old.progress, 'to', new.progress));
  end if;
  if new.deadline is distinct from old.deadline then
    perform public.log_activity(new.id, 'deadline', jsonb_build_object('from', old.deadline, 'to', new.deadline));
  end if;
  if new.title is distinct from old.title then
    perform public.log_activity(new.id, 'title', jsonb_build_object('from', old.title, 'to', new.title));
  end if;
  if new.priority is distinct from old.priority then
    perform public.log_activity(new.id, 'priority', jsonb_build_object('from', old.priority, 'to', new.priority));
  end if;
  if new.project_id is distinct from old.project_id then
    perform public.log_activity(new.id, 'project', jsonb_build_object('to', (select name from public.projects where id = new.project_id)));
  end if;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.tasks_status_sync()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c_id uuid; c_kind text; c_proj uuid; f_id uuid; f_kind text;
begin
  if new.project_id is null then new.status_id := null; return new; end if;
  if new.status_id is not null then
    select id, kind, project_id into c_id, c_kind, c_proj from task_statuses where id = new.status_id;
    if c_id is null or c_proj <> new.project_id then new.status_id := null; c_id := null; c_kind := null; end if;
  end if;
  -- an explicit move to a column wins: the task takes that column's kind
  if new.status_id is not null and (tg_op = 'INSERT' or new.status_id is distinct from old.status_id) then
    new.status := c_kind;
    return new;
  end if;
  -- otherwise make sure the column matches the kind (kind changed, project changed, or no column yet)
  if new.status_id is not null and c_kind = new.status then return new; end if;
  select id into f_id from task_statuses where project_id = new.project_id and kind = new.status order by position limit 1;
  if f_id is null then
    select id, kind into f_id, f_kind from task_statuses where project_id = new.project_id order by position limit 1;
    if f_kind is not null then new.status := f_kind; end if;
  end if;
  new.status_id := f_id;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.tasks_touch()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  new.updated_at := now();
  if new.status = 'done' then
    if tg_op = 'INSERT' or old.status <> 'done' then
      new.completed_at := now();
    end if;
    new.progress := 100;
  else
    new.completed_at := null;
  end if;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.update_chat_group(p_group uuid, p_name text, p_color text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.is_group_owner(p_group) then raise exception 'not allowed' using errcode = '42501'; end if;
  update chat_groups set name = coalesce(nullif(btrim(p_name), ''), name), color = coalesce(p_color, color) where id = p_group;
end $function$
;
CREATE OR REPLACE FUNCTION public.weekly_touch()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin new.updated_at := now(); return new; end $function$
;
create or replace function public.tasks_guard_archive()
returns trigger language plpgsql set search_path = public as $$
begin
  if (new.archived_at, new.archived_by, new.archive_kind) is distinct from (old.archived_at, old.archived_by, old.archive_kind)
     and coalesce(current_setting('app.archive_ok', true), '') <> '1' then
    raise exception 'archive_via_rpc' using hint = 'use archive_task / restore_task';
  end if;
  return new;
end $$;
create or replace function public.restore_task(p_task uuid)
returns void language plpgsql security definer set search_path = public as $$
declare t public.tasks;
begin
  select * into t from public.tasks where id = p_task;
  if not found or t.archived_at is null then return; end if;
  if not (public.can_delete_task(p_task) or (t.archive_kind = 'archived' and public.can_work_task(p_task))) then
    raise exception 'not allowed';
  end if;
  perform public._set_archived(p_task, null);
end $$;
create or replace function public.team_scores(p_days integer default null)
returns table(user_id uuid, on_time integer, late integer, overdue integer, done_total integer, open_total integer)
language sql stable security definer set search_path = public as $$
  with today as (select (now() at time zone 'Africa/Cairo')::date as d),
  rows as (
    select a.user_id, t.status, t.deadline,
           (t.completed_at at time zone 'Africa/Cairo')::date as done_day, t.completed_at
    from public.task_assignees a join public.tasks t on t.id = a.task_id
    where t.archived_at is null or (t.archive_kind = 'archived' and t.status = 'done')
  )
  select p.id,
    count(*) filter (where r.status = 'done' and r.deadline is not null and r.done_day <= r.deadline
                     and (p_days is null or r.completed_at >= now() - make_interval(days => p_days)))::int,
    count(*) filter (where r.status = 'done' and r.deadline is not null and r.done_day > r.deadline
                     and (p_days is null or r.completed_at >= now() - make_interval(days => p_days)))::int,
    count(*) filter (where r.status <> 'done' and r.deadline is not null and r.deadline < (select d from today))::int,
    count(*) filter (where r.status = 'done'
                     and (p_days is null or r.completed_at >= now() - make_interval(days => p_days)))::int,
    count(*) filter (where r.status <> 'done')::int
  from public.profiles p left join rows r on r.user_id = p.id
  where p.active and auth.uid() is not null
  group by p.id;
$$;
create or replace function public.weekly_task_digest_v2(p_start date, p_end date)
returns table (project_id uuid, user_id uuid, task_id uuid, title text, status text,
               progress int, deadline date, completed_at timestamptz, task_no bigint)
language sql stable security definer set search_path = public as $$
  select t.project_id, a.user_id, t.id, t.title, t.status, t.progress, t.deadline, t.completed_at, t.task_no
  from public.tasks t
  join public.task_assignees a on a.task_id = t.id
  where auth.uid() is not null
    and t.project_id is not null
    and p_end >= p_start and p_end - p_start <= 92
    and (t.archived_at is null or (t.archive_kind = 'archived' and t.status = 'done'))
    and (
      (t.status = 'done' and t.completed_at is not null
        and (t.completed_at at time zone 'Africa/Cairo')::date between p_start and p_end)
      or (t.status <> 'done' and t.deadline <= p_end + 7)
    )
  order by (t.status = 'done') desc, t.deadline nulls last, t.title
$$;
create or replace function public.weekly_task_digest(p_start date, p_end date)
returns table(project_id uuid, user_id uuid, task_id uuid, title text, status text, progress integer, deadline date, completed_at timestamptz)
language sql stable security definer set search_path = public as $$
  select t.project_id, a.user_id, t.id, t.title, t.status, t.progress, t.deadline, t.completed_at
  from public.tasks t
  join public.task_assignees a on a.task_id = t.id
  where auth.uid() is not null
    and t.project_id is not null
    and p_end >= p_start and p_end - p_start <= 92
    and (t.archived_at is null or (t.archive_kind = 'archived' and t.status = 'done'))
    and (
      (t.status = 'done' and t.completed_at is not null
        and (t.completed_at at time zone 'Africa/Cairo')::date between p_start and p_end)
      or (t.status <> 'done' and t.deadline between p_start and p_end + 7)
    )
  order by (t.status = 'done') desc, t.deadline nulls last, t.title
$$;
create or replace function public.push_on_notification()
returns trigger language plpgsql security definer set search_path = public as $$
declare actor text; lang text; t text := coalesce(new.data->>'title', ''); body text; url text := '/#/tasks';
begin
  select full_name into actor from profiles where id = new.actor_id;
  select coalesce(pref_lang, 'ar') into lang from profiles where id = new.user_id;
  actor := coalesce(actor, case when lang = 'en' then 'Someone' else 'حد' end);
  if new.task_id is not null then url := '/#/tasks?task=' || new.task_id; end if;
  body := case new.type
    when 'assigned'  then case when lang = 'en' then actor || ' assigned you «' || t || '»' else actor || ' أسند لك «' || t || '»' end
    when 'comment'   then (case when lang = 'en' then actor || ' commented on «' || t || '»' else actor || ' علّق على «' || t || '»' end)
                          || coalesce(': ' || nullif(new.data->>'excerpt', ''), '')
    when 'mention'   then (case when lang = 'en' then actor || ' mentioned you on «' || t || '»' else actor || ' عمل لك منشن في «' || t || '»' end)
                          || coalesce(': ' || nullif(new.data->>'excerpt', ''), '')
    when 'completed' then case when lang = 'en' then actor || ' completed «' || t || '»' else actor || ' خلّص «' || t || '»' end
    when 'due_soon'  then case when lang = 'en' then '«' || t || '» is due tomorrow' else 'موعد تسليم «' || t || '» بكرة' end
    when 'absent'    then case when lang = 'en' then 'You were marked absent from the ' || coalesce(new.data->>'day', '') || ' stand-up (−3 points)' else 'اتسجلت غايب عن استاند أب ' || coalesce(new.data->>'day', '') || ' (−3 نقاط)' end
    when 'thanks'    then (case when lang = 'en' then actor || ' gave you +' || coalesce(new.data->>'points', '') || ' thank-you points' else actor || ' اداك +' || coalesce(new.data->>'points', '') || ' نقطة شكر' end)
                          || coalesce(' — ' || nullif(new.data->>'reason', ''), '')
    when 'delete_request' then (case when lang = 'en' then actor || ' asks to delete «' || t || '» — approve or reject' else actor || ' طالب يحذف «' || t || '» — وافق أو ارفض' end)
                          || coalesce(' — ' || nullif(new.data->>'reason', ''), '')
    when 'delete_decision' then case when (new.data->>'approved')::boolean
                          then case when lang = 'en' then actor || ' approved deleting «' || t || '»' else actor || ' وافق على حذف «' || t || '»' end
                          else case when lang = 'en' then actor || ' rejected deleting «' || t || '»' else actor || ' رفض حذف «' || t || '»' end end
    else t end;
  if new.type in ('absent', 'thanks') then url := '/#/attendance'; end if;
  perform public.send_push(new.user_id, 'Digital Team Tasks Tracker', body, url, 'n-' || new.id);
  return new;
end $$;
-- ---------------------------------------------------------------------
-- 4) Defaults, keys, checks, foreign keys, indexes
-- ---------------------------------------------------------------------
alter table attendance_sessions alter column taken_at set default now();
alter table attendance_sessions alter column updated_at set default now();
alter table attendance_takers alter column created_at set default now();
alter table chat_group_members alter column joined_at set default now();
alter table chat_group_members alter column last_read_at set default now();
alter table chat_group_members alter column role set default 'member'::text;
alter table chat_groups alter column color set default '#0B6FC4'::text;
alter table chat_groups alter column created_at set default now();
alter table chat_groups alter column id set default gen_random_uuid();
alter table group_messages alter column created_at set default now();
alter table group_messages alter column id set default gen_random_uuid();
alter table messages alter column created_at set default now();
alter table messages alter column deleted_for_recipient set default false;
alter table messages alter column deleted_for_sender set default false;
alter table messages alter column id set default gen_random_uuid();
alter table notifications alter column created_at set default now();
alter table notifications alter column data set default '{}'::jsonb;
alter table notifications alter column id set default gen_random_uuid();
alter table points_awards alter column created_at set default now();
alter table points_awards alter column id set default gen_random_uuid();
alter table profiles alter column active set default true;
alter table profiles alter column created_at set default now();
alter table profiles alter column is_admin set default false;
alter table projects alter column "position" set default 0;
alter table projects alter column color set default '#0B6FC4'::text;
alter table projects alter column created_at set default now();
alter table projects alter column created_by set default auth.uid();
alter table projects alter column id set default gen_random_uuid();
alter table projects alter column status set default 'active'::text;
alter table push_subscriptions alter column created_at set default now();
alter table push_subscriptions alter column id set default gen_random_uuid();
alter table report_periods alter column created_at set default now();
alter table report_periods alter column created_by set default auth.uid();
alter table report_periods alter column id set default gen_random_uuid();
alter table report_periods alter column name set default ''::text;
alter table standup_settings alter column id set default 1;
alter table standup_settings alter column updated_at set default now();
alter table standup_settings alter column weekdays set default '{0,1,2,3,4}'::integer[];
alter table task_activity alter column created_at set default now();
alter table task_activity alter column details set default '{}'::jsonb;
alter table task_activity alter column id set default gen_random_uuid();
alter table task_assignees alter column assigned_at set default now();
alter table task_assignees alter column assigned_by set default auth.uid();
alter table task_comments alter column created_at set default now();
alter table task_comments alter column id set default gen_random_uuid();
alter table task_comments alter column mentions set default '{}'::uuid[];
alter table task_comments alter column user_id set default auth.uid();
alter table task_delete_requests alter column created_at set default now();
alter table task_delete_requests alter column id set default gen_random_uuid();
alter table task_delete_requests alter column requested_by set default auth.uid();
alter table task_delete_requests alter column status set default 'pending'::text;
alter table task_files alter column created_at set default now();
alter table task_files alter column id set default gen_random_uuid();
alter table task_files alter column uploaded_by set default auth.uid();
alter table task_links alter column created_at set default now();
alter table task_links alter column created_by set default auth.uid();
alter table task_links alter column id set default gen_random_uuid();
alter table task_statuses alter column "position" set default 0;
alter table task_statuses alter column color set default '#64748B'::text;
alter table task_statuses alter column created_at set default now();
alter table task_statuses alter column id set default gen_random_uuid();
alter table task_statuses alter column kind set default 'in_progress'::text;
alter table task_subtasks alter column "position" set default 0;
alter table task_subtasks alter column created_at set default now();
alter table task_subtasks alter column created_by set default auth.uid();
alter table task_subtasks alter column done set default false;
alter table task_subtasks alter column id set default gen_random_uuid();
alter table tasks alter column created_at set default now();
alter table tasks alter column created_by set default auth.uid();
alter table tasks alter column id set default gen_random_uuid();
alter table tasks alter column mentions set default '{}'::uuid[];
alter table tasks alter column priority set default 'medium'::text;
alter table tasks alter column progress set default 0;
alter table tasks alter column status set default 'todo'::text;
alter table tasks alter column updated_at set default now();
alter table weekly_updates alter column bugs set default ''::text;
alter table weekly_updates alter column created_at set default now();
alter table weekly_updates alter column highs set default ''::text;
alter table weekly_updates alter column id set default gen_random_uuid();
alter table weekly_updates alter column lows set default ''::text;
alter table weekly_updates alter column project_update set default ''::text;
alter table weekly_updates alter column sprint set default ''::text;
alter table weekly_updates alter column updated_at set default now();
alter table attendance add constraint attendance_pkey PRIMARY KEY (day, user_id);
alter table attendance_sessions add constraint attendance_sessions_pkey PRIMARY KEY (day);
alter table attendance_takers add constraint attendance_takers_pkey PRIMARY KEY (user_id);
alter table chat_group_members add constraint chat_group_members_pkey PRIMARY KEY (group_id, user_id);
alter table chat_groups add constraint chat_groups_pkey PRIMARY KEY (id);
alter table group_messages add constraint group_messages_pkey PRIMARY KEY (id);
alter table messages add constraint messages_pkey PRIMARY KEY (id);
alter table notifications add constraint notifications_pkey PRIMARY KEY (id);
alter table points_awards add constraint points_awards_pkey PRIMARY KEY (id);
alter table private.app_config add constraint app_config_pkey PRIMARY KEY (key);
alter table profiles add constraint profiles_pkey PRIMARY KEY (id);
alter table projects add constraint projects_pkey PRIMARY KEY (id);
alter table push_subscriptions add constraint push_subscriptions_pkey PRIMARY KEY (id);
alter table report_periods add constraint report_periods_pkey PRIMARY KEY (id);
alter table standup_settings add constraint standup_settings_pkey PRIMARY KEY (id);
alter table task_activity add constraint task_activity_pkey PRIMARY KEY (id);
alter table task_assignees add constraint task_assignees_pkey PRIMARY KEY (task_id, user_id);
alter table task_comments add constraint task_comments_pkey PRIMARY KEY (id);
alter table task_delete_requests add constraint task_delete_requests_pkey PRIMARY KEY (id);
alter table task_files add constraint task_files_pkey PRIMARY KEY (id);
alter table task_links add constraint task_links_pkey PRIMARY KEY (id);
alter table task_statuses add constraint task_statuses_pkey PRIMARY KEY (id);
alter table task_subtasks add constraint task_subtasks_pkey PRIMARY KEY (id);
alter table tasks add constraint tasks_pkey PRIMARY KEY (id);
alter table weekly_updates add constraint weekly_updates_pkey PRIMARY KEY (id);
alter table notifications add constraint notifications_dedupe_key UNIQUE (dedupe);
alter table profiles add constraint profiles_username_key UNIQUE (username);
alter table push_subscriptions add constraint push_subscriptions_endpoint_key UNIQUE (endpoint);
alter table task_files add constraint task_files_storage_path_key UNIQUE (storage_path);
alter table weekly_updates add constraint weekly_updates_project_id_week_start_user_id_key UNIQUE (project_id, week_start, user_id);
alter table attendance add constraint attendance_status_check CHECK ((status = ANY (ARRAY['present'::text, 'absent'::text])));
alter table chat_group_members add constraint chat_group_members_role_check CHECK ((role = ANY (ARRAY['owner'::text, 'member'::text])));
alter table chat_groups add constraint chat_groups_name_check CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 60)));
alter table group_messages add constraint group_messages_check CHECK ((((deleted_at IS NULL) AND ((char_length(btrim(body)) >= 1) AND (char_length(btrim(body)) <= 4000))) OR ((deleted_at IS NOT NULL) AND (body = ''::text))));
alter table messages add constraint messages_body_check CHECK ((((deleted_at IS NULL) AND ((char_length(btrim(body)) >= 1) AND (char_length(btrim(body)) <= 4000))) OR ((deleted_at IS NOT NULL) AND (body = ''::text))));
alter table messages add constraint messages_check CHECK ((sender_id <> recipient_id));
alter table notifications add constraint notifications_type_check CHECK ((type = ANY (ARRAY['assigned'::text, 'comment'::text, 'completed'::text, 'due_soon'::text, 'absent'::text, 'thanks'::text, 'mention'::text, 'delete_request'::text, 'delete_decision'::text])));
alter table points_awards add constraint points_awards_points_check CHECK (((points >= 1) AND (points <= 1000)));
alter table points_awards add constraint points_awards_reason_check CHECK ((char_length(reason) <= 300));
alter table profiles add constraint profiles_gender_check CHECK ((gender = ANY (ARRAY['male'::text, 'female'::text])));
alter table profiles add constraint profiles_pref_lang_check CHECK ((pref_lang = ANY (ARRAY['ar'::text, 'en'::text])));
alter table profiles add constraint profiles_pref_theme_check CHECK ((pref_theme = ANY (ARRAY['light'::text, 'dark'::text, 'system'::text])));
alter table projects add constraint projects_color_check CHECK ((color ~ '^#[0-9A-Fa-f]{6}$'::text));
alter table projects add constraint projects_name_check CHECK (((char_length(name) >= 1) AND (char_length(name) <= 120)));
alter table projects add constraint projects_status_check CHECK ((status = ANY (ARRAY['active'::text, 'archived'::text])));
alter table report_periods add constraint report_periods_check CHECK ((end_date > start_date));
alter table report_periods add constraint report_periods_check1 CHECK (((end_date - start_date) <= 92));
alter table report_periods add constraint report_periods_name_check CHECK ((char_length(name) <= 80));
alter table standup_settings add constraint standup_settings_id_check CHECK ((id = 1));
alter table task_comments add constraint task_comments_body_check CHECK (((char_length(body) >= 1) AND (char_length(body) <= 4000)));
alter table task_delete_requests add constraint task_delete_requests_reason_check CHECK ((char_length(reason) <= 500));
alter table task_delete_requests add constraint task_delete_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'cancelled'::text])));
alter table task_links add constraint task_links_check CHECK ((task_id <> other_id));
alter table task_links add constraint task_links_kind_check CHECK ((kind = ANY (ARRAY['blocked_by'::text, 'follows'::text])));
alter table task_statuses add constraint task_statuses_color_check CHECK ((color ~ '^#[0-9A-Fa-f]{6}$'::text));
alter table task_statuses add constraint task_statuses_kind_check CHECK ((kind = ANY (ARRAY['todo'::text, 'in_progress'::text, 'review'::text, 'blocked'::text, 'done'::text])));
alter table task_statuses add constraint task_statuses_name_check CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 40)));
alter table task_subtasks add constraint task_subtasks_title_check CHECK (((char_length(title) >= 1) AND (char_length(title) <= 300)));
alter table tasks add constraint tasks_archive_kind_check CHECK ((archive_kind = ANY (ARRAY['archived'::text, 'deleted'::text])));
alter table tasks add constraint tasks_priority_check CHECK ((priority = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text])));
alter table tasks add constraint tasks_progress_check CHECK (((progress >= 0) AND (progress <= 100)));
alter table tasks add constraint tasks_start_before_end CHECK (((start_date IS NULL) OR (deadline IS NULL) OR (start_date <= deadline)));
alter table tasks add constraint tasks_status_check CHECK ((status = ANY (ARRAY['todo'::text, 'in_progress'::text, 'review'::text, 'blocked'::text, 'done'::text])));
alter table tasks add constraint tasks_title_check CHECK (((char_length(title) >= 1) AND (char_length(title) <= 200)));
alter table weekly_updates add constraint weekly_updates_bugs_check CHECK ((char_length(bugs) <= 5000));
alter table weekly_updates add constraint weekly_updates_highs_check CHECK ((char_length(highs) <= 5000));
alter table weekly_updates add constraint weekly_updates_lows_check CHECK ((char_length(lows) <= 5000));
alter table weekly_updates add constraint weekly_updates_project_update_check CHECK ((char_length(project_update) <= 5000));
alter table weekly_updates add constraint weekly_updates_sprint_check CHECK ((char_length(sprint) <= 5000));
alter table attendance add constraint attendance_day_fkey FOREIGN KEY (day) REFERENCES attendance_sessions(day) ON DELETE CASCADE;
alter table attendance add constraint attendance_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table attendance_sessions add constraint attendance_sessions_taken_by_fkey FOREIGN KEY (taken_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table attendance_sessions add constraint attendance_sessions_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table attendance_takers add constraint attendance_takers_added_by_fkey FOREIGN KEY (added_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table attendance_takers add constraint attendance_takers_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table chat_group_members add constraint chat_group_members_group_id_fkey FOREIGN KEY (group_id) REFERENCES chat_groups(id) ON DELETE CASCADE;
alter table chat_group_members add constraint chat_group_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table chat_groups add constraint chat_groups_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table group_messages add constraint group_messages_group_id_fkey FOREIGN KEY (group_id) REFERENCES chat_groups(id) ON DELETE CASCADE;
alter table group_messages add constraint group_messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES profiles(id) ON DELETE SET NULL;
alter table messages add constraint messages_recipient_id_fkey FOREIGN KEY (recipient_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table messages add constraint messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table notifications add constraint notifications_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES profiles(id) ON DELETE SET NULL;
alter table notifications add constraint notifications_task_id_fkey FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE;
alter table notifications add constraint notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table points_awards add constraint points_awards_given_by_fkey FOREIGN KEY (given_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table points_awards add constraint points_awards_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table profiles add constraint profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table profiles add constraint profiles_manager_id_fkey FOREIGN KEY (manager_id) REFERENCES profiles(id) ON DELETE SET NULL;
alter table projects add constraint projects_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table projects add constraint projects_lead_id_fkey FOREIGN KEY (lead_id) REFERENCES profiles(id) ON DELETE SET NULL;
alter table push_subscriptions add constraint push_subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table report_periods add constraint report_periods_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table standup_settings add constraint standup_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table task_activity add constraint task_activity_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES profiles(id) ON DELETE SET NULL;
alter table task_activity add constraint task_activity_task_id_fkey FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE;
alter table task_assignees add constraint task_assignees_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table task_assignees add constraint task_assignees_task_id_fkey FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE;
alter table task_assignees add constraint task_assignees_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
alter table task_comments add constraint task_comments_task_id_fkey FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE;
alter table task_comments add constraint task_comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE SET NULL;
alter table task_delete_requests add constraint task_delete_requests_decided_by_fkey FOREIGN KEY (decided_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table task_delete_requests add constraint task_delete_requests_requested_by_fkey FOREIGN KEY (requested_by) REFERENCES profiles(id) ON DELETE CASCADE;
alter table task_delete_requests add constraint task_delete_requests_task_id_fkey FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE;
alter table task_files add constraint task_files_task_id_fkey FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE;
alter table task_files add constraint task_files_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table task_links add constraint task_links_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table task_links add constraint task_links_other_id_fkey FOREIGN KEY (other_id) REFERENCES tasks(id) ON DELETE CASCADE;
alter table task_links add constraint task_links_task_id_fkey FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE;
alter table task_statuses add constraint task_statuses_project_id_fkey FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE;
alter table task_subtasks add constraint task_subtasks_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table task_subtasks add constraint task_subtasks_task_id_fkey FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE;
alter table tasks add constraint tasks_archived_by_fkey FOREIGN KEY (archived_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table tasks add constraint tasks_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id) ON DELETE SET NULL;
alter table tasks add constraint tasks_project_id_fkey FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL;
alter table tasks add constraint tasks_status_id_fkey FOREIGN KEY (status_id) REFERENCES task_statuses(id) ON DELETE SET NULL;
alter table weekly_updates add constraint weekly_updates_project_id_fkey FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE;
alter table weekly_updates add constraint weekly_updates_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
CREATE INDEX attendance_user_idx ON public.attendance USING btree (user_id, day);
CREATE INDEX cgm_user_idx ON public.chat_group_members USING btree (user_id);
CREATE INDEX gm_group_idx ON public.group_messages USING btree (group_id, created_at DESC);
CREATE INDEX messages_pair_idx ON public.messages USING btree (LEAST(sender_id, recipient_id), GREATEST(sender_id, recipient_id), created_at DESC);
CREATE INDEX messages_recipient_unread_idx ON public.messages USING btree (recipient_id) WHERE (read_at IS NULL);
CREATE INDEX messages_sender_idx ON public.messages USING btree (sender_id, created_at DESC);
CREATE INDEX notifications_user_idx ON public.notifications USING btree (user_id, created_at DESC);
CREATE INDEX points_awards_user_idx ON public.points_awards USING btree (user_id);
CREATE INDEX profiles_manager_idx ON public.profiles USING btree (manager_id);
CREATE INDEX push_subscriptions_user_idx ON public.push_subscriptions USING btree (user_id);
CREATE INDEX task_activity_task_idx ON public.task_activity USING btree (task_id, created_at);
CREATE INDEX task_assignees_user_idx ON public.task_assignees USING btree (user_id);
CREATE INDEX task_comments_task_idx ON public.task_comments USING btree (task_id, created_at);
CREATE INDEX task_files_task_idx ON public.task_files USING btree (task_id);
CREATE INDEX task_links_other_idx ON public.task_links USING btree (other_id);
CREATE INDEX task_statuses_project_idx ON public.task_statuses USING btree (project_id, "position");
CREATE INDEX task_subtasks_task_idx ON public.task_subtasks USING btree (task_id, "position");
CREATE INDEX tasks_archived_idx ON public.tasks USING btree (archived_at) WHERE (archived_at IS NOT NULL);
CREATE INDEX tasks_created_by_idx ON public.tasks USING btree (created_by);
CREATE INDEX tasks_mentions_gin ON public.tasks USING gin (mentions);
CREATE INDEX tasks_project_idx ON public.tasks USING btree (project_id);
CREATE INDEX tasks_status_id_idx ON public.tasks USING btree (status_id);
CREATE INDEX weekly_updates_week_idx ON public.weekly_updates USING btree (week_start, project_id);
CREATE UNIQUE INDEX task_delete_requests_one_pending ON public.task_delete_requests USING btree (task_id) WHERE (status = 'pending'::text);
CREATE UNIQUE INDEX task_links_pair_key ON public.task_links USING btree (LEAST(task_id, other_id), GREATEST(task_id, other_id));
CREATE UNIQUE INDEX tasks_task_no_key ON public.tasks USING btree (task_no);
alter table report_periods add constraint report_periods_no_overlap EXCLUDE USING gist (daterange(start_date, end_date, '[]'::text) WITH &&);
-- ---------------------------------------------------------------------
-- 5) Triggers
-- ---------------------------------------------------------------------
CREATE TRIGGER assignees_audit AFTER INSERT OR DELETE ON public.task_assignees FOR EACH ROW EXECUTE FUNCTION assignees_audit();
CREATE TRIGGER attendance_notify AFTER INSERT ON public.attendance FOR EACH ROW EXECUTE FUNCTION notify_absent();
CREATE TRIGGER awards_notify AFTER INSERT ON public.points_awards FOR EACH ROW EXECUTE FUNCTION notify_thanks();
CREATE TRIGGER comments_notify AFTER INSERT ON public.task_comments FOR EACH ROW EXECUTE FUNCTION comments_notify();
CREATE TRIGGER files_audit AFTER INSERT OR DELETE ON public.task_files FOR EACH ROW EXECUTE FUNCTION files_audit();
CREATE TRIGGER group_messages_push AFTER INSERT ON public.group_messages FOR EACH ROW EXECUTE FUNCTION push_on_group_message();
CREATE TRIGGER messages_guard_update BEFORE UPDATE ON public.messages FOR EACH ROW EXECUTE FUNCTION messages_guard_update();
CREATE TRIGGER messages_push AFTER INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION push_on_message();
CREATE TRIGGER notifications_push AFTER INSERT ON public.notifications FOR EACH ROW EXECUTE FUNCTION push_on_notification();
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
CREATE TRIGGER profiles_protect BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION protect_profile();
CREATE TRIGGER projects_lock_created_by BEFORE UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION projects_lock_created_by();
CREATE TRIGGER projects_position_default BEFORE INSERT ON public.projects FOR EACH ROW EXECUTE FUNCTION projects_position_default();
CREATE TRIGGER projects_seed_statuses AFTER INSERT ON public.projects FOR EACH ROW EXECUTE FUNCTION projects_seed_statuses();
CREATE TRIGGER report_period_moved AFTER UPDATE OF start_date ON public.report_periods FOR EACH ROW EXECUTE FUNCTION report_period_moved();
CREATE TRIGGER sessions_retract AFTER DELETE ON public.attendance_sessions FOR EACH ROW EXECUTE FUNCTION retract_absent_notifs();
CREATE TRIGGER subtasks_sync AFTER INSERT OR DELETE OR UPDATE ON public.task_subtasks FOR EACH ROW EXECUTE FUNCTION subtasks_sync();
CREATE TRIGGER tasks_a_status_sync BEFORE INSERT OR UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION tasks_status_sync();
CREATE TRIGGER tasks_audit AFTER INSERT OR UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION tasks_audit();
CREATE TRIGGER tasks_guard_archive BEFORE UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION tasks_guard_archive();
CREATE TRIGGER tasks_mentions_notify AFTER INSERT OR UPDATE OF mentions ON public.tasks FOR EACH ROW EXECUTE FUNCTION notify_task_mentions();
CREATE TRIGGER tasks_touch BEFORE INSERT OR UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION tasks_touch();
CREATE TRIGGER weekly_touch BEFORE UPDATE ON public.weekly_updates FOR EACH ROW EXECUTE FUNCTION weekly_touch();

-- ---------------------------------------------------------------------
-- 6) Row Level Security
-- ---------------------------------------------------------------------
alter table attendance enable row level security;
alter table attendance_sessions enable row level security;
alter table attendance_takers enable row level security;
alter table chat_group_members enable row level security;
alter table chat_groups enable row level security;
alter table group_messages enable row level security;
alter table messages enable row level security;
alter table notifications enable row level security;
alter table points_awards enable row level security;
alter table profiles enable row level security;
alter table projects enable row level security;
alter table push_subscriptions enable row level security;
alter table report_periods enable row level security;
alter table standup_settings enable row level security;
alter table task_activity enable row level security;
alter table task_assignees enable row level security;
alter table task_comments enable row level security;
alter table task_delete_requests enable row level security;
alter table task_files enable row level security;
alter table task_links enable row level security;
alter table task_statuses enable row level security;
alter table task_subtasks enable row level security;
alter table tasks enable row level security;
alter table weekly_updates enable row level security;
create policy "activity read" on public.task_activity for select to authenticated using (can_see_task(task_id));
create policy "assignees delete" on public.task_assignees for delete to authenticated using (can_work_task(task_id));
create policy "assignees insert" on public.task_assignees for insert to authenticated with check (can_work_task(task_id));
create policy "assignees read" on public.task_assignees for select to authenticated using (can_see_task(task_id));
create policy "attendance read" on public.attendance for select to authenticated using (true);
create policy "avatars delete" on storage.objects for delete to authenticated using (((bucket_id = 'avatars'::text) AND can_edit_profile(((storage.foldername(name))[1])::uuid)));
create policy "avatars update" on storage.objects for update to authenticated using (((bucket_id = 'avatars'::text) AND can_edit_profile(((storage.foldername(name))[1])::uuid)));
create policy "avatars upload" on storage.objects for insert to authenticated with check (((bucket_id = 'avatars'::text) AND can_edit_profile(((storage.foldername(name))[1])::uuid)));
create policy "awards admin add" on public.points_awards for insert to authenticated with check ((is_admin() AND (given_by = auth.uid())));
create policy "awards admin delete" on public.points_awards for delete to authenticated using (is_admin());
create policy "awards read" on public.points_awards for select to authenticated using (true);
create policy "comments delete" on public.task_comments for delete to authenticated using (((user_id = auth.uid()) OR is_admin()));
create policy "comments insert" on public.task_comments for insert to authenticated with check (((user_id = auth.uid()) AND can_engage_task(task_id)));
create policy "comments read" on public.task_comments for select to authenticated using (can_see_task(task_id));
create policy "delreq read" on public.task_delete_requests for select to authenticated using (can_see_task(task_id));
create policy "files delete" on public.task_files for delete to authenticated using (((uploaded_by = auth.uid()) OR is_admin()));
create policy "files insert" on public.task_files for insert to authenticated with check (((uploaded_by = auth.uid()) AND can_engage_task(task_id)));
create policy "files read" on public.task_files for select to authenticated using (can_see_task(task_id));
create policy "group members read" on public.chat_group_members for select to authenticated using (is_group_member(group_id));
create policy "group messages read" on public.group_messages for select to authenticated using (is_group_member(group_id));
create policy "group messages send" on public.group_messages for insert to authenticated with check (((sender_id = auth.uid()) AND (deleted_at IS NULL) AND is_group_member(group_id)));
create policy "groups read" on public.chat_groups for select to authenticated using (is_group_member(id));
create policy "links delete" on public.task_links for delete to authenticated using ((can_work_task(task_id) OR can_work_task(other_id)));
create policy "links insert" on public.task_links for insert to authenticated with check ((can_work_task(task_id) AND can_see_task(other_id)));
create policy "links read" on public.task_links for select to authenticated using ((can_see_task(task_id) OR can_see_task(other_id)));
create policy "messages mark read" on public.messages for update to authenticated using ((recipient_id = ( SELECT auth.uid() AS uid))) with check ((recipient_id = ( SELECT auth.uid() AS uid)));
create policy "messages read" on public.messages for select to authenticated using (((sender_id = ( SELECT auth.uid() AS uid)) OR (recipient_id = ( SELECT auth.uid() AS uid))));
create policy "messages send" on public.messages for insert to authenticated with check (((sender_id = ( SELECT auth.uid() AS uid)) AND (read_at IS NULL) AND (EXISTS ( SELECT 1
   FROM profiles p
  WHERE ((p.id = messages.recipient_id) AND p.active)))));
create policy "notifications delete" on public.notifications for delete to authenticated using ((user_id = auth.uid()));
create policy "notifications read" on public.notifications for select to authenticated using ((user_id = auth.uid()));
create policy "notifications update" on public.notifications for update to authenticated using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
create policy "profiles read" on public.profiles for select to authenticated using (true);
create policy "profiles update" on public.profiles for update to authenticated using (can_edit_profile(id)) with check (can_edit_profile(id));
create policy "projects delete" on public.projects for delete to authenticated using (((created_by = auth.uid()) OR is_admin() OR is_ancestor(auth.uid(), created_by)));
create policy "projects insert" on public.projects for insert to authenticated with check ((is_manager() AND (created_by = auth.uid())));
create policy "projects read" on public.projects for select to authenticated using (true);
create policy "projects update" on public.projects for update to authenticated using (((created_by = auth.uid()) OR (lead_id = auth.uid()) OR is_admin() OR is_ancestor(auth.uid(), created_by))) with check (true);
create policy "push own add" on public.push_subscriptions for insert to authenticated with check ((user_id = auth.uid()));
create policy "push own delete" on public.push_subscriptions for delete to authenticated using ((user_id = auth.uid()));
create policy "push own read" on public.push_subscriptions for select to authenticated using ((user_id = auth.uid()));
create policy "push own update" on public.push_subscriptions for update to authenticated using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
create policy "sessions read" on public.attendance_sessions for select to authenticated using (true);
create policy "sessions taker delete" on public.attendance_sessions for delete to authenticated using (is_attendance_taker());
create policy "standup admin" on public.standup_settings for update to authenticated using (is_admin()) with check (is_admin());
create policy "standup read" on public.standup_settings for select to authenticated using (true);
create policy "statuses managers add" on public.task_statuses for insert to authenticated with check (is_manager());
create policy "statuses managers edit" on public.task_statuses for update to authenticated using (is_manager()) with check (is_manager());
create policy "statuses read" on public.task_statuses for select to authenticated using (true);
create policy "subtasks delete" on public.task_subtasks for delete to authenticated using (can_work_task(task_id));
create policy "subtasks insert" on public.task_subtasks for insert to authenticated with check (can_work_task(task_id));
create policy "subtasks read" on public.task_subtasks for select to authenticated using (can_see_task(task_id));
create policy "subtasks update" on public.task_subtasks for update to authenticated using (can_work_task(task_id)) with check (can_work_task(task_id));
create policy "takers admin add" on public.attendance_takers for insert to authenticated with check (is_admin());
create policy "takers admin remove" on public.attendance_takers for delete to authenticated using (is_admin());
create policy "takers read" on public.attendance_takers for select to authenticated using (true);
create policy "task files delete" on storage.objects for delete to authenticated using (((bucket_id = 'task-files'::text) AND ((owner = auth.uid()) OR is_admin())));
create policy "task files read" on storage.objects for select to authenticated using (((bucket_id = 'task-files'::text) AND can_see_task(((storage.foldername(name))[1])::uuid)));
create policy "task files upload" on storage.objects for insert to authenticated with check (((bucket_id = 'task-files'::text) AND can_engage_task(((storage.foldername(name))[1])::uuid)));
create policy "tasks delete" on public.tasks for delete to authenticated using (((created_by = auth.uid()) OR is_admin() OR is_ancestor(auth.uid(), created_by)));
create policy "tasks insert" on public.tasks for insert to authenticated with check ((created_by = auth.uid()));
create policy "tasks read" on public.tasks for select to authenticated using (((created_by = auth.uid()) OR is_ancestor(auth.uid(), created_by) OR can_see_task(id)));
create policy "tasks update" on public.tasks for update to authenticated using (can_work_task(id)) with check (can_work_task(id));
create policy "weekly own add" on public.weekly_updates for insert to authenticated with check ((user_id = auth.uid()));
create policy "weekly own delete" on public.weekly_updates for delete to authenticated using (((user_id = auth.uid()) OR is_admin()));
create policy "weekly own edit" on public.weekly_updates for update to authenticated using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
create policy "weekly read" on public.weekly_updates for select to authenticated using (true);
create policy rp_del on public.report_periods for delete to authenticated using (is_admin());
create policy rp_ins on public.report_periods for insert to authenticated with check (is_admin());
create policy rp_read on public.report_periods for select to authenticated using (true);
create policy rp_upd on public.report_periods for update to authenticated using (is_admin()) with check (is_admin());
-- ---------------------------------------------------------------------
-- 7) Who may call which function (same as the live project)
-- ---------------------------------------------------------------------
revoke all on function public.push_on_message() from public, anon, authenticated;
grant execute on function public.push_on_message() to public;
grant execute on function public.push_on_message() to anon, authenticated, service_role;
revoke all on function public.push_on_group_message() from public, anon, authenticated;
grant execute on function public.push_on_group_message() to public;
grant execute on function public.push_on_group_message() to anon, authenticated, service_role;
revoke all on function public.notify_task_mentions() from public, anon, authenticated;
grant execute on function public.notify_task_mentions() to public;
grant execute on function public.notify_task_mentions() to anon, authenticated, service_role;
revoke all on function public.projects_position_default() from public, anon, authenticated;
grant execute on function public.projects_position_default() to public;
grant execute on function public.projects_position_default() to anon, authenticated, service_role;
revoke all on function public.tasks_status_sync() from public, anon, authenticated;
grant execute on function public.tasks_status_sync() to public;
grant execute on function public.tasks_status_sync() to anon, authenticated, service_role;
revoke all on function public.push_on_notification() from public, anon, authenticated;
grant execute on function public.push_on_notification() to public;
grant execute on function public.push_on_notification() to anon, authenticated, service_role;
revoke all on function public.add_group_members(uuid,uuid[]) from public, anon, authenticated;
grant execute on function public.add_group_members(uuid,uuid[]) to authenticated, service_role;
revoke all on function public.archive_task(uuid,text,text) from public, anon, authenticated;
grant execute on function public.archive_task(uuid,text,text) to authenticated, service_role;
revoke all on function public.can_delete_task(uuid) from public, anon, authenticated;
grant execute on function public.can_delete_task(uuid) to authenticated, service_role;
revoke all on function public.can_work_task(uuid) from public, anon, authenticated;
grant execute on function public.can_work_task(uuid) to authenticated, service_role;
revoke all on function public.decide_delete_request(uuid,boolean) from public, anon, authenticated;
grant execute on function public.decide_delete_request(uuid,boolean) to authenticated, service_role;
revoke all on function public.is_ancestor(uuid,uuid) from public, anon, authenticated;
grant execute on function public.is_ancestor(uuid,uuid) to authenticated, service_role;
revoke all on function public.points_cycle_start(date) from public, anon, authenticated;
grant execute on function public.points_cycle_start(date) to public;
grant execute on function public.points_cycle_start(date) to anon, authenticated, service_role;
revoke all on function public.cancel_delete_request(uuid) from public, anon, authenticated;
grant execute on function public.cancel_delete_request(uuid) to authenticated, service_role;
revoke all on function public.create_chat_group(text,uuid[],text) from public, anon, authenticated;
grant execute on function public.create_chat_group(text,uuid[],text) to authenticated, service_role;
revoke all on function public.delete_task_status(uuid,uuid) from public, anon, authenticated;
grant execute on function public.delete_task_status(uuid,uuid) to authenticated, service_role;
revoke all on function public.linked_tasks_brief(uuid[]) from public, anon, authenticated;
grant execute on function public.linked_tasks_brief(uuid[]) to authenticated, service_role;
revoke all on function public.set_group_owner(uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function public.set_group_owner(uuid,uuid,boolean) to authenticated, service_role;
revoke all on function public.weekly_task_digest_v2(date,date) from public, anon, authenticated;
grant execute on function public.weekly_task_digest_v2(date,date) to authenticated, service_role;
revoke all on function public.projects_lock_created_by() from public, anon, authenticated;
grant execute on function public.projects_lock_created_by() to public;
grant execute on function public.projects_lock_created_by() to anon, authenticated, service_role;
revoke all on function public.points_summary(date) from public, anon, authenticated;
grant execute on function public.points_summary(date) to public;
grant execute on function public.points_summary(date) to anon, authenticated, service_role;
revoke all on function public.retract_absent_notifs() from public, anon, authenticated;
grant execute on function public.retract_absent_notifs() to public;
grant execute on function public.retract_absent_notifs() to anon, authenticated, service_role;
revoke all on function public.clear_conversation(uuid) from public, anon, authenticated;
grant execute on function public.clear_conversation(uuid) to authenticated, service_role;
revoke all on function public.delete_chat_group(uuid) from public, anon, authenticated;
grant execute on function public.delete_chat_group(uuid) to authenticated, service_role;
revoke all on function public.delete_messages(uuid[],boolean) from public, anon, authenticated;
grant execute on function public.delete_messages(uuid[],boolean) to authenticated, service_role;
revoke all on function public.mark_group_read(uuid,boolean) from public, anon, authenticated;
grant execute on function public.mark_group_read(uuid,boolean) to authenticated, service_role;
revoke all on function public.update_chat_group(uuid,text,text) from public, anon, authenticated;
grant execute on function public.update_chat_group(uuid,text,text) to authenticated, service_role;
revoke all on function public._set_archived(uuid,text) from public, anon, authenticated;
grant execute on function public._set_archived(uuid,text) to service_role;
revoke all on function public.files_audit() from public, anon, authenticated;
grant execute on function public.files_audit() to service_role;
revoke all on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.handle_new_user() to service_role;
revoke all on function public.notify_due_soon() from public, anon, authenticated;
grant execute on function public.notify_due_soon() to service_role;
revoke all on function public.notify(uuid,uuid,text,jsonb,text) from public, anon, authenticated;
grant execute on function public.notify(uuid,uuid,text,jsonb,text) to service_role;
revoke all on function public.protect_profile() from public, anon, authenticated;
grant execute on function public.protect_profile() to service_role;
revoke all on function public.send_push(uuid,text,text,text,text) from public, anon, authenticated;
grant execute on function public.send_push(uuid,text,text,text,text) to service_role;
revoke all on function public.tasks_audit() from public, anon, authenticated;
grant execute on function public.tasks_audit() to service_role;
revoke all on function public.can_engage_task(uuid) from public, anon, authenticated;
grant execute on function public.can_engage_task(uuid) to authenticated, service_role;
revoke all on function public.can_see_task(uuid) from public, anon, authenticated;
grant execute on function public.can_see_task(uuid) to authenticated, service_role;
revoke all on function public.is_admin() from public, anon, authenticated;
grant execute on function public.is_admin() to authenticated, service_role;
revoke all on function public.is_attendance_taker(uuid) from public, anon, authenticated;
grant execute on function public.is_attendance_taker(uuid) to authenticated, service_role;
revoke all on function public.is_manager() from public, anon, authenticated;
grant execute on function public.is_manager() to authenticated, service_role;
revoke all on function public.remove_group_member(uuid,uuid) from public, anon, authenticated;
grant execute on function public.remove_group_member(uuid,uuid) to authenticated, service_role;
revoke all on function public.restore_task(uuid) from public, anon, authenticated;
grant execute on function public.restore_task(uuid) to authenticated, service_role;
revoke all on function public.save_attendance(date,jsonb) from public, anon, authenticated;
grant execute on function public.save_attendance(date,jsonb) to authenticated, service_role;
revoke all on function public.team_scores(integer) from public, anon, authenticated;
grant execute on function public.team_scores(integer) to authenticated, service_role;
revoke all on function public.seed_project_statuses(uuid) from public, anon, authenticated;
grant execute on function public.seed_project_statuses(uuid) to public;
grant execute on function public.seed_project_statuses(uuid) to anon, authenticated, service_role;
revoke all on function public.tasks_guard_archive() from public, anon, authenticated;
grant execute on function public.tasks_guard_archive() to public;
grant execute on function public.tasks_guard_archive() to anon, authenticated, service_role;
revoke all on function public.notify_absent() from public, anon, authenticated;
grant execute on function public.notify_absent() to public;
grant execute on function public.notify_absent() to anon, authenticated, service_role;
revoke all on function public.projects_seed_statuses() from public, anon, authenticated;
grant execute on function public.projects_seed_statuses() to public;
grant execute on function public.projects_seed_statuses() to anon, authenticated, service_role;
revoke all on function public.report_period_moved() from public, anon, authenticated;
grant execute on function public.report_period_moved() to public;
grant execute on function public.report_period_moved() to anon, authenticated, service_role;
revoke all on function public.notify_thanks() from public, anon, authenticated;
grant execute on function public.notify_thanks() to public;
grant execute on function public.notify_thanks() to anon, authenticated, service_role;
revoke all on function public.tasks_touch() from public, anon, authenticated;
grant execute on function public.tasks_touch() to public;
grant execute on function public.tasks_touch() to anon, authenticated, service_role;
revoke all on function public.weekly_touch() from public, anon, authenticated;
grant execute on function public.weekly_touch() to public;
grant execute on function public.weekly_touch() to anon, authenticated, service_role;
revoke all on function public.delete_group_message(uuid) from public, anon, authenticated;
grant execute on function public.delete_group_message(uuid) to authenticated, service_role;
revoke all on function public.is_group_owner(uuid,uuid) from public, anon, authenticated;
grant execute on function public.is_group_owner(uuid,uuid) to authenticated, service_role;
revoke all on function public.assignees_audit() from public, anon, authenticated;
grant execute on function public.assignees_audit() to service_role;
revoke all on function public.comments_notify() from public, anon, authenticated;
grant execute on function public.comments_notify() to service_role;
revoke all on function public.log_activity(uuid,text,jsonb) from public, anon, authenticated;
grant execute on function public.log_activity(uuid,text,jsonb) to service_role;
revoke all on function public.push_config() from public, anon, authenticated;
grant execute on function public.push_config() to service_role;
revoke all on function public.subtasks_sync() from public, anon, authenticated;
grant execute on function public.subtasks_sync() to service_role;
revoke all on function public.can_edit_profile(uuid) from public, anon, authenticated;
grant execute on function public.can_edit_profile(uuid) to authenticated, service_role;
revoke all on function public.is_group_member(uuid,uuid) from public, anon, authenticated;
grant execute on function public.is_group_member(uuid,uuid) to authenticated, service_role;
revoke all on function public.reorder_projects(uuid[]) from public, anon, authenticated;
grant execute on function public.reorder_projects(uuid[]) to authenticated, service_role;
revoke all on function public.weekly_task_digest(date,date) from public, anon, authenticated;
grant execute on function public.weekly_task_digest(date,date) to authenticated, service_role;
revoke all on function public.messages_guard_update() from public, anon, authenticated;
grant execute on function public.messages_guard_update() to public;
grant execute on function public.messages_guard_update() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- 8) Realtime, storage buckets, scheduled job, default settings row
-- ---------------------------------------------------------------------
alter publication supabase_realtime add table
  public.profiles, public.tasks, public.task_assignees, public.projects, public.task_comments, public.task_subtasks,
  public.task_activity, public.notifications, public.messages, public.standup_settings, public.attendance_takers,
  public.attendance_sessions, public.points_awards, public.task_statuses, public.chat_groups, public.chat_group_members,
  public.group_messages, public.weekly_updates, public.report_periods, public.task_links, public.task_delete_requests;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars',    'avatars',    true,  2097152,  array['image/jpeg', 'image/png', 'image/webp']),
  ('task-files', 'task-files', false, 52428800, null)
on conflict (id) do nothing;

-- every day 05:00 UTC (07:00 Cairo): notify assignees of tasks due tomorrow
select cron.schedule('due-soon-notifications', '0 5 * * *', $$ select public.notify_due_soon(); $$);

insert into public.standup_settings (id) values (1) on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 9) Push notification settings (server-only).
--    Replace the placeholders BEFORE running, or update them later with:
--      update private.app_config set value = '...' where key = '...';
--    Generate a VAPID key pair with:  npx web-push generate-vapid-keys
--    Put the PUBLIC key in js/config.js (VAPID_PUBLIC) too.
-- ---------------------------------------------------------------------
insert into private.app_config (key, value) values
  ('project_url',   'https://YOUR-PROJECT-REF.supabase.co'),
  ('push_secret',   encode(extensions.gen_random_bytes(24), 'hex')),
  ('vapid_public',  'YOUR_VAPID_PUBLIC_KEY'),
  ('vapid_private', 'YOUR_VAPID_PRIVATE_KEY'),
  ('vapid_subject', 'mailto:you@example.com')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- 10) v24 — images in chat (up to 1.5 MB, private bucket chat-files)
-- ---------------------------------------------------------------------
alter table public.messages       add column if not exists attachment_path text, add column if not exists attachment_meta jsonb;
alter table public.group_messages add column if not exists attachment_path text, add column if not exists attachment_meta jsonb;

-- a message is text, an image, or both; a message deleted for everyone keeps neither
alter table public.messages drop constraint messages_body_check;
alter table public.messages add constraint messages_body_check check (
  (deleted_at is null and char_length(body) <= 4000 and (char_length(btrim(body)) >= 1 or attachment_path is not null))
  or (deleted_at is not null and body = '' and attachment_path is null));
alter table public.group_messages drop constraint group_messages_check;
alter table public.group_messages add constraint group_messages_check check (
  (deleted_at is null and char_length(body) <= 4000 and (char_length(btrim(body)) >= 1 or attachment_path is not null))
  or (deleted_at is not null and body = '' and attachment_path is null));

-- senders may only attach files from their own folder
alter policy "messages send" on public.messages with check (
  sender_id = (select auth.uid()) and read_at is null
  and exists (select 1 from public.profiles p where p.id = messages.recipient_id and p.active)
  and (attachment_path is null or split_part(attachment_path, '/', 1) = (select auth.uid())::text));
alter policy "group messages send" on public.group_messages with check (
  sender_id = auth.uid() and deleted_at is null and public.is_group_member(group_id)
  and (attachment_path is null or split_part(attachment_path, '/', 1) = auth.uid()::text));

-- recipients can't change the attachment either
create or replace function public.messages_guard_update()
returns trigger language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null and coalesce(current_setting('app.msg_rpc', true), '') <> '1' then
    new.id := old.id; new.sender_id := old.sender_id; new.recipient_id := old.recipient_id;
    new.body := old.body; new.created_at := old.created_at;
    new.deleted_for_sender := old.deleted_for_sender; new.deleted_for_recipient := old.deleted_for_recipient;
    new.deleted_at := old.deleted_at;
    new.attachment_path := old.attachment_path; new.attachment_meta := old.attachment_meta;
  end if;
  return new;
end $$;

-- "delete for everyone" also drops the image
create or replace function public.delete_messages(p_ids uuid[], p_for_everyone boolean default false)
returns integer language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); n integer := 0; k integer;
begin
  if uid is null then raise exception 'not authenticated'; end if;
  perform set_config('app.msg_rpc', '1', true);
  if p_for_everyone then
    update messages set body = '', deleted_at = now(), attachment_path = null, attachment_meta = null
     where id = any(p_ids) and sender_id = uid and deleted_at is null;
    get diagnostics n = row_count;
  else
    update messages set deleted_for_sender = true where id = any(p_ids) and sender_id = uid;
    get diagnostics k = row_count; n := n + k;
    update messages set deleted_for_recipient = true where id = any(p_ids) and recipient_id = uid;
    get diagnostics k = row_count; n := n + k;
  end if;
  perform set_config('app.msg_rpc', '', true);
  return n;
end $$;
create or replace function public.delete_group_message(p_id uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update group_messages set body = '', deleted_at = now(), attachment_path = null, attachment_meta = null
   where id = p_id and sender_id = auth.uid() and deleted_at is null;
  get diagnostics n = row_count; return n;
end $$;

-- push text for image messages
create or replace function public.push_on_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare who text; txt text := case when btrim(new.body) = '' then '📷 صورة' else new.body end;
begin
  select full_name into who from profiles where id = new.sender_id;
  perform public.send_push(new.recipient_id, coalesce(who, 'رسالة جديدة'),
    case when char_length(txt) > 140 then left(txt, 140) || '…' else txt end,
    '/#/chat?with=' || new.sender_id, 'chat-' || new.sender_id);
  return new;
end $$;
create or replace function public.push_on_group_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare g text; who text; r record; txt text := case when btrim(new.body) = '' then '📷 صورة' else new.body end;
begin
  select name into g from chat_groups where id = new.group_id;
  select full_name into who from profiles where id = new.sender_id;
  for r in select user_id from chat_group_members where group_id = new.group_id and user_id <> new.sender_id loop
    perform public.send_push(r.user_id, coalesce(g, 'Group'),
      coalesce(who, '') || ': ' || case when char_length(txt) > 120 then left(txt, 120) || '…' else txt end,
      '/#/chat?group=' || new.group_id, 'group-' || new.group_id);
  end loop;
  return new;
end $$;

-- storage: chat-files/<sender id>/<file>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-files', 'chat-files', false, 1572864, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types, public = false;

create or replace function public.can_read_chat_file(p_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    split_part(p_name, '/', 1) = auth.uid()::text
    or exists (select 1 from public.messages m where m.attachment_path = p_name and auth.uid() in (m.sender_id, m.recipient_id))
    or exists (select 1 from public.group_messages g where g.attachment_path = p_name and public.is_group_member(g.group_id)));
$$;
revoke all on function public.can_read_chat_file(text) from public, anon;
grant execute on function public.can_read_chat_file(text) to authenticated;

create policy "chat files upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "chat files read" on storage.objects for select to authenticated
  using (bucket_id = 'chat-files' and public.can_read_chat_file(name));
create policy "chat files delete" on storage.objects for delete to authenticated
  using (bucket_id = 'chat-files' and owner = auth.uid());

-- ---------------------------------------------------------------------
-- 11) v25 — voice messages + editing unread messages
-- ---------------------------------------------------------------------
alter table public.messages       add column if not exists edited_at timestamptz;
alter table public.group_messages add column if not exists edited_at timestamptz;

update storage.buckets set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif',
  'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/aac', 'audio/x-m4a', 'audio/wav']
 where id = 'chat-files';

create or replace function public.messages_guard_update()
returns trigger language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null and coalesce(current_setting('app.msg_rpc', true), '') <> '1' then
    new.id := old.id; new.sender_id := old.sender_id; new.recipient_id := old.recipient_id;
    new.body := old.body; new.created_at := old.created_at;
    new.deleted_for_sender := old.deleted_for_sender; new.deleted_for_recipient := old.deleted_for_recipient;
    new.deleted_at := old.deleted_at;
    new.attachment_path := old.attachment_path; new.attachment_meta := old.attachment_meta;
    new.edited_at := old.edited_at;
  end if;
  return new;
end $$;

-- edit my direct message, only while the other person hasn't read it
create or replace function public.edit_message(p_id uuid, p_body text)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare m public.messages; b text := btrim(coalesce(p_body, '')); t timestamptz := now();
begin
  select * into m from public.messages where id = p_id;
  if not found or m.sender_id is distinct from auth.uid() or m.deleted_at is not null then raise exception 'not allowed'; end if;
  if m.read_at is not null then raise exception 'already_read' using hint = 'الرسالة اتقرت خلاص، مينفعش تتعدل'; end if;
  if char_length(b) > 4000 or (b = '' and m.attachment_path is null) then raise exception 'invalid body'; end if;
  perform set_config('app.msg_rpc', '1', true);
  update public.messages set body = b, edited_at = t where id = p_id;
  perform set_config('app.msg_rpc', '', true);
  return t;
end $$;
revoke all on function public.edit_message(uuid, text) from public, anon;
grant execute on function public.edit_message(uuid, text) to authenticated;

-- edit my group message, only while no other member has read it
create or replace function public.edit_group_message(p_id uuid, p_body text)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare m public.group_messages; b text := btrim(coalesce(p_body, '')); t timestamptz := now();
begin
  select * into m from public.group_messages where id = p_id;
  if not found or m.sender_id is distinct from auth.uid() or m.deleted_at is not null then raise exception 'not allowed'; end if;
  if exists (select 1 from public.chat_group_members cm where cm.group_id = m.group_id and cm.user_id <> m.sender_id and cm.last_read_at >= m.created_at) then
    raise exception 'already_read' using hint = 'حد في المجموعة قرا الرسالة، مينفعش تتعدل';
  end if;
  if char_length(b) > 4000 or (b = '' and m.attachment_path is null) then raise exception 'invalid body'; end if;
  update public.group_messages set body = b, edited_at = t where id = p_id;
  return t;
end $$;
revoke all on function public.edit_group_message(uuid, text) from public, anon;
grant execute on function public.edit_group_message(uuid, text) to authenticated;

-- push text for voice notes
create or replace function public.push_on_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare who text; txt text := case when btrim(new.body) <> '' then new.body
                                   when new.attachment_meta->>'kind' = 'audio' then '🎤 رسالة صوتية' else '📷 صورة' end;
begin
  select full_name into who from profiles where id = new.sender_id;
  perform public.send_push(new.recipient_id, coalesce(who, 'رسالة جديدة'),
    case when char_length(txt) > 140 then left(txt, 140) || '…' else txt end,
    '/#/chat?with=' || new.sender_id, 'chat-' || new.sender_id);
  return new;
end $$;
create or replace function public.push_on_group_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare g text; who text; r record; txt text := case when btrim(new.body) <> '' then new.body
                                   when new.attachment_meta->>'kind' = 'audio' then '🎤 رسالة صوتية' else '📷 صورة' end;
begin
  select name into g from chat_groups where id = new.group_id;
  select full_name into who from profiles where id = new.sender_id;
  for r in select user_id from chat_group_members where group_id = new.group_id and user_id <> new.sender_id loop
    perform public.send_push(r.user_id, coalesce(g, 'Group'),
      coalesce(who, '') || ': ' || case when char_length(txt) > 120 then left(txt, 120) || '…' else txt end,
      '/#/chat?group=' || new.group_id, 'group-' || new.group_id);
  end loop;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 12) v26 — group photo
-- ---------------------------------------------------------------------
alter table public.chat_groups add column if not exists avatar_url text;

create or replace function public.set_group_avatar(p_group uuid, p_url text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_group_owner(p_group) then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.chat_groups set avatar_url = nullif(btrim(coalesce(p_url, '')), '') where id = p_group;
end $$;
revoke all on function public.set_group_avatar(uuid, text) from public, anon;
grant execute on function public.set_group_avatar(uuid, text) to authenticated;

-- folder name = group id (a uuid, so the existing avatar policies keep working)
create or replace function public.can_edit_group_photo(p_folder text)
returns boolean language sql stable security definer set search_path = public as $$
  select p_folder ~ '^[0-9a-f-]{36}$' and public.is_group_owner(p_folder::uuid);
$$;
revoke all on function public.can_edit_group_photo(text) from public, anon;
grant execute on function public.can_edit_group_photo(text) to authenticated;

create policy "group photo upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and public.can_edit_group_photo((storage.foldername(name))[1]));
create policy "group photo update" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and public.can_edit_group_photo((storage.foldername(name))[1]));
create policy "group photo delete" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and public.can_edit_group_photo((storage.foldername(name))[1]));

-- =====================================================================
-- 13) v27 — group events, admin claim, read-only after leaving
-- =====================================================================
-- v27: group event lines (left / removed / added / admin changes), any member can take over an admin-less group,
--      and people who leave keep the group read-only (history up to the moment they left).
alter table public.chat_group_members add column if not exists left_at timestamptz;

-- active member (can write) vs. anyone who was ever in it (can read what was sent while they were in)
create or replace function public.is_group_member(p_group uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from chat_group_members where group_id = p_group and user_id = p_user and left_at is null);
$$;
create or replace function public.is_group_owner(p_group uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from chat_group_members where group_id = p_group and user_id = p_user and role = 'owner' and left_at is null);
$$;
create or replace function public.can_read_group(p_group uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from chat_group_members where group_id = p_group and user_id = auth.uid());
$$;
create or replace function public.can_read_group_msg(p_group uuid, p_at timestamptz)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from chat_group_members where group_id = p_group and user_id = auth.uid() and (left_at is null or p_at <= left_at));
$$;
revoke all on function public.can_read_group(uuid) from public, anon;
revoke all on function public.can_read_group_msg(uuid, timestamptz) from public, anon;
grant execute on function public.can_read_group(uuid) to authenticated;
grant execute on function public.can_read_group_msg(uuid, timestamptz) to authenticated;
alter policy "groups read" on public.chat_groups using (public.can_read_group(id));
alter policy "group members read" on public.chat_group_members using (public.can_read_group(group_id));
alter policy "group messages read" on public.group_messages using (public.can_read_group_msg(group_id, created_at));

create or replace function public.can_read_chat_file(p_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    split_part(p_name, '/', 1) = auth.uid()::text
    or exists (select 1 from public.messages m where m.attachment_path = p_name and auth.uid() in (m.sender_id, m.recipient_id))
    or exists (select 1 from public.group_messages g where g.attachment_path = p_name and public.can_read_group_msg(g.group_id, g.created_at)));
$$;

-- someone who left can take the group off their list for good
create or replace function public.forget_group(p_group uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from chat_group_members where group_id = p_group and user_id = auth.uid() and left_at is not null;
  if not found then raise exception 'not allowed'; end if;
end $$;
revoke all on function public.forget_group(uuid) from public, anon;
grant execute on function public.forget_group(uuid) to authenticated;
alter table public.group_messages add column if not exists kind text not null default 'text';
alter table public.group_messages add column if not exists event jsonb;
alter table public.group_messages drop constraint if exists group_messages_kind_check;
alter table public.group_messages add constraint group_messages_kind_check check (kind in ('text', 'system'));
alter table public.group_messages drop constraint group_messages_check;
alter table public.group_messages add constraint group_messages_check check (
  kind = 'system'
  or (deleted_at is null and char_length(body) <= 4000 and (char_length(btrim(body)) >= 1 or attachment_path is not null))
  or (deleted_at is not null and body = '' and attachment_path is null));
-- members can only send normal messages
alter policy "group messages send" on public.group_messages with check (
  sender_id = auth.uid() and deleted_at is null and kind = 'text' and event is null and public.is_group_member(group_id)
  and (attachment_path is null or split_part(attachment_path, '/', 1) = auth.uid()::text));

create or replace function public._group_event(p_group uuid, p_actor uuid, p_event jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.group_messages (group_id, sender_id, body, kind, event) values (p_group, p_actor, '', 'system', p_event);
$$;
revoke all on function public._group_event(uuid, uuid, jsonb) from public, anon, authenticated;

-- leaving / removing: the row stays (left_at) so the history stays readable; no automatic hand-over; an event line is posted
create or replace function public.remove_group_member(p_group uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); was_owner boolean;
begin
  if p_user <> uid and not public.is_group_owner(p_group) then raise exception 'not allowed' using errcode = '42501'; end if;
  select role = 'owner' into was_owner from chat_group_members where group_id = p_group and user_id = p_user and left_at is null;
  if not found then return; end if;
  -- the event goes in first so the person who leaves still sees it as the last line
  if exists (select 1 from chat_group_members where group_id = p_group and user_id <> p_user and left_at is null) then
    perform public._group_event(p_group, p_user, jsonb_build_object(
      'type', case when p_user = uid then 'left' else 'removed' end, 'by', uid, 'was_owner', was_owner,
      'no_owner', not exists (select 1 from chat_group_members where group_id = p_group and role = 'owner' and left_at is null and user_id <> p_user)));
  end if;
  update chat_group_members set left_at = now(), role = 'member' where group_id = p_group and user_id = p_user;
  -- nobody active left: the group is closed (rows kept so former members can still read it)
end $$;

create or replace function public.add_group_members(p_group uuid, p_members uuid[])
returns integer language plpgsql security definer set search_path = public as $$
declare added uuid[];
begin
  if not public.is_group_owner(p_group) then raise exception 'not allowed' using errcode = '42501'; end if;
  with ins as (
    insert into chat_group_members (group_id, user_id)
    select p_group, m from unnest(p_members) m where exists (select 1 from profiles p where p.id = m and p.active)
    on conflict (group_id, user_id) do update set left_at = null, role = 'member', joined_at = now(), last_read_at = now()
      where chat_group_members.left_at is not null
    returning user_id)
  select coalesce(array_agg(user_id), '{}') into added from ins;
  if cardinality(added) > 0 then
    perform public._group_event(p_group, auth.uid(), jsonb_build_object('type', 'added', 'users', to_jsonb(added)));
  end if;
  return cardinality(added);
end $$;

create or replace function public.set_group_owner(p_group uuid, p_user uuid, p_owner boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_group_owner(p_group) then raise exception 'not allowed' using errcode = '42501'; end if;
  if not p_owner and not exists (select 1 from chat_group_members where group_id = p_group and role = 'owner' and left_at is null and user_id <> p_user) then
    raise exception 'لازم يفضل مشرف واحد على الأقل';
  end if;
  update chat_group_members set role = case when p_owner then 'owner' else 'member' end where group_id = p_group and user_id = p_user and left_at is null;
  if found then
    perform public._group_event(p_group, auth.uid(), jsonb_build_object('type', case when p_owner then 'made_admin' else 'removed_admin' end, 'user', p_user));
  end if;
end $$;

-- a group with no admin: the first member who asks becomes admin
create or replace function public.claim_group_owner(p_group uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_group_member(p_group) then raise exception 'not allowed' using errcode = '42501'; end if;
  if exists (select 1 from chat_group_members where group_id = p_group and role = 'owner' and left_at is null) then
    raise exception 'has_owner' using hint = 'المجموعة ليها مشرف خلاص';
  end if;
  update chat_group_members set role = 'owner' where group_id = p_group and user_id = auth.uid();
  perform public._group_event(p_group, auth.uid(), jsonb_build_object('type', 'claimed'));
end $$;
revoke all on function public.claim_group_owner(uuid) from public, anon;
grant execute on function public.claim_group_owner(uuid) to authenticated;

-- event lines don't send phone notifications
create or replace function public.push_on_group_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare g text; who text; r record; txt text := case when btrim(new.body) <> '' then new.body
                                   when new.attachment_meta->>'kind' = 'audio' then '🎤 رسالة صوتية' else '📷 صورة' end;
begin
  if new.kind = 'system' then return new; end if;
  select name into g from chat_groups where id = new.group_id;
  select full_name into who from profiles where id = new.sender_id;
  for r in select user_id from chat_group_members where group_id = new.group_id and user_id <> new.sender_id and left_at is null loop
    perform public.send_push(r.user_id, coalesce(g, 'Group'),
      coalesce(who, '') || ': ' || case when char_length(txt) > 120 then left(txt, 120) || '…' else txt end,
      '/#/chat?group=' || new.group_id, 'group-' || new.group_id);
  end loop;
  return new;
end $$;

-- =====================================================================
-- 14) v28 — Backlog
-- =====================================================================
-- v28: Backlog — a column before "New". Backlog tasks have no assignees; moving one out of the backlog
--      assigns it (plan_backlog_task). Managers can groom the backlog.
alter table public.tasks drop constraint if exists tasks_status_check;
alter table public.tasks add constraint tasks_status_check
  check (status = any (array['backlog'::text, 'todo'::text, 'in_progress'::text, 'review'::text, 'blocked'::text, 'done'::text]));

-- backlog tasks sit outside the project's columns
create or replace function public.tasks_status_sync()
returns trigger language plpgsql security definer set search_path = public as $$
declare c_id uuid; c_kind text; c_proj uuid; f_id uuid; f_kind text;
begin
  if new.project_id is null then new.status_id := null; return new; end if;
  if new.status_id is not null then
    select id, kind, project_id into c_id, c_kind, c_proj from task_statuses where id = new.status_id;
    if c_id is null or c_proj <> new.project_id then new.status_id := null; c_id := null; c_kind := null; end if;
  end if;
  -- an explicit move to a column wins: the task takes that column's kind
  if new.status_id is not null and (tg_op = 'INSERT' or new.status_id is distinct from old.status_id) then
    new.status := c_kind;
    return new;
  end if;
  if new.status = 'backlog' then new.status_id := null; return new; end if;
  -- otherwise make sure the column matches the kind (kind changed, project changed, or no column yet)
  if new.status_id is not null and c_kind = new.status then return new; end if;
  select id into f_id from task_statuses where project_id = new.project_id and kind = new.status order by position limit 1;
  if f_id is null then
    select id, kind into f_id, f_kind from task_statuses where project_id = new.project_id order by position limit 1;
    if f_kind is not null then new.status := f_kind; end if;
  end if;
  new.status_id := f_id;
  return new;
end $$;

-- moving a task back to the backlog takes it off everyone's plate
create or replace function public.tasks_backlog_unassign()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'backlog' and old.status is distinct from 'backlog' then
    delete from task_assignees where task_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists tasks_backlog_unassign on public.tasks;
create trigger tasks_backlog_unassign after update of status on public.tasks
  for each row execute function public.tasks_backlog_unassign();

-- nobody can be assigned to a backlog task
create or replace function public.assignees_backlog_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from tasks where id = new.task_id and status = 'backlog') then
    raise exception 'backlog_unassigned' using hint = 'مهام الباك لوج مش بتتسند لحد. انقلها لـ «جديدة» الأول.';
  end if;
  return new;
end $$;
drop trigger if exists assignees_backlog_guard on public.task_assignees;
create trigger assignees_backlog_guard before insert on public.task_assignees
  for each row execute function public.assignees_backlog_guard();

-- managers (anyone with direct reports) and admins can work on any backlog task
create or replace function public.can_work_task(p_task uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin()
    or exists (select 1 from public.tasks t
               where t.id = p_task
                 and (t.created_by = auth.uid() or public.is_ancestor(auth.uid(), t.created_by)
                      or (t.status = 'backlog' and public.is_manager())))
    or exists (select 1 from public.task_assignees a
               where a.task_id = p_task
                 and (a.user_id = auth.uid() or public.is_ancestor(auth.uid(), a.user_id)));
$$;

-- take a task out of the backlog: move it to a column (or a status kind) and assign it, in one step
create or replace function public.plan_backlog_task(p_task uuid, p_assignees uuid[], p_status text default 'todo', p_status_id uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare t record; n int;
begin
  select * into t from tasks where id = p_task for update;
  if not found or not public.can_work_task(p_task) then raise exception 'not allowed' using errcode = '42501'; end if;
  if t.status <> 'backlog' then raise exception 'not_in_backlog' using hint = 'المهمة دي مش في الباك لوج.'; end if;
  if coalesce(p_status, 'todo') = 'backlog' then raise exception 'pick a column'; end if;
  select count(*) into n from profiles where id = any(p_assignees) and active;
  if n = 0 then raise exception 'pick_assignee' using hint = 'اختار موظف واحد على الأقل.'; end if;
  if p_status_id is not null then
    update tasks set status_id = p_status_id where id = p_task;
  else
    update tasks set status = coalesce(p_status, 'todo') where id = p_task;
  end if;
  insert into task_assignees (task_id, user_id, assigned_by, assigned_at)
  select p_task, p.id, auth.uid(), now() from profiles p where p.id = any(p_assignees) and p.active
  on conflict do nothing;
end $$;
revoke all on function public.plan_backlog_task(uuid, uuid[], text, uuid) from public, anon;
grant execute on function public.plan_backlog_task(uuid, uuid[], text, uuid) to authenticated;

-- =====================================================================
-- 15) v29 — Milestones and OKRs
-- =====================================================================
-- v29: Milestones and OKRs
--   OKR (objective + numeric key result + period, for one or more employees, set by their managers)
--     └─ Milestones (weighted; weights of an OKR's milestones add up to 100)
--          └─ Tasks (tasks.milestone_id)
--   Milestone progress = average progress of its tasks; OKR progress = Σ weight × milestone progress / 100.

-- ---------- OKRs ----------
create table if not exists public.okrs (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text,
  kr_label text not null default '' check (char_length(kr_label) <= 120),
  kr_unit text not null default '' check (char_length(kr_unit) <= 30),
  kr_target numeric not null default 0 check (kr_target >= 0),
  kr_current numeric not null default 0 check (kr_current >= 0),
  start_date date,
  end_date date,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);
create table if not exists public.okr_members (
  okr_id uuid not null references public.okrs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (okr_id, user_id)
);
create index if not exists okr_members_user_idx on public.okr_members(user_id);

-- ---------- Milestones ----------
create table if not exists public.milestones (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text,
  due_date date,
  okr_id uuid references public.okrs(id) on delete set null,
  weight numeric not null default 0 check (weight >= 0 and weight <= 100),
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists milestones_okr_idx on public.milestones(okr_id);
create table if not exists public.milestone_members (
  milestone_id uuid not null references public.milestones(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (milestone_id, user_id)
);
create index if not exists milestone_members_user_idx on public.milestone_members(user_id);

alter table public.tasks add column if not exists milestone_id uuid references public.milestones(id) on delete set null;
create index if not exists tasks_milestone_idx on public.tasks(milestone_id);

-- ---------- who can do what ----------
create or replace function public.is_active()
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (select 1 from profiles where id = auth.uid() and active);
$$;
revoke all on function public.is_active() from public, anon;
grant execute on function public.is_active() to authenticated;

-- see an OKR: its members, anyone above a member, whoever created it, admins
create or replace function public.can_see_okr(p_okr uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin()
    or exists (select 1 from okrs o where o.id = p_okr and o.created_by = auth.uid())
    or exists (select 1 from okr_members m where m.okr_id = p_okr and (m.user_id = auth.uid() or public.is_ancestor(auth.uid(), m.user_id)));
$$;
-- manage an OKR (edit, weights, members, delete): its creator, admins, or a manager above EVERY member
-- (so nobody manages an OKR they are on themselves)
create or replace function public.can_manage_okr(p_okr uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin()
    or exists (select 1 from okrs o where o.id = p_okr and o.created_by = auth.uid())
    or (exists (select 1 from okr_members m where m.okr_id = p_okr)
        and not exists (select 1 from okr_members m where m.okr_id = p_okr and not public.is_ancestor(auth.uid(), m.user_id)));
$$;
-- manage a milestone: its creator, admins, whoever manages its OKR, or a manager above EVERY member
create or replace function public.can_manage_milestone(p_ms uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin()
    or exists (select 1 from milestones s where s.id = p_ms and (s.created_by = auth.uid() or (s.okr_id is not null and public.can_manage_okr(s.okr_id))))
    or (exists (select 1 from milestone_members m where m.milestone_id = p_ms)
        and not exists (select 1 from milestone_members m where m.milestone_id = p_ms and not public.is_ancestor(auth.uid(), m.user_id)));
$$;
-- may this person be put on an OKR / milestone by the current user: admins anyone, managers their team, everyone themselves
create or replace function public.can_assign_to(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select p_user = auth.uid() or public.is_admin() or public.is_ancestor(auth.uid(), p_user);
$$;
revoke all on function public.can_see_okr(uuid), public.can_manage_okr(uuid), public.can_manage_milestone(uuid), public.can_assign_to(uuid) from public, anon;
grant execute on function public.can_see_okr(uuid), public.can_manage_okr(uuid), public.can_manage_milestone(uuid), public.can_assign_to(uuid) to authenticated;

alter table public.okrs enable row level security;
alter table public.okr_members enable row level security;
alter table public.milestones enable row level security;
alter table public.milestone_members enable row level security;

drop policy if exists "okrs read" on public.okrs;
-- the creator is checked directly so an insert ... returning can read the new row back
create policy "okrs read" on public.okrs for select to authenticated using (created_by = auth.uid() or public.can_see_okr(id));
drop policy if exists "okrs insert" on public.okrs;
create policy "okrs insert" on public.okrs for insert to authenticated with check (created_by = auth.uid() and (public.is_admin() or public.is_manager()));
drop policy if exists "okrs update" on public.okrs;
create policy "okrs update" on public.okrs for update to authenticated using (public.can_manage_okr(id)) with check (public.can_manage_okr(id));
drop policy if exists "okrs delete" on public.okrs;
create policy "okrs delete" on public.okrs for delete to authenticated using (public.can_manage_okr(id));

drop policy if exists "okr members read" on public.okr_members;
create policy "okr members read" on public.okr_members for select to authenticated using (public.can_see_okr(okr_id));
drop policy if exists "okr members add" on public.okr_members;
create policy "okr members add" on public.okr_members for insert to authenticated
  with check (public.can_manage_okr(okr_id) and public.can_assign_to(user_id));
drop policy if exists "okr members remove" on public.okr_members;
create policy "okr members remove" on public.okr_members for delete to authenticated using (public.can_manage_okr(okr_id));

-- milestones are visible to everyone (a task shows which milestone it belongs to)
drop policy if exists "milestones read" on public.milestones;
create policy "milestones read" on public.milestones for select to authenticated using (public.is_active());
drop policy if exists "milestones insert" on public.milestones;
create policy "milestones insert" on public.milestones for insert to authenticated with check (created_by = auth.uid() and public.is_active());
drop policy if exists "milestones update" on public.milestones;
create policy "milestones update" on public.milestones for update to authenticated using (public.can_manage_milestone(id)) with check (true);
drop policy if exists "milestones delete" on public.milestones;
create policy "milestones delete" on public.milestones for delete to authenticated using (public.can_manage_milestone(id));

drop policy if exists "milestone members read" on public.milestone_members;
create policy "milestone members read" on public.milestone_members for select to authenticated using (public.is_active());
drop policy if exists "milestone members add" on public.milestone_members;
create policy "milestone members add" on public.milestone_members for insert to authenticated
  with check (public.can_manage_milestone(milestone_id) and public.can_assign_to(user_id));
drop policy if exists "milestone members remove" on public.milestone_members;
create policy "milestone members remove" on public.milestone_members for delete to authenticated using (public.can_manage_milestone(milestone_id));

grant select, insert, update, delete on public.okrs, public.okr_members, public.milestones, public.milestone_members to authenticated;

-- linking a milestone to an OKR: allowed to the OKR's managers, or to an OKR member for their own milestone.
-- Only the OKR's managers set the weight; anyone else linking gets weight 0 until a manager sets it.
create or replace function public.milestones_okr_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare mgr boolean;
begin
  new.updated_at := now();
  if new.okr_id is null then new.weight := 0; return new; end if;
  mgr := public.can_manage_okr(new.okr_id);
  if tg_op = 'INSERT' or new.okr_id is distinct from old.okr_id then
    if not mgr and not exists (select 1 from okr_members where okr_id = new.okr_id and user_id = auth.uid()) then
      raise exception 'okr_not_allowed' using hint = 'مش مسموح لك تربط بالـ OKR ده.';
    end if;
    if not mgr then new.weight := 0; end if;
  elsif new.weight is distinct from old.weight and not mgr then
    new.weight := old.weight;
  end if;
  return new;
end $$;
drop trigger if exists milestones_okr_guard on public.milestones;
create trigger milestones_okr_guard before insert or update on public.milestones
  for each row when (current_setting('role', true) is distinct from 'service_role' and auth.uid() is not null)
  execute function public.milestones_okr_guard();

create or replace function public.okrs_touch()
returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists okrs_touch on public.okrs;
create trigger okrs_touch before update on public.okrs for each row execute function public.okrs_touch();

-- the OKR's members and managers can update the key result's current number
create or replace function public.set_okr_current(p_okr uuid, p_value numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not (public.can_manage_okr(p_okr) or exists (select 1 from okr_members where okr_id = p_okr and user_id = auth.uid())) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_value is null or p_value < 0 then raise exception 'bad value'; end if;
  update okrs set kr_current = p_value where id = p_okr;
end $$;

-- set every weight of an OKR's milestones at once; they must add up to 100
create or replace function public.set_okr_weights(p_okr uuid, p_weights jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare total numeric;
begin
  if not public.can_manage_okr(p_okr) then raise exception 'not allowed' using errcode = '42501'; end if;
  select coalesce(sum((v)::numeric), 0) into total from jsonb_each_text(p_weights) e(k, v)
    where exists (select 1 from milestones where id = e.k::uuid and okr_id = p_okr);
  if (select count(*) from milestones where okr_id = p_okr) > 0 and total <> 100 then
    raise exception 'weights_not_100' using hint = 'مجموع أوزان الـ Milestones لازم يبقى 100%.';
  end if;
  update milestones s set weight = coalesce((p_weights ->> s.id::text)::numeric, 0) where s.okr_id = p_okr;
end $$;
revoke all on function public.set_okr_current(uuid, numeric), public.set_okr_weights(uuid, jsonb) from public, anon;
grant execute on function public.set_okr_current(uuid, numeric), public.set_okr_weights(uuid, jsonb) to authenticated;

-- live updates
do $$ begin
  begin alter publication supabase_realtime add table public.okrs; exception when others then null; end;
  begin alter publication supabase_realtime add table public.okr_members; exception when others then null; end;
  begin alter publication supabase_realtime add table public.milestones; exception when others then null; end;
  begin alter publication supabase_realtime add table public.milestone_members; exception when others then null; end;
end $$;

-- =====================================================================
-- 16. v30 — task visibility follows the org chart + task_rollups()
-- =====================================================================
-- v30: task visibility follows the org chart
--   an employee sees the tasks they created, are assigned to, or are @mentioned in (description or comments);
--   a manager also sees every task created by or assigned to someone under them; admins see everything.
--   Project / milestone progress is computed over all tasks by task_rollups(), so partial visibility
--   doesn't distort the numbers.
create or replace function public.can_see_task(p_task uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null
    and exists (select 1 from profiles where id = auth.uid() and active)
    and (public.is_admin()
      or exists (select 1 from tasks t where t.id = p_task
                 and (t.created_by = auth.uid() or auth.uid() = any(coalesce(t.mentions, '{}')) or public.is_ancestor(auth.uid(), t.created_by)))
      or exists (select 1 from task_assignees a where a.task_id = p_task
                 and (a.user_id = auth.uid() or public.is_ancestor(auth.uid(), a.user_id)))
      or exists (select 1 from task_comments c where c.task_id = p_task and auth.uid() = any(c.mentions)));
$$;

-- backlog tasks: groomed by their creator, the creator's managers and admins (no longer any manager)
create or replace function public.can_work_task(p_task uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin()
    or exists (select 1 from public.tasks t
               where t.id = p_task
                 and (t.created_by = auth.uid() or public.is_ancestor(auth.uid(), t.created_by)))
    or exists (select 1 from public.task_assignees a
               where a.task_id = p_task
                 and (a.user_id = auth.uid() or public.is_ancestor(auth.uid(), a.user_id)));
$$;

-- progress per project and per milestone over ALL live tasks (counts only, no task details)
create or replace function public.task_rollups()
returns table(kind text, ref uuid, total int, done int, overdue int, progress numeric, people uuid[])
language sql stable security definer set search_path = public as $$
  with live as (
    select t.*, case when t.status = 'done' then 100 when t.status = 'backlog' then 0 else coalesce(t.progress, 0) end as pct,
           (t.status not in ('done', 'backlog') and t.deadline is not null and t.deadline < (now() at time zone 'Africa/Cairo')::date) as late
    from tasks t where t.archived_at is null
  )
  select 'project', l.project_id, count(*)::int, count(*) filter (where l.status = 'done')::int, count(*) filter (where l.late)::int,
         round(avg(l.pct)), coalesce((select array_agg(distinct a.user_id) from task_assignees a join live x on x.id = a.task_id where x.project_id = l.project_id), '{}')
  from live l where l.project_id is not null and public.is_active() group by l.project_id
  union all
  select 'milestone', l.milestone_id, count(*)::int, count(*) filter (where l.status = 'done')::int, count(*) filter (where l.late)::int,
         round(avg(l.pct)), '{}'::uuid[]
  from live l where l.milestone_id is not null and public.is_active() group by l.milestone_id;
$$;
revoke all on function public.task_rollups() from public, anon;
grant execute on function public.task_rollups() to authenticated;

-- =====================================================================
-- 17. v31 — performance points (team_points)
-- =====================================================================
-- v31: performance points (fair ranking: volume counts, lateness costs half instead of everything)
--   finished on time = priority points (high 15 · medium 10 · low 6); finished late or without a deadline = half;
--   every task overdue right now = -2. Everyone sees the whole ranking (counts only, no task details).
create or replace function public.team_points(p_days integer default null)
returns table(user_id uuid, points integer, on_time integer, late integer, no_deadline integer, overdue integer, done_total integer)
language sql stable security definer set search_path = public as $$
  with today as (select (now() at time zone 'Africa/Cairo')::date as d),
  rows as (
    select a.user_id, t.status, t.deadline, t.completed_at,
           (t.completed_at at time zone 'Africa/Cairo')::date as done_day,
           case t.priority when 'high' then 15 when 'low' then 6 else 10 end as w
    from public.task_assignees a join public.tasks t on t.id = a.task_id
    where t.archived_at is null or (t.archive_kind = 'archived' and t.status = 'done')
  ),
  agg as (
    select p.id,
      count(*) filter (where r.status = 'done' and r.deadline is not null and r.done_day <= r.deadline and (p_days is null or r.completed_at >= now() - make_interval(days => p_days))) as on_time,
      count(*) filter (where r.status = 'done' and r.deadline is not null and r.done_day > r.deadline and (p_days is null or r.completed_at >= now() - make_interval(days => p_days))) as late,
      count(*) filter (where r.status = 'done' and r.deadline is null and (p_days is null or r.completed_at >= now() - make_interval(days => p_days))) as no_dl,
      count(*) filter (where r.status not in ('done', 'backlog') and r.deadline is not null and r.deadline < (select d from today)) as overdue,
      coalesce(sum(case
        when r.status <> 'done' or not (p_days is null or r.completed_at >= now() - make_interval(days => p_days)) then 0
        when r.deadline is not null and r.done_day <= r.deadline then r.w
        else ceil(r.w / 2.0) end), 0) as pts
    from public.profiles p left join rows r on r.user_id = p.id
    where p.active and public.is_active()
    group by p.id
  )
  select id, greatest(0, pts - 2 * overdue)::int, on_time::int, late::int, no_dl::int, overdue::int, (on_time + late + no_dl)::int from agg;
$$;
revoke all on function public.team_points(integer) from public, anon;
grant execute on function public.team_points(integer) to authenticated;

-- =====================================================================
-- 18. v32 — OKR → deliverables → milestones → tasks
-- =====================================================================
-- v32: OKR → Deliverables → Milestones → Tasks
--   * deliverables belong to one OKR; their weights inside the OKR add up to 100
--   * a milestone belongs to a deliverable; milestone weights inside a deliverable add up to 100
--   * milestones.okr_id is kept and derived from the deliverable (older screens and RLS keep working)
--   * OKRs run per quarter (the app sets start/end to the quarter); the key result is no longer used by the app
create table if not exists public.deliverables (
  id uuid primary key default gen_random_uuid(),
  okr_id uuid not null references public.okrs(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text,
  weight numeric not null default 0 check (weight >= 0 and weight <= 100),
  position integer not null default 0,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists deliverables_okr_idx on public.deliverables(okr_id);
alter table public.milestones add column if not exists deliverable_id uuid references public.deliverables(id) on delete set null;
create index if not exists milestones_deliverable_idx on public.milestones(deliverable_id);

alter table public.deliverables enable row level security;
drop policy if exists "deliverables read" on public.deliverables;
create policy "deliverables read" on public.deliverables for select to authenticated using (created_by = auth.uid() or public.can_see_okr(okr_id));
drop policy if exists "deliverables insert" on public.deliverables;
create policy "deliverables insert" on public.deliverables for insert to authenticated with check (created_by = auth.uid() and public.can_manage_okr(okr_id));
drop policy if exists "deliverables update" on public.deliverables;
create policy "deliverables update" on public.deliverables for update to authenticated using (public.can_manage_okr(okr_id)) with check (public.can_manage_okr(okr_id));
drop policy if exists "deliverables delete" on public.deliverables;
create policy "deliverables delete" on public.deliverables for delete to authenticated using (public.can_manage_okr(okr_id));
grant select, insert, update, delete on public.deliverables to authenticated;

create or replace function public.deliverables_touch()
returns trigger language plpgsql as $$ begin new.updated_at := now(); if tg_op = 'UPDATE' then new.okr_id := old.okr_id; end if; return new; end $$;
drop trigger if exists deliverables_touch on public.deliverables;
create trigger deliverables_touch before update on public.deliverables for each row execute function public.deliverables_touch();

-- a milestone's OKR always follows its deliverable (runs before milestones_okr_guard: triggers fire by name)
create or replace function public.milestones_deliverable_sync()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.deliverable_id is not null then
    select okr_id into new.okr_id from deliverables where id = new.deliverable_id;
  elsif tg_op = 'UPDATE' and old.deliverable_id is not null then
    new.okr_id := null;
  end if;
  return new;
end $$;
drop trigger if exists milestones_0_deliverable on public.milestones;
create trigger milestones_0_deliverable before insert or update on public.milestones
  for each row execute function public.milestones_deliverable_sync();

-- linking rules now also cover moving a milestone between deliverables of the same OKR
create or replace function public.milestones_okr_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare mgr boolean;
begin
  new.updated_at := now();
  if new.okr_id is null then new.weight := 0; return new; end if;
  mgr := public.can_manage_okr(new.okr_id);
  if tg_op = 'INSERT' or new.okr_id is distinct from old.okr_id or new.deliverable_id is distinct from old.deliverable_id then
    if not mgr and not exists (select 1 from okr_members where okr_id = new.okr_id and user_id = auth.uid()) then
      raise exception 'okr_not_allowed' using hint = 'مش مسموح لك تربط بالهدف ده.';
    end if;
    if not mgr then new.weight := 0; end if;
  elsif new.weight is distinct from old.weight and not mgr then
    new.weight := old.weight;
  end if;
  return new;
end $$;

-- weights of the whole OKR at once: deliverables add up to 100, and the milestones of each deliverable add up to 100
create or replace function public.set_okr_plan(p_okr uuid, p_deliverables jsonb, p_milestones jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare bad record;
begin
  if not public.can_manage_okr(p_okr) then raise exception 'not allowed' using errcode = '42501'; end if;
  update deliverables d set weight = coalesce((p_deliverables ->> d.id::text)::numeric, d.weight) where d.okr_id = p_okr;
  update milestones s set weight = coalesce((p_milestones ->> s.id::text)::numeric, s.weight) where s.okr_id = p_okr and s.deliverable_id is not null;
  if exists (select 1 from deliverables where okr_id = p_okr) and (select sum(weight) from deliverables where okr_id = p_okr) <> 100 then
    raise exception 'weights_not_100' using hint = 'مجموع أوزان المُخرجات لازم يبقى 100%.';
  end if;
  select d.title into bad from deliverables d join milestones s on s.deliverable_id = d.id
    where d.okr_id = p_okr group by d.id, d.title having sum(s.weight) <> 100 limit 1;
  if found then
    raise exception 'weights_not_100' using hint = format('مجموع أوزان الأهداف المرحلية في «%s» لازم يبقى 100%%.', bad.title);
  end if;
end $$;
revoke all on function public.set_okr_plan(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.set_okr_plan(uuid, jsonb, jsonb) to authenticated;

-- existing OKRs: their milestones move under one "عام" deliverable (weights already add up to 100)
do $$
declare o record; did uuid;
begin
  for o in select k.id, k.created_by from okrs k where exists (select 1 from milestones s where s.okr_id = k.id and s.deliverable_id is null) loop
    insert into deliverables (okr_id, title, weight, created_by) values (o.id, 'عام', 100, o.created_by) returning id into did;
    update milestones set deliverable_id = did where okr_id = o.id and deliverable_id is null;
  end loop;
end $$;

do $$ begin
  begin alter publication supabase_realtime add table public.deliverables; exception when others then null; end;
end $$;

-- =====================================================================
-- 19. v33 — OKR project
-- =====================================================================
-- v33: every OKR belongs to a project (chosen when the OKR is created)
alter table public.okrs add column if not exists project_id uuid references public.projects(id) on delete set null;
create index if not exists okrs_project_idx on public.okrs(project_id);
-- the project is mandatory for every OKR people create or edit
create or replace function public.okrs_require_project()
returns trigger language plpgsql as $$
begin
  if new.project_id is null then raise exception 'okr_project_required' using hint = 'لازم تختار مشروع للهدف.'; end if;
  return new;
end $$;
drop trigger if exists okrs_require_project on public.okrs;
create trigger okrs_require_project before insert or update on public.okrs
  for each row when (auth.uid() is not null) execute function public.okrs_require_project();

-- =====================================================================
-- 20. v34 — notify people put on an OKR / milestone
-- =====================================================================
-- v34: putting someone on an OKR or a milestone notifies them right away (in-app + push)
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check CHECK ((type = ANY (ARRAY['assigned'::text, 'comment'::text, 'completed'::text, 'due_soon'::text, 'absent'::text, 'thanks'::text, 'mention'::text, 'delete_request'::text, 'delete_decision'::text, 'okr'::text, 'milestone'::text])));

create or replace function public.notify_plan_member()
returns trigger language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if auth.uid() is null or new.user_id = auth.uid() then return new; end if;
  if tg_table_name = 'okr_members' then
    select title into t from okrs where id = new.okr_id;
    insert into notifications (user_id, actor_id, type, data) values (new.user_id, auth.uid(), 'okr', jsonb_build_object('title', t, 'okr_id', new.okr_id));
  else
    select title into t from milestones where id = new.milestone_id;
    insert into notifications (user_id, actor_id, type, data) values (new.user_id, auth.uid(), 'milestone', jsonb_build_object('title', t, 'milestone_id', new.milestone_id));
  end if;
  return new;
end $$;
drop trigger if exists okr_members_notify on public.okr_members;
create trigger okr_members_notify after insert on public.okr_members for each row execute function public.notify_plan_member();
drop trigger if exists milestone_members_notify on public.milestone_members;
create trigger milestone_members_notify after insert on public.milestone_members for each row execute function public.notify_plan_member();

create or replace function public.push_on_notification()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare actor text; lang text; t text := coalesce(new.data->>'title', ''); body text; url text := '/#/tasks';
begin
  select full_name into actor from profiles where id = new.actor_id;
  select coalesce(pref_lang, 'ar') into lang from profiles where id = new.user_id;
  actor := coalesce(actor, case when lang = 'en' then 'Someone' else 'حد' end);
  if new.task_id is not null then url := '/#/tasks?task=' || new.task_id; end if;
  body := case new.type
    when 'assigned'  then case when lang = 'en' then actor || ' assigned you «' || t || '»' else actor || ' أسند لك «' || t || '»' end
    when 'comment'   then (case when lang = 'en' then actor || ' commented on «' || t || '»' else actor || ' علّق على «' || t || '»' end)
                          || coalesce(': ' || nullif(new.data->>'excerpt', ''), '')
    when 'mention'   then (case when lang = 'en' then actor || ' mentioned you on «' || t || '»' else actor || ' عمل لك منشن في «' || t || '»' end)
                          || coalesce(': ' || nullif(new.data->>'excerpt', ''), '')
    when 'completed' then case when lang = 'en' then actor || ' completed «' || t || '»' else actor || ' خلّص «' || t || '»' end
    when 'due_soon'  then case when lang = 'en' then '«' || t || '» is due tomorrow' else 'موعد تسليم «' || t || '» بكرة' end
    when 'absent'    then case when lang = 'en' then 'You were marked absent from the ' || coalesce(new.data->>'day', '') || ' stand-up (−3 points)' else 'اتسجلت غايب عن استاند أب ' || coalesce(new.data->>'day', '') || ' (−3 نقاط)' end
    when 'thanks'    then (case when lang = 'en' then actor || ' gave you +' || coalesce(new.data->>'points', '') || ' thank-you points' else actor || ' اداك +' || coalesce(new.data->>'points', '') || ' نقطة شكر' end)
                          || coalesce(' — ' || nullif(new.data->>'reason', ''), '')
    when 'delete_request' then (case when lang = 'en' then actor || ' asks to delete «' || t || '» — approve or reject' else actor || ' طالب يحذف «' || t || '» — وافق أو ارفض' end)
                          || coalesce(' — ' || nullif(new.data->>'reason', ''), '')
    when 'delete_decision' then case when (new.data->>'approved')::boolean
                          then case when lang = 'en' then actor || ' approved deleting «' || t || '»' else actor || ' وافق على حذف «' || t || '»' end
                          else case when lang = 'en' then actor || ' rejected deleting «' || t || '»' else actor || ' رفض حذف «' || t || '»' end end
    when 'okr' then case when lang = 'en' then actor || ' set you a new OKR «' || t || '»' else actor || ' حط لك هدف جديد «' || t || '»' end
    when 'milestone' then case when lang = 'en' then actor || ' added you to the milestone «' || t || '»' else actor || ' ضافك على الهدف المرحلي «' || t || '»' end
    else t end;
  if new.type in ('absent', 'thanks') then url := '/#/attendance'; end if;
  if new.type = 'okr' then url := '/#/okrs'; end if;
  if new.type = 'milestone' then url := '/#/milestones'; end if;
  perform public.send_push(new.user_id, 'Digital Team Tasks Tracker', body, url, 'n-' || new.id);
  return new;
end $function$;

-- =====================================================================
-- 21. v35 — one-to-one meetings
-- =====================================================================
-- v35: one-to-one meetings between a manager and each person under them
--   series (cadence) → meetings (template snapshot + answers) → shared agenda, action items, private manager notes
--   content is visible to the two people only; managers higher up see dates/status through oo_overview()
create table if not exists public.oo_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  sections jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.oo_series (
  id uuid primary key default gen_random_uuid(),
  manager_id uuid not null references public.profiles(id) on delete cascade,
  employee_id uuid not null references public.profiles(id) on delete cascade,
  cadence text not null default 'weekly' check (cadence in ('weekly', 'biweekly', 'monthly')),
  weekday smallint not null default 0 check (weekday between 0 and 6),
  at_time time not null default '11:00',
  duration integer not null default 30 check (duration between 10 and 180),
  template_key text not null default 'weekly',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (manager_id, employee_id),
  check (manager_id <> employee_id)
);
create table if not exists public.oo_meetings (
  id uuid primary key default gen_random_uuid(),
  series_id uuid references public.oo_series(id) on delete set null,
  manager_id uuid not null references public.profiles(id) on delete cascade,
  employee_id uuid not null references public.profiles(id) on delete cascade,
  scheduled_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'done', 'cancelled')),
  template jsonb not null default '[]',
  answers jsonb not null default '{}',
  shared_notes text,
  mood smallint check (mood between 1 and 5),
  workload smallint check (workload between 1 and 3),
  clarity smallint check (clarity between 1 and 5),
  rating smallint check (rating between 1 and 5),
  completed_at timestamptz,
  reminded_day boolean not null default false,
  reminded_hour boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists oo_meetings_pair_idx on public.oo_meetings(manager_id, employee_id, scheduled_at);
create index if not exists oo_meetings_emp_idx on public.oo_meetings(employee_id, scheduled_at);
create table if not exists public.oo_private_notes (
  meeting_id uuid primary key references public.oo_meetings(id) on delete cascade,
  manager_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '',
  updated_at timestamptz not null default now()
);
create table if not exists public.oo_agenda (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.oo_meetings(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  done boolean not null default false,
  carried boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists oo_agenda_meeting_idx on public.oo_agenda(meeting_id);
create table if not exists public.oo_actions (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.oo_meetings(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 300),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  due_date date,
  done boolean not null default false,
  task_id uuid references public.tasks(id) on delete set null,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists oo_actions_meeting_idx on public.oo_actions(meeting_id);

create or replace function public.is_oo_party(p_meeting uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_active() and exists (select 1 from oo_meetings m where m.id = p_meeting and auth.uid() in (m.manager_id, m.employee_id));
$$;
create or replace function public.can_lead_oo(p_employee uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_active() and auth.uid() <> p_employee and (public.is_admin() or public.is_ancestor(auth.uid(), p_employee));
$$;

alter table public.oo_templates enable row level security;
alter table public.oo_series enable row level security;
alter table public.oo_meetings enable row level security;
alter table public.oo_private_notes enable row level security;
alter table public.oo_agenda enable row level security;
alter table public.oo_actions enable row level security;

drop policy if exists "oo templates own" on public.oo_templates;
create policy "oo templates own" on public.oo_templates for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid() and public.is_manager());

drop policy if exists "oo series read" on public.oo_series;
create policy "oo series read" on public.oo_series for select to authenticated using (auth.uid() in (manager_id, employee_id) or public.is_ancestor(auth.uid(), manager_id) or public.is_admin());
drop policy if exists "oo series insert" on public.oo_series;
create policy "oo series insert" on public.oo_series for insert to authenticated with check (manager_id = auth.uid() and public.can_lead_oo(employee_id));
drop policy if exists "oo series update" on public.oo_series;
create policy "oo series update" on public.oo_series for update to authenticated using (manager_id = auth.uid()) with check (manager_id = auth.uid() and public.can_lead_oo(employee_id));
drop policy if exists "oo series delete" on public.oo_series;
create policy "oo series delete" on public.oo_series for delete to authenticated using (manager_id = auth.uid() or public.is_admin());

drop policy if exists "oo meetings read" on public.oo_meetings;
create policy "oo meetings read" on public.oo_meetings for select to authenticated using (public.is_active() and auth.uid() in (manager_id, employee_id));
drop policy if exists "oo meetings insert" on public.oo_meetings;
create policy "oo meetings insert" on public.oo_meetings for insert to authenticated with check (manager_id = auth.uid() and public.can_lead_oo(employee_id));
drop policy if exists "oo meetings update" on public.oo_meetings;
create policy "oo meetings update" on public.oo_meetings for update to authenticated using (auth.uid() in (manager_id, employee_id)) with check (auth.uid() in (manager_id, employee_id));
drop policy if exists "oo meetings delete" on public.oo_meetings;
create policy "oo meetings delete" on public.oo_meetings for delete to authenticated using (manager_id = auth.uid());

drop policy if exists "oo private manager" on public.oo_private_notes;
create policy "oo private manager" on public.oo_private_notes for all to authenticated
  using (manager_id = auth.uid() and exists (select 1 from oo_meetings m where m.id = meeting_id and m.manager_id = auth.uid()))
  with check (manager_id = auth.uid() and exists (select 1 from oo_meetings m where m.id = meeting_id and m.manager_id = auth.uid()));

drop policy if exists "oo agenda read" on public.oo_agenda;
create policy "oo agenda read" on public.oo_agenda for select to authenticated using (public.is_oo_party(meeting_id));
drop policy if exists "oo agenda insert" on public.oo_agenda;
create policy "oo agenda insert" on public.oo_agenda for insert to authenticated with check (public.is_oo_party(meeting_id) and (author_id = auth.uid() or exists (select 1 from oo_meetings m where m.id = meeting_id and m.manager_id = auth.uid())));
drop policy if exists "oo agenda update" on public.oo_agenda;
create policy "oo agenda update" on public.oo_agenda for update to authenticated using (public.is_oo_party(meeting_id)) with check (public.is_oo_party(meeting_id));
drop policy if exists "oo agenda delete" on public.oo_agenda;
create policy "oo agenda delete" on public.oo_agenda for delete to authenticated using (author_id = auth.uid() or exists (select 1 from oo_meetings m where m.id = meeting_id and m.manager_id = auth.uid()));

drop policy if exists "oo actions read" on public.oo_actions;
create policy "oo actions read" on public.oo_actions for select to authenticated using (public.is_oo_party(meeting_id));
drop policy if exists "oo actions write" on public.oo_actions;
create policy "oo actions write" on public.oo_actions for insert to authenticated with check (created_by = auth.uid() and public.is_oo_party(meeting_id)
  and owner_id in (select manager_id from oo_meetings where id = meeting_id union select employee_id from oo_meetings where id = meeting_id));
drop policy if exists "oo actions update" on public.oo_actions;
create policy "oo actions update" on public.oo_actions for update to authenticated using (public.is_oo_party(meeting_id)) with check (public.is_oo_party(meeting_id));
drop policy if exists "oo actions delete" on public.oo_actions;
create policy "oo actions delete" on public.oo_actions for delete to authenticated using (created_by = auth.uid() or exists (select 1 from oo_meetings m where m.id = meeting_id and m.manager_id = auth.uid()));

grant select, insert, update, delete on public.oo_templates, public.oo_series, public.oo_meetings, public.oo_private_notes, public.oo_agenda, public.oo_actions to authenticated;

-- the employee fills in the meeting but can't move, cancel or close it
create or replace function public.oo_meetings_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    new.manager_id := old.manager_id; new.employee_id := old.employee_id; new.series_id := old.series_id;
    if auth.uid() is distinct from old.manager_id then
      new.scheduled_at := old.scheduled_at; new.status := old.status; new.template := old.template; new.completed_at := old.completed_at;
    end if;
    if old.status = 'done' and new.status = 'done' then
      new.answers := old.answers; new.mood := old.mood; new.workload := old.workload; new.clarity := old.clarity; new.rating := old.rating; new.shared_notes := old.shared_notes;
    end if;
    if new.status = 'done' and old.status <> 'done' then new.completed_at := now(); end if;
    if new.scheduled_at is distinct from old.scheduled_at then new.reminded_day := false; new.reminded_hour := false; end if;
  end if;
  return new;
end $$;
drop trigger if exists oo_meetings_guard on public.oo_meetings;
create trigger oo_meetings_guard before update on public.oo_meetings for each row when (auth.uid() is not null) execute function public.oo_meetings_guard();

-- notifications: scheduled / summary after it's done / reminders / thanks from a meeting
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check CHECK ((type = ANY (ARRAY['assigned'::text, 'comment'::text, 'completed'::text, 'due_soon'::text, 'absent'::text, 'thanks'::text, 'mention'::text, 'delete_request'::text, 'delete_decision'::text, 'okr'::text, 'milestone'::text, 'one_on_one'::text, 'kudos'::text])));

create or replace function public.oo_meetings_notify()
returns trigger language plpgsql security definer set search_path = public as $$
declare n_act int;
begin
  if tg_op = 'INSERT' and new.status = 'scheduled' and new.series_id is not null
     and not exists (select 1 from oo_meetings x where x.series_id = new.series_id and x.id <> new.id) then
    insert into notifications (user_id, actor_id, type, data)
    values (new.employee_id, new.manager_id, 'one_on_one', jsonb_build_object('kind', 'scheduled', 'meeting_id', new.id, 'at', new.scheduled_at));
  elsif tg_op = 'UPDATE' and new.status = 'done' and old.status <> 'done' then
    select count(*) into n_act from oo_actions where meeting_id = new.id;
    insert into notifications (user_id, actor_id, type, data)
    select u, case when u = new.employee_id then new.manager_id else new.employee_id end, 'one_on_one',
           jsonb_build_object('kind', 'done', 'meeting_id', new.id, 'actions', n_act)
    from unnest(array[new.manager_id, new.employee_id]) u;
  elsif tg_op = 'UPDATE' and new.status = 'scheduled' and new.scheduled_at is distinct from old.scheduled_at then
    insert into notifications (user_id, actor_id, type, data)
    values (new.employee_id, new.manager_id, 'one_on_one', jsonb_build_object('kind', 'moved', 'meeting_id', new.id, 'at', new.scheduled_at));
  elsif tg_op = 'UPDATE' and new.status = 'cancelled' and old.status = 'scheduled' then
    insert into notifications (user_id, actor_id, type, data)
    values (new.employee_id, new.manager_id, 'one_on_one', jsonb_build_object('kind', 'cancelled', 'meeting_id', new.id, 'at', new.scheduled_at));
  end if;
  return new;
end $$;
drop trigger if exists oo_meetings_notify on public.oo_meetings;
create trigger oo_meetings_notify after insert or update on public.oo_meetings for each row execute function public.oo_meetings_notify();

-- reminders a day and an hour before (cron, every 10 minutes)
create or replace function public.oo_remind()
returns integer language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select * from oo_meetings where status = 'scheduled' and not reminded_day and scheduled_at between now() + interval '2 hours' and now() + interval '24 hours' loop
    insert into notifications (user_id, actor_id, type, data, dedupe)
    select u, case when u = r.employee_id then r.manager_id else r.employee_id end, 'one_on_one', jsonb_build_object('kind', 'day', 'meeting_id', r.id, 'at', r.scheduled_at), 'oo-day:' || r.id || ':' || u
    from unnest(array[r.manager_id, r.employee_id]) u on conflict (dedupe) do nothing;
    update oo_meetings set reminded_day = true where id = r.id; n := n + 1;
  end loop;
  for r in select * from oo_meetings where status = 'scheduled' and not reminded_hour and scheduled_at between now() and now() + interval '60 minutes' loop
    insert into notifications (user_id, actor_id, type, data, dedupe)
    select u, case when u = r.employee_id then r.manager_id else r.employee_id end, 'one_on_one', jsonb_build_object('kind', 'hour', 'meeting_id', r.id, 'at', r.scheduled_at), 'oo-hour:' || r.id || ':' || u
    from unnest(array[r.manager_id, r.employee_id]) u on conflict (dedupe) do nothing;
    update oo_meetings set reminded_hour = true, reminded_day = true where id = r.id; n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.oo_remind() from public, anon, authenticated;

-- thank a colleague from inside a meeting
create or replace function public.oo_kudos(p_meeting uuid, p_user uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_oo_party(p_meeting) or p_user = auth.uid() or not exists (select 1 from profiles where id = p_user and active) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into notifications (user_id, actor_id, type, data) values (p_user, auth.uid(), 'kudos', jsonb_build_object('reason', left(coalesce(p_reason, ''), 300)));
end $$;
revoke all on function public.oo_kudos(uuid, uuid, text) from public, anon;
grant execute on function public.oo_kudos(uuid, uuid, text) to authenticated;

-- higher managers: which one-to-ones happen under them (dates and status only, no content)
create or replace function public.oo_overview()
returns table(id uuid, manager_id uuid, employee_id uuid, scheduled_at timestamptz, status text, completed_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.id, m.manager_id, m.employee_id, m.scheduled_at, m.status, m.completed_at from oo_meetings m
  where public.is_active() and (public.is_admin() or public.is_ancestor(auth.uid(), m.manager_id))
    and m.scheduled_at > now() - interval '120 days'
  order by m.scheduled_at desc;
$$;
revoke all on function public.oo_overview() from public, anon;
grant execute on function public.oo_overview() to authenticated;

do $$ begin
  begin alter publication supabase_realtime add table public.oo_meetings; exception when others then null; end;
  begin alter publication supabase_realtime add table public.oo_agenda; exception when others then null; end;
  begin alter publication supabase_realtime add table public.oo_actions; exception when others then null; end;
  begin alter publication supabase_realtime add table public.oo_series; exception when others then null; end;
end $$;

-- push text for the new notification types
create or replace function public.push_on_notification()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare actor text; lang text; t text := coalesce(new.data->>'title', ''); body text; url text := '/#/tasks';
  at_txt text := coalesce(to_char((new.data->>'at')::timestamptz at time zone 'Africa/Cairo', 'DD/MM HH24:MI'), '');
begin
  select full_name into actor from profiles where id = new.actor_id;
  select coalesce(pref_lang, 'ar') into lang from profiles where id = new.user_id;
  actor := coalesce(actor, case when lang = 'en' then 'Someone' else 'حد' end);
  if new.task_id is not null then url := '/#/tasks?task=' || new.task_id; end if;
  body := case new.type
    when 'assigned'  then case when lang = 'en' then actor || ' assigned you «' || t || '»' else actor || ' أسند لك «' || t || '»' end
    when 'comment'   then (case when lang = 'en' then actor || ' commented on «' || t || '»' else actor || ' علّق على «' || t || '»' end)
                          || coalesce(': ' || nullif(new.data->>'excerpt', ''), '')
    when 'mention'   then (case when lang = 'en' then actor || ' mentioned you on «' || t || '»' else actor || ' عمل لك منشن في «' || t || '»' end)
                          || coalesce(': ' || nullif(new.data->>'excerpt', ''), '')
    when 'completed' then case when lang = 'en' then actor || ' completed «' || t || '»' else actor || ' خلّص «' || t || '»' end
    when 'due_soon'  then case when lang = 'en' then '«' || t || '» is due tomorrow' else 'موعد تسليم «' || t || '» بكرة' end
    when 'absent'    then case when lang = 'en' then 'You were marked absent from the ' || coalesce(new.data->>'day', '') || ' stand-up (−3 points)' else 'اتسجلت غايب عن استاند أب ' || coalesce(new.data->>'day', '') || ' (−3 نقاط)' end
    when 'thanks'    then (case when lang = 'en' then actor || ' gave you +' || coalesce(new.data->>'points', '') || ' thank-you points' else actor || ' اداك +' || coalesce(new.data->>'points', '') || ' نقطة شكر' end)
                          || coalesce(' — ' || nullif(new.data->>'reason', ''), '')
    when 'delete_request' then (case when lang = 'en' then actor || ' asks to delete «' || t || '» — approve or reject' else actor || ' طالب يحذف «' || t || '» — وافق أو ارفض' end)
                          || coalesce(' — ' || nullif(new.data->>'reason', ''), '')
    when 'delete_decision' then case when (new.data->>'approved')::boolean
                          then case when lang = 'en' then actor || ' approved deleting «' || t || '»' else actor || ' وافق على حذف «' || t || '»' end
                          else case when lang = 'en' then actor || ' rejected deleting «' || t || '»' else actor || ' رفض حذف «' || t || '»' end end
    when 'okr' then case when lang = 'en' then actor || ' set you a new OKR «' || t || '»' else actor || ' حط لك هدف جديد «' || t || '»' end
    when 'milestone' then case when lang = 'en' then actor || ' added you to the milestone «' || t || '»' else actor || ' ضافك على الهدف المرحلي «' || t || '»' end
    when 'one_on_one' then case new.data->>'kind'
      when 'scheduled' then case when lang = 'en' then actor || ' scheduled one-to-ones with you, first on ' || at_txt else actor || ' حدد معاك اجتماع فردي، أول مرة ' || at_txt end
      when 'done' then case when lang = 'en' then 'One-to-one with ' || actor || ' is done — ' || coalesce(new.data->>'actions', '0') || ' action item(s)' else 'خلص الاجتماع الفردي مع ' || actor || ' — ' || coalesce(new.data->>'actions', '0') || ' نقطة متفق عليها' end
      when 'day' then case when lang = 'en' then 'One-to-one with ' || actor || ' on ' || at_txt || ' — add your points' else 'اجتماعك الفردي مع ' || actor || ' ' || at_txt || ' — ضيف نقطك' end
      when 'hour' then case when lang = 'en' then 'One-to-one with ' || actor || ' in less than an hour' else 'اجتماعك الفردي مع ' || actor || ' كمان أقل من ساعة' end
      when 'moved' then case when lang = 'en' then actor || ' moved your one-to-one to ' || at_txt else actor || ' غيّر ميعاد الاجتماع الفردي لـ ' || at_txt end
      when 'cancelled' then case when lang = 'en' then actor || ' cancelled the one-to-one on ' || at_txt else actor || ' لغى الاجتماع الفردي بتاع ' || at_txt end
      else 'One-to-one' end
    when 'kudos' then (case when lang = 'en' then actor || ' thanked you' else actor || ' شكرك' end) || coalesce(': ' || nullif(new.data->>'reason', ''), '')
    else t end;
  if new.type in ('absent', 'thanks') then url := '/#/attendance'; end if;
  if new.type = 'okr' then url := '/#/okrs'; end if;
  if new.type = 'milestone' then url := '/#/milestones'; end if;
  if new.type = 'one_on_one' then url := '/#/oneonone?m=' || coalesce(new.data->>'meeting_id', ''); end if;
  if new.type = 'kudos' then url := '/#/home'; end if;
  perform public.send_push(new.user_id, 'Digital Team Tasks Tracker', body, url, 'n-' || new.id);
  return new;
end $function$;

-- save one answer at a time (both people can type in the same meeting without overwriting each other)
create or replace function public.oo_answer(p_meeting uuid, p_key text, p_value jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare m oo_meetings;
begin
  select * into m from oo_meetings where id = p_meeting;
  if not found or not public.is_active() or auth.uid() not in (m.manager_id, m.employee_id) then raise exception 'not allowed' using errcode = '42501'; end if;
  if m.status = 'done' and p_key <> '_summary' then raise exception 'meeting_closed' using hint = 'الاجتماع ده خلص ومينفعش يتعدل.'; end if;
  if p_key = '_summary' and auth.uid() <> m.manager_id then raise exception 'not allowed' using errcode = '42501'; end if;
  update oo_meetings set
    answers = case when p_value is null or p_value = 'null'::jsonb then answers - p_key else jsonb_set(answers, array[p_key], p_value, true) end,
    mood = case when p_key = 'mood' then (p_value #>> '{}')::smallint else mood end,
    workload = case when p_key = 'workload' then (p_value #>> '{}')::smallint else workload end,
    clarity = case when p_key = 'clarity' then (p_value #>> '{}')::smallint else clarity end,
    rating = case when p_key = 'rating' then (p_value #>> '{}')::smallint else rating end,
    updated_at = now()
  where id = p_meeting;
end $$;
revoke all on function public.oo_answer(uuid, text, jsonb) from public, anon;
grant execute on function public.oo_answer(uuid, text, jsonb) to authenticated;

-- cron: one-to-one reminders every 10 minutes
-- select cron.schedule('one-to-one-reminders', '*/10 * * * *', $c$ select public.oo_remind(); $c$);

-- =====================================================================
-- 22. v36 — teams, requests between teams, cancel instead of delete
-- =====================================================================
-- v36: teams, cross-team task requests, cancel instead of delete
--   * teams (admin-made): a name, a manager, stand-up days; every person in at most one team (profiles.team_id)
--   * projects belong to a team; attendance, points and performance are taken / ranked per team
--   * a task assigned to someone in ANOTHER team waits for them to accept; if they refuse it goes to their
--     team manager, who hands it to someone in the team or refuses it with a reason (→ "rejected" list)
--   * nobody deletes a task any more: it's cancelled with a reason (archive_kind 'deleted' = cancelled);
--     only admins can remove one for good
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  color text not null default '#0B6FC4',
  manager_id uuid references public.profiles(id) on delete set null,
  standup_days integer[] not null default '{0,1,2,3,4}',
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists team_id uuid references public.teams(id) on delete set null;
alter table public.projects add column if not exists team_id uuid references public.teams(id) on delete set null;
create index if not exists profiles_team_idx on public.profiles(team_id);
alter table public.task_assignees add column if not exists state text not null default 'accepted';
do $$ begin
  alter table public.task_assignees add constraint task_assignees_state_check check (state in ('accepted', 'pending', 'escalated'));
exception when duplicate_object then null; end $$;

alter table public.teams enable row level security;
drop policy if exists "teams read" on public.teams;
create policy "teams read" on public.teams for select to authenticated using (true);
drop policy if exists "teams admin" on public.teams;
create policy "teams admin" on public.teams for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.teams to authenticated;

create or replace function public.team_of(p_user uuid)
returns uuid language sql stable security definer set search_path = public as $$ select team_id from profiles where id = p_user $$;
-- the manager of p_user's team (null when no team / no manager)
create or replace function public.team_manager_of(p_user uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select t.manager_id from profiles p join teams t on t.id = p.team_id where p.id = p_user $$;
-- am I the manager of the team p_user is in?
create or replace function public.leads_team_of(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (select 1 from profiles p join teams t on t.id = p.team_id where p.id = p_user and t.manager_id = auth.uid()) $$;
-- the team field is the admin's to set (through set_team_members)
create or replace function public.profiles_team_lock()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() and coalesce(current_setting('app.team_ok', true), '') <> '1' then new.team_id := old.team_id; end if;
  return new;
end $$;
drop trigger if exists profiles_team_lock on public.profiles;
create trigger profiles_team_lock before update on public.profiles for each row execute function public.profiles_team_lock();

create or replace function public.set_team_members(p_team uuid, p_users uuid[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  perform set_config('app.team_ok', '1', true);
  update profiles set team_id = null where team_id = p_team and not (id = any(p_users));
  update profiles set team_id = p_team where id = any(p_users);
  perform set_config('app.team_ok', '', true);
end $$;
revoke all on function public.set_team_members(uuid, uuid[]) from public, anon;
grant execute on function public.set_team_members(uuid, uuid[]) to authenticated;

-- ---------- visibility & rights: team managers join the managers' chain ----------
create or replace function public.can_see_task(p_task uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null
    and exists (select 1 from profiles where id = auth.uid() and active)
    and (public.is_admin()
      or exists (select 1 from tasks t where t.id = p_task
                 and (t.created_by = auth.uid() or auth.uid() = any(coalesce(t.mentions, '{}')) or public.is_ancestor(auth.uid(), t.created_by) or public.leads_team_of(t.created_by)))
      or exists (select 1 from task_assignees a where a.task_id = p_task
                 and (a.user_id = auth.uid() or public.is_ancestor(auth.uid(), a.user_id) or public.leads_team_of(a.user_id)))
      or exists (select 1 from task_comments c where c.task_id = p_task and auth.uid() = any(c.mentions)));
$$;
-- working on a task needs an accepted assignment (a pending request is answered first)
create or replace function public.can_work_task(p_task uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin()
    or exists (select 1 from public.tasks t
               where t.id = p_task
                 and (t.created_by = auth.uid() or public.is_ancestor(auth.uid(), t.created_by) or public.leads_team_of(t.created_by)))
    or exists (select 1 from public.task_assignees a
               where a.task_id = p_task and a.state = 'accepted'
                 and (a.user_id = auth.uid() or public.is_ancestor(auth.uid(), a.user_id) or public.leads_team_of(a.user_id)));
$$;
-- cancelling (was: deleting): the creator, their managers, the creator's / assignees' team managers, admins
create or replace function public.can_delete_task(p_task uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.tasks t where t.id = p_task
      and (t.created_by = auth.uid() or public.is_ancestor(auth.uid(), t.created_by) or public.leads_team_of(t.created_by)
           or exists (select 1 from task_assignees a where a.task_id = t.id and public.leads_team_of(a.user_id))))
$$;

-- ---------- cross-team requests ----------

create table if not exists public.task_handoffs (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  title text,
  assignee_id uuid not null references public.profiles(id) on delete cascade,
  from_user uuid references public.profiles(id) on delete set null,
  from_team uuid references public.teams(id) on delete set null,
  to_team uuid references public.teams(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'escalated', 'accepted', 'rejected', 'withdrawn')),
  assignee_reason text,
  manager_reason text,
  decided_by uuid references public.profiles(id) on delete set null,
  final_user uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists task_handoffs_task_idx on public.task_handoffs(task_id);
create index if not exists task_handoffs_status_idx on public.task_handoffs(status);
alter table public.task_handoffs enable row level security;
drop policy if exists "handoffs read" on public.task_handoffs;
create policy "handoffs read" on public.task_handoffs for select to authenticated using (
  public.is_admin() or auth.uid() in (assignee_id, from_user, final_user)
  or exists (select 1 from teams t where t.id in (from_team, to_team) and t.manager_id = auth.uid())
  or public.is_ancestor(auth.uid(), from_user) or public.is_ancestor(auth.uid(), assignee_id));
grant select on public.task_handoffs to authenticated;

-- is assigning p_user by the current user a cross-team request?
create or replace function public.needs_handoff(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and p_user <> auth.uid()
    and coalesce(current_setting('app.handoff_ok', true), '') <> '1'
    and not public.is_admin()
    and public.team_of(p_user) is not null
    and public.team_of(p_user) is distinct from public.team_of(auth.uid())
    and not public.leads_team_of(p_user)
$$;
create or replace function public.assignees_handoff_state()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.needs_handoff(new.user_id) then new.state := 'pending'; else new.state := 'accepted'; end if;
  return new;
end $$;
drop trigger if exists assignees_handoff_state on public.task_assignees;
create trigger assignees_handoff_state before insert on public.task_assignees for each row execute function public.assignees_handoff_state();
-- a pending/escalated assignee can't be flipped to accepted by a plain update
create or replace function public.assignees_state_guard()
returns trigger language plpgsql as $$
begin
  if new.state is distinct from old.state and coalesce(current_setting('app.handoff_ok', true), '') <> '1' then new.state := old.state; end if;
  return new;
end $$;
drop trigger if exists assignees_state_guard on public.task_assignees;
create trigger assignees_state_guard before update on public.task_assignees for each row execute function public.assignees_state_guard();

-- audit + notifications: a pending one is a request, not an assignment
create or replace function public.assignees_audit()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_title text;
begin
  if tg_op = 'INSERT' then
    select title into v_title from public.tasks where id = new.task_id;
    perform public.log_activity(new.task_id, case when new.state = 'pending' then 'handoff_requested' else 'assigned' end, jsonb_build_object('user_id', new.user_id));
    if new.state = 'pending' then
      update public.task_handoffs set status = 'withdrawn', decided_at = now() where task_id = new.task_id and assignee_id = new.user_id and status in ('pending', 'escalated');
      insert into public.task_handoffs (task_id, title, assignee_id, from_user, from_team, to_team)
      values (new.task_id, v_title, new.user_id, auth.uid(), public.team_of(auth.uid()), public.team_of(new.user_id));
      perform public.notify(new.user_id, new.task_id, 'handoff', jsonb_build_object('title', v_title, 'kind', 'request'));
    else
      perform public.notify(new.user_id, new.task_id, 'assigned', jsonb_build_object('title', v_title));
    end if;
    return new;
  else
    perform public.log_activity(old.task_id, 'unassigned', jsonb_build_object('user_id', old.user_id));
    if old.state <> 'accepted' and coalesce(current_setting('app.handoff_ok', true), '') <> '1' then
      update public.task_handoffs set status = 'withdrawn', decided_at = now() where task_id = old.task_id and assignee_id = old.user_id and status in ('pending', 'escalated');
    end if;
    return old;
  end if;
end $$;

-- the person asked: accept, or refuse (it goes to their team manager)
create or replace function public.respond_handoff(p_id uuid, p_accept boolean, p_reason text default null)
returns text language plpgsql security definer set search_path = public as $$
declare h task_handoffs; v_title text; v_mgr uuid;
begin
  select * into h from task_handoffs where id = p_id;
  if not found or h.status <> 'pending' or h.assignee_id <> auth.uid() then raise exception 'not allowed' using errcode = '42501'; end if;
  select title into v_title from tasks where id = h.task_id;
  perform set_config('app.handoff_ok', '1', true);
  if p_accept then
    update task_assignees set state = 'accepted' where task_id = h.task_id and user_id = h.assignee_id;
    update task_handoffs set status = 'accepted', decided_by = auth.uid(), decided_at = now(), final_user = h.assignee_id where id = p_id;
    perform public.log_activity(h.task_id, 'handoff_accepted', jsonb_build_object('user_id', h.assignee_id));
    perform public.notify(h.from_user, h.task_id, 'handoff', jsonb_build_object('title', v_title, 'kind', 'accepted', 'user_id', h.assignee_id));
    perform set_config('app.handoff_ok', '', true);
    return 'accepted';
  end if;
  if nullif(btrim(coalesce(p_reason, '')), '') is null then raise exception 'reason_required' using hint = 'اكتب سبب الرفض.'; end if;
  select manager_id into v_mgr from teams where id = h.to_team;
  if v_mgr is null or v_mgr = auth.uid() then
    -- nobody above in the team: refusing closes it
    delete from task_assignees where task_id = h.task_id and user_id = h.assignee_id;
    update task_handoffs set status = 'rejected', assignee_reason = btrim(p_reason), manager_reason = btrim(p_reason), decided_by = auth.uid(), decided_at = now() where id = p_id;
    perform public.notify(h.from_user, h.task_id, 'handoff', jsonb_build_object('title', v_title, 'kind', 'rejected', 'reason', btrim(p_reason)));
    perform set_config('app.handoff_ok', '', true);
    return 'rejected';
  end if;
  update task_assignees set state = 'escalated' where task_id = h.task_id and user_id = h.assignee_id;
  update task_handoffs set status = 'escalated', assignee_reason = btrim(p_reason) where id = p_id;
  perform public.log_activity(h.task_id, 'handoff_escalated', jsonb_build_object('user_id', h.assignee_id, 'reason', btrim(p_reason)));
  perform public.notify(v_mgr, h.task_id, 'handoff', jsonb_build_object('title', v_title, 'kind', 'escalated', 'user_id', h.assignee_id, 'reason', btrim(p_reason)));
  perform set_config('app.handoff_ok', '', true);
  return 'escalated';
end $$;

-- the team manager: hand it to someone in the team, or refuse it with a reason
create or replace function public.decide_handoff(p_id uuid, p_accept boolean, p_user uuid default null, p_reason text default null)
returns text language plpgsql security definer set search_path = public as $$
declare h task_handoffs; v_title text; v_to uuid;
begin
  select * into h from task_handoffs where id = p_id;
  if not found or h.status not in ('escalated', 'pending') then raise exception 'not allowed' using errcode = '42501'; end if;
  if not (public.is_admin() or exists (select 1 from teams where id = h.to_team and manager_id = auth.uid())) then raise exception 'not allowed' using errcode = '42501'; end if;
  select title into v_title from tasks where id = h.task_id;
  perform set_config('app.handoff_ok', '1', true);
  if p_accept then
    v_to := coalesce(p_user, h.assignee_id);
    if public.team_of(v_to) is distinct from h.to_team and not public.is_admin() then raise exception 'not_in_team' using hint = 'اختار حد من التيم.'; end if;
    if v_to <> h.assignee_id then
      delete from task_assignees where task_id = h.task_id and user_id = h.assignee_id;
      insert into task_assignees (task_id, user_id, assigned_by, state) values (h.task_id, v_to, auth.uid(), 'accepted')
        on conflict (task_id, user_id) do update set state = 'accepted';
    else
      update task_assignees set state = 'accepted' where task_id = h.task_id and user_id = h.assignee_id;
    end if;
    update task_handoffs set status = 'accepted', decided_by = auth.uid(), decided_at = now(), final_user = v_to where id = p_id;
    perform public.log_activity(h.task_id, 'handoff_accepted', jsonb_build_object('user_id', v_to, 'by_manager', true));
    perform public.notify(h.from_user, h.task_id, 'handoff', jsonb_build_object('title', v_title, 'kind', 'accepted', 'user_id', v_to));
    if v_to <> h.assignee_id then perform public.notify(h.assignee_id, h.task_id, 'handoff', jsonb_build_object('title', v_title, 'kind', 'moved', 'user_id', v_to)); end if;
    perform set_config('app.handoff_ok', '', true);
    return 'accepted';
  end if;
  if nullif(btrim(coalesce(p_reason, '')), '') is null then raise exception 'reason_required' using hint = 'لازم تكتب سبب الرفض.'; end if;
  delete from task_assignees where task_id = h.task_id and user_id = h.assignee_id;
  update task_handoffs set status = 'rejected', manager_reason = btrim(p_reason), decided_by = auth.uid(), decided_at = now() where id = p_id;
  perform public.log_activity(h.task_id, 'handoff_rejected', jsonb_build_object('user_id', h.assignee_id, 'reason', btrim(p_reason)));
  perform public.notify(h.from_user, h.task_id, 'handoff', jsonb_build_object('title', v_title, 'kind', 'rejected', 'reason', btrim(p_reason)));
  perform public.notify(h.assignee_id, h.task_id, 'handoff', jsonb_build_object('title', v_title, 'kind', 'rejected', 'reason', btrim(p_reason)));
  perform public.notify((select manager_id from teams where id = h.from_team), h.task_id, 'handoff', jsonb_build_object('title', v_title, 'kind', 'rejected', 'reason', btrim(p_reason)));
  perform set_config('app.handoff_ok', '', true);
  return 'rejected';
end $$;
revoke all on function public.respond_handoff(uuid, boolean, text) from public, anon;
revoke all on function public.decide_handoff(uuid, boolean, uuid, text) from public, anon;
grant execute on function public.respond_handoff(uuid, boolean, text) to authenticated;
grant execute on function public.decide_handoff(uuid, boolean, uuid, text) to authenticated;

-- ---------- cancel instead of delete ----------
alter table public.tasks add column if not exists cancel_reason text;
-- a new name (not an overload) so restore_task's 2-argument call stays unambiguous
create or replace function public._set_archived3(p_task uuid, p_kind text, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $function$
begin
  perform set_config('app.archive_ok', '1', true);
  update public.tasks set archived_at = case when p_kind is null then null else now() end,
                          archived_by = case when p_kind is null then null else auth.uid() end,
                          archive_kind = p_kind,
                          cancel_reason = case when p_kind = 'deleted' then nullif(btrim(coalesce(p_reason, '')), '') else null end
   where id = p_task;
  perform set_config('app.archive_ok', '', true);
  perform public.log_activity(p_task, case when p_kind = 'deleted' then 'cancelled' else coalesce(p_kind, 'restored') end,
    case when p_kind = 'deleted' then jsonb_build_object('reason', nullif(btrim(coalesce(p_reason, '')), '')) else '{}'::jsonb end);
end $function$;
create or replace function public.archive_task(p_task uuid, p_kind text default 'archived', p_reason text default null)
returns text language plpgsql security definer set search_path = public as $function$
declare t public.tasks;
begin
  if auth.uid() is null or p_kind not in ('archived', 'deleted') then raise exception 'not allowed'; end if;
  select * into t from public.tasks where id = p_task;
  if not found or not (public.can_work_task(p_task) or public.can_delete_task(p_task)) then raise exception 'not allowed'; end if;
  if t.archived_at is not null then return t.archive_kind; end if;
  if p_kind = 'deleted' and nullif(btrim(coalesce(p_reason, '')), '') is null then
    raise exception 'reason_required' using hint = 'اكتب سبب الإلغاء.';
  end if;
  if p_kind = 'archived' or public.can_delete_task(p_task) then
    perform public._set_archived3(p_task, p_kind, p_reason);
    update public.task_delete_requests set status = 'cancelled', decided_at = now(), decided_by = auth.uid()
     where task_id = p_task and status = 'pending';
    return p_kind;
  end if;
  if exists (select 1 from public.task_delete_requests where task_id = p_task and status = 'pending') then return 'requested'; end if;
  insert into public.task_delete_requests (task_id, requested_by, reason) values (p_task, auth.uid(), btrim(p_reason));
  perform public.log_activity(p_task, 'cancel_requested', jsonb_build_object('reason', btrim(p_reason)));
  perform public.notify(coalesce(t.created_by, (select id from public.profiles where is_admin and active order by created_at limit 1)),
    p_task, 'delete_request', jsonb_build_object('title', t.title, 'reason', btrim(p_reason), 'by', auth.uid()));
  return 'requested';
end $function$;
create or replace function public.decide_delete_request(p_req uuid, p_approve boolean)
returns text language plpgsql security definer set search_path = public as $function$
declare r public.task_delete_requests; t public.tasks;
begin
  select * into r from public.task_delete_requests where id = p_req;
  if not found or r.status <> 'pending' or not public.can_delete_task(r.task_id) then raise exception 'not allowed'; end if;
  select * into t from public.tasks where id = r.task_id;
  update public.task_delete_requests
     set status = case when p_approve then 'approved' else 'rejected' end, decided_by = auth.uid(), decided_at = now()
   where id = p_req;
  if p_approve and t.archived_at is null then perform public._set_archived3(r.task_id, 'deleted', coalesce(r.reason, 'طلب إلغاء')); end if;
  if not p_approve then perform public.log_activity(r.task_id, 'cancel_rejected', '{}'::jsonb); end if;
  perform public.notify(r.requested_by, r.task_id, 'delete_decision', jsonb_build_object('title', t.title, 'approved', p_approve));
  return case when p_approve then 'approved' else 'rejected' end;
end $function$;
-- only admins remove a task for good
create or replace function public.restore_task(p_task uuid)
returns void language plpgsql security definer set search_path = public as $$
declare t public.tasks;
begin
  select * into t from public.tasks where id = p_task;
  if not found or t.archived_at is null then return; end if;
  if not (public.can_delete_task(p_task) or (t.archive_kind = 'archived' and public.can_work_task(p_task))) then
    raise exception 'not allowed';
  end if;
  perform public._set_archived3(p_task, null);
end $$;
alter policy "tasks delete" on public.tasks using (public.is_admin());

-- ---------- attendance per team ----------
alter table public.attendance_takers add column if not exists team_id uuid references public.teams(id) on delete cascade;
alter table public.attendance_sessions add column if not exists team_id uuid references public.teams(id) on delete cascade;
alter table public.attendance drop constraint if exists attendance_day_fkey;
alter table public.attendance_sessions drop constraint if exists attendance_sessions_pkey;
alter table public.attendance_sessions add column if not exists id uuid not null default gen_random_uuid();
do $$ begin alter table public.attendance_sessions add constraint attendance_sessions_pkey primary key (id); exception when others then null; end $$;
create unique index if not exists attendance_sessions_day_team on public.attendance_sessions(day, coalesce(team_id, '00000000-0000-0000-0000-000000000000'::uuid));
-- may the current user take attendance for this team? (admins, the team's manager, takers of that team or of every team)
create or replace function public.can_take_attendance(p_team uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin()
    or (p_team is not null and exists (select 1 from teams where id = p_team and manager_id = auth.uid()))
    or exists (select 1 from attendance_takers where user_id = auth.uid() and (team_id is null or team_id is not distinct from p_team));
$$;
create or replace function public.save_team_attendance(p_day date, p_team uuid, p_rows jsonb)
returns integer language plpgsql security definer set search_path = public as $function$
declare uid uuid := auth.uid(); n int; members uuid[];
begin
  if not public.can_take_attendance(p_team) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_day > (now() at time zone 'Africa/Cairo')::date then raise exception 'لا يمكن تسجيل غياب ليوم في المستقبل'; end if;
  select coalesce(array_agg(id), '{}') into members from profiles where team_id is not distinct from p_team;
  insert into attendance_sessions (day, team_id, taken_by, updated_by) values (p_day, p_team, uid, uid)
    on conflict (day, coalesce(team_id, '00000000-0000-0000-0000-000000000000'::uuid)) do update set updated_by = uid, updated_at = now();
  delete from attendance where day = p_day and user_id = any(members);
  insert into attendance (day, user_id, status)
    select p_day, (r->>'user_id')::uuid, r->>'status' from jsonb_array_elements(p_rows) r
    where (r->>'user_id')::uuid = any(members);
  get diagnostics n = row_count;
  delete from notifications nt
   where nt.type = 'absent' and nt.data->>'day' = p_day::text and nt.user_id = any(members)
     and not exists (select 1 from attendance a where a.day = p_day and a.user_id = nt.user_id and a.status = 'absent');
  return n;
end $function$;
revoke all on function public.save_team_attendance(date, uuid, jsonb) from public, anon;
grant execute on function public.save_team_attendance(date, uuid, jsonb) to authenticated;
create or replace function public.clear_team_attendance(p_day date, p_team uuid)
returns void language plpgsql security definer set search_path = public as $function$
declare members uuid[];
begin
  if not public.can_take_attendance(p_team) then raise exception 'not allowed' using errcode = '42501'; end if;
  select coalesce(array_agg(id), '{}') into members from profiles where team_id is not distinct from p_team;
  delete from attendance where day = p_day and user_id = any(members);
  delete from notifications where type = 'absent' and data->>'day' = p_day::text and user_id = any(members);
  delete from attendance_sessions where day = p_day and team_id is not distinct from p_team;
end $function$;
revoke all on function public.clear_team_attendance(date, uuid) from public, anon;
grant execute on function public.clear_team_attendance(date, uuid) to authenticated;
-- deleting a whole session no longer wipes other teams' notifications
drop trigger if exists sessions_retract on public.attendance_sessions;

-- ---------- points / performance only count accepted assignments ----------
create or replace function public.team_points(p_days integer default null)
returns table(user_id uuid, points integer, on_time integer, late integer, no_deadline integer, overdue integer, done_total integer)
language sql stable security definer set search_path = public as $$
  with today as (select (now() at time zone 'Africa/Cairo')::date as d),
  rows as (
    select a.user_id, t.status, t.deadline, t.completed_at,
           (t.completed_at at time zone 'Africa/Cairo')::date as done_day,
           case t.priority when 'high' then 15 when 'low' then 6 else 10 end as w
    from public.task_assignees a join public.tasks t on t.id = a.task_id
    where a.state = 'accepted' and (t.archived_at is null or (t.archive_kind = 'archived' and t.status = 'done'))
  ),
  agg as (
    select p.id,
      count(*) filter (where r.status = 'done' and r.deadline is not null and r.done_day <= r.deadline and (p_days is null or r.completed_at >= now() - make_interval(days => p_days))) as on_time,
      count(*) filter (where r.status = 'done' and r.deadline is not null and r.done_day > r.deadline and (p_days is null or r.completed_at >= now() - make_interval(days => p_days))) as late,
      count(*) filter (where r.status = 'done' and r.deadline is null and (p_days is null or r.completed_at >= now() - make_interval(days => p_days))) as no_dl,
      count(*) filter (where r.status not in ('done', 'backlog') and r.deadline is not null and r.deadline < (select d from today)) as overdue,
      coalesce(sum(case
        when r.status <> 'done' or not (p_days is null or r.completed_at >= now() - make_interval(days => p_days)) then 0
        when r.deadline is not null and r.done_day <= r.deadline then r.w
        else ceil(r.w / 2.0) end), 0) as pts
    from public.profiles p left join rows r on r.user_id = p.id
    where p.active and public.is_active()
    group by p.id
  )
  select id, greatest(0, pts - 2 * overdue)::int, on_time::int, late::int, no_dl::int, overdue::int, (on_time + late + no_dl)::int from agg;
$$;

-- ---------- notification text ----------
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check CHECK ((type = ANY (ARRAY['assigned'::text, 'comment'::text, 'completed'::text, 'due_soon'::text, 'absent'::text, 'thanks'::text, 'mention'::text, 'delete_request'::text, 'delete_decision'::text, 'okr'::text, 'milestone'::text, 'one_on_one'::text, 'kudos'::text, 'handoff'::text])));

do $$ begin
  begin alter publication supabase_realtime add table public.teams; exception when others then null; end;
  begin alter publication supabase_realtime add table public.task_handoffs; exception when others then null; end;
end $$;

create or replace function public.push_on_notification()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare actor text; lang text; t text := coalesce(new.data->>'title', ''); body text; url text := '/#/tasks';
  at_txt text := coalesce(to_char((new.data->>'at')::timestamptz at time zone 'Africa/Cairo', 'DD/MM HH24:MI'), '');
begin
  select full_name into actor from profiles where id = new.actor_id;
  select coalesce(pref_lang, 'ar') into lang from profiles where id = new.user_id;
  actor := coalesce(actor, case when lang = 'en' then 'Someone' else 'حد' end);
  if new.task_id is not null then url := '/#/tasks?task=' || new.task_id; end if;
  body := case new.type
    when 'assigned'  then case when lang = 'en' then actor || ' assigned you «' || t || '»' else actor || ' أسند لك «' || t || '»' end
    when 'comment'   then (case when lang = 'en' then actor || ' commented on «' || t || '»' else actor || ' علّق على «' || t || '»' end)
                          || coalesce(': ' || nullif(new.data->>'excerpt', ''), '')
    when 'mention'   then (case when lang = 'en' then actor || ' mentioned you on «' || t || '»' else actor || ' عمل لك منشن في «' || t || '»' end)
                          || coalesce(': ' || nullif(new.data->>'excerpt', ''), '')
    when 'completed' then case when lang = 'en' then actor || ' completed «' || t || '»' else actor || ' خلّص «' || t || '»' end
    when 'due_soon'  then case when lang = 'en' then '«' || t || '» is due tomorrow' else 'موعد تسليم «' || t || '» بكرة' end
    when 'absent'    then case when lang = 'en' then 'You were marked absent from the ' || coalesce(new.data->>'day', '') || ' stand-up (−3 points)' else 'اتسجلت غايب عن استاند أب ' || coalesce(new.data->>'day', '') || ' (−3 نقاط)' end
    when 'thanks'    then (case when lang = 'en' then actor || ' gave you +' || coalesce(new.data->>'points', '') || ' thank-you points' else actor || ' اداك +' || coalesce(new.data->>'points', '') || ' نقطة شكر' end)
                          || coalesce(' — ' || nullif(new.data->>'reason', ''), '')
    when 'delete_request' then (case when lang = 'en' then actor || ' asks to cancel «' || t || '» — approve or reject' else actor || ' طالب يلغي «' || t || '» — وافق أو ارفض' end)
                          || coalesce(' — ' || nullif(new.data->>'reason', ''), '')
    when 'delete_decision' then case when (new.data->>'approved')::boolean
                          then case when lang = 'en' then actor || ' approved cancelling «' || t || '»' else actor || ' وافق على إلغاء «' || t || '»' end
                          else case when lang = 'en' then actor || ' rejected cancelling «' || t || '»' else actor || ' رفض إلغاء «' || t || '»' end end
    when 'okr' then case when lang = 'en' then actor || ' set you a new OKR «' || t || '»' else actor || ' حط لك هدف جديد «' || t || '»' end
    when 'milestone' then case when lang = 'en' then actor || ' added you to the milestone «' || t || '»' else actor || ' ضافك على الهدف المرحلي «' || t || '»' end
    when 'one_on_one' then case new.data->>'kind'
      when 'scheduled' then case when lang = 'en' then actor || ' scheduled one-to-ones with you, first on ' || at_txt else actor || ' حدد معاك اجتماع فردي، أول مرة ' || at_txt end
      when 'done' then case when lang = 'en' then 'One-to-one with ' || actor || ' is done — ' || coalesce(new.data->>'actions', '0') || ' action item(s)' else 'خلص الاجتماع الفردي مع ' || actor || ' — ' || coalesce(new.data->>'actions', '0') || ' نقطة متفق عليها' end
      when 'day' then case when lang = 'en' then 'One-to-one with ' || actor || ' on ' || at_txt || ' — add your points' else 'اجتماعك الفردي مع ' || actor || ' ' || at_txt || ' — ضيف نقطك' end
      when 'hour' then case when lang = 'en' then 'One-to-one with ' || actor || ' in less than an hour' else 'اجتماعك الفردي مع ' || actor || ' كمان أقل من ساعة' end
      when 'moved' then case when lang = 'en' then actor || ' moved your one-to-one to ' || at_txt else actor || ' غيّر ميعاد الاجتماع الفردي لـ ' || at_txt end
      when 'cancelled' then case when lang = 'en' then actor || ' cancelled the one-to-one on ' || at_txt else actor || ' لغى الاجتماع الفردي بتاع ' || at_txt end
      else 'One-to-one' end
    when 'kudos' then (case when lang = 'en' then actor || ' thanked you' else actor || ' شكرك' end) || coalesce(': ' || nullif(new.data->>'reason', ''), '')
    when 'handoff' then case new.data->>'kind'
      when 'request' then case when lang = 'en' then actor || ' (another team) wants to assign you «' || t || '» — accept or refuse' else actor || ' من تيم تاني عايز يسندلك «' || t || '» — اقبل أو ارفض' end
      when 'accepted' then case when lang = 'en' then actor || ' accepted «' || t || '»' else actor || ' قبل «' || t || '»' end
      when 'escalated' then (case when lang = 'en' then actor || ' refused «' || t || '» — your decision' else actor || ' رفض «' || t || '» — محتاج قرارك' end) || coalesce(': ' || nullif(new.data->>'reason', ''), '')
      when 'rejected' then (case when lang = 'en' then actor || ' refused «' || t || '»' else actor || ' رفض «' || t || '»' end) || coalesce(': ' || nullif(new.data->>'reason', ''), '')
      when 'moved' then case when lang = 'en' then actor || ' gave «' || t || '» to someone else in the team' else actor || ' حوّل «' || t || '» لحد تاني في التيم' end
      else t end
    else t end;
  if new.type in ('absent', 'thanks') then url := '/#/attendance'; end if;
  if new.type = 'okr' then url := '/#/okrs'; end if;
  if new.type = 'milestone' then url := '/#/milestones'; end if;
  if new.type = 'one_on_one' then url := '/#/oneonone?m=' || coalesce(new.data->>'meeting_id', ''); end if;
  if new.type = 'kudos' then url := '/#/home'; end if;
  perform public.send_push(new.user_id, 'Digital Team Tasks Tracker', body, url, 'n-' || new.id);
  return new;
end $function$;


-- =====================================================================
-- 23. v37 — teams under teams
-- =====================================================================
-- v37: a team can sit under another team (org chart nests them); a parent team's manager also leads its sub-teams
alter table public.teams add column if not exists parent_id uuid references public.teams(id) on delete set null;
create index if not exists teams_parent_idx on public.teams(parent_id);

-- no loops: a team can't sit under itself or under one of its own sub-teams
create or replace function public.teams_no_cycle()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.parent_id is null then return new; end if;
  if new.parent_id = new.id or exists (
    with recursive up(id) as (select new.parent_id union select t.parent_id from teams t join up on t.id = up.id where t.parent_id is not null)
    select 1 from up where id = new.id) then
    raise exception 'team_cycle' using hint = 'مينفعش التيم يبقى تحت نفسه أو تحت تيم تابع له.';
  end if;
  return new;
end $$;
drop trigger if exists teams_no_cycle on public.teams;
create trigger teams_no_cycle before insert or update of parent_id on public.teams for each row execute function public.teams_no_cycle();

-- the manager of p_user's team or of any team above it
create or replace function public.leads_team_of(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  with recursive up(id, depth) as (
    select team_id, 0 from profiles where id = p_user and team_id is not null
    union all
    select t.parent_id, up.depth + 1 from teams t join up on t.id = up.id where t.parent_id is not null and up.depth < 20)
  select auth.uid() is not null and exists (select 1 from up join teams t on t.id = up.id where t.manager_id = auth.uid());
$$;
-- attendance: a parent team's manager can take its sub-teams' attendance too
create or replace function public.can_take_attendance(p_team uuid)
returns boolean language sql stable security definer set search_path = public as $$
  with recursive up(id, depth) as (
    select p_team, 0 where p_team is not null
    union all
    select t.parent_id, up.depth + 1 from teams t join up on t.id = up.id where t.parent_id is not null and up.depth < 20)
  select public.is_admin()
    or exists (select 1 from up join teams t on t.id = up.id where t.manager_id = auth.uid())
    or exists (select 1 from attendance_takers where user_id = auth.uid() and (team_id is null or team_id is not distinct from p_team));
$$;

-- =====================================================================
-- 24. v38 — approval, recurring tasks, stand-ups, escalation, digest, hand-over, onboarding, calendar, analytics
-- =====================================================================
-- =====================================================================
-- v38 — workload, optional approval, recurring tasks, onboarding & hand-over,
--        escalation / unblocked / weekly digest notifications, written stand-ups,
--        calendar feed tokens, analytics, nav preference
-- =====================================================================

-- ---------- nav preference ----------
alter table public.profiles add column if not exists pref_nav text not null default 'top';
alter table public.profiles drop constraint if exists profiles_pref_nav_check;
alter table public.profiles add constraint profiles_pref_nav_check check (pref_nav in ('top', 'side'));

-- ---------- notification types ----------
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type = any (array[
  'assigned','comment','completed','due_soon','absent','thanks','mention','delete_request','delete_decision',
  'okr','milestone','one_on_one','kudos','handoff',
  'approval','escalation','unblocked','digest','blocker']));

-- ---------- 1) workload: open / overdue / due this week per person (counts only) ----------
create or replace function public.workload()
returns table(user_id uuid, open_count int, overdue int, due_week int)
language sql stable security definer set search_path = public as $$
  with today as (select (now() at time zone 'Africa/Cairo')::date d)
  select p.id,
    count(t.id) filter (where t.id is not null)::int,
    count(t.id) filter (where t.deadline < (select d from today))::int,
    count(t.id) filter (where t.deadline between (select d from today) and (select d from today) + 6)::int
  from profiles p
  left join task_assignees a on a.user_id = p.id and a.state = 'accepted'
  left join tasks t on t.id = a.task_id and t.archived_at is null and t.status not in ('done', 'backlog')
  where p.active and public.is_active()
  group by p.id;
$$;
revoke all on function public.workload() from public, anon;
grant execute on function public.workload() to authenticated;

-- ---------- 2) optional approval before a task counts as done ----------
alter table public.tasks add column if not exists needs_approval boolean not null default false;
alter table public.tasks add column if not exists approval_state text;
alter table public.tasks add column if not exists approval_note text;
alter table public.tasks add column if not exists approved_by uuid references public.profiles(id) on delete set null;
alter table public.tasks add column if not exists approved_at timestamptz;
alter table public.tasks drop constraint if exists tasks_approval_state_check;
alter table public.tasks add constraint tasks_approval_state_check check (approval_state is null or approval_state in ('pending', 'approved', 'returned'));

create or replace function public.tasks_b_approval()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'done' and (tg_op = 'INSERT' or old.status is distinct from 'done') then
    if new.needs_approval and auth.uid() is not null and auth.uid() <> new.created_by then
      new.approval_state := 'pending'; new.approved_by := null; new.approved_at := null;
    elsif new.needs_approval then
      new.approval_state := 'approved'; new.approved_by := coalesce(auth.uid(), new.created_by); new.approved_at := now();
    end if;
  elsif tg_op = 'UPDATE' and old.status = 'done' and new.status <> 'done'
        and new.approval_state is not distinct from old.approval_state then
    new.approval_state := null; new.approved_by := null; new.approved_at := null;
  end if;
  if not new.needs_approval and new.approval_state = 'pending' then
    new.approval_state := 'approved'; new.approved_by := auth.uid(); new.approved_at := now();
  end if;
  return new;
end $$;
drop trigger if exists tasks_b_approval on public.tasks;
create trigger tasks_b_approval before insert or update on public.tasks for each row execute function public.tasks_b_approval();

-- tell people whose task was waiting on this one that they can start
create or replace function public.notify_unblocked(p_task uuid, p_title text)
returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in
    select distinct a.user_id, b.id, b.title from task_links l
    join tasks b on b.id = l.task_id and b.archived_at is null and b.status <> 'done'
    join task_assignees a on a.task_id = b.id and a.state = 'accepted'
    where l.other_id = p_task and l.kind = 'blocked_by'
  loop
    perform public.notify(r.user_id, r.id, 'unblocked', jsonb_build_object('title', r.title, 'blocker', p_title),
                          'unblock:' || r.id || ':' || p_task || ':' || r.user_id);
  end loop;
end $$;
revoke all on function public.notify_unblocked(uuid, text) from public, anon, authenticated;

create or replace function public.tasks_audit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.log_activity(new.id, 'created', jsonb_build_object('title', new.title));
    return new;
  end if;
  if new.status is distinct from old.status then
    perform public.log_activity(new.id, 'status', jsonb_build_object('from', old.status, 'to', new.status));
    if new.status = 'done' then
      if new.approval_state = 'pending' then
        perform public.notify(new.created_by, new.id, 'approval', jsonb_build_object('title', new.title, 'kind', 'request'));
      else
        perform public.notify(new.created_by, new.id, 'completed', jsonb_build_object('title', new.title));
      end if;
      if coalesce(new.approval_state, '') <> 'pending' then perform public.notify_unblocked(new.id, new.title); end if;
    end if;
  elsif new.progress is distinct from old.progress then
    perform public.log_activity(new.id, 'progress', jsonb_build_object('from', old.progress, 'to', new.progress));
  end if;
  if new.approval_state is distinct from old.approval_state and new.approval_state = 'approved' and old.approval_state = 'pending' then
    perform public.notify_unblocked(new.id, new.title);
  end if;
  if new.approval_state is distinct from old.approval_state and new.approval_state in ('approved', 'returned') then
    perform public.log_activity(new.id, 'approval', jsonb_build_object('to', new.approval_state, 'note', new.approval_note));
  end if;
  if new.deadline is distinct from old.deadline then
    perform public.log_activity(new.id, 'deadline', jsonb_build_object('from', old.deadline, 'to', new.deadline));
  end if;
  if new.title is distinct from old.title then
    perform public.log_activity(new.id, 'title', jsonb_build_object('from', old.title, 'to', new.title));
  end if;
  if new.priority is distinct from old.priority then
    perform public.log_activity(new.id, 'priority', jsonb_build_object('from', old.priority, 'to', new.priority));
  end if;
  if new.project_id is distinct from old.project_id then
    perform public.log_activity(new.id, 'project', jsonb_build_object('to', (select name from public.projects where id = new.project_id)));
  end if;
  return new;
end $$;

-- approve / return a finished task (creator, their managers, admin)
create or replace function public.decide_approval(p_task uuid, p_ok boolean, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare t record; r record;
begin
  select * into t from tasks where id = p_task;
  if t.id is null then raise exception 'not_found'; end if;
  if not (public.is_admin() or t.created_by = auth.uid() or public.is_ancestor(auth.uid(), t.created_by)) then
    raise exception 'forbidden' using hint = 'الموافقة للي أسند المهمة أو مديره.';
  end if;
  if t.approval_state is distinct from 'pending' then raise exception 'not_pending' using hint = 'المهمة دي مش مستنية موافقة.'; end if;
  if not p_ok and coalesce(btrim(p_note), '') = '' then raise exception 'note_required' using hint = 'اكتب ليه بترجّعها.'; end if;
  if p_ok then
    update tasks set approval_state = 'approved', approved_by = auth.uid(), approved_at = now(), approval_note = nullif(btrim(p_note), '') where id = p_task;
  else
    update tasks set status = 'in_progress', status_id = null, approval_state = 'returned', approval_note = btrim(p_note),
                     approved_by = null, approved_at = null where id = p_task;
  end if;
  for r in select user_id from task_assignees where task_id = p_task and state = 'accepted' loop
    perform public.notify(r.user_id, p_task, 'approval',
      jsonb_build_object('title', t.title, 'kind', case when p_ok then 'approved' else 'returned' end, 'note', nullif(btrim(p_note), '')));
  end loop;
end $$;
revoke all on function public.decide_approval(uuid, boolean, text) from public, anon;
grant execute on function public.decide_approval(uuid, boolean, text) to authenticated;

-- points: a task waiting for approval doesn't count yet
create or replace function public.team_points(p_days integer default null)
returns table(user_id uuid, points integer, on_time integer, late integer, no_deadline integer, overdue integer, done_total integer)
language sql stable security definer set search_path = public as $$
  with today as (select (now() at time zone 'Africa/Cairo')::date as d),
  rows as (
    select a.user_id, t.status, t.deadline, t.completed_at,
           (t.completed_at at time zone 'Africa/Cairo')::date as done_day,
           case t.priority when 'high' then 15 when 'low' then 6 else 10 end as w
    from public.task_assignees a join public.tasks t on t.id = a.task_id
    where a.state = 'accepted' and (t.archived_at is null or (t.archive_kind = 'archived' and t.status = 'done'))
      and coalesce(t.approval_state, '') <> 'pending'
  ),
  agg as (
    select p.id,
      count(*) filter (where r.status = 'done' and r.deadline is not null and r.done_day <= r.deadline and (p_days is null or r.completed_at >= now() - make_interval(days => p_days))) as on_time,
      count(*) filter (where r.status = 'done' and r.deadline is not null and r.done_day > r.deadline and (p_days is null or r.completed_at >= now() - make_interval(days => p_days))) as late,
      count(*) filter (where r.status = 'done' and r.deadline is null and (p_days is null or r.completed_at >= now() - make_interval(days => p_days))) as no_dl,
      count(*) filter (where r.status not in ('done', 'backlog') and r.deadline is not null and r.deadline < (select d from today)) as overdue,
      coalesce(sum(case
        when r.status <> 'done' or not (p_days is null or r.completed_at >= now() - make_interval(days => p_days)) then 0
        when r.deadline is not null and r.done_day <= r.deadline then r.w
        else ceil(r.w / 2.0) end), 0) as pts
    from public.profiles p left join rows r on r.user_id = p.id
    where p.active and public.is_active()
    group by p.id
  )
  select id, greatest(0, pts - 2 * overdue)::int, on_time::int, late::int, no_dl::int, overdue::int, (on_time + late + no_dl)::int from agg;
$$;

-- same rules over a date range (quarterly review)
create or replace function public.points_between(p_from date, p_to date)
returns table(user_id uuid, points integer, on_time integer, late integer, no_deadline integer, done_total integer)
language sql stable security definer set search_path = public as $$
  with rows as (
    select a.user_id, t.deadline, (t.completed_at at time zone 'Africa/Cairo')::date as done_day,
           case t.priority when 'high' then 15 when 'low' then 6 else 10 end as w
    from public.task_assignees a join public.tasks t on t.id = a.task_id
    where a.state = 'accepted' and t.status = 'done' and coalesce(t.approval_state, '') <> 'pending'
      and (t.archived_at is null or t.archive_kind = 'archived')
      and (t.completed_at at time zone 'Africa/Cairo')::date between p_from and p_to
  )
  select p.id,
    coalesce(sum(case when r.deadline is not null and r.done_day <= r.deadline then r.w when r.w is null then 0 else ceil(r.w / 2.0) end), 0)::int,
    count(*) filter (where r.deadline is not null and r.done_day <= r.deadline)::int,
    count(*) filter (where r.deadline is not null and r.done_day > r.deadline)::int,
    count(*) filter (where r.w is not null and r.deadline is null)::int,
    count(r.w)::int
  from public.profiles p left join rows r on r.user_id = p.id
  where public.is_active()
  group by p.id;
$$;
revoke all on function public.points_between(date, date) from public, anon;
grant execute on function public.points_between(date, date) to authenticated;
-- ---------- 3) recurring tasks ----------
create table if not exists public.task_recurrences (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 300),
  description text,
  priority text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  project_id uuid references public.projects(id) on delete set null,
  assignees uuid[] not null default '{}',
  needs_approval boolean not null default false,
  freq text not null check (freq in ('daily', 'weekly', 'monthly')),
  weekday int check (weekday between 0 and 6),
  monthday int check (monthday between 1 and 28),
  due_days int not null default 0 check (due_days between 0 and 60),
  next_run date,
  last_run date,
  last_task uuid references public.tasks(id) on delete set null,
  active boolean not null default true,
  created_by uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.task_recurrences to authenticated;
create index if not exists task_recurrences_next_idx on public.task_recurrences(next_run) where active;

-- next occurrence strictly after p_from (daily = working days Sun–Thu)
create or replace function public.recur_next(p_freq text, p_weekday int, p_monthday int, p_from date)
returns date language plpgsql immutable as $$
declare d date := p_from + 1; m date;
begin
  if p_freq = 'daily' then
    while extract(dow from d) in (5, 6) loop d := d + 1; end loop;
    return d;
  elsif p_freq = 'weekly' then
    while extract(dow from d) <> coalesce(p_weekday, 0) loop d := d + 1; end loop;
    return d;
  else
    m := make_date(extract(year from p_from)::int, extract(month from p_from)::int, coalesce(p_monthday, 1));
    if m <= p_from then m := (m + interval '1 month')::date; end if;
    return m;
  end if;
end $$;

create or replace function public.recurrences_prepare()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then new.created_by := coalesce(auth.uid(), new.created_by); end if;
  if new.freq = 'weekly' and new.weekday is null then raise exception 'weekday_required' using hint = 'اختار يوم التكرار.'; end if;
  if new.freq = 'monthly' and new.monthday is null then raise exception 'monthday_required' using hint = 'اختار يوم الشهر.'; end if;
  if array_length(new.assignees, 1) is null then raise exception 'assignees_required' using hint = 'اختار مسؤول واحد على الأقل.'; end if;
  -- first run: the given date (not before today), else the next matching day from today on;
  -- changing the rhythm later picks the next matching day after today
  if tg_op = 'INSERT' then
    if new.next_run is null or new.next_run < (now() at time zone 'Africa/Cairo')::date then
      new.next_run := public.recur_next(new.freq, new.weekday, new.monthday, (now() at time zone 'Africa/Cairo')::date - 1);
    end if;
  elsif new.freq is distinct from old.freq or new.weekday is distinct from old.weekday or new.monthday is distinct from old.monthday then
    new.next_run := public.recur_next(new.freq, new.weekday, new.monthday, (now() at time zone 'Africa/Cairo')::date);
  end if;
  return new;
end $$;
drop trigger if exists recurrences_prepare on public.task_recurrences;
create trigger recurrences_prepare before insert or update on public.task_recurrences for each row execute function public.recurrences_prepare();

alter table public.task_recurrences enable row level security;
drop policy if exists "recur read" on public.task_recurrences;
drop policy if exists "recur insert" on public.task_recurrences;
drop policy if exists "recur update" on public.task_recurrences;
drop policy if exists "recur delete" on public.task_recurrences;
create policy "recur read" on public.task_recurrences for select to authenticated
  using (created_by = auth.uid() or public.is_admin() or public.is_ancestor(auth.uid(), created_by) or auth.uid() = any(assignees));
create policy "recur insert" on public.task_recurrences for insert to authenticated
  with check (created_by = auth.uid() and public.is_active());
create policy "recur update" on public.task_recurrences for update to authenticated
  using (created_by = auth.uid() or public.is_admin()) with check (true);
create policy "recur delete" on public.task_recurrences for delete to authenticated
  using (created_by = auth.uid() or public.is_admin());

-- cron: make today's tasks; runs each rule as its creator so assignment rules & notifications behave the same
create or replace function public.run_recurrences()
returns int language plpgsql security definer set search_path = public as $$
declare r record; v_today date := (now() at time zone 'Africa/Cairo')::date; v_task uuid; u uuid; n int := 0;
begin
  for r in select * from task_recurrences where active and next_run <= v_today order by created_at loop
    if not exists (select 1 from profiles where id = r.created_by and active) then continue; end if;
    perform set_config('request.jwt.claims', json_build_object('sub', r.created_by, 'role', 'authenticated')::text, true);
    insert into tasks(title, description, priority, project_id, status, start_date, deadline, created_by, needs_approval)
    values (r.title, r.description, r.priority, r.project_id, 'todo', v_today, v_today + r.due_days, r.created_by, r.needs_approval)
    returning id into v_task;
    foreach u in array r.assignees loop
      if exists (select 1 from profiles where id = u and active) then
        insert into task_assignees(task_id, user_id, assigned_by) values (v_task, u, r.created_by) on conflict do nothing;
      end if;
    end loop;
    update task_recurrences set last_run = v_today, last_task = v_task,
      next_run = public.recur_next(r.freq, r.weekday, r.monthday, v_today) where id = r.id;
    n := n + 1;
  end loop;
  perform set_config('request.jwt.claims', '', true);
  return n;
end $$;
revoke all on function public.run_recurrences() from public, anon, authenticated;

-- ---------- 4) onboarding plan for a new employee ----------
create table if not exists public.onboarding_items (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 300),
  description text,
  days int not null default 0 check (days between 0 and 90),
  position int not null default 0,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.onboarding_items to authenticated;
alter table public.onboarding_items enable row level security;
drop policy if exists "onboarding read" on public.onboarding_items;
drop policy if exists "onboarding write" on public.onboarding_items;
create policy "onboarding read" on public.onboarding_items for select to authenticated using (public.is_active());
create policy "onboarding write" on public.onboarding_items for all to authenticated using (public.is_admin()) with check (public.is_admin());
insert into public.onboarding_items(title, description, days, position)
select * from (values
  ('ادخل على كل الحسابات والأدوات اللي هتشتغل عليها', 'الإيميل، والسيستم ده، وأي أدوات تانية الفريق بيستخدمها.', 0, 1),
  ('اتعرّف على الفريق والمشاريع الحالية', 'اقعد مع مديرك وشوف المشاريع شغالة إزاي ومين مسؤول عن إيه.', 2, 2),
  ('اقرا الأهداف (OKRs) بتاعة الربع ده', 'افهم الفريق بيشتغل على إيه وليه.', 3, 3),
  ('أول اجتماع فردي مع مديرك', 'اتكلموا عن التوقعات وأول 30 يوم.', 5, 4),
  ('خلّص أول مهمة صغيرة', 'مهمة بسيطة تتعرف بيها على طريقة الشغل والتسليم.', 7, 5)
) v(title, description, days, position)
where not exists (select 1 from public.onboarding_items);

create or replace function public.start_onboarding(p_user uuid)
returns int language plpgsql security definer set search_path = public as $$
declare it record; v_task uuid; v_today date := (now() at time zone 'Africa/Cairo')::date; n int := 0;
begin
  if not (public.is_admin() or public.is_ancestor(auth.uid(), p_user) or public.leads_team_of(p_user)) then
    raise exception 'forbidden' using hint = 'خطة التعريف لمدير الموظف أو الأدمن.';
  end if;
  perform set_config('app.handoff_ok', '1', true);
  for it in select * from onboarding_items order by position, created_at loop
    insert into tasks(title, description, priority, status, start_date, deadline, created_by)
    values (it.title, it.description, 'medium', 'todo', v_today, v_today + it.days, auth.uid()) returning id into v_task;
    insert into task_assignees(task_id, user_id, assigned_by) values (v_task, p_user, auth.uid());
    n := n + 1;
  end loop;
  perform set_config('app.handoff_ok', '', true);
  return n;
end $$;
revoke all on function public.start_onboarding(uuid) from public, anon;
grant execute on function public.start_onboarding(uuid) to authenticated;

-- ---------- 5) hand over someone's open work (before stopping their account) ----------
create or replace function public.work_summary(p_user uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'tasks', (select count(*) from task_assignees a join tasks t on t.id = a.task_id
              where a.user_id = p_user and t.archived_at is null and t.status <> 'done'),
    'okrs', (select count(*) from okr_members where user_id = p_user),
    'milestones', (select count(*) from milestone_members where user_id = p_user),
    'reports', (select count(*) from profiles where manager_id = p_user and active),
    'projects', (select count(*) from projects where lead_id = p_user and status = 'active'),
    'teams', (select count(*) from teams where manager_id = p_user),
    'series', (select count(*) from oo_series where active and (manager_id = p_user or employee_id = p_user)),
    'recurring', (select count(*) from task_recurrences where active and (created_by = p_user or p_user = any(assignees))))
  where public.is_admin() or public.is_ancestor(auth.uid(), p_user) or public.leads_team_of(p_user);
$$;
revoke all on function public.work_summary(uuid) from public, anon;
grant execute on function public.work_summary(uuid) to authenticated;

create or replace function public.transfer_work(p_from uuid, p_to uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare n_tasks int; n_okr int; n_ms int; n_rep int; n_proj int; n_team int; n_series int; n_rec int;
begin
  if not (public.is_admin() or public.is_ancestor(auth.uid(), p_from) or public.leads_team_of(p_from)) then
    raise exception 'forbidden' using hint = 'نقل الشغل لمدير الموظف أو الأدمن.';
  end if;
  if p_to is null or p_to = p_from or not exists (select 1 from profiles where id = p_to and active) then
    raise exception 'bad_target' using hint = 'اختار موظف نشط تاني.';
  end if;
  perform set_config('app.handoff_ok', '1', true);
  with open_t as (select a.task_id from task_assignees a join tasks t on t.id = a.task_id
                  where a.user_id = p_from and t.archived_at is null and t.status <> 'done'),
  ins as (insert into task_assignees(task_id, user_id, assigned_by) select task_id, p_to, auth.uid() from open_t on conflict do nothing returning 1)
  select count(*) into n_tasks from open_t;
  delete from task_assignees a using tasks t where t.id = a.task_id and a.user_id = p_from and t.archived_at is null and t.status <> 'done';
  insert into okr_members(okr_id, user_id) select okr_id, p_to from okr_members where user_id = p_from on conflict do nothing;
  delete from okr_members where user_id = p_from; get diagnostics n_okr = row_count;
  insert into milestone_members(milestone_id, user_id) select milestone_id, p_to from milestone_members where user_id = p_from on conflict do nothing;
  delete from milestone_members where user_id = p_from; get diagnostics n_ms = row_count;
  update profiles set manager_id = p_to where manager_id = p_from and id <> p_to; get diagnostics n_rep = row_count;
  update projects set lead_id = p_to where lead_id = p_from; get diagnostics n_proj = row_count;
  update teams set manager_id = p_to where manager_id = p_from; get diagnostics n_team = row_count;
  update oo_series set active = false where active and (manager_id = p_from or employee_id = p_from); get diagnostics n_series = row_count;
  update task_recurrences set assignees = array_replace(assignees, p_from, p_to), created_by = case when created_by = p_from then p_to else created_by end
    where p_from = any(assignees) or created_by = p_from; get diagnostics n_rec = row_count;
  perform set_config('app.handoff_ok', '', true);
  return jsonb_build_object('tasks', n_tasks, 'okrs', n_okr, 'milestones', n_ms, 'reports', n_rep, 'projects', n_proj, 'teams', n_team, 'series', n_series, 'recurring', n_rec);
end $$;
revoke all on function public.transfer_work(uuid, uuid) from public, anon;
grant execute on function public.transfer_work(uuid, uuid) to authenticated;
-- ---------- 6) written stand-ups ----------
create table if not exists public.standups (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day date not null default ((now() at time zone 'Africa/Cairo')::date),
  yesterday text check (char_length(yesterday) <= 2000),
  today text check (char_length(today) <= 2000),
  blockers text check (char_length(blockers) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
grant select, insert, update, delete on public.standups to authenticated;
create index if not exists standups_day_idx on public.standups(day);
alter table public.standups enable row level security;
drop policy if exists "standups read" on public.standups;
drop policy if exists "standups insert" on public.standups;
drop policy if exists "standups update" on public.standups;
drop policy if exists "standups delete" on public.standups;
create policy "standups read" on public.standups for select to authenticated using (
  public.is_active() and (user_id = auth.uid() or public.is_admin() or public.is_ancestor(auth.uid(), user_id) or public.leads_team_of(user_id)
    or (public.team_of(user_id) is not null and public.team_of(user_id) = public.team_of(auth.uid()))));
create policy "standups insert" on public.standups for insert to authenticated
  with check (user_id = auth.uid() and public.is_active() and day = (now() at time zone 'Africa/Cairo')::date);
create policy "standups update" on public.standups for update to authenticated
  using (user_id = auth.uid() and day = (now() at time zone 'Africa/Cairo')::date) with check (user_id = auth.uid() and day = (now() at time zone 'Africa/Cairo')::date);
create policy "standups delete" on public.standups for delete to authenticated using (user_id = auth.uid());

create or replace function public.standups_touch()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_mgr uuid;
begin
  new.updated_at := now();
  if coalesce(btrim(new.blockers), '') <> '' and (tg_op = 'INSERT' or new.blockers is distinct from old.blockers) then
    select manager_id into v_mgr from profiles where id = new.user_id;
    perform public.notify(v_mgr, null, 'blocker', jsonb_build_object('excerpt', left(btrim(new.blockers), 140), 'day', new.day),
                          'blk:' || new.user_id || ':' || new.day);
  end if;
  return new;
end $$;
drop trigger if exists standups_touch on public.standups;
create trigger standups_touch before insert or update on public.standups for each row execute function public.standups_touch();
do $$ begin
  begin alter publication supabase_realtime add table public.standups; exception when others then null; end;
end $$;

-- ---------- 7) escalation: overdue 2+ days → the assignee's direct manager ----------
create or replace function public.escalate_overdue()
returns int language plpgsql security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Africa/Cairo')::date; r record; n int := 0;
begin
  for r in
    select t.id, t.title, t.deadline, a.user_id, p.manager_id, p.full_name
    from tasks t join task_assignees a on a.task_id = t.id and a.state = 'accepted'
    join profiles p on p.id = a.user_id and p.active
    join profiles m on m.id = p.manager_id and m.active
    where t.archived_at is null and t.status not in ('done', 'backlog') and t.deadline is not null and t.deadline <= v_today - 2
  loop
    insert into notifications(user_id, task_id, actor_id, type, data, dedupe)
    values (r.manager_id, r.id, r.user_id, 'escalation',
            jsonb_build_object('title', r.title, 'days', v_today - r.deadline, 'who', r.full_name),
            'esc:' || r.id || ':' || r.user_id)
    on conflict (dedupe) do nothing;
    if found then n := n + 1; end if;
  end loop;
  return n;
end $$;
revoke all on function public.escalate_overdue() from public, anon, authenticated;

-- ---------- 8) weekly digest for managers (Thursday) ----------
create or replace function public.manager_digest()
returns int language plpgsql security definer set search_path = public as $$
declare m record; v_today date := (now() at time zone 'Africa/Cairo')::date; v_done int; v_late int; v_blk int; v_appr int; n int := 0;
begin
  for m in select p.id from profiles p where p.active and exists (select 1 from profiles c where c.manager_id = p.id and c.active) loop
    select count(distinct t.id) into v_done from tasks t join task_assignees a on a.task_id = t.id and a.state = 'accepted'
      where t.status = 'done' and t.completed_at >= now() - interval '7 days' and public.is_ancestor(m.id, a.user_id);
    select count(distinct t.id) into v_late from tasks t join task_assignees a on a.task_id = t.id and a.state = 'accepted'
      where t.archived_at is null and t.status not in ('done', 'backlog') and t.deadline < v_today and public.is_ancestor(m.id, a.user_id);
    select count(*) into v_blk from standups s where s.day > v_today - 7 and coalesce(btrim(s.blockers), '') <> '' and public.is_ancestor(m.id, s.user_id);
    select count(*) into v_appr from tasks t where t.approval_state = 'pending' and t.created_by = m.id;
    if v_done + v_late + v_blk + v_appr = 0 then continue; end if;
    insert into notifications(user_id, type, data, dedupe)
    values (m.id, 'digest', jsonb_build_object('done', v_done, 'late', v_late, 'blockers', v_blk, 'approvals', v_appr),
            'digest:' || m.id || ':' || to_char(v_today, 'IYYY-IW'))
    on conflict (dedupe) do nothing;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.manager_digest() from public, anon, authenticated;

-- ---------- 9) calendar feed token ----------
create table if not exists public.calendar_tokens (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  token text not null unique,
  created_at timestamptz not null default now()
);
grant select on public.calendar_tokens to authenticated;
alter table public.calendar_tokens enable row level security;
drop policy if exists "calendar own" on public.calendar_tokens;
create policy "calendar own" on public.calendar_tokens for select to authenticated using (user_id = auth.uid());
create or replace function public.calendar_token(p_reset boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare v text;
begin
  if auth.uid() is null or not public.is_active() then raise exception 'forbidden'; end if;
  select token into v from calendar_tokens where user_id = auth.uid();
  if v is null or p_reset then
    v := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
    insert into calendar_tokens(user_id, token) values (auth.uid(), v)
    on conflict (user_id) do update set token = excluded.token, created_at = now();
  end if;
  return v;
end $$;
revoke all on function public.calendar_token(boolean) from public, anon;
grant execute on function public.calendar_token(boolean) to authenticated;

-- ---------- 10) analytics ----------
-- how long tasks sit in each status (tasks the caller can see, created in the last p_days)
create or replace function public.status_flow(p_days int default 90, p_team uuid default null)
returns table(status text, tasks int, avg_hours numeric, median_hours numeric)
language sql stable security definer set search_path = public as $$
  with tk as (
    select t.id, t.created_at, t.status from tasks t
    where t.created_at >= now() - make_interval(days => p_days) and t.archived_at is null and public.can_see_task(t.id)
      and (p_team is null or exists (select 1 from task_assignees a where a.task_id = t.id and public.team_of(a.user_id) = p_team))
  ),
  ch as (select a.task_id, a.created_at, a.details->>'from' as f, a.details->>'to' as st
         from task_activity a join tk on tk.id = a.task_id where a.action = 'status'),
  ev as (
    select tk.id as task_id, tk.created_at as at,
           coalesce((select f from ch where ch.task_id = tk.id order by ch.created_at limit 1), tk.status) as st
    from tk
    union all select task_id, created_at, st from ch
  ),
  spans as (select task_id, st, extract(epoch from (coalesce(lead(at) over (partition by task_id order by at), now()) - at)) / 3600.0 as h from ev)
  select st, count(distinct task_id)::int, round(avg(h)::numeric, 1), round((percentile_cont(0.5) within group (order by h))::numeric, 1)
  from spans where st not in ('done') and st is not null group by st;
$$;
revoke all on function public.status_flow(int, uuid) from public, anon;
grant execute on function public.status_flow(int, uuid) to authenticated;

-- average days from start to done, per person
create or replace function public.cycle_times(p_days int default 90)
returns table(user_id uuid, done int, avg_days numeric)
language sql stable security definer set search_path = public as $$
  select a.user_id, count(*)::int,
         round(avg(extract(epoch from (t.completed_at - coalesce(t.start_date::timestamptz, t.created_at))) / 86400.0)::numeric, 1)
  from tasks t join task_assignees a on a.task_id = t.id and a.state = 'accepted'
  where t.status = 'done' and t.completed_at >= now() - make_interval(days => p_days) and public.can_see_task(t.id)
  group by a.user_id;
$$;
revoke all on function public.cycle_times(int) from public, anon;
grant execute on function public.cycle_times(int) to authenticated;
-- ---------- push texts ----------
create or replace function public.push_on_notification()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare actor text; lang text; t text := coalesce(new.data->>'title', ''); body text; url text := '/#/tasks';
  at_txt text := coalesce(to_char((new.data->>'at')::timestamptz at time zone 'Africa/Cairo', 'DD/MM HH24:MI'), '');
begin
  select full_name into actor from profiles where id = new.actor_id;
  select coalesce(pref_lang, 'ar') into lang from profiles where id = new.user_id;
  actor := coalesce(actor, case when lang = 'en' then 'Someone' else 'حد' end);
  if new.task_id is not null then url := '/#/tasks?task=' || new.task_id; end if;
  body := case new.type
    when 'assigned'  then case when lang = 'en' then actor || ' assigned you «' || t || '»' else actor || ' أسند لك «' || t || '»' end
    when 'comment'   then (case when lang = 'en' then actor || ' commented on «' || t || '»' else actor || ' علّق على «' || t || '»' end)
                          || coalesce(': ' || nullif(new.data->>'excerpt', ''), '')
    when 'mention'   then (case when lang = 'en' then actor || ' mentioned you on «' || t || '»' else actor || ' عمل لك منشن في «' || t || '»' end)
                          || coalesce(': ' || nullif(new.data->>'excerpt', ''), '')
    when 'completed' then case when lang = 'en' then actor || ' completed «' || t || '»' else actor || ' خلّص «' || t || '»' end
    when 'due_soon'  then case when lang = 'en' then '«' || t || '» is due tomorrow' else 'موعد تسليم «' || t || '» بكرة' end
    when 'absent'    then case when lang = 'en' then 'You were marked absent from the ' || coalesce(new.data->>'day', '') || ' stand-up (−3 points)' else 'اتسجلت غايب عن استاند أب ' || coalesce(new.data->>'day', '') || ' (−3 نقاط)' end
    when 'thanks'    then (case when lang = 'en' then actor || ' gave you +' || coalesce(new.data->>'points', '') || ' thank-you points' else actor || ' اداك +' || coalesce(new.data->>'points', '') || ' نقطة شكر' end)
                          || coalesce(' — ' || nullif(new.data->>'reason', ''), '')
    when 'delete_request' then (case when lang = 'en' then actor || ' asks to cancel «' || t || '» — approve or reject' else actor || ' طالب يلغي «' || t || '» — وافق أو ارفض' end)
                          || coalesce(' — ' || nullif(new.data->>'reason', ''), '')
    when 'delete_decision' then case when (new.data->>'approved')::boolean
                          then case when lang = 'en' then actor || ' approved cancelling «' || t || '»' else actor || ' وافق على إلغاء «' || t || '»' end
                          else case when lang = 'en' then actor || ' rejected cancelling «' || t || '»' else actor || ' رفض إلغاء «' || t || '»' end end
    when 'okr' then case when lang = 'en' then actor || ' set you a new OKR «' || t || '»' else actor || ' حط لك هدف جديد «' || t || '»' end
    when 'milestone' then case when lang = 'en' then actor || ' added you to the milestone «' || t || '»' else actor || ' ضافك على الهدف المرحلي «' || t || '»' end
    when 'one_on_one' then case new.data->>'kind'
      when 'scheduled' then case when lang = 'en' then actor || ' scheduled one-to-ones with you, first on ' || at_txt else actor || ' حدد معاك اجتماع فردي، أول مرة ' || at_txt end
      when 'done' then case when lang = 'en' then 'One-to-one with ' || actor || ' is done — ' || coalesce(new.data->>'actions', '0') || ' action item(s)' else 'خلص الاجتماع الفردي مع ' || actor || ' — ' || coalesce(new.data->>'actions', '0') || ' نقطة متفق عليها' end
      when 'day' then case when lang = 'en' then 'One-to-one with ' || actor || ' on ' || at_txt || ' — add your points' else 'اجتماعك الفردي مع ' || actor || ' ' || at_txt || ' — ضيف نقطك' end
      when 'hour' then case when lang = 'en' then 'One-to-one with ' || actor || ' in less than an hour' else 'اجتماعك الفردي مع ' || actor || ' كمان أقل من ساعة' end
      when 'moved' then case when lang = 'en' then actor || ' moved your one-to-one to ' || at_txt else actor || ' غيّر ميعاد الاجتماع الفردي لـ ' || at_txt end
      when 'cancelled' then case when lang = 'en' then actor || ' cancelled the one-to-one on ' || at_txt else actor || ' لغى الاجتماع الفردي بتاع ' || at_txt end
      else 'One-to-one' end
    when 'kudos' then (case when lang = 'en' then actor || ' thanked you' else actor || ' شكرك' end) || coalesce(': ' || nullif(new.data->>'reason', ''), '')
    when 'handoff' then case new.data->>'kind'
      when 'request' then case when lang = 'en' then actor || ' (another team) wants to assign you «' || t || '» — accept or refuse' else actor || ' من تيم تاني عايز يسندلك «' || t || '» — اقبل أو ارفض' end
      when 'accepted' then case when lang = 'en' then actor || ' accepted «' || t || '»' else actor || ' قبل «' || t || '»' end
      when 'escalated' then (case when lang = 'en' then actor || ' refused «' || t || '» — your decision' else actor || ' رفض «' || t || '» — محتاج قرارك' end) || coalesce(': ' || nullif(new.data->>'reason', ''), '')
      when 'rejected' then (case when lang = 'en' then actor || ' refused «' || t || '»' else actor || ' رفض «' || t || '»' end) || coalesce(': ' || nullif(new.data->>'reason', ''), '')
      when 'moved' then case when lang = 'en' then actor || ' gave «' || t || '» to someone else in the team' else actor || ' حوّل «' || t || '» لحد تاني في التيم' end
      else t end
    when 'approval' then case new.data->>'kind'
      when 'request' then case when lang = 'en' then actor || ' finished «' || t || '» — approve or return it' else actor || ' خلّص «' || t || '» — وافق أو رجّعها' end
      when 'approved' then case when lang = 'en' then actor || ' approved «' || t || '»' else actor || ' وافق على تسليم «' || t || '»' end
      when 'returned' then (case when lang = 'en' then actor || ' returned «' || t || '»' else actor || ' رجّع «' || t || '»' end) || coalesce(': ' || nullif(new.data->>'note', ''), '')
      else t end
    when 'escalation' then case when lang = 'en' then '«' || t || '» (' || coalesce(new.data->>'who', '') || ') is ' || coalesce(new.data->>'days', '2') || ' days late' else '«' || t || '» عند ' || coalesce(new.data->>'who', '') || ' متأخرة ' || coalesce(new.data->>'days', '2') || ' يوم' end
    when 'unblocked' then case when lang = 'en' then '«' || coalesce(new.data->>'blocker', '') || '» is done — you can start «' || t || '»' else '«' || coalesce(new.data->>'blocker', '') || '» خلصت — تقدر تبدأ «' || t || '»' end
    when 'digest' then case when lang = 'en'
      then 'Your team this week: ' || coalesce(new.data->>'done', '0') || ' done, ' || coalesce(new.data->>'late', '0') || ' late, ' || coalesce(new.data->>'blockers', '0') || ' blockers'
      else 'فريقك الأسبوع ده: ' || coalesce(new.data->>'done', '0') || ' اتسلمت، ' || coalesce(new.data->>'late', '0') || ' متأخرة، ' || coalesce(new.data->>'blockers', '0') || ' حاجة معطلاهم' end
    when 'blocker' then (case when lang = 'en' then actor || ' is blocked' else actor || ' عنده حاجة معطلاه' end) || coalesce(': ' || nullif(new.data->>'excerpt', ''), '')
    else t end;
  if new.type in ('absent', 'thanks') then url := '/#/attendance'; end if;
  if new.type = 'okr' then url := '/#/okrs'; end if;
  if new.type = 'milestone' then url := '/#/milestones'; end if;
  if new.type = 'one_on_one' then url := '/#/oneonone?m=' || coalesce(new.data->>'meeting_id', ''); end if;
  if new.type = 'kudos' then url := '/#/home'; end if;
  if new.type = 'digest' then url := '/#/team'; end if;
  if new.type = 'blocker' then url := '/#/standup'; end if;
  perform public.send_push(new.user_id, 'Digital Team Tasks Tracker', body, url, 'n-' || new.id);
  return new;
end $function$;

-- ---------- cron ----------
do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname in ('recurring-tasks', 'overdue-escalation', 'manager-digest');
  perform cron.schedule('recurring-tasks', '30 3 * * *', $c$ select public.run_recurrences(); $c$);
  perform cron.schedule('overdue-escalation', '0 6 * * *', $c$ select public.escalate_overdue(); $c$);
  perform cron.schedule('manager-digest', '0 12 * * 4', $c$ select public.manager_digest(); $c$);
exception when others then raise notice 'cron not available: %', sqlerrm;
end $$;

-- 25. v39 — birthday
alter table public.profiles add column if not exists birth_date date check (birth_date is null or (birth_date >= date '1930-01-01' and birth_date <= current_date));

-- =====================================================================
-- 26. v40 — working days (weekend + official holidays) and birthday notifications
-- =====================================================================
-- =====================================================================
-- v40 — working days (weekend + official holidays) for lateness, and birthday notifications to the team
-- =====================================================================

-- weekly days off (0 = Sunday … 6 = Saturday); one row
create table if not exists public.work_settings (
  id int primary key default 1 check (id = 1),
  weekend int[] not null default '{5,6}',
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into public.work_settings(id) values (1) on conflict (id) do nothing;
grant select, update on public.work_settings to authenticated;
alter table public.work_settings enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'work_settings' and policyname = 'work settings read') then
    create policy "work settings read" on public.work_settings for select to authenticated using (true); end if;
  if not exists (select 1 from pg_policies where tablename = 'work_settings' and policyname = 'work settings write') then
    create policy "work settings write" on public.work_settings for update to authenticated using (public.is_admin()) with check (public.is_admin()); end if;
end $$;

-- official holidays (one row per day)
create table if not exists public.holidays (
  day date primary key,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.holidays to authenticated;
alter table public.holidays enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename = 'holidays' and policyname = 'holidays read') then
    create policy "holidays read" on public.holidays for select to authenticated using (true); end if;
  if not exists (select 1 from pg_policies where tablename = 'holidays' and policyname = 'holidays write') then
    create policy "holidays write" on public.holidays for all to authenticated using (public.is_admin()) with check (public.is_admin()); end if;
end $$;
do $$ begin
  begin alter publication supabase_realtime add table public.holidays; exception when others then null; end;
  begin alter publication supabase_realtime add table public.work_settings; exception when others then null; end;
end $$;

create or replace function public.is_workday(p_day date)
returns boolean language sql stable security definer set search_path = public as $$
  select not (extract(dow from p_day)::int = any(coalesce((select weekend from work_settings where id = 1), '{5,6}')))
     and not exists (select 1 from holidays where day = p_day);
$$;

-- working days after the due date, up to and including p_day (0 = on time)
create or replace function public.late_days(p_due date, p_day date)
returns int language sql stable security definer set search_path = public as $$
  select case when p_due is null or p_day is null or p_day <= p_due then 0 else (
    select count(*)::int from generate_series(p_due + 1, least(p_day, p_due + 400), interval '1 day') g(d)
    where not (extract(dow from g.d)::int = any(coalesce((select weekend from work_settings where id = 1), '{5,6}')))
      and not exists (select 1 from holidays h where h.day = g.d::date)) end;
$$;
grant execute on function public.is_workday(date) to authenticated;
grant execute on function public.late_days(date, date) to authenticated;

-- next working day strictly after p_from
create or replace function public.next_workday(p_from date)
returns date language plpgsql stable security definer set search_path = public as $$
declare d date := p_from + 1; n int := 0;
begin
  while not public.is_workday(d) and n < 60 loop d := d + 1; n := n + 1; end loop;
  return d;
end $$;

-- daily recurring tasks: working days only (weekend + holidays)
create or replace function public.recur_next(p_freq text, p_weekday int, p_monthday int, p_from date)
returns date language plpgsql stable set search_path = public as $$
declare d date := p_from + 1; m date;
begin
  if p_freq = 'daily' then
    return public.next_workday(p_from);
  elsif p_freq = 'weekly' then
    while extract(dow from d) <> coalesce(p_weekday, 0) loop d := d + 1; end loop;
    return d;
  else
    m := make_date(extract(year from p_from)::int, extract(month from p_from)::int, coalesce(p_monthday, 1));
    if m <= p_from then m := (m + interval '1 month')::date; end if;
    return m;
  end if;
end $$;

-- "due soon": the last working day before the due date (Thursday for a Sunday deadline)
create or replace function public.notify_due_soon()
returns integer language plpgsql security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Africa/Cairo')::date; v_next date := public.next_workday((now() at time zone 'Africa/Cairo')::date); n int := 0; r record;
begin
  if not public.is_workday(v_today) then return 0; end if;
  for r in
    select t.id, t.title, t.deadline, a.user_id
    from public.tasks t join public.task_assignees a on a.task_id = t.id and a.state = 'accepted'
    where t.status not in ('done', 'backlog') and t.deadline > v_today and t.deadline <= v_next and t.archived_at is null
  loop
    insert into public.notifications(user_id, task_id, type, data, dedupe)
    values (r.user_id, r.id, 'due_soon', jsonb_build_object('title', r.title, 'deadline', r.deadline),
            'due:' || r.id || ':' || r.user_id || ':' || r.deadline)
    on conflict (dedupe) do nothing;
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.task_rollups()
returns table(kind text, ref uuid, total integer, done integer, overdue integer, progress numeric, people uuid[])
language sql stable security definer set search_path = public as $$
  with live as (
    select t.*, case when t.status = 'done' then 100 when t.status = 'backlog' then 0 else coalesce(t.progress, 0) end as pct,
           (t.status not in ('done', 'backlog') and t.deadline is not null and t.deadline < (now() at time zone 'Africa/Cairo')::date
            and public.late_days(t.deadline, (now() at time zone 'Africa/Cairo')::date) > 0) as late
    from tasks t where t.archived_at is null
  )
  select 'project', l.project_id, count(*)::int, count(*) filter (where l.status = 'done')::int, count(*) filter (where l.late)::int,
         round(avg(l.pct)), coalesce((select array_agg(distinct a.user_id) from task_assignees a join live x on x.id = a.task_id where x.project_id = l.project_id), '{}')
  from live l where l.project_id is not null and public.is_active() group by l.project_id
  union all
  select 'milestone', l.milestone_id, count(*)::int, count(*) filter (where l.status = 'done')::int, count(*) filter (where l.late)::int,
         round(avg(l.pct)), '{}'::uuid[]
  from live l where l.milestone_id is not null and public.is_active() group by l.milestone_id;
$$;

-- ---------- points / escalation / digest / workload on working days ----------
create or replace function public.team_points(p_days integer default null)
returns table(user_id uuid, points integer, on_time integer, late integer, no_deadline integer, overdue integer, done_total integer)
language sql stable security definer set search_path = public as $$
  with today as (select (now() at time zone 'Africa/Cairo')::date as d),
  rows as (
    select a.user_id, t.status, t.deadline, t.completed_at,
           (t.completed_at at time zone 'Africa/Cairo')::date as done_day,
           case t.priority when 'high' then 15 when 'low' then 6 else 10 end as w,
           case when t.status = 'done' and t.deadline is not null then public.late_days(t.deadline, (t.completed_at at time zone 'Africa/Cairo')::date) end as late
    from public.task_assignees a join public.tasks t on t.id = a.task_id
    where a.state = 'accepted' and (t.archived_at is null or (t.archive_kind = 'archived' and t.status = 'done'))
      and coalesce(t.approval_state, '') <> 'pending'
  ),
  agg as (
    select p.id,
      count(*) filter (where r.status = 'done' and r.deadline is not null and r.late = 0 and (p_days is null or r.completed_at >= now() - make_interval(days => p_days))) as on_time,
      count(*) filter (where r.status = 'done' and r.deadline is not null and r.late > 0 and (p_days is null or r.completed_at >= now() - make_interval(days => p_days))) as late,
      count(*) filter (where r.status = 'done' and r.deadline is null and (p_days is null or r.completed_at >= now() - make_interval(days => p_days))) as no_dl,
      count(*) filter (where r.status not in ('done', 'backlog') and r.deadline is not null and r.deadline < (select d from today) and public.late_days(r.deadline, (select d from today)) > 0) as overdue,
      coalesce(sum(case
        when r.status <> 'done' or not (p_days is null or r.completed_at >= now() - make_interval(days => p_days)) then 0
        when r.deadline is not null and r.late = 0 then r.w
        else ceil(r.w / 2.0) end), 0) as pts
    from public.profiles p left join rows r on r.user_id = p.id
    where p.active and public.is_active()
    group by p.id
  )
  select id, greatest(0, pts - 2 * overdue)::int, on_time::int, late::int, no_dl::int, overdue::int, (on_time + late + no_dl)::int from agg;
$$;

create or replace function public.points_between(p_from date, p_to date)
returns table(user_id uuid, points integer, on_time integer, late integer, no_deadline integer, done_total integer)
language sql stable security definer set search_path = public as $$
  with rows as (
    select a.user_id, t.deadline, (t.completed_at at time zone 'Africa/Cairo')::date as done_day,
           case t.priority when 'high' then 15 when 'low' then 6 else 10 end as w,
           case when t.deadline is not null then public.late_days(t.deadline, (t.completed_at at time zone 'Africa/Cairo')::date) end as late
    from public.task_assignees a join public.tasks t on t.id = a.task_id
    where a.state = 'accepted' and t.status = 'done' and coalesce(t.approval_state, '') <> 'pending'
      and (t.archived_at is null or t.archive_kind = 'archived')
      and (t.completed_at at time zone 'Africa/Cairo')::date between p_from and p_to
  )
  select p.id,
    coalesce(sum(case when r.deadline is not null and r.late = 0 then r.w when r.w is null then 0 else ceil(r.w / 2.0) end), 0)::int,
    count(*) filter (where r.deadline is not null and r.late = 0)::int,
    count(*) filter (where r.deadline is not null and r.late > 0)::int,
    count(*) filter (where r.w is not null and r.deadline is null)::int,
    count(r.w)::int
  from public.profiles p left join rows r on r.user_id = p.id
  where public.is_active()
  group by p.id;
$$;

create or replace function public.escalate_overdue()
returns int language plpgsql security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Africa/Cairo')::date; r record; n int := 0;
begin
  for r in
    select t.id, t.title, t.deadline, a.user_id, p.manager_id, p.full_name
    from tasks t join task_assignees a on a.task_id = t.id and a.state = 'accepted'
    join profiles p on p.id = a.user_id and p.active
    join profiles m on m.id = p.manager_id and m.active
    where t.archived_at is null and t.status not in ('done', 'backlog') and t.deadline is not null and t.deadline < v_today and public.late_days(t.deadline, v_today) >= 2
  loop
    insert into notifications(user_id, task_id, actor_id, type, data, dedupe)
    values (r.manager_id, r.id, r.user_id, 'escalation',
            jsonb_build_object('title', r.title, 'days', public.late_days(r.deadline, v_today), 'who', r.full_name),
            'esc:' || r.id || ':' || r.user_id)
    on conflict (dedupe) do nothing;
    if found then n := n + 1; end if;
  end loop;
  return n;
end $$;

create or replace function public.manager_digest()
returns int language plpgsql security definer set search_path = public as $$
declare m record; v_today date := (now() at time zone 'Africa/Cairo')::date; v_done int; v_late int; v_blk int; v_appr int; n int := 0;
begin
  for m in select p.id from profiles p where p.active and exists (select 1 from profiles c where c.manager_id = p.id and c.active) loop
    select count(distinct t.id) into v_done from tasks t join task_assignees a on a.task_id = t.id and a.state = 'accepted'
      where t.status = 'done' and t.completed_at >= now() - interval '7 days' and public.is_ancestor(m.id, a.user_id);
    select count(distinct t.id) into v_late from tasks t join task_assignees a on a.task_id = t.id and a.state = 'accepted'
      where t.archived_at is null and t.status not in ('done', 'backlog') and t.deadline < v_today and public.late_days(t.deadline, v_today) > 0 and public.is_ancestor(m.id, a.user_id);
    select count(*) into v_blk from standups s where s.day > v_today - 7 and coalesce(btrim(s.blockers), '') <> '' and public.is_ancestor(m.id, s.user_id);
    select count(*) into v_appr from tasks t where t.approval_state = 'pending' and t.created_by = m.id;
    if v_done + v_late + v_blk + v_appr = 0 then continue; end if;
    insert into notifications(user_id, type, data, dedupe)
    values (m.id, 'digest', jsonb_build_object('done', v_done, 'late', v_late, 'blockers', v_blk, 'approvals', v_appr),
            'digest:' || m.id || ':' || to_char(v_today, 'IYYY-IW'))
    on conflict (dedupe) do nothing;
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.workload()
returns table(user_id uuid, open_count int, overdue int, due_week int)
language sql stable security definer set search_path = public as $$
  with today as (select (now() at time zone 'Africa/Cairo')::date d)
  select p.id,
    count(t.id) filter (where t.id is not null)::int,
    count(t.id) filter (where t.deadline < (select d from today) and public.late_days(t.deadline, (select d from today)) > 0)::int,
    count(t.id) filter (where t.deadline between (select d from today) and (select d from today) + 6)::int
  from profiles p
  left join task_assignees a on a.user_id = p.id and a.state = 'accepted'
  left join tasks t on t.id = a.task_id and t.archived_at is null and t.status not in ('done', 'backlog')
  where p.active and public.is_active()
  group by p.id;
$$;

-- ---------- birthdays: tell the person's team (and direct manager) in the morning ----------
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type = any (array[
  'assigned','comment','completed','due_soon','absent','thanks','mention','delete_request','delete_decision',
  'okr','milestone','one_on_one','kudos','handoff',
  'approval','escalation','unblocked','digest','blocker','birthday']));

create or replace function public.notify_birthdays()
returns int language plpgsql security definer set search_path = public as $$
declare v_today date := (now() at time zone 'Africa/Cairo')::date; leap boolean; p record; u uuid; n int := 0;
begin
  leap := (extract(year from v_today)::int % 4 = 0 and extract(year from v_today)::int % 100 <> 0) or extract(year from v_today)::int % 400 = 0;
  for p in
    select id, full_name, team_id, manager_id from profiles
    where active and birth_date is not null
      and (to_char(birth_date, 'MM-DD') = to_char(v_today, 'MM-DD')
           or (to_char(birth_date, 'MM-DD') = '02-29' and not leap and to_char(v_today, 'MM-DD') = '02-28'))
  loop
    for u in
      select x.id from profiles x
      where x.active and x.id <> p.id and ((p.team_id is not null and x.team_id = p.team_id) or x.id = p.manager_id)
    loop
      insert into notifications(user_id, actor_id, type, data, dedupe)
      values (u, p.id, 'birthday', jsonb_build_object('name', p.full_name, 'user_id', p.id),
              'bday:' || p.id || ':' || u || ':' || extract(year from v_today))
      on conflict (dedupe) do nothing;
      if found then n := n + 1; end if;
    end loop;
  end loop;
  return n;
end $$;
revoke all on function public.notify_birthdays() from public, anon, authenticated;

do $$ begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'birthday-notifications';
  perform cron.schedule('birthday-notifications', '30 5 * * *', $c$ select public.notify_birthdays(); $c$);
exception when others then raise notice 'cron not available: %', sqlerrm;
end $$;

-- ---------- push texts ----------
create or replace function public.push_on_notification()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare actor text; lang text; t text := coalesce(new.data->>'title', ''); body text; url text := '/#/tasks';
  at_txt text := coalesce(to_char((new.data->>'at')::timestamptz at time zone 'Africa/Cairo', 'DD/MM HH24:MI'), '');
begin
  select full_name into actor from profiles where id = new.actor_id;
  select coalesce(pref_lang, 'ar') into lang from profiles where id = new.user_id;
  actor := coalesce(actor, case when lang = 'en' then 'Someone' else 'حد' end);
  if new.task_id is not null then url := '/#/tasks?task=' || new.task_id; end if;
  body := case new.type
    when 'assigned'  then case when lang = 'en' then actor || ' assigned you «' || t || '»' else actor || ' أسند لك «' || t || '»' end
    when 'comment'   then (case when lang = 'en' then actor || ' commented on «' || t || '»' else actor || ' علّق على «' || t || '»' end)
                          || coalesce(': ' || nullif(new.data->>'excerpt', ''), '')
    when 'mention'   then (case when lang = 'en' then actor || ' mentioned you on «' || t || '»' else actor || ' عمل لك منشن في «' || t || '»' end)
                          || coalesce(': ' || nullif(new.data->>'excerpt', ''), '')
    when 'completed' then case when lang = 'en' then actor || ' completed «' || t || '»' else actor || ' خلّص «' || t || '»' end
    when 'due_soon'  then case when lang = 'en' then '«' || t || '» is due tomorrow' else 'موعد تسليم «' || t || '» بكرة' end
    when 'absent'    then case when lang = 'en' then 'You were marked absent from the ' || coalesce(new.data->>'day', '') || ' stand-up (−3 points)' else 'اتسجلت غايب عن استاند أب ' || coalesce(new.data->>'day', '') || ' (−3 نقاط)' end
    when 'thanks'    then (case when lang = 'en' then actor || ' gave you +' || coalesce(new.data->>'points', '') || ' thank-you points' else actor || ' اداك +' || coalesce(new.data->>'points', '') || ' نقطة شكر' end)
                          || coalesce(' — ' || nullif(new.data->>'reason', ''), '')
    when 'delete_request' then (case when lang = 'en' then actor || ' asks to cancel «' || t || '» — approve or reject' else actor || ' طالب يلغي «' || t || '» — وافق أو ارفض' end)
                          || coalesce(' — ' || nullif(new.data->>'reason', ''), '')
    when 'delete_decision' then case when (new.data->>'approved')::boolean
                          then case when lang = 'en' then actor || ' approved cancelling «' || t || '»' else actor || ' وافق على إلغاء «' || t || '»' end
                          else case when lang = 'en' then actor || ' rejected cancelling «' || t || '»' else actor || ' رفض إلغاء «' || t || '»' end end
    when 'okr' then case when lang = 'en' then actor || ' set you a new OKR «' || t || '»' else actor || ' حط لك هدف جديد «' || t || '»' end
    when 'milestone' then case when lang = 'en' then actor || ' added you to the milestone «' || t || '»' else actor || ' ضافك على الهدف المرحلي «' || t || '»' end
    when 'one_on_one' then case new.data->>'kind'
      when 'scheduled' then case when lang = 'en' then actor || ' scheduled one-to-ones with you, first on ' || at_txt else actor || ' حدد معاك اجتماع فردي، أول مرة ' || at_txt end
      when 'done' then case when lang = 'en' then 'One-to-one with ' || actor || ' is done — ' || coalesce(new.data->>'actions', '0') || ' action item(s)' else 'خلص الاجتماع الفردي مع ' || actor || ' — ' || coalesce(new.data->>'actions', '0') || ' نقطة متفق عليها' end
      when 'day' then case when lang = 'en' then 'One-to-one with ' || actor || ' on ' || at_txt || ' — add your points' else 'اجتماعك الفردي مع ' || actor || ' ' || at_txt || ' — ضيف نقطك' end
      when 'hour' then case when lang = 'en' then 'One-to-one with ' || actor || ' in less than an hour' else 'اجتماعك الفردي مع ' || actor || ' كمان أقل من ساعة' end
      when 'moved' then case when lang = 'en' then actor || ' moved your one-to-one to ' || at_txt else actor || ' غيّر ميعاد الاجتماع الفردي لـ ' || at_txt end
      when 'cancelled' then case when lang = 'en' then actor || ' cancelled the one-to-one on ' || at_txt else actor || ' لغى الاجتماع الفردي بتاع ' || at_txt end
      else 'One-to-one' end
    when 'kudos' then (case when lang = 'en' then actor || ' thanked you' else actor || ' شكرك' end) || coalesce(': ' || nullif(new.data->>'reason', ''), '')
    when 'handoff' then case new.data->>'kind'
      when 'request' then case when lang = 'en' then actor || ' (another team) wants to assign you «' || t || '» — accept or refuse' else actor || ' من تيم تاني عايز يسندلك «' || t || '» — اقبل أو ارفض' end
      when 'accepted' then case when lang = 'en' then actor || ' accepted «' || t || '»' else actor || ' قبل «' || t || '»' end
      when 'escalated' then (case when lang = 'en' then actor || ' refused «' || t || '» — your decision' else actor || ' رفض «' || t || '» — محتاج قرارك' end) || coalesce(': ' || nullif(new.data->>'reason', ''), '')
      when 'rejected' then (case when lang = 'en' then actor || ' refused «' || t || '»' else actor || ' رفض «' || t || '»' end) || coalesce(': ' || nullif(new.data->>'reason', ''), '')
      when 'moved' then case when lang = 'en' then actor || ' gave «' || t || '» to someone else in the team' else actor || ' حوّل «' || t || '» لحد تاني في التيم' end
      else t end
    when 'approval' then case new.data->>'kind'
      when 'request' then case when lang = 'en' then actor || ' finished «' || t || '» — approve or return it' else actor || ' خلّص «' || t || '» — وافق أو رجّعها' end
      when 'approved' then case when lang = 'en' then actor || ' approved «' || t || '»' else actor || ' وافق على تسليم «' || t || '»' end
      when 'returned' then (case when lang = 'en' then actor || ' returned «' || t || '»' else actor || ' رجّع «' || t || '»' end) || coalesce(': ' || nullif(new.data->>'note', ''), '')
      else t end
    when 'escalation' then case when lang = 'en' then '«' || t || '» (' || coalesce(new.data->>'who', '') || ') is ' || coalesce(new.data->>'days', '2') || ' days late' else '«' || t || '» عند ' || coalesce(new.data->>'who', '') || ' متأخرة ' || coalesce(new.data->>'days', '2') || ' يوم' end
    when 'unblocked' then case when lang = 'en' then '«' || coalesce(new.data->>'blocker', '') || '» is done — you can start «' || t || '»' else '«' || coalesce(new.data->>'blocker', '') || '» خلصت — تقدر تبدأ «' || t || '»' end
    when 'digest' then case when lang = 'en'
      then 'Your team this week: ' || coalesce(new.data->>'done', '0') || ' done, ' || coalesce(new.data->>'late', '0') || ' late, ' || coalesce(new.data->>'blockers', '0') || ' blockers'
      else 'فريقك الأسبوع ده: ' || coalesce(new.data->>'done', '0') || ' اتسلمت، ' || coalesce(new.data->>'late', '0') || ' متأخرة، ' || coalesce(new.data->>'blockers', '0') || ' حاجة معطلاهم' end
    when 'blocker' then (case when lang = 'en' then actor || ' is blocked' else actor || ' عنده حاجة معطلاه' end) || coalesce(': ' || nullif(new.data->>'excerpt', ''), '')
    when 'birthday' then case when lang = 'en' then 'Today is ' || coalesce(new.data->>'name', '') || '''s birthday 🎂 wish them a happy one!' else 'النهارده عيد ميلاد ' || coalesce(new.data->>'name', '') || ' 🎂 قوله كل سنة وانت طيب!' end
    else t end;
  if new.type in ('absent', 'thanks') then url := '/#/attendance'; end if;
  if new.type = 'okr' then url := '/#/okrs'; end if;
  if new.type = 'milestone' then url := '/#/milestones'; end if;
  if new.type = 'one_on_one' then url := '/#/oneonone?m=' || coalesce(new.data->>'meeting_id', ''); end if;
  if new.type = 'kudos' then url := '/#/home'; end if;
  if new.type = 'digest' then url := '/#/team'; end if;
  if new.type = 'birthday' then url := '/#/chat?with=' || coalesce(new.data->>'user_id', ''); end if;
  if new.type = 'blocker' then url := '/#/standup'; end if;
  perform public.send_push(new.user_id, 'Digital Team Tasks Tracker', body, url, 'n-' || new.id);
  return new;
end $function$;
