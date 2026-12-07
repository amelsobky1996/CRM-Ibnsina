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

