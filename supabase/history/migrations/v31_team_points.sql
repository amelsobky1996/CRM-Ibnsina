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
