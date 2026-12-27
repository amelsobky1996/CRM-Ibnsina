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
