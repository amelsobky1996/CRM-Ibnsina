-- v33: every OKR belongs to a project (chosen when the OKR is created)
alter table public.okrs add column if not exists project_id uuid references public.projects(id) on delete set null;
create index if not exists okrs_project_idx on public.okrs(project_id);
-- the project is mandatory for every OKR people create or edit
create or replace function public.okrs_require_project()
returns trigger language plpgsql as $$
begin
  if new.project_id is null then raise exception 'okr_project_required' using hint = 'لازم تختار مشروع للهدف.'; end if;
  return new;
end $$;
drop trigger if exists okrs_require_project on public.okrs;
create trigger okrs_require_project before insert or update on public.okrs
  for each row when (auth.uid() is not null) execute function public.okrs_require_project();
