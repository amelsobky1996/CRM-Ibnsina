-- v34: putting someone on an OKR or a milestone notifies them right away (in-app + push)
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check CHECK ((type = ANY (ARRAY['assigned'::text, 'comment'::text, 'completed'::text, 'due_soon'::text, 'absent'::text, 'thanks'::text, 'mention'::text, 'delete_request'::text, 'delete_decision'::text, 'okr'::text, 'milestone'::text])));

create or replace function public.notify_plan_member()
returns trigger language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if auth.uid() is null or new.user_id = auth.uid() then return new; end if;
  if tg_table_name = 'okr_members' then
    select title into t from okrs where id = new.okr_id;
    insert into notifications (user_id, actor_id, type, data) values (new.user_id, auth.uid(), 'okr', jsonb_build_object('title', t, 'okr_id', new.okr_id));
  else
    select title into t from milestones where id = new.milestone_id;
    insert into notifications (user_id, actor_id, type, data) values (new.user_id, auth.uid(), 'milestone', jsonb_build_object('title', t, 'milestone_id', new.milestone_id));
  end if;
  return new;
end $$;
drop trigger if exists okr_members_notify on public.okr_members;
create trigger okr_members_notify after insert on public.okr_members for each row execute function public.notify_plan_member();
drop trigger if exists milestone_members_notify on public.milestone_members;
create trigger milestone_members_notify after insert on public.milestone_members for each row execute function public.notify_plan_member();

create or replace function public.push_on_notification()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare actor text; lang text; t text := coalesce(new.data->>'title', ''); body text; url text := '/#/tasks';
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
    else t end;
  if new.type in ('absent', 'thanks') then url := '/#/attendance'; end if;
  if new.type = 'okr' then url := '/#/okrs'; end if;
  if new.type = 'milestone' then url := '/#/milestones'; end if;
  perform public.send_push(new.user_id, 'Digital Team Tasks Tracker', body, url, 'n-' || new.id);
  return new;
end $function$;
