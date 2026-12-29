-- Incremental update for a PPK server with enrollment and ppk_log already installed.
CREATE OR REPLACE FUNCTION public.ppk_application_event()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare act text; title text; who text;
begin
  if tg_table_name='ppk_enrollment_settings' then
    act:='config'; title:='Сценарии и правила анкет';
  else
    act:=case new.status when 'pending' then 'submit' when 'accepted' then 'accept' else 'revision' end;
    if tg_op='UPDATE' and (coalesce(nullif(current_setting('request.headers',true),''),'{}')::jsonb->>'x-ppk-action')='edit_application'
       and old.status=new.status and new.status in ('pending','revision') then
      act:='edit';
    end if;
    title:=new.name;
  end if;
  if act='submit' then who:='Кандидат';
  else select admin_login into who from public.ppk_settings where id=1; end if;
  insert into public.ppk_journal(kind,object_id,label,actor,event,restorable)
    values('enrollment',new.id::text,title,coalesce(who,'Комиссия'),act,false);
  return null;
end; $function$;
