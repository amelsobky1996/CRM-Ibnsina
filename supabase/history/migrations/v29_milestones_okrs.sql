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
