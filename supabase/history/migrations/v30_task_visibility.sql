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
