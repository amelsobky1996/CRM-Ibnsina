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
