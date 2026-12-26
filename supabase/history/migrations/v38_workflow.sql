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
