-- Regression check. Run as the project database owner after applying schema.sql.
-- Both account fixtures, the sample item and the test session are rolled back.
begin;

do $check$
declare
    fn regprocedure;
    t regclass;
    role_name text;
begin
    foreach role_name in array array['anon', 'authenticated'] loop
        foreach t in array array[
            'public.ppk_accounts'::regclass, 'public.ppk_settings'::regclass,
            'public.ppk_sessions'::regclass, 'public.ppk_items'::regclass,
            'public.ppk_codes'::regclass, 'public.ppk_attempts'::regclass,
            'public.ppk_archive'::regclass, 'public.ppk_evo_characters'::regclass,
            'public.ppk_evo_documents'::regclass, 'public.ppk_evo_demo'::regclass
        ] loop
            if (select not relrowsecurity from pg_class where oid = t)
                or has_table_privilege(role_name, t, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') then
                raise exception '% is accessible or missing RLS for %', t, role_name;
            end if;
        end loop;
        foreach fn in array array[
            'public.ppk_lookup_login(text)'::regprocedure,
            'public.ppk_limit(text,integer,integer)'::regprocedure,
            'public.ppk_reset_account(bigint,text,boolean)'::regprocedure,
            'public.ppk_owned(bigint,bigint)'::regprocedure,
            'public.ppk_issue(bigint,bigint,text,text)'::regprocedure,
            'public.ppk_redeem(bigint,text)'::regprocedure,
            'public.ppk_evo_credentials()'::regprocedure,
            'public.ppk_evo_reset_demo(bigint,text,text)'::regprocedure
        ] loop
            if has_function_privilege(role_name, fn, 'EXECUTE') then
                raise exception '% can execute %', role_name, fn;
            end if;
        end loop;
        if has_table_privilege(role_name, 'public.ppk_evo_roster', 'SELECT') then
            raise exception 'Direct directory access by %', role_name;
        end if;
    end loop;
    if not exists (select 1 from storage.buckets where id = 'ppk-collection' and public = false)
       or not exists (
            select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects'
            and policyname = 'ppk_enforce_private_collection' and permissive = 'RESTRICTIVE'
       ) then
        raise exception 'Private bucket protections are incomplete';
    end if;
end;
$check$;

set local role service_role;

do $check$
declare
    tag text := 'ppk-test-' || txid_current()::text;
    owner_uid bigint;
    other_uid bigint;
    item_id bigint;
    grant_id bigint;
    redeemed_at bigint;
    sheet_id uuid;
begin
    insert into public.ppk_accounts (login, verifier) values (tag || '-A', 'fixture') returning id into owner_uid;
    insert into public.ppk_accounts (login, verifier) values (tag || '-B', 'fixture') returning id into other_uid;
    insert into public.ppk_evo_characters(uid,profile,injuries,inventory)
        values(owner_uid,'{"name":"Иней","callSign":"Тест","bio":"Личное"}','[]','{}')
        returning id into sheet_id;
    if exists (select from public.ppk_evo_roster where id = sheet_id) then
        raise exception 'Unapproved sheet in directory';
    end if;
    update public.ppk_evo_characters set accepted = true, version = 2 where uid = owner_uid;
    if not exists (select from public.ppk_evo_roster r where r.id = sheet_id and r.callsign = 'Тест'
                   and to_jsonb(r) - array['id','name','callsign','race','role'] = '{}'::jsonb) then
        raise exception 'Directory fields are incomplete or not restricted';
    end if;
    insert into public.ppk_items (title, description, color, media_key, mime, byte_size)
        values ('Проверка', '', '#525252', tag, 'image/png', 17) returning id into item_id;
    if (select count(*) from public.ppk_lookup_login(upper(tag || '-a'))) <> 1
       or exists (select 1 from public.ppk_lookup_login(tag || '-%')) then
        raise exception 'Login lookup must match exactly, case-insensitively';
    end if;
    if not public.ppk_limit(tag, 1, 60) or public.ppk_limit(tag, 1, 60) then
        raise exception 'Rate limit failed';
    end if;
    update public.ppk_attempts set until = 0 where bucket = tag;
    if not public.ppk_limit(tag, 1, 60) then raise exception 'Rate window failed to renew'; end if;
    select id into strict grant_id from public.ppk_issue(owner_uid, item_id, tag || '-first', 'first');
    if exists (select 1 from public.ppk_issue(owner_uid, item_id, tag || '-second', 'second'))
       or exists (select 1 from public.ppk_owned(owner_uid))
       or exists (select 1 from public.ppk_redeem(other_uid, tag || '-first')) then
        raise exception 'Duplicate grant, premature access or cross-account redemption';
    end if;
    if (select id from public.ppk_redeem(owner_uid, tag || '-first')) is distinct from item_id then
        raise exception 'Valid personal code was rejected';
    end if;
    select redeemed into strict redeemed_at from public.ppk_codes where id = grant_id;
    if redeemed_at is null or (select id from public.ppk_redeem(owner_uid, tag || '-first')) is distinct from item_id
       or (select redeemed from public.ppk_codes where id = grant_id) is distinct from redeemed_at then
        raise exception 'Redemption is not idempotent';
    end if;
    if (select id from public.ppk_owned(owner_uid, item_id)) is distinct from item_id
       or exists (select 1 from public.ppk_owned(other_uid, item_id)) then
        raise exception 'Incorrect personal collection';
    end if;
    update public.ppk_codes set active = false where id = grant_id;
    if exists (select 1 from public.ppk_owned(owner_uid, item_id))
       or exists (select 1 from public.ppk_redeem(owner_uid, tag || '-first')) then
        raise exception 'Revoked grant remains usable';
    end if;
    select id into strict grant_id from public.ppk_issue(owner_uid, item_id, tag || '-other', 'other');
    insert into public.ppk_sessions (digest, uid, epoch, csrf, expires)
        values (tag, owner_uid, 1, 'fixture', 4102444800);
    perform * from public.ppk_reset_account(owner_uid, 'new-fixture', null);
    if exists (select 1 from public.ppk_sessions where digest = tag)
       or not exists (select 1 from public.ppk_accounts where id = owner_uid and epoch = 2 and verifier = 'new-fixture') then
        raise exception 'Password reset did not invalidate the session';
    end if;
    perform * from public.ppk_reset_account(owner_uid, null, false);
    if exists (select 1 from public.ppk_redeem(owner_uid, tag || '-other'))
       or exists (select 1 from public.ppk_owned(owner_uid))
       or exists (select 1 from public.ppk_evo_roster where id = sheet_id) then
        raise exception 'Inactive account retains access';
    end if;
end;
$check$;
rollback;
