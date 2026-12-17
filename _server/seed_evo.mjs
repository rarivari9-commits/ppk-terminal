// Run `node seed_evo.mjs > /tmp/ppk-demo.sql`, then execute that SQL as the database owner.
// Only SQL is emitted. The password is generated *inside* the database and never returned.
// Repeating the script verifies the existing pinned login without resetting any player data.
import '../room/evo/market-model.js';
import '../room/evo/inventory-model.js';

const inventory = globalThis.PPKInventoryModel.demo();
const problem = globalThis.PPKInventoryModel.validate(inventory);
if (problem) throw Error(problem);
const profile = {
  name:'Ника Ветрова', callSign:'Иней', race:'Человек', age:27, weight:63, height:171,
  role:'Конвоир', bio:'Ведёт колонны из Чайнотауна. В полевом журнале отмечает занесённые участки дороги и места для ночлега.'
};
const injuries = [
  {part:'leftForearm',kind:'cut',severity:2,note:'Старая повязка'},
  {part:'rightKnee',kind:'bruise',severity:1,note:''},
  {part:'leftEar',kind:'hearing',severity:1,note:'Звон в ухе'},
];
const json = value => "'" + JSON.stringify(value).replaceAll("'", "''") + "'::jsonb";

console.log(`
do $seed$
declare
    demo_uid bigint;
    demo_name text := 'evo5-demo';
    plain text;
    stored text;
    salt bytea;
    pass bytea;
    block bytea;
    bits bit(256) := 0::bit(256);
    dk bytea := decode(repeat('00',32),'hex');
    credential text;
begin
    -- Lock only this one-row table. Never adopt an existing account, even on a name collision.
    lock table public.ppk_evo_demo in share row exclusive mode;
    select d.uid into demo_uid from public.ppk_evo_demo d;
    if demo_uid is null then
        while exists (select from public.ppk_accounts a where lower(a.login) = demo_name)
           or exists (select from public.ppk_settings s where lower(s.admin_login) = demo_name)
        loop
            demo_name := 'evo5-' || encode(extensions.gen_random_bytes(6),'hex');
        end loop;
        plain := encode(extensions.gen_random_bytes(16),'hex');
        salt := extensions.gen_random_bytes(16);
    else
        select a.verifier,v.decrypted_secret into strict stored,plain
        from public.ppk_evo_demo d
        join public.ppk_accounts a on a.id = d.uid
        join vault.decrypted_secrets v on v.id = d.secret_id;
        salt := decode(split_part(stored,':',1),'hex');
    end if;

    -- Exactly the same PBKDF2-HMAC-SHA256 parameters as verifier() in app.mjs.
    pass := convert_to(plain,'UTF8');
    block := salt || decode('00000001','hex');
    for i in 1..100000 loop
        block := extensions.hmac(block,pass,'sha256');
        bits := bits # ('x' || encode(block,'hex'))::bit(256);
    end loop;
    for i in 0..31 loop
        dk := set_byte(dk,i,substring(bits from i*8+1 for 8)::integer);
    end loop;
    credential := encode(salt,'hex') || ':' || encode(dk,'hex');
    if demo_uid is null then
        insert into public.ppk_accounts(login,verifier,display_name)
            values (demo_name,credential,'Иней') returning id into demo_uid;
        insert into public.ppk_evo_characters(uid,accepted,profile,injuries,inventory)
            values (demo_uid,true,${json(profile)},${json(injuries)},${json(inventory)});
        insert into public.ppk_evo_demo(uid,secret_id)
            values (demo_uid,vault.create_secret(plain));
    elsif stored is distinct from credential then
        raise exception 'Pinned demo verification failed';
    end if;
end;
$seed$;
`);
