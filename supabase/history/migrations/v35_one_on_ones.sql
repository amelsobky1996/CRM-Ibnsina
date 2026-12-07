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
