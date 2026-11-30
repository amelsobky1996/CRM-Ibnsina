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
