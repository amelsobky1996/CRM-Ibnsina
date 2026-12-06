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
