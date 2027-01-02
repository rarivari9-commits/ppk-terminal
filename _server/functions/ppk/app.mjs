import { Repository } from './supabase.mjs';
import '../../../room/evo/market-model.js';
import '../../../room/evo/inventory-model.js';
import '../../../room/evo/qualifications-data.js';
import '../../../room/evo/enrollment-model.js';

const browserOrigins = new Set([
  'https://rarivari9-commits.github.io',
  'https://neidksalotil-inspiration.ru',
  'https://tea-palace.tilda.ws',
]);
const encoder = new TextEncoder();
const now = () => Math.floor(Date.now() / 1000);
const maxFile = 40 * 1024 * 1024;
const formats = {
  cassette: { 'audio/mpeg': 'mp3' }, vinyl: { 'audio/mpeg': 'mp3' },
  vhs: { 'video/mp4': 'mp4' }, object: { 'image/jpeg': 'jpg', 'image/png': 'png' },
};
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
const random = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const hash = async text => hex(await crypto.subtle.digest('SHA-256', encoder.encode(text)));
const dummyVerifier = '0'.repeat(32) + ':' + '0'.repeat(64);
const denied = 'Требуется вход в учётную запись.';
const invalidCode = 'Этот код недоступен для вашей учётной записи.';
const accountFields = 'id,login,display_name,active,epoch';

class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function fail(code, message) { throw new ApiError(code, message); }
const result = (data, status = 200) => ({data, status});

function equal(a, b) {
  if (typeof a !== 'string' || a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < b.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}
export async function verifier(password, salt = random(16)) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bytes = Uint8Array.from(salt.match(/../g), s => parseInt(s, 16));
  const bits = await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:100000,salt:bytes}, key, 256);
  return salt + ':' + hex(bits);
}
function loginName(value) {
  const text = typeof value === 'string' ? value.trim().normalize('NFKC') : '';
  return /^[\p{L}\p{N}_.-]{2,64}$/u.test(text) ? text : '';
}
function characterName(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' || /[\p{Cc}\p{Cf}]/u.test(value)) fail(400,'Проверьте имя персонажа.');
  const text = value.trim().replace(/\s+/gu,' ').normalize('NFC');
  if ([...text].length > 96) fail(400,'Имя персонажа слишком длинное.');
  return text || null;
}
function positiveId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : 0;
}
function sessionInfo(s) {
  if (!s) return {user:null,csrf:null};
  const user = {id:s.uid,login:s.login,role:s.uid === 0 ? 'admin' : 'player'};
  if (s.displayName) user.displayName = s.displayName;
  return {user,csrf:s.csrf};
}
function viewItem(row, owned = false) {
  const {id,title,description,color} = row;
  const kind = /^uploads\/(cassette|vhs|vinyl|object)-/.exec(row.media_key)?.[1] || 'cassette';
  const item = {id,title,description,color,kind};
  if (owned) {
    item.media = '/api/media/' + id;
    if (kind === 'cassette' || kind === 'vinyl') item.audio = '/api/audio/' + id;
  }
  return item;
}

async function readBytes(request, max) {
  if (Number(request.headers.get('Content-Length')) > max) fail(413, 'Слишком большой запрос.');
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks = [];
  let length = 0;
  for (;;) {
    const part = await reader.read();
    if (part.done) break;
    length += part.value.length;
    if (length > max) {
      await reader.cancel();
      fail(413, 'Слишком большой запрос.');
    }
    chunks.push(part.value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return bytes;
}

async function jsonBody(request, limit = 8192) {
  if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') fail(415, 'Нужен JSON.');
  const bytes = await readBytes(request, limit);
  try {
    const value = JSON.parse(new TextDecoder().decode(bytes));
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch {}
  fail(400, 'Неверные параметры.');
}

async function rate(repo, key, quota, period) {
  if (!await repo.rpc('limit', {p_bucket:await hash(key), p_quota:quota, p_period:period})) {
    fail(429, 'Слишком много попыток. Попробуйте позже.');
  }
}
async function settings(repo) {
  return (await repo.select('settings',{id:'eq.1',select:'admin_login,admin_verifier'}))[0];
}
async function login(repo, request, data) {
  const name = loginName(data.login);
  if (!name || typeof data.password !== 'string' || data.password.length > 512 || !['admin','player'].includes(data.role)) {
    fail(401, 'Неверный логин или пароль.');
  }
  const peer = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  await rate(repo, 'login-ip/' + peer, 35, 300);
  await rate(repo, 'login-name/' + data.role + '/' + name.toLowerCase(), 25, 300);
  let stored, uid, epoch, canonicalLogin, displayName;
  const admin = data.role === 'admin';
  if (admin) {
    const config = await settings(repo);
    if (config && name.toLowerCase() === config.admin_login.toLowerCase()) {
      uid = 0; epoch = 0; canonicalLogin = config.admin_login; stored = config.admin_verifier;
    }
  } else {
    const user = (await repo.rpc('lookup_login', {p_login:name}))[0];
    if (user?.active) {
      uid = user.id; epoch = user.epoch; canonicalLogin = user.login; displayName = user.display_name; stored = user.verifier;
    }
  }
  const target = /^[a-f0-9]{32}:[a-f0-9]{64}$/.test(stored || '') ? stored : dummyVerifier;
  const actual = await verifier(data.password, target.slice(0,32));
  if (!equal(actual,target) || uid === undefined || target === dummyVerifier) fail(401, 'Неверный логин или пароль.');
  const token = random(32), csrf = random(24);
  await repo.write('sessions','POST',{},{
    digest:await hash(token),uid,epoch,csrf,expires:now()+(admin?8*3600:7*86400),admin_tag:admin?await hash(target):null,
  });
  return result({...sessionInfo({uid,login:canonicalLogin,displayName,csrf}),token});
}

async function resolveSession(repo, request) {
  const token = /^Bearer ([a-f0-9]{64})$/.exec(request.headers.get('Authorization') || '')?.[1];
  if (!token) return null;
  const digest = await hash(token);
  const session = (await repo.select('sessions',{digest:'eq.'+digest,expires:'gt.'+now(),select:'digest,uid,epoch,csrf,admin_tag'}))[0];
  if (!session) return null;
  if (session.uid === 0) {
    const config = await settings(repo);
    if (!config?.admin_verifier || !equal(session.admin_tag, await hash(config.admin_verifier))) return null;
    return {...session, login:config.admin_login};
  }
  const user = (await repo.select('accounts',{id:'eq.'+session.uid,active:'eq.true',removed:'eq.false',epoch:'eq.'+session.epoch,select:accountFields}))[0];
  return user ? {...session, login:user.login,displayName:user.display_name} : null;
}

async function adminList(repo) {
  const [pending,users,items,codes] = await Promise.all([
    repo.select('applications',{status:'eq.pending',select:'id'},true),
    repo.select('accounts',{removed:'eq.false',select:'id,login,active,display_name,version',order:'login.asc,id.asc'},true),
    repo.select('items',{removed:'eq.false',select:'id,title,description,color,media_key,version',order:'id.asc'},true),
    repo.select('codes',{removed:'eq.false',select:'id,uid,item,hint,active,redeemed,version',order:'id.desc'},true),
  ]);
  const grants = new Map(), visibleItems=new Set(items.map(item=>item.id));
  for (const code of codes) {
    if (!visibleItems.has(code.item)) continue;
    if (!grants.has(code.uid)) grants.set(code.uid,[]);
    grants.get(code.uid).push({id:code.id,version:code.version,itemId:code.item,hint:code.hint,active:code.active,redeemed:code.redeemed !== null});
  }
  return result({enrollmentPending:pending.length,users:users.map(u=>({...u,codes:grants.get(u.id)||[]})),items:items.map(item=>({...viewItem(item),version:item.version}))});
}

async function adminWrite(repo, path, data) {
  if (path === '/admin/users') {
    const name = loginName(data.login);
    const displayName = characterName(data.displayName);
    const admin = await settings(repo);
    if (!name || name.toLowerCase() === admin?.admin_login.toLowerCase()) fail(400,'Проверьте логин игрока.');
    const password = random(16);
    try {
      const [user] = await repo.write('accounts','POST',{select:'id,login'},{login:name,display_name:displayName,verifier:await verifier(password)});
      return result({...user,password},201);
    } catch (error) {
      if (error.databaseCode === '23505') fail(409,'Такой логин уже занят.');
      throw error;
    }
  }
  const profileRoute = /^\/admin\/users\/(\d+)\/profile$/.exec(path);
  if (profileRoute) {
    if (!Object.hasOwn(data,'displayName')) fail(400,'Укажите имя персонажа или позывной.');
    const [user] = await repo.write('accounts','PATCH',{
      removed:'eq.false',id:'eq.' + positiveId(profileRoute[1]), select:'id,display_name'
    },{display_name:characterName(data.displayName)});
    if (!user) fail(404,'Игрок не найден.');
    return result({ok:true});
  }
  const userRoute = /^\/admin\/users\/(\d+)\/(reset|status)$/.exec(path);
  if (userRoute) {
    const reset = userRoute[2] === 'reset';
    if (!reset && typeof data.active !== 'boolean') fail(400,'Проверьте статус аккаунта.');
    const password = reset ? random(16) : null;
    const uid = positiveId(userRoute[1]);
    const demo = reset && (await repo.select('evo_demo',{select:'uid',uid:'eq.'+uid}))[0];
    const credentials = {p_uid:uid,p_verifier:password ? await verifier(password) : null};
    const [user] = demo
      ? await repo.rpc('evo_reset_demo',{...credentials,p_password:password})
      : await repo.rpc('reset_account',{...credentials,p_active:reset ? null : data.active});
    if (!user) fail(404,'Игрок не найден.');
    return result(password ? {...user,password} : {ok:true});
  }
  if (path === '/admin/codes') {
    const code = random(12).toUpperCase().match(/.{4}/g).join('-');
    const [issued] = await repo.rpc('issue',{
      p_uid:positiveId(data.userId),p_item:positiveId(data.itemId),p_digest:await hash(code.replaceAll('-','')),p_hint:code.slice(-4),
    });
    if (!issued) fail(409,'Проверьте игрока, запись и уже выданные коды.');
    return result({id:issued.id,code},201);
  }
  const revoked = /^\/admin\/codes\/(\d+)\/revoke$/.exec(path);
  if (revoked) {
    const rows = await repo.write('codes','PATCH',{removed:'eq.false',active:'eq.true',id:'eq.'+positiveId(revoked[1]),select:'id'},{active:false});
    if (!rows.length) fail(404,'Код не найден.');
    return result({ok:true});
  }
  fail(404,'Команда не найдена.');
}

function validMedia(bytes, mime) {
  const prefix = String.fromCharCode(...bytes.subarray(0,16));
  if (mime === 'audio/mpeg') return prefix.startsWith('ID3') || bytes[0] === 255 && (bytes[1]&224) === 224;
  if (mime === 'video/mp4') return bytes.length >= 12 && prefix.slice(4,8) === 'ftyp';
  if (mime === 'image/png') return prefix.startsWith('\x89PNG\r\n\x1a\n');
  return mime === 'image/jpeg' && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
}
async function upload(repo, request, query) {
  const kind = query.get('kind') || 'cassette';
  const mime = request.headers.get('Content-Type')?.split(';')[0];
  if (!Object.hasOwn(formats,kind) || !Object.hasOwn(formats[kind],mime)) fail(415,'Формат не подходит для выбранного предмета.');
  const title=(query.get('title')||'').trim(),description=(query.get('description')||'').trim(),color=query.get('color')||'#589e94';
  if (!title || title.length>100 || description.length>1500 || !/^#[a-f\d]{6}$/i.test(color)) fail(400,'Проверьте описание, название и цвет.');
  const bytes = await readBytes(request,maxFile);
  if (bytes.length<4 || !validMedia(bytes,mime)) fail(415,'Содержимое файла не соответствует выбранному формату.');
  const key='uploads/'+kind+'-'+random(20)+'.'+formats[kind][mime];
  await repo.put(key,bytes,mime);
  try {
    const [row] = await repo.write('items','POST',{select:'id,title,description,color,media_key'},{
      title,description,color,media_key:key,mime,byte_size:bytes.length,
    });
    return result({item:viewItem(row)},201);
  } catch (error) {
    // A lost database response may still have committed. Recheck before discarding the object.
    const [existing] = await repo.select('items',{media_key:'eq.'+key,select:'id,title,description,color,media_key'});
    if (existing) return result({item:viewItem(existing)},201);
    await repo.remove(key);
    throw error;
  }
}

const archiveFields = 'id,command,draft,published,published_version,version,visibility';
const defaultCommands = {world:'мир',convoys:'конвои',outposts:'аванпосты',map:'карта'};
const reservedCommands = new Set([
  'справка','помощь','команды','help','очистить','clear','выход','выйти','выйти из терминала','выход из терминала','exit',
  'конвоиры','фракции','локации'
]);
const archiveImageFormats = {'image/png':'png','image/jpeg':'jpg','image/webp':'webp'};
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const localArchiveImage = /^(?:archive-(?:map|mosaic)|world-0[2-8])\.webp$/;
const publicImagePath = '/storage/v1/object/public/ppk-archive/';

function archiveText(value, maxLength, required = false) {
  if (typeof value !== 'string' || value.length > maxLength || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(value)) {
    fail(400,'Проверьте длину и содержание полей записи.');
  }
  const clean = value.trim();
  if (required && !clean) fail(400,'Заполните обязательные поля записи.');
  return clean;
}

function archiveBlock(block, origin) {
  if (block?.type === 'text') return {type:'text',text:archiveText(block.text,12000,true)};
  if (block?.type !== 'image') fail(400,'Неизвестный вид блока.');
  const src = archiveText(block.src,300,true);
  const imageBase = origin + publicImagePath;
  if (!localArchiveImage.test(src)) {
    const [imageId,extension,...extra] = src.slice(imageBase.length).split('.');
    if (!src.startsWith(imageBase) || !uuid.test(imageId) || !['jpg','png','webp'].includes(extension) || extra.length) {
      fail(400,'Выберите загруженную в архив иллюстрацию.');
    }
  }
  return {type:'image',src,caption:archiveText(block.caption ?? '',500),alt:archiveText(block.alt ?? '',350)};
}

function adminRecord(row) {
  // A visibility change increments the lock version, but never changes the draft or published text.
  const status = row.visibility === 'hidden' || row.visibility === 'deleted' ? row.visibility
    : !row.published_version ? 'draft'
    : JSON.stringify(row.published) === JSON.stringify(row.draft) ? 'published' : 'changes';
  return {id:row.id,command:row.command,...row.draft,version:row.version,
    hasPublished:!!row.published_version,status};
}

async function archiveList(repo, admin) {
  const filter = admin ? {select:archiveFields} : {select:'id,command,published,published_version,visibility',published_version:'not.is.null'};
  const rows = await repo.select('archive',{...filter,order:'created_at.asc,id.asc'},true);
  if (admin) return result({records:rows.map(adminRecord)});
  const records = [], hiddenIds = [];
  for (const row of rows) {
    if (row.visibility !== 'visible') hiddenIds.push(row.id);
    else records.push({id:row.id,command:row.command,...row.published,version:row.published_version});
  }
  return result({records,hiddenIds});
}

async function setArticleVisibility(repo, id, version, action) {
  if (!version) fail(400,'Сначала сохраните запись.');
  const filter = {id:'eq.'+id,version:'eq.'+version,select:archiveFields};
  if (action === 'hide') Object.assign(filter,{visibility:'eq.visible',published_version:'not.is.null'});
  if (action === 'delete') filter.visibility = 'neq.deleted';
  if (action === 'restore') filter.visibility = 'in.(hidden,deleted)';
  const visibility = {hide:'hidden',delete:'deleted',restore:'visible'}[action];
  const [row] = await repo.write('archive','PATCH',filter,{visibility,version:version+1});
  if (!row) fail(409,'Запись изменилась или действие недоступно. Обновите список записей.');
  return result({record:adminRecord(row)});
}

async function saveArticle(repo, data) {
  const id = data.id ?? crypto.randomUUID();
  const version = data.version;
  const builtIn = Object.hasOwn(defaultCommands,id);
  if (typeof id !== 'string' || (!uuid.test(id) && !builtIn) || !Number.isSafeInteger(version) || version < 0 ||
      version >= 2147483647 || !['draft','publish','hide','restore','delete'].includes(data.action)) {
    fail(400,'Проверьте параметры записи.');
  }
  if (['hide','restore','delete'].includes(data.action)) return setArticleVisibility(repo,id,version,data.action);
  const command = archiveText(data.command,40,true).normalize('NFC').toLocaleLowerCase('ru-RU');
  if (!/^[\p{L}\p{N}]+(?:[ -][\p{L}\p{N}]+)*$/u.test(command) || reservedCommands.has(command) ||
      (Object.values(defaultCommands).includes(command) && defaultCommands[id] !== command) ||
      (builtIn && defaultCommands[id] !== command)) fail(400,'Выберите другое имя команды.');
  if (!Array.isArray(data.blocks) || data.blocks.length>128 || (data.action==='publish' && !data.blocks.length)) {
    fail(400,'Опубликованной записи нужен хотя бы один блок. В одной записи допускается до 128 блоков.');
  }
  const draft = {command,title:archiveText(data.title,150,true),description:archiveText(data.description ?? '',300),
    blocks:data.blocks.map(block=>archiveBlock(block,repo.origin))};
  const next = {draft,version:version+1};
  if (data.action==='publish') Object.assign(next,{command,published:draft,published_version:next.version,visibility:'visible'});
  try {
    let rows;
    if (version===0) {
      rows = await repo.write('archive','POST',{select:archiveFields},{...next,id,command});
    } else {
      const filter={id:'eq.'+id,version:'eq.'+version,visibility:'neq.deleted'};
      if (data.action==='draft') {
        const [current]=await repo.select('archive',{...filter,select:'published_version'});
        if (!current) fail(409,'Запись изменилась в другой вкладке. Загрузите её снова.');
        // Keep the live command until a saved rename is published.
        if (current.published_version==null) next.command=command;
      }
      rows = await repo.write('archive','PATCH',{...filter,select:archiveFields},next);
    }
    if (!rows.length) fail(409,'Запись изменилась в другой вкладке. Загрузите её снова.');
    return result({record:adminRecord(rows[0])},version===0?201:200);
  } catch (error) {
    if (error.databaseCode==='23505') fail(409,'Такая команда уже сохранена. Обновите список записей.');
    throw error;
  }
}

async function uploadArchiveImage(repo, request) {
  const mime = request.headers.get('Content-Type')?.split(';')[0];
  if (!Object.hasOwn(archiveImageFormats,mime)) fail(415,'Выберите изображение PNG, JPEG или WebP.');
  const bytes = await readBytes(request,6*1024*1024);
  const header = String.fromCharCode(...bytes.subarray(0,16));
  const isWebp = bytes.length >= 20 && header.startsWith('RIFF') && header.slice(8,12)==='WEBP' &&
    ['VP8 ','VP8L','VP8X'].includes(header.slice(12,16));
  if (bytes.length < 16 || (mime==='image/webp' ? !isWebp : !validMedia(bytes,mime))) {
    fail(415,'Содержимое файла не соответствует выбранному формату.');
  }
  const filename = crypto.randomUUID()+'.'+archiveImageFormats[mime];
  await repo.putArchiveImage(filename,bytes,mime);
  return result({src:repo.origin+publicImagePath+filename},201);
}

import '../../../room/evo/transport.js';

// The caller supplies only an intent. Prices, stock, ownership and place are
// resolved from this sheet, never from a browser's copy of the scene.
function fleetOf(row) {
  return row?.garage?.vehicles ? row.garage : globalThis.PPKFleet.empty();
}
function garageChange(stored,inventory,admin,input,now) {
  const F=globalThis.PPKFleet;
  const g=structuredClone(stored),action=input.action;
  const actions=admin?{
    access:'location enabled',vehicle:'name model location note',
    issue:'name slot visual location price currency note',move:'kind id location',
    revoke:'id',condition:'id data note damage',review:'id approve comment after cleared'
  }:{repair:'vehicle unit note',install:'vehicle part note',remove:'vehicle part note',project:'name model note',cancel:'id'};
  actions.load=actions.unload='vehicle item qty';
  actions.position='vehicle item bay x y turn';
  actions.repack='vehicle';
  if(typeof action!=='string'||!Object.hasOwn(actions,action))fail(403,'Недоступное действие с транспортом.');
  const fields=['action','version',...actions[action].split(' ')];
  if(admin)fields.push('accountId');
  if(Object.keys(input).some(k=>!fields.includes(k)))fail(400,'Лишние поля в запросе мастерской.');
  const bool=x=>{if(typeof x!=='boolean')fail(400,'Укажите решение.');return x;};
  function value(k,max,required=false){
    const t=input[k]===undefined?'':input[k];
    if(typeof t!=='string'||(required&&!t.trim())||[...t].length>max||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ud800-\udfff]/u.test(t)||
      (['location','name'].includes(k)&&/[\p{Cc}\p{Cf}]/u.test(t)))
      fail(400,'Проверьте поле «'+({location:'Место',name:'Название',note:'Описание',comment:'Комментарий'})[k]+'». Максимум '+max+' знаков.');
    return t.trim();
  }
  function where(required=true){return F.place(value('location',80,required));}
  function option(list,k){
    if(typeof input[k]!=='string'||!Object.hasOwn(list,input[k]))fail(400,'Выберите значение из списка.');
    return input[k];
  }
  function find(list,id){
    const item=list.find(x=>x.id===id);
    if(!item)fail(404,'Запись не найдена в этом гараже.');
    return item;
  }
  const wallet=id=>inventory.wallet.find(c=>c.id===id);
  const log=text=>g.history.unshift({text,at:now});
  const pending=o=>o.status==='pending';
  function finish(o,status,comment){
    if(!pending(o))fail(409,'Заявка уже закрыта.');
    Object.assign(o,{status,comment,closed:now});
  }
  function invalidate(test,why){
    for(const o of g.orders)if(pending(o)&&test(o)){
      finish(o,'cancelled',why);log('Заявка «'+o.name+'» снята. '+why);
    }
  }
  function vehicle(name,model,location,note){
    if(g.vehicles.length>=40)fail(400,'В гараже уже 40 машин.');
    const v={id:crypto.randomUUID(),name,model,location,note};
    g.vehicles.push(v);log('Выдан транспорт «'+name+'» · '+location);
    return v;
  }
  // The GM records only fields that actually changed. A missing reading and
  // a measured zero are distinct. Never infer damage, a tariff or fuel usage.
  function record(v,data,note,work,changes={}){
    if(!data||typeof data!=='object'||Array.isArray(data))fail(400,'Проверьте показатели машины.');
    const current={...v.condition},diff=[];
    for(const [k,n] of Object.entries(data)){
      if(!Object.hasOwn(F.readings,k))fail(400,'Неизвестный показатель.');
      if(n!==null&&(!Number.isSafeInteger(n)||n<0||n>(F.cargo(k)?1000000000:100)))
        fail(400,'Некорректное значение · '+F.readings[k]+'.');
      const prev=current[k]??null;
      if(n===prev)continue;
      diff.push(F.readings[k]+' · '+F.reading(k,prev)+' → '+F.reading(k,n));
      if(n==null)delete current[k];else current[k]=n;
    }
    if(!changes||typeof changes!=='object'||Array.isArray(changes))fail(400,'Проверьте отметки осмотра.');
    const active=new Set(F.damageList(v));
    for(const [key,flag] of Object.entries(changes)){
      if(!Object.hasOwn(F.damage,key)||typeof flag!=='boolean')fail(400,'Некорректная отметка осмотра.');
      if(active.has(key)===flag)continue;
      if(flag)active.add(key);else active.delete(key);
      diff.push((flag?'Отмечено':'Снято')+' «'+F.damageName(v.model,key)+'»');
    }
    if(active.size)v.damage=[...active];else delete v.damage;
    if(!diff.length&&!note&&!work)fail(400,'Нет новых показаний или записи.');
    v.condition=current;
    const text=[work||'Осмотр',...diff,note].filter(Boolean).join(' · ');
    g.history.unshift({text:'«'+v.name+'» · '+text,vehicle:v.id,at:now});
  }
  function funds(p){
    if(!p.price)return;
    const c=wallet(p.currency);
    if(!c)fail(409,'В кошельке больше нет валюты заказа.');
    if(c.amount<p.price)fail(400,'Не хватает '+(p.price-c.amount)+' · '+c.name+'.');
  }
  function checkPart(v,p,op,ignoreId=null){
    if(op==='remove'?p.vehicle!==v.id:!!p.vehicle)fail(409,'Состояние детали изменилось.');
    const error=F.reason(g,v,p,ignoreId);
    if(error)fail(403,error);
    if(op==='install')funds(p);
  }
  // The client sends an ID and a quantity, never a copy of the object.
  // Move a container with its existing contents, including depleted supplies.
  function transfer(v,load){
    const I=globalThis.PPKInventoryModel,{item:id,qty}=input;
    if(!admin&&!F.same(g.location,v.location))fail(403,'Машина находится в другом месте.');
    if(inventory.locked)fail(403,'Инвентарь заблокирован.');
    const invalid=I.validate(inventory);
    if(invalid)fail(400,invalid);
    if(typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(id))fail(400,'Выберите предмет.');
    const cargo=(v.cargo??=[]);
    const lot=load?null:cargo.find(c=>c.item.id===id);
    const source=load?inventory.items.find(i=>i.id===id):lot?.item;
    if(!source)fail(404,load?'Предмета нет в инвентаре.':'Груза нет в этой машине.');
    if(!F.canLoad(source))fail(403,'Выберите отдельную вещь из поклажи, кармана, рук или со стропы.');
    if(!Number.isSafeInteger(qty)||qty<1||qty>source.qty)fail(400,'Укажите целое количество от 1 до '+source.qty+'.');
    const whole=qty===source.qty;
    if(!whole&&!I.stackable(source))fail(400,'Эту вещь можно перенести только целиком.');
    if(I.kitOf(source)&&!I.containerOf(source))fail(400,'Освободите место в описи для содержимого комплекта.');
    const inside=load?inventory.items.filter(i=>i.slot==='in-'+id):lot.inside;
    const outgoing=new Set([source,...inside]);
    // Inventory splits and old kit imports can reuse a parked ID. Resolve a
    // collision on the moving side only and keep every child linked to it.
    const used=new Set(whole?[]:[id]);
    function reserve(i){if(!outgoing.has(i))used.add(i.id);}
    inventory.items.forEach(reserve);
    for(const vehicle of g.vehicles)for(const c of vehicle.cargo||[]){
      reserve(c.item);c.inside.forEach(reserve);
    }
    function unique(key){
      while(!key||used.has(key))key=crypto.randomUUID();
      used.add(key);return key;
    }
    const item={...source,id:unique(whole?id:null),qty};
    const contents=inside.map(i=>({...i,id:unique(i.id),slot:'in-'+item.id}));
    const remainder={...source,qty:source.qty-qty};
    let next;
    if(load){
      cargo.push({item,inside:contents});
      const {error}=F.cargoStats(v);
      if(error)fail(400,error);
      next={...inventory,items:whole?inventory.items.filter(i=>!outgoing.has(i)):
        inventory.items.map(i=>i===source?remainder:i)};
    }else{
      // A GM can lower the capacity below the current load. Only check
      // whether the remaining packages still fit after removing a support.
      if(whole)cargo.splice(cargo.indexOf(lot),1);
      else lot.item=remainder;
      if(F.cargoStats(v).boxes.length!==cargo.length)
        fail(400,'Груз служит опорой. Сначала снимите верхний груз.');
      next=stow(I,item,contents);
    }
    const error=I.validate(next);
    if(error)fail(400,error);
    log((load?'Погрузка':'Выгрузка')+' · '+v.name+' · '+item.name+' × '+qty+' · '+F.kg(F.lotMass({item,inside:contents})));
    return next;
  }
  function stow(I,item,contents){
    // Validate the incoming records and the full weight before searching.
    // The reserve is temporary. No new item is saved there or equipped.
    const put=i=>({...inventory,items:[...inventory.items,i,...contents]});
    const held=put(I.relocate(item,{slot:'reserve',x:0,y:0,rot:false}));
    const invalid=I.validate(held);
    if(invalid)fail(400,invalid);
    if(['main','outer','pocket'].includes(item.slot)){
      const original=put(item);
      if(!I.validate(original))return original;
    }
    // place() sees an existing object. Unlike placeAuto or issuing a new
    // item this cannot equip clothing or generate kit stock. Only use the
    // proposed pose so a bag cannot rearrange other items in the process.
    const placed=I.place(held,item,'main').inventory?.items.find(i=>i.id===item.id);
    if(placed){
      const main=put(I.relocate(item,placed));
      if(!I.validate(main))return main;
    }
    const s=I.measure(inventory);
    for(const [slot,taken,count] of [['pocket',s.pockets,s.pocketOwners.length],['outer',s.outer,s.hooks]]){
      let x=0;
      while(x<count&&taken[x])x++;
      if(x===count)continue;
      const candidate=put(I.relocate(item,{slot,x,y:0,rot:false}));
      if(!I.validate(candidate))return candidate;
    }
    fail(400,'Нет свободного места для «'+item.name+'». Освободите ячейки, карман или стропу.');
  }
  let charge=null,moved=null;
  const cargoAction=['load','unload','position','repack'].includes(action);
  if(!admin&&action!=='cancel'){
    if(!g.enabled)fail(403,'Мастерская закрыта для этого конвоира.');
    if(!g.location)fail(403,'Администратор ещё не указал место конвоира.');
    if(!cargoAction&&g.orders.filter(pending).length>=12)fail(400,'Сначала завершите открытые заявки.');
  }
  switch(action){
    case 'position':
    case 'repack': {
      const v=find(g.vehicles,input.vehicle);
      if(!admin&&!F.same(g.location,v.location))fail(403,'Машина находится в другом месте.');
      if(inventory.locked)fail(403,'Инвентарь заблокирован.');
      const reset=action==='repack';
      const index=reset?null:(v.cargo||[]).findIndex(c=>c.item.id===input.item);
      if(index===-1)fail(404,'Груза нет в этой машине.');
      const result=F.rearrange(v,index,input);
      if(result.error)fail(400,result.error);
      v.cargo=result.cargo;
      log((reset?'Автоматическая укладка':'Перемещение · '+v.cargo[index].item.name)+' · '+v.name);
      break;
    }
    case 'load':
    case 'unload': {
      if(typeof input.vehicle!=='string'||!input.vehicle)fail(400,'Выберите машину.');
      moved=transfer(find(g.vehicles,input.vehicle),action==='load');
      break;
    }
    case 'condition': {
      record(find(g.vehicles,input.id),input.data,value('note',500),'',input.damage);
      break;
    }
    case 'repair': {
      const v=find(g.vehicles,input.vehicle),unit=option(F.systems,'unit');
      if(!F.same(g.location,v.location))fail(403,'Машина находится в другом месте.');
      if(g.orders.some(o=>pending(o)&&o.action==='repair'&&o.vehicle===v.id&&o.unit===unit))
        fail(409,'Ремонт этого узла уже запрошен.');
      const name=F.systems[unit];
      g.orders.unshift({id:crypto.randomUUID(),action,name,model:v.model,vehicle:v.id,unit,location:g.location,
        created:now,status:'pending',note:value('note',500,true),comment:'',price:0,currency:'',slot:'',part:''});
      log('Заявка на ремонт · '+v.name+' · '+name+' · '+v.location);
      break;
    }
    case 'access': {
      const location=where(false),enabled=bool(input.enabled);
      if(g.enabled===enabled&&g.location===location)fail(400,'Условия доступа не изменились.');
      if(enabled!==g.enabled)log(enabled?'Мастерская открыта':'Мастерская закрыта');
      if(location!==g.location)log('Место конвоира · '+(location||'не указано'));
      if(!enabled||!F.same(g.location,location))invalidate(()=>true,enabled?'Конвоир сменил место.':'Доступ к мастерской закрыт.');
      Object.assign(g,{location,enabled});break;
    }
    case 'vehicle':
      vehicle(value('name',80,true),option(F.models,'model'),where(),value('note',2500));break;
    case 'issue': {
      if(g.parts.length>=160)fail(400,'В гараже уже 160 деталей.');
      const slot=option(F.slots,'slot'),name=value('name',80,true),{price,currency,visual=''}=input;
      if(!Number.isInteger(price)||price<0||price>1e9||!wallet(currency))fail(400,'Проверьте цену и валюту детали.');
      if(visual!==''&&(typeof visual!=='string'||!Object.hasOwn(F.visuals[slot],visual)))
        fail(400,'Выбранная модель не подходит для этого крепления.');
      const location=where();
      g.parts.unshift({id:crypto.randomUUID(),name,slot,visual,price,currency,location,vehicle:'',note:value('note',500)});
      log('На склад добавлено «'+name+'» · '+location+(price?' · '+price+' '+wallet(currency).name:' · бесплатно'));break;
    }
    case 'move': {
      const unit=input.kind==='vehicle',location=where();
      if(!unit&&input.kind!=='part')fail(400,'Выберите машину или деталь.');
      const item=find(unit?g.vehicles:g.parts,input.id);
      if(!unit&&item.vehicle)fail(409,'Установленная деталь перемещается вместе с машиной.');
      if(F.same(item.location,location))fail(400,'Объект уже здесь.');
      invalidate(o=>unit?o.vehicle===item.id:o.part===item.id,'Изменилось место '+(unit?'машины.':'детали.'));
      log('Перемещение «'+item.name+'» · '+item.location+' → '+location);
      item.location=location;
      if(unit)for(const p of g.parts)if(p.vehicle===item.id)p.location=location;
      break;
    }
    case 'revoke': {
      const p=find(g.parts,input.id);
      if(p.vehicle)fail(409,'Сначала снимите установленную деталь.');
      invalidate(o=>o.part===p.id,'Деталь отозвана.');
      g.parts=g.parts.filter(x=>x!==p);log('Со склада отозвано «'+p.name+'» · '+p.location);break;
    }
    case 'project':
    case 'install':
    case 'remove': {
      const o={id:crypto.randomUUID(),action,location:g.location,status:'pending',created:now,comment:'',
        vehicle:'',part:'',slot:'',price:0,currency:'',note:value('note',action==='project'?2500:500,action==='project')};
      if(action==='project'){
        o.name=value('name',80,true);o.model=option(F.models,'model');
        if(g.orders.some(q=>pending(q)&&q.action==='project'&&q.name.toLowerCase()===o.name.toLowerCase()))
          fail(409,'Проект с таким названием уже рассматривается.');
      }else{
        const v=find(g.vehicles,input.vehicle),p=find(g.parts,input.part);
        checkPart(v,p,action);
        Object.assign(o,{name:p.name,model:v.model,vehicle:v.id,part:p.id,slot:p.slot,price:action==='install'?p.price:0,currency:p.currency});
      }
      g.orders.unshift(o);log('Заявка · '+({install:'установка',remove:'снятие',project:'проект'})[action]+' «'+o.name+'» · '+o.location);break;
    }
    case 'cancel': {
      const o=find(g.orders,input.id);finish(o,'cancelled','Отозвано конвоиром.');
      log('Конвоир отозвал заявку «'+o.name+'»');break;
    }
    case 'review': {
      const o=find(g.orders,input.id),approve=bool(input.approve);
      const comment=value('comment',500,!approve);
      if('cleared' in input&&(!approve||o.action!=='repair'))fail(400,'Отметки можно снять только при подтверждении ремонта.');
      if('after' in input&&(!approve||o.action!=='repair'))fail(400,'Показание указывается только после ремонта.');
      finish(o,approve?'approved':'rejected',comment);
      if(!approve){log('Отклонена заявка «'+o.name+'»');break;}
      if(!g.enabled||!F.same(g.location,o.location))fail(409,'Условия в мастерской изменились.');
      if(o.action==='repair'){
        const v=find(g.vehicles,o.vehicle);
        if(!F.same(g.location,v.location))fail(409,'Место стоянки изменилось.');
        if(!Object.hasOwn(F.systems,o.unit)||!Number.isInteger(input.after))fail(400,'Укажите состояние узла после ремонта.');
        o.before=v.condition?.[o.unit]??null;o.after=input.after;
        const cleared='cleared' in input?input.cleared:[];
        if(!Array.isArray(cleared)||cleared.length>Object.keys(F.damage).length||new Set(cleared).size!==cleared.length||
           cleared.some(k=>typeof k!=='string'||!Object.hasOwn(F.damage,k)||F.damageUnit[k]!==o.unit))
          fail(400,'Проверьте список устранённых повреждений этого узла.');
        if(cleared.some(k=>!F.damageList(v).includes(k)))fail(409,'Состояние машины изменилось. Обновите техкарту.');
        if(cleared.length)o.cleared=cleared;
        record(v,{[o.unit]:o.after},comment,'Ремонт · '+o.name,Object.fromEntries(cleared.map(k=>[k,false])));
        break;
      }
      if(o.action==='project'){
        const v=vehicle(o.name,o.model,o.location,o.note);o.vehicle=v.id;break;
      }
      const v=find(g.vehicles,o.vehicle),p=find(g.parts,o.part);
      checkPart(v,p,o.action,o.id);
      if(p.slot!==o.slot||p.price!==o.price||p.currency!==o.currency)fail(409,'Условия заказа изменились.');
      if(o.action==='remove'){
        p.vehicle='';p.location=v.location;
        log('Снято «'+p.name+'» с «'+v.name+'» · '+p.location);break;
      }
      const old=g.parts.find(q=>q.vehicle===v.id&&q.slot===p.slot);
      if(old){
        old.vehicle='';old.location=v.location;log('Возвращено на склад «'+old.name+'» · '+v.location);
      }
      if(p.price)charge={id:p.currency,amount:p.price};
      p.vehicle=v.id;p.location=v.location;p.price=0;
      log('Установлено «'+p.name+'» на «'+v.name+'» · '+v.location+(charge?' · −'+charge.amount+' '+wallet(charge.id).name:''));break;
    }
  }
  while(g.orders.length>40){
    const i=g.orders.findLastIndex(o=>!pending(o));if(i<0)break;
    g.orders.splice(i,1);
  }
  g.history.length=Math.min(60,g.history.length);
  return {garage:g,charge,moved};
}
async function garageRequest(repo,session,input,admin){
  const uid=admin?positiveId(input.accountId):session.uid,version=evoVersion(input.version);
  if(!uid)fail(400,'Выберите конвоира.');
  const filter={uid:'eq.'+uid,removed:'eq.false',...admin?{}:{accepted:'eq.true'}};
  const [[raw],[user],service,forms]=await Promise.all([
    repo.select('evo_characters',{...filter,select:sheetFields}),
    admin?repo.select('accounts',{id:'eq.'+uid,removed:'eq.false',select:'id,login,active'}):[],
    serviceRows(repo,uid),
    admin?repo.select('applications',{uid:'eq.'+uid,status:'eq.accepted',select:'id'}):[]
  ]);
  if(!raw||(admin&&!user))fail(403,'Нужен сохранённый лист конвоира.');
  if(raw.version!==version)fail(409,staleMessage);
  if(['load','unload','position','repack'].includes(input.action)&&(!raw.accepted||admin&&!user.active))
    fail(403,'Для переноса груза нужен принятый персонаж с активным аккаунтом.');
  if(!admin)await rate(repo,'garage/'+uid,30,300);
  if(admin&&input.action==='review'&&input.approve&&(!raw.accepted||!user.active))
    fail(403,'Проверьте статус аккаунта и принятие персонажа.');
  const demo=await legacyDemo(repo,uid,raw.inventory);
  const before=storedInventory(raw.inventory,demo);
  const {garage,charge,moved}=garageChange(fleetOf(raw),before,admin,input,new Date().toISOString());
  const changes={garage};
  if(moved)changes.inventory=moved;
  if(charge){
    const wallet=before.wallet.map(c=>c.id===charge.id?{...c,amount:c.amount-charge.amount}:c);
    const inventory={...before,wallet},error=globalThis.PPKInventoryModel.validate(inventory);
    if(error)fail(400,error);
    changes.inventory=inventory;
  }
  // Optimistic version lock covers access, location, inventory, cargo and debit.
  const scoped=Object.create(repo);
  scoped.headers={...repo.headers,'x-ppk-action':admin?'garage':'garage_request'};
  const row=await saveEvoRow(scoped,'evo_characters',sheetFields,filter,version,changes);
  return result({character:{...sheet(row,user,demo),...recordOfService(service),applicationId:forms[0]?.id}});
}

const sheetFields = 'uid,version,accepted,profile,injuries,inventory,needs,garage';
// Absent readings are not zero. Only the admin writes this field.
const needFields = ['satiety','thirst','bladder','fatigue','sleepiness'];
function normalizeNeeds(value) {
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!needFields.includes(k)))
    fail(400,'Проверьте показатели нужд.');
  const readings={};
  for(const key of needFields){
    const n=value[key];
    if(n==null)continue;
    if(!Number.isInteger(n)||n<0||n>100)fail(400,'Для каждой нужды укажите целое число от 0 до 100 или снимите показание.');
    readings[key]=n;
  }
  return readings;
}
const documentFields = 'id,season,title,body,hidden,version,binding';
const staleMessage = 'Данные изменились в другой вкладке. Загрузите их снова.';

function evoVersion(value, creating = false) {
  if (!Number.isInteger(value) || value < (creating ? 0 : 1) || value >= 2147483647) {
    fail(400,'Проверьте версию записи.');
  }
  return value;
}
function measurement(value, whole = false) {
  if (value == null || value === '') return null;
  if (typeof value === 'string' && /^\d+(?:[.,]\d+)?$/.test(value)) value = Number(value.replace(',','.'));
  if (!Number.isFinite(value) || value < 0 || value > 2000 || (whole && !Number.isInteger(value))) {
    fail(400,'Проверьте возраст, рост и вес.');
  }
  return value;
}
function normalizeProfile(value, accepted) {
  if (!value || !['Человек','Айсум','Искусственный'].includes(value.race)) fail(400,'Укажите расу персонажа.');
  const name = archiveText(value.name ?? '',128);
  const callSign = archiveText(value.callSign ?? '',96);
  if (accepted && !name && !callSign) fail(400,'Укажите имя или позывной конвоира.');
  return {name,callSign,race:value.race,age:measurement(value.age,true),
    weight:measurement(value.weight),height:measurement(value.height),
    role:archiveText(value.role ?? '',100),bio:archiveText(value.bio ?? '',20000)};
}
// Live edits use a versioned character. The accepted submission stays intact.
function dossierText(value) {
  const limits=globalThis.PPKEnrollment.dossierLimits;
  if (!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!Object.hasOwn(limits,k)))
    fail(400,'Проверьте разделы личного дела.');
  return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,archiveText(v,limits[k])]));
}
function normalizeInjuries(injuries) {
  if (!Array.isArray(injuries) || injuries.length > 128) fail(400,'Можно добавить до 128 отметок на теле.');
  const validKey = key => typeof key === 'string' && /^[a-z][A-Za-z0-9]{0,39}$/.test(key) &&
    !Object.hasOwn(Object.prototype,key);
  return injuries.map(entry=>{
    if (!validKey(entry?.part) || !validKey(entry?.kind) || !Number.isInteger(entry.severity) ||
        entry.severity < 0 || entry.severity > 4) fail(400,'Проверьте параметры отметки на теле.');
    const mark = {part:entry.part,kind:entry.kind,severity:entry.severity,note:archiveText(entry.note ?? '',1000)};
    if (entry.label !== undefined && entry.label !== '') {
      mark.label = archiveText(entry.label,80,true);
      if (/[\p{Cc}\p{Cf}]/u.test(mark.label)) fail(400,'Проверьте название отметки.');
    }
    if (entry.color !== undefined && entry.color !== '') {
      if (typeof entry.color !== 'string' || !/^#[a-f0-9]{6}$/i.test(entry.color)) fail(400,'Проверьте цвет отметки.');
      mark.color = entry.color;
    }
    if(['visible','hidden'].includes(entry.visibility)) mark.visibility=entry.visibility;
    return mark;
  });
}

// Only upgrade trusted v23 data read from the database. A stale browser cannot
// obtain the demo grant or reset a wallet by posting an old inventory shape.
const legacyGear = inv => Object.hasOwn(inv,'gear') && !Object.hasOwn(inv,'wallet');
const storedInventory = (inv,demo) => globalThis.PPKInventoryModel.upgrade(inv,demo);
async function legacyDemo(repo,uid,inv) {
  if (!legacyGear(inv)) return false;
  const [demo] = await repo.select('evo_demo',{select:'uid',uid:'eq.'+uid});
  return demo?.uid === uid;
}
function sheet(row, user = null, demo = false) {
  const account = user ? {login:user.login,active:user.active} : {};
  if (!row) {
    if (!user) return null;
    return {...account,accountId:user.id,version:0,accepted:false,
      profile:normalizeProfile({race:'Человек',name:user.display_name ?? ''},false),
      garage:fleetOf(null),needs:{},injuries:[],inventory:globalThis.PPKInventoryModel.empty()};
  }
  const neuro=row.profile?.neuro===true;
  const injuries=user?row.injuries:globalThis.PPKInventoryModel.visibleInjuries(row.injuries||[],neuro);
  const {fileEdits,...profile}=row.profile;
  const inv=storedInventory(row.inventory,demo);
  // Never send the bag or item descriptions to a locked player, including garage responses.
  const inventory=!user&&inv.locked?{...inv,items:[]}:inv;
  return {...account,accountId:row.uid,version:row.version,accepted:row.accepted,neuro,
    profile,garage:fleetOf(row),needs:row.needs??{},injuries,inventory};
}
function editionCopy(value, initial) {
  const chapters=value?.chapters, notes=value?.notes;
  if (!Array.isArray(chapters) || chapters.length!==initial.chapters.length ||
      !Array.isArray(notes) || notes.length!==initial.notes.length) fail(400,'Проверьте состав издания.');
  const copy={
    name:archiveText(value.name,80,true),
    teaser:archiveText(value.teaser,240,true),
    chapters:chapters.map((ch,i)=>{
      const roman=initial.chapters[i].roman;
      if (ch?.roman!==roman || !Array.isArray(ch.ps) || !ch.ps.length || ch.ps.length>500)
        fail(400,'Проверьте абзацы главы '+roman+'.');
      return {roman,title:archiveText(ch.title,160,true),ps:ch.ps.map(p=>archiveText(p,40000,true))};
    }),
    notes:notes.map((n,i)=>({label:initial.notes[i].label,text:archiveText(n?.text,1000,true)}))
  };
  const encoded=JSON.stringify(copy);
  if (encoded.length>40000) fail(400,'Текст издания слишком длинный. Сократите его и сохраните ещё раз.');
  return encoded;
}
function evoDocument(row, admin) {
  const {id,season,title,body:text,hidden,version,binding} = row;
  const doc=admin?{id,season,title,text,hidden,version}:{id,season,title,text};
  if(!binding)return doc;
  const {name,teaser,chapters,notes}=JSON.parse(text);
  // Neither the script nor a direct asset address ever enters a catalogue.
  const story={name,teaser,cover:binding.cover,accent:binding.accent};
  if(admin)Object.assign(story,{chapters,notes},binding.cues?{cues:binding.cues}:{});
  if(!admin&&binding.cues)return {...doc,version,story,text:''};
  return {...doc,version,story,text:chapters.map(ch=>[ch.title,...ch.ps].join('\n\n')).join('\n\n')};
}
// A plate is a base64 slice of a gzip stream, not a standalone gzip member.
// Avoid JSON and base64 on the last hop. Keep the legacy response for old tabs.
function plateBytes(data){
  if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(data);
  const raw=atob(data),bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  return bytes;
}
async function edition(repo,params,admin){
  const id=params.get('id'),version=Number(params.get('v')),part=params.get('part');
  const missing='Издание недоступно. Обновите список архива.';
  if(!uuid.test(id||'')||!Number.isSafeInteger(version)||version<1||version>=2147483647)fail(404,missing);
  if(part!==null){
    if(!/^(0|[1-9][0-9]{0,2})$/.test(part)||Number(part)>127)fail(404,missing);
    // Check publication and version for every single range, not just at open.
    const args={p_doc:id,p_version:version,p_part:Number(part),p_admin:admin};
    if(params.get('format')==='bin'&&repo.editionBytes){
      // The binary RPC checks the same permissions as the text RPC. Old
      // editions and servers without the optional media type still work.
      const bytes=await repo.editionBytes(args).catch(()=>null);
      if(bytes?.length)return result(bytes);
    }
    const data=await repo.rpc('evo_plate',args);
    if(!data||typeof data!=='string')fail(404,missing);
    if(params.get('format')==='bin')return result(plateBytes(data));
    return result({part:Number(part),data});
  }
  const front=params.get('front');
  if(front==='1'||front==='key'){
    const page=await repo.rpc('evo_front',{p_doc:id,p_version:version,p_admin:admin,p_include:front==='1'})
      .catch(()=>null); // A missing acceleration table must not block a full edition.
    if(page){
      const {pieces,sha256,bytes,copy,frontHash,cacheKey}=page;
      return result({parts:Math.ceil(pieces/4),sha256,bytes,copy,frontHash,cacheKey,
        ...(front==='1'?{front:page.front}:{})});
    }
  }
  const [row]=await repo.select('evo_documents',{
    select:'title,season,body,binding',id:'eq.'+id,version:'eq.'+version,removed:'eq.false',
    ...(admin?{}:{hidden:'eq.false'})
  });
  if(!row?.binding)fail(404,missing);
  const {pieces,sha256,bytes}=row.binding;
  return result({parts:Math.ceil(pieces/4),sha256,bytes,
    copy:{title:row.title,season:row.season,story:JSON.parse(row.body)}});
}
// A public, session-independent catalogue. EVO polling does not hydrate the archive.
async function evoShelf(repo) {
  const docs=await repo.select('evo_documents',{
    removed:'eq.false',hidden:'eq.false',select:'id,season,title,body,version,binding',
    order:'created_at.desc,id.desc'
  },true);
  return result({documents:docs.map(row=>evoDocument(row,false))});
}
// A public card is keyed by the roster UUID, never the player's account ID.
// Keep it separate from /evo polling and from the owner's unrestricted file.
async function crewCard(repo,id) {
  const missing='Конвоир больше не числится в реестре.';
  if(!uuid.test(id||''))fail(404,missing);
  const filter='eq.'+id;
  // The same view as the list checks acceptance, deletion and account status.
  const [visible]=await repo.select('evo_roster',{id:filter,select:'id'});
  if(!visible)fail(404,missing);
  const [sheet]=await repo.select('evo_characters',{
    id:filter,accepted:'eq.true',removed:'eq.false',
    select:'uid,appearance:profile->dossier->>appearance,portrait:profile->fileEdits->>portrait,'+
      'assessment:profile->fileEdits->assessment,commission:profile->fileEdits->commission'
  });
  if(!sheet)fail(404,missing);
  // Empty strings deliberately clear an old portrait or description.
  const fallback=['portrait','appearance','assessment','commission'].filter(k=>sheet[k]==null);
  const [original]=fallback.length?await repo.select('applications',{
    uid:'eq.'+sheet.uid,status:'eq.accepted',
    select:fallback.map(k=>k==='commission'?k:k==='assessment'?'assessment:form->assessment':k+':form->>'+k).join(',')
  }):[];
  const field=k=>sheet[k]??original?.[k];
  const rating=raw=>{
    if(!raw||!Array.isArray(raw.scores))return null;
    // Document issuers, authenticity and free-form notes are private.
    const {scores,x,y,marks}=globalThis.PPKQualificationData.normalize(raw);
    return {scores,x,y,marks};
  };
  const portrait=field('portrait'),appearance=field('appearance');
  return result({id,portrait:enrollment.isImage(portrait)?portrait:'',
    appearance:typeof appearance==='string'?appearance.trim().slice(0,4000):'',
    assessment:rating(field('assessment')),commission:rating(field('commission'))});
}
async function evoList(repo, session) {
  const uid=session?.uid;
  const [roster,[own]] = await Promise.all([
    repo.select('evo_roster',{select:'id,name,callsign,race,role,active_count,done_count,failed_count,average_score,score_count',order:'callsign.asc,name.asc,id.asc'},true),
    uid ? repo.select('evo_characters',{uid:'eq.'+uid,removed:'eq.false',accepted:'eq.true',select:sheetFields}) : [],
  ]);
  const tasks=own ? await repo.select('tasks',{select:taskFields,uid:'eq.'+uid,removed:'eq.false',unlocked:'eq.true',order:orderOfTasks},true) : [];
  return result({
    operatorId:uid||null,operator:uid?(session.displayName||session.login):null,
    // Whitelist the public card; never merge a sheet or an account into this object.
    roster:roster.map(({id,name,callsign,race,role,active_count,done_count,failed_count,average_score,score_count})=>({
      id,callSign:callsign?.trim()||'',name:callsign?.trim()?'':name||'',race,role,
      stats:{active:active_count??0,done:done_count??0,failed:failed_count??0},
      reputation:{average:average_score??null,count:score_count??0}
    })),
    documents:[], // Older terminals still check for this array.
    tasks:tasks.map(taskView),
    character:own ? {...sheet(own,null,await legacyDemo(repo,uid,own.inventory)),...recordOfService(tasks)} : null,
  });
}
async function adminEvo(repo) {
  const [users,sheets,docs,[demo],scores,acceptedForms] = await Promise.all([
    repo.select('accounts',{removed:'eq.false',select:'id,login,active,display_name,version',order:'login.asc,id.asc'},true),
    repo.select('evo_characters',{select:sheetFields+',removed',order:'uid.asc'},true),
    repo.select('evo_documents',{removed:'eq.false',select:documentFields,order:'created_at.desc,id.desc'},true),
    repo.rpc('evo_credentials',{}),serviceRows(repo),
    repo.select('applications',{select:'id,uid',status:'eq.accepted',order:'uid.asc'},true),
  ]);
  const byUid=serviceByUid(scores);
  const byUser = new Map(sheets.map(row=>[row.uid,row]));
  const forms=new Map(acceptedForms.map(a=>[a.uid,a.id]));
  return result({
    characters:users.map(user=>{
      const row=byUser.get(user.id);
      const service=byUid.get(user.id)??recordOfService([]);
      if (row?.removed) return {...sheet(null,user),removedVersion:row.version,...service};
      return {...sheet(row,user,demo?.uid===user.id),...service,applicationId:row?forms.get(user.id):undefined};
    }),
    documents:docs.map(row=>evoDocument(row,true)),
    demo:demo ? {accountId:demo.uid,login:demo.login,password:demo.password} : null,
  });
}
// Compare-and-swap on every update. A simultaneous initial insert also counts as a conflict.
async function saveEvoRow(repo, table, select, filter, version, next) {
  try {
    const [row] = await repo.write(table,version ? 'PATCH' : 'POST',
      version ? {...filter,version:'eq.'+version,select} : {select},
      {...next,version:version+1});
    if (!row) fail(409,staleMessage);
    return row;
  } catch (error) {
    if (error.databaseCode === '23505') fail(409,staleMessage);
    throw error;
  }
}
async function saveCharacter(repo, data) {
  const version = evoVersion(data.version,true);
  const {accepted} = data;
  const uid = positiveId(data.accountId);
  if (!uid || typeof accepted !== 'boolean') fail(400,'Укажите игрока и статус анкеты.');
  const profile = normalizeProfile(data.profile,accepted);
  profile.neuro=(data.neuro??data.profile?.neuro)===true;
  const injuries = normalizeInjuries(data.injuries);
  const [[user],[existing]]=await Promise.all([
    repo.select('accounts',{id:'eq.'+uid,removed:'eq.false',select:'id,login,active'}),
    version?repo.select('evo_characters',{uid:'eq.'+uid,version:'eq.'+version,removed:'eq.false',select:'profile,inventory'}):[]
  ]);
  if (!user) fail(404,'Игрок не найден.');
  if(version&&!existing)fail(409,staleMessage);
  const replace=!version && data.removedVersion!==undefined;
  const expected=replace?evoVersion(data.removedVersion):version;
  // Access-only saves reconstruct the bag from the matching database version.
  let inventory=data.inventory;
  if(Object.hasOwn(data,'inventoryAccess')){
    if(inventory!==undefined||!existing||typeof data.inventoryAccess!=='boolean')fail(400,'Проверьте доступ к инвентарю.');
    const saved=existing.inventory;
    const bag=saved.gmRows!==undefined?saved:storedInventory(saved,await legacyDemo(repo,uid,saved));
    inventory={...bag,locked:!data.inventoryAccess};
  }
  const error = globalThis.PPKInventoryModel.validate(inventory);
  if (error) fail(400,error);
  if(Object.hasOwn(data.profile,'dossier'))profile.dossier=dossierText(data.profile.dossier);
  else if(existing?.profile?.dossier)profile.dossier=existing.profile.dossier;
  if(existing?.profile?.fileEdits)profile.fileEdits=existing.profile.fileEdits;
  if(Object.hasOwn(data,'filePatch'))profile.fileEdits=await fileOverrides(repo,profile.fileEdits,data.filePatch);
  // Preserve existing readings when an older editor omits the field.
  const readings=Object.hasOwn(data,'needs')?{needs:normalizeNeeds(data.needs)}:replace?{needs:{}}:{};
  const row=await saveEvoRow(repo,'evo_characters',sheetFields,
    {uid:'eq.'+uid,removed:'eq.'+replace},expected,
    {uid,accepted,profile,injuries,inventory,...readings,...(replace?{garage:{}}:{}),removed:false});
  return result({character:{...sheet(row,user),...recordOfService(await serviceRows(repo,uid))}},version ? 200 : 201);
}
async function updateInventory(repo, uid, data, take) {
  const field = take ? 'offerId' : 'inventory';
  if (Object.keys(data).length !== 2 || !Object.hasOwn(data,field)) fail(400,'Проверьте параметры операции.');
  if (take && (typeof data.offerId !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(data.offerId))) {
    fail(400,'Выберите лот.');
  }
  const version = evoVersion(data.version);
  const filter = {uid:'eq.'+uid,removed:'eq.false',accepted:'eq.true'};
  const [current] = await repo.select('evo_characters',{...filter,select:'version,inventory'});
  if (!current) fail(403,'Для этого действия нужен принятый персонаж.');
  if (current.version !== version) fail(409,staleMessage);
  const before = storedInventory(current.inventory,await legacyDemo(repo,uid,current.inventory));
  if(before.locked)fail(403,'Мастер закрыл доступ к инвентарю.');
  const model = globalThis.PPKInventoryModel;
  let inventory;
  if (take) {
    // Both free loot and paid stock are personal to this sheet. Never trust a
    // client-supplied item, quantity, currency, price, balance, or placement.
    const result = globalThis.PPKMarketModel.take(before,data.offerId,crypto.randomUUID());
    if (result.error) fail(400,result.error);
    inventory = result.inventory;
  } else {
    const moved = model.commitMove(before,data.inventory);
    if (moved.error) fail(400,moved.error);
    inventory = moved.inventory;
  }
  const error = model.validate(inventory);
  if (error) fail(400,error);
  // A single conditional PATCH commits gear, balance and stock together, or
  // none of them if a concurrent purchase, move or GM edit changed the version.
  // The action tag is chosen on the server, scoped to this request only.
  const scoped=Object.create(repo);
  scoped.headers={...repo.headers,'x-ppk-action':take?'take':'move'};
  const row = await saveEvoRow(scoped,'evo_characters',sheetFields,filter,version,{inventory});
  return result({character:{...sheet(row),...recordOfService(await serviceRows(repo,uid))}});
}
async function saveEvoDocument(repo, data) {
  const version=evoVersion(data.version,true);
  if(version&&(typeof data.id!=='string'||!uuid.test(data.id)))fail(400,'Выберите документ.');
  if(data.hidden!==undefined&&typeof data.hidden!=='boolean')fail(400,'Проверьте видимость документа.');
  const filter={id:'eq.'+data.id,removed:'eq.false'},next={};
  if(data.hidden!==undefined)next.hidden=data.hidden;
  if(!version||['season','title','story','text'].some(k=>data[k]!==undefined)){
    const [existing]=version?await repo.select('evo_documents',{...filter,version:'eq.'+version,select:'body,binding'}):[];
    if(version&&!existing)fail(409,staleMessage);
    next.title=archiveText(data.title,160,true);
    next.season=archiveText(data.season,80,true);
    if(existing?.binding){
      // A stale text-only client must not overwrite an interactive edition.
      if(data.hidden!==undefined||data.text!==undefined||!data.story)
        fail(400,'Обновите редактор. Сохраняйте главы и видимость отдельно.');
      next.body=editionCopy(data.story,JSON.parse(existing.body));
    }else{
      if(data.story!==undefined)fail(400,'Сначала подключите издание.');
      next.body=archiveText(data.text,40000,true);
    }
  }else if(data.hidden===undefined)fail(400,'Укажите изменения.');
  const row=await saveEvoRow(repo,'evo_documents',documentFields,filter,version,next);
  return result({document:evoDocument(row,true)},version?200:201);
}


// Explicit capabilities for each module. No arbitrary PostgREST table or field from the caller.
const targets = new Map([
  ['account',['accounts','id']],
  ['item',['items','id']],
  ['code',['codes','id']],
  ['character',['evo_characters','uid']],
  ['task',['tasks','id']],
  ['document',['evo_documents','id']],
]);
async function adminRemove(repo, data) {
  const spec = targets.get(data.kind);
  if (!spec) fail(400,'Выберите запись.');
  const [table,key] = spec;
  const id = ['document','task'].includes(data.kind) ? (typeof data.id==='string' && uuid.test(data.id) && data.id) : positiveId(data.id);
  if (!id) fail(400,'Укажите номер записи.');
  const version=evoVersion(data.version);
  const [row]=await repo.write(table,'PATCH',{
    [key]:'eq.'+id,version:'eq.'+version,removed:'eq.false',select:key
  },{removed:true,version:version+1});
  if (!row) fail(409,staleMessage);
  return result({ok:true});
}
async function historyPage(repo, params) {
  const kind=params.get('kind')||'', query=(params.get('q')||'').trim();
  if (query.length>128 || (kind && !targets.has(kind) && !['archive','session','enrollment'].includes(kind))) fail(400,'Проверьте фильтр.');
  const rows=await repo.rpc('history',{
    p_kind:kind,p_query:query,p_before:positiveId(params.get('before'))||null,p_bin:params.get('bin')==='1'
  });
  return result({events:rows.slice(0,40),more:rows.length>40});
}
async function restoreChange(repo, data) {
  const id=positiveId(data.id), tip=positiveId(data.tip);
  if (!id||!tip) fail(400,'Выберите действие.');
  const answer=await repo.rpc('undo',{p_id:id,p_tip:tip});
  if (answer==='occupied') fail(409,'Логин, команда, код задания или право на находку уже заняты. Сначала устраните конфликт.');
  if (answer==='parent') fail(409,'Сначала восстановите связанный аккаунт или находку.');
  if (answer!=='ok') fail(409,'История изменилась. Обновите журнал и проверьте последнее действие с этой записью.');
  return result({ok:true});
}

// EVO-5 assignments. A locked dispatch and its art are never part of the feed.
// Identifiers and roles for player operations come exclusively from the session.
const taskFields='id,uid,title,body,stage,version,delivery,unlocked,outpost,client,category,payment,amount,reward,color,image_count,rating,review,created_at,accepted_at,completed_at';
const orderOfTasks='created_at.desc,id.desc';
function taskView(row) {
  const {id,uid,title,body,stage,version,delivery,unlocked,outpost,client,category,payment,
    amount,reward,color,rating,review}=row;
  return {id,uid,title,body,stage,version,delivery,unlocked,outpost,client,category,
    payment,amount,reward,color,rating,review,imageCount:row.image_count,createdAt:row.created_at,
    acceptedAt:row.accepted_at,completedAt:row.completed_at};
}
const finishedStage = stage => stage==='done'||stage==='failed';
function recordOfService(rows) {
  const stats={active:0,done:0,failed:0};
  let total=0,count=0;
  for(const row of rows){
    if(row.unlocked===false||row.removed||!Object.hasOwn(stats,row.stage))continue;
    stats[row.stage]++;
    if(finishedStage(row.stage)&&Number.isInteger(row.rating)){total+=row.rating;count++;}
  }
  return {stats,reputation:{average:count?Math.round(10*total/count)/10:null,count}};
}
function serviceByUid(rows) {
  const groups=new Map();
  for(const row of rows){
    if(!groups.has(row.uid))groups.set(row.uid,[]);
    groups.get(row.uid).push(row);
  }
  for(const [uid,items] of groups)groups.set(uid,recordOfService(items));
  return groups;
}
async function serviceRows(repo,uid) {
  return repo.select('tasks',{select:'id,uid,stage,rating',removed:'eq.false',unlocked:'eq.true',
    stage:'in.(active,done,failed)',...(uid?{uid:'eq.'+uid}:{}),order:'id.asc'},true);
}
async function adminTasks(repo){
  const rows=await repo.select('tasks',{select:taskFields,removed:'eq.false',order:orderOfTasks},true);
  const stats={},reputations={};
  for(const [uid,metrics] of serviceByUid(rows)){
    stats[uid]=metrics.stats;
    reputations[uid]=metrics.reputation;
  }
  return result({tasks:rows.map(taskView),reputations,stats});
}
async function adminTaskArt(repo,data){
  if(typeof data.id!=='string'||!uuid.test(data.id))fail(400,'Выберите задание.');
  const [row]=await repo.select('tasks',{select:'images',removed:'eq.false',id:'eq.'+data.id,version:'eq.'+evoVersion(data.version)});
  if(!row)fail(409,staleMessage);
  return result({images:row.images});
}
function assignmentCode(value){
  const code=typeof value==='string'?value.normalize('NFKC').toUpperCase().replace(/[\s\u2010-\u2015-]/g,''):'';
  if(!/^[A-ZА-ЯЁ0-9]{4,40}$/u.test(code))fail(400,'Код должен содержать от 4 до 40 букв или цифр.');
  return code;
}
const assignmentDigest=(uid,code)=>hash('ppk-task-v1/'+uid+'/'+code);
async function playerTask(repo,uid,data){
  const action=data.action;
  if(!['unlock','accept','art'].includes(action))fail(400,'Операция недоступна.');
  const unlock=action==='unlock';
  if(!unlock&&(typeof data.id!=='string'||!uuid.test(data.id)))fail(400,'Выберите задание.');
  if(unlock)await rate(repo,'task-code/'+uid,15,300);
  const row=await repo.rpc('player_task',{p_uid:uid,p_action:action,p_id:unlock?null:data.id,
    p_version:unlock?null:evoVersion(data.version),
    p_digest:unlock?await assignmentDigest(uid,assignmentCode(data.code)):null});
  if(!row)fail(unlock?400:409,unlock?'Код недействителен или уже использован.':'Задание изменено или недоступно. Обновите список.');
  return result(action==='art'?{images:row.images}:{task:taskView(row)});
}
async function saveTask(repo,data) {
  const version=evoVersion(data.version,true);
  const uids=version?[data.uid]:(data.uids??[data.uid]);
  if(!Array.isArray(uids)||uids.length<1||uids.length>30||uids.some(n=>!Number.isSafeInteger(n)||n<1)||new Set(uids).size!==uids.length){
    fail(400,'Выберите от одного до 30 разных конвоиров.');
  }
  const uid=uids[0];
  const {stage,delivery,payment,color,amount,rating=null}=data;
  if(!['direct','code'].includes(delivery)||!['new','active','done','failed'].includes(stage)||(!version&&stage!=='new'))
    fail(400,'Проверьте этап и способ выдачи задания.');
  if(!['talon','credits','barter','other'].includes(payment)||!Number.isInteger(amount)||amount<0||amount>999999999||
     (['talon','credits'].includes(payment)?!amount:amount!==0))fail(400,'Проверьте сумму и способ оплаты.');
  const reward=archiveText(data.reward??'',240),review=archiveText(data.review??'',1500);
  if(payment==='barter'&&!reward)fail(400,'Укажите, что получит конвоир за обмен.');
  if(typeof color!=='string'||!/^#[0-9a-f]{6}$/i.test(color))fail(400,'Проверьте цвет задания.');
  if((!finishedStage(stage)&&(rating!==null||review))||(rating!==null&&(!Number.isInteger(rating)||rating<1||rating>5)))
    fail(400,'Для завершённого задания укажите оценку от 1 до 5 или оставьте поле пустым.');
  const values={title:archiveText(data.title,150,true),body:archiveText(data.body,8000,true),
    stage,delivery,payment,color,amount,rating,reward,review,
    outpost:archiveText(data.outpost??'',90),client:archiveText(data.client??'',120),category:archiveText(data.category??'',60)};
  if(data.images!==undefined){
    if(!Array.isArray(data.images)||data.images.length>3||!data.images.every(globalThis.PPKEnrollment.isImage))
      fail(400,'Можно прикрепить до трёх изображений WebP.');
    values.images=data.images;
  }
  const code=delivery==='code'&&data.code?assignmentCode(data.code):null;
  try{
    if(!version){
      if(delivery==='code'&&!code)fail(400,'Укажите код задания.');
      const rows=await repo.rpc('dispatch_tasks',{p_uids:uids,p_values:values,
        p_digests:await Promise.all(uids.map(n=>code?assignmentDigest(n,code):null))});
      if(!Array.isArray(rows)||rows.length!==uids.length)fail(409,'Один из получателей недоступен. Обновите список.');
      const tasks=rows.map(taskView);
      return result({task:tasks[0],tasks},201);
    }
    if(typeof data.id!=='string'||!uuid.test(data.id))fail(400,'Выберите задание.');
    const filter={id:'eq.'+data.id,uid:'eq.'+uid,removed:'eq.false',version:'eq.'+version};
    const [old]=await repo.select('tasks',{...filter,select:'stage,delivery,unlocked,accepted_at,completed_at'});
    if(!old)fail(409,staleMessage);
    if((old.stage!=='new'||(old.delivery==='code'&&old.unlocked))&&(delivery!==old.delivery||code))
      fail(409,'Способ получения уже зафиксирован.');
    if(old.stage!=='new'&&stage==='new')fail(409,'Принятое задание нельзя вернуть во входящие.');
    if(delivery==='direct'){values.code_digest=null;values.unlocked=true;}
    else{
      if(old.delivery!=='code'&&!code)fail(400,'Укажите код задания.');
      if(code)values.code_digest=await assignmentDigest(uid,code);
      values.unlocked=old.delivery==='code'&&old.unlocked;
      if(!values.unlocked&&stage!=='new')fail(409,'Сначала конвоир должен ввести код.');
    }
    if(old.stage==='new'&&finishedStage(stage))fail(409,'Сначала задание нужно принять в работу.');
    const time=new Date().toISOString();
    values.accepted_at=stage==='new'?null:old.accepted_at||time;
    values.completed_at=finishedStage(stage)?old.completed_at||time:null;
    const [row]=await repo.write('tasks','PATCH',{...filter,select:taskFields},{...values,version:version+1});
    if(!row)fail(409,staleMessage);
    const task=taskView(row);
    return result({task,tasks:[task]});
  }catch(error){
    if(error.databaseCode==='23505')fail(409,'У получателя уже есть задание с таким кодом. Выберите другой код.');
    if(error.databaseCode==='23503')fail(409,'Проверьте список получателей.');
    throw error;
  }
}
async function editCatalog(repo,data) {
  const id=positiveId(data.id),version=evoVersion(data.version);
  if(!id||typeof data.color!=='string'||!/^#[a-fA-F0-9]{6}$/.test(data.color))fail(400,'Проверьте находку и цвет этикетки.');
  const [row]=await repo.write('items','PATCH',{id:'eq.'+id,version:'eq.'+version,removed:'eq.false',select:'id'},
    {title:archiveText(data.title,100,true),description:archiveText(data.description,1500),color:data.color});
  if(!row)fail(409,staleMessage);
  return result({ok:true});
}

const enrollment=globalThis.PPKEnrollment;
const registrySummary='id,version,uid,login,discord,name,race,status,created_at,updated_at';
const registryFields=registrySummary+',form,commission,comment,scenario';
const applicantRecord=r=>!r?null:{
  id:r.id,version:r.version,status:r.status,accountId:r.uid,login:r.login,
  discord:r.discord,name:r.name,race:r.race,createdAt:r.created_at,updatedAt:r.updated_at,
  form:r.form,commission:r.commission,comment:r.comment,scenario:r.scenario
};
// Accessed only by the authenticated owner or the admin. Keep large images out
// of /evo polling and preserve the signed-off original in ppk_applications.
async function liveFile(repo,uid,admin){
  if(!uid)fail(400,'Выберите конвоира.');
  const [[row],[original],config]=await Promise.all([
    repo.select('evo_characters',{uid:'eq.'+uid,removed:'eq.false',...(!admin?{accepted:'eq.true'}:{}),select:'version,profile'}),
    repo.select('applications',{uid:'eq.'+uid,status:'eq.accepted',select:registryFields}),
    admin?enrollmentConfig(repo):null
  ]);
  if(!row&&!admin)return {application:null};
  const source=row?applicantRecord(original):null;
  const {commission,comment,origin,...fields}=row?.profile?.fileEdits||{};
  const form={...source?.form,...fields};
  // This read is never a way to recover the contents of a blocked inventory.
  delete form.inventory;
  const scenario=origin??source?.scenario??null;
  if(scenario)form.scenario=scenario.id;
  const application={id:source?.id??null,accountId:uid,form,scenario,
    commission:commission??source?.commission??null,comment:comment??source?.comment??''};
  return {application,version:row?.version??0,...(admin?{scenarios:config.scenarios}:{})};
}

function reviewScore(raw,partial=false){
  const Q=globalThis.PPKQualificationData;
  // Accept incomplete drafts before the decision. Never coerce invalid scores to zero.
  const value=n=>partial&&n===null||Number.isInteger(n)&&n>=-10&&n<=10;
  if(!raw||!Array.isArray(raw.scores)||raw.scores.length!==Q.scales.length||!raw.scores.every(value)||
      !value(raw.x)||!value(raw.y)||!Array.isArray(raw.marks)||Q.normalize(raw).marks.length!==raw.marks.length||
      !Q.documentsComplete(raw))fail(400,'Проверьте оценки, координаты и места выдачи документов.');
  return Q.normalize(raw);
}
async function fileOverrides(repo,previous,patch){
  if(!patch||typeof patch!=='object'||Array.isArray(patch))fail(400,'Проверьте данные личного дела.');
  const next={...previous};
  for(const [key,value] of Object.entries(patch)){
    switch(key){
      case 'discord': {
        const name=archiveText(value,64).normalize('NFKC').replace(/^@/,'');
        if(name&&(name.length<2||name.length>64||/[\s\p{Cc}\p{Cf}]/u.test(name)))fail(400,'Проверьте ник Discord.');
        next.discord=name;break;
      }
      case 'specialties': {
        const Q=globalThis.PPKQualificationData;
        if(!Array.isArray(value)||value.length>4||Q.lookup(value).length!==value.length)
          fail(400,'Выберите не более четырёх разных специальностей.');
        next.specialties=value;break;
      }
      case 'scenario': {
        if(value===''){delete next.origin;break;}
        const cfg=await enrollmentConfig(repo);
        const plan=cfg.scenarios.find(s=>s.id===value);
        if(!plan)fail(400,'Сценарий недоступен. Обновите список.');
        // Changing a biography never issues grants, vehicles or a new inventory.
        next.origin=plan;break;
      }
      case 'comment':next.comment=archiveText(value,4000);break;
      case 'assessment':case 'commission':next[key]=reviewScore(value);break;
      case 'portrait':
        if(value!==''&&!enrollment.isImage(value))fail(400,'Проверьте портрет конвоира.');
        next.portrait=value;break;
      case 'images':
        if(!Array.isArray(value)||value.length>4||!value.every(enrollment.isImage))fail(400,'Проверьте изображения анкеты.');
        next.images=value;break;
      default:fail(400,'Неизвестное поле личного дела.');
    }
  }
  return next;
}

// Candidates can also be edited without accepting, sending back or creating
// credentials. A simultaneous resubmission/decision wins by version and status.
async function changeSubmission(repo,data){
  const {id,form}=data,version=evoVersion(data.version);
  if(typeof id!=='string'||!uuid.test(id))fail(400,'Выберите анкету.');
  const [row]=await repo.select('applications',{id:'eq.'+id,version:'eq.'+version,select:registryFields});
  if(!row)fail(409,staleMessage);
  if(!['pending','revision'].includes(row.status))fail(409,'Принятая анкета редактируется через лист EVO-5.');
  const config=await enrollmentConfig(repo);
  const plan=form?.scenario===row.scenario?.id?row.scenario:config.scenarios.find(s=>s.active&&s.id===form?.scenario);
  if(!plan)fail(400,'Выберите доступный сценарий.');
  if(typeof form?.discord==='string')form.discord=form.discord.trim().normalize('NFKC').replace(/^@/,'');
  let issues;
  try{issues=enrollment.validate(form,{...config,minCharacter:0,minBio:0,scenarios:[{...plan,active:true}]});}
  catch{fail(400,'Проверьте поля и вложения анкеты.');}
  if(Object.keys(issues).length)fail(400,Object.values(issues)[0]);
  for(const key of ['name','callSign','artificial'])form[key]=form[key].trim();
  const commission=data.commission==null?null:reviewScore(data.commission,true);
  const comment=archiveText(data.comment??'',4000,row.status==='revision');
  const scoped=Object.create(repo);
  scoped.headers={...repo.headers,'x-ppk-action':'edit_application'};
  try{
    const [saved]=await scoped.write('applications','PATCH',
      {id:'eq.'+id,version:'eq.'+version,status:'eq.'+row.status,select:registryFields},
      {form,scenario:plan,name:form.name||form.callSign,discord:form.discord,race:form.race,commission,comment,
       version:version+1,updated_at:new Date().toISOString()});
    if(!saved)fail(409,staleMessage);
    return result({application:applicantRecord(saved)});
  }catch(e){
    if(e.databaseCode==='23505')fail(400,'Этот ник уже указан в другой заявке.');
    throw e;
  }
}

function enrollmentOutcome(r){
  if(!r) fail(503,'Повторите запрос.');
  if(r.error){
    const reason={
      config:'Условия изменились. Обновите список сценариев и проверьте анкету.',
      account:'Проверьте, активна ли учётная запись.',
      active:'У вас уже есть принятый конвоир.',
      stale:'Анкета обновилась или уже отправлена. Проверьте её статус.',
      duplicate:'Для этого ника или аккаунта уже есть заявка на проверке.',
      wait:'Между отправками одной анкеты должна пройти минута.',
      incomplete:'Заполните заключение комиссии.',
      changed:'Лист изменился с момента подачи. Верните анкету на уточнение.',
      login:'Логин занят. Выберите другой логин.'
    }[r.error];
    fail(r.error==='wait'?429:409,reason||'Данные изменились. Обновите анкету.');
  }
  return r;
}
async function enrollmentConfig(repo){
  const [row]=await repo.select('enrollment_settings',{id:'eq.1',select:'config,version'});
  if(!row)fail(503,'Список сценариев недоступен.');
  return {...row.config,version:row.version};
}
async function editEnrollmentConfig(repo,data){
  const previous=await enrollmentConfig(repo);
  if(evoVersion(data.version)!==previous.version)fail(409,staleMessage);
  const {minCharacter,minBio}=data;
  if(!Number.isInteger(minCharacter)||minCharacter<0||minCharacter>12000||
      !Number.isInteger(minBio)||minBio<0||minBio>20000)fail(400,'Проверьте ограничения объёма текста.');
  const ids=new Set(),currencies=new Set(globalThis.PPKMarketModel.empty().wallet.map(c=>c.id));
  if(!Array.isArray(data.scenarios)||!data.scenarios.length||data.scenarios.length>80)fail(400,'Допускается от 1 до 80 сценариев.');
  const scenarios=data.scenarios.map(s=>{
    if(!s||typeof s.id!=='string'||!/^[a-z0-9_-]{1,48}$/.test(s.id)||ids.has(s.id)||
        s.id==='neuro'||(s.license&&(s.locked||s.id==='courier'))||['active','locked','license'].some(k=>typeof s[k]!=='boolean'))fail(400,'Проверьте параметры сценария.');
    ids.add(s.id);
    const title=archiveText(s.title,90,true),description=archiveText(s.description,3000,true),bonus=archiveText(s.bonus||'',1200);
    if(title.length<3)fail(400,'В названии сценария нужно хотя бы три символа.');
    const grants=s.grants;
    if(!grants||typeof grants!=='object'||Array.isArray(grants)||Object.entries(grants).some(([k,n])=>
        !currencies.has(k)||!Number.isInteger(n)||n<0||n>1e9)) fail(400,'Проверьте стартовые талоны.');
    return {id:s.id,title,description,bonus,grants,active:s.active,license:s.license,locked:s.locked};
  });
  if(!scenarios.some(s=>s.active)||previous.scenarios.some(s=>!ids.has(s.id)))fail(400,'Оставьте хотя бы один открытый сценарий. Старые можно скрыть.');
  const version=previous.version+1,config={version,minCharacter,minBio,scenarios};
  const [saved]=await repo.write('enrollment_settings','PATCH',{id:'eq.1',version:'eq.'+previous.version,select:'version'}, {config,version});
  if(!saved)fail(409,staleMessage);
  return result(config);
}
async function playerEnrollment(repo,request,session,path) {
  if(session?.uid===0)fail(403,'Для подачи анкеты выберите гостевой вход или аккаунт игрока.');
  if(request.headers.has('Authorization')&&!session)fail(401,denied);
  const peer=(request.headers.get('x-forwarded-for')||'unknown').split(',')[0].trim();
  const uid=session?.uid||null;
  if(path==='/enrollment/mine'){
    if(!uid)fail(401,denied);
    return result(await liveFile(repo,uid,false));
  }
  const submit=path==='/enrollment/submit';
  await rate(repo,'registration/'+(submit?'post/':'read/')+peer,submit?30:300,300);
  const data=await jsonBody(request,submit?1536*1024:2048);
  if(!uid&&(typeof data.ticket!=='string'||!/^[a-f0-9]{64}$/.test(data.ticket)))fail(400,'Проверьте код доступа к анкете.');
  const ticket=uid?null:await hash('registration/'+data.ticket);
  if(!submit){
    const filter=uid?{uid:'eq.'+uid}:{ticket_hash:'eq.'+ticket};
    // Most polls are unchanged. Keep image data on the database for those.
    if(typeof data.id==='string'&&uuid.test(data.id)&&Number.isInteger(data.version)&&data.version>0){
      const [tag]=await repo.select('applications',{...filter,select:'id,version'});
      if(tag&&tag.id===data.id&&tag.version===data.version)return result({unchanged:true});
    }
    const [own]=await repo.select('applications',{...filter,select:registryFields});
    return result({application:applicantRecord(own)});
  }
  const version=evoVersion(data.version,true),config=await enrollmentConfig(repo);
  if(data.configVersion!==config.version)enrollmentOutcome({error:'config'});
  const form=data.form;
  if(typeof form?.discord==='string')form.discord=form.discord.trim().normalize('NFKC').replace(/^@/,'');
  let issues;
  try{issues=enrollment.validate(form,config);}catch{fail(400,'Проверьте поля и вложения анкеты.');}
  if(Object.keys(issues).length)fail(400,Object.values(issues)[0]);
  for(const field of ['name','callSign','artificial'])form[field]=form[field].trim();
  if(form.race!=='Искусственный')form.artificial='';
  form.assessment=globalThis.PPKQualificationData.normalize(form.assessment);
  // Restrict both the source and the candidate. A changed guest ticket cannot bypass the other buckets.
  await rate(repo,'submit-source/'+peer,12,3600);
  await rate(repo,'submit-owner/'+(uid||ticket),6,3600);
  await rate(repo,'submit-discord/'+form.discord.toLowerCase(),6,3600);
  const row=enrollmentOutcome(await repo.rpc('apply_convoy',{p_uid:uid,p_ticket:ticket,p_version:version,p_config:config.version,p_form:form}));
  return result({application:applicantRecord(row)});
}
async function enrollmentDesk(repo,id){
  if(id===null){
    const [config,rows]=await Promise.all([enrollmentConfig(repo),repo.select('applications',{select:registrySummary,order:'updated_at.desc,id.asc'},true)]);
    return result({config,applications:rows.map(applicantRecord)});
  }
  if(!uuid.test(id))fail(400,'Выберите анкету.');
  const [row]=await repo.select('applications',{id:'eq.'+id,select:registryFields});
  if(!row)fail(404,'Анкета не найдена.');
  return result({application:applicantRecord(row)});
}
async function reviewEnrollment(repo,data){
  const {id,action}=data,version=evoVersion(data.version);
  if(typeof id!=='string'||!uuid.test(id)||!['accept','revision'].includes(action))fail(400,'Проверьте действие комиссии.');
  const accept=action==='accept',comment=archiveText(data.comment??'',4000,!accept);
  const commission=data.commission??null;
  if(accept&&!enrollment.assessed(commission))fail(400,'Заполните все оценки комиссии перед принятием.');
  const [row]=await repo.select('applications',{id:'eq.'+id,version:'eq.'+version,status:'eq.pending',select:'id,uid,form,scenario'});
  if(!row)fail(409,staleMessage);
  const create=accept&&!row.uid;
  const name=create?loginName(data.login):null;
  if(create&&!name)fail(400,'Задайте свободный логин из 2–64 букв, цифр или знаков . _ -');
  // A return for revision never requires a score or credentials.
  const assessment=enrollment.assessed(commission)?globalThis.PPKQualificationData.normalize(commission):null;
  if(accept){
    const conflict=enrollment.conflict(assessment,row.scenario,row.form.specialties);
    if(conflict)fail(400,conflict);
  }
  const password=create?random(16):null;
  const role=globalThis.PPKQualificationData.title(row.form.specialties);
  const decision=enrollmentOutcome(await repo.rpc('review_convoy',{
    p_id:id,p_version:version,p_action:action,p_comment:comment,p_commission:assessment,
    p_login:name,p_verifier:password?await verifier(password):null,p_role:role
  }));
  return result({...decision,...(password?{password}:{})});
}

async function route(repo, request) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/(?:functions\/v1\/)?ppk(?=\/|$)/,'');
  const write = request.method === 'POST';
  if (!write && request.method !== 'GET') fail(405,'Метод недоступен.');
  if (path === '/login' && write) return login(repo,request,await jsonBody(request));
  if (path === '/evo/shelf' && !write) return evoShelf(repo);
  if (path === '/evo/crew' && !write) return crewCard(repo,url.searchParams.get('id'));
  if (path === '/evo/edition' && !write) return edition(repo,url.searchParams,false);
  if (path === '/archive' && !write) return archiveList(repo,false);
  if (!write && path==='/enrollment/config') return result(await enrollmentConfig(repo));
  const session = await resolveSession(repo,request);
  if ((write && ['/enrollment/status','/enrollment/submit'].includes(path))||(!write && path==='/enrollment/mine')) return playerEnrollment(repo,request,session,path);
  if (path === '/evo' && !write) {
    if(url.searchParams.get('view')==='terminal')return evoList(repo,session);
    // Previous embedded terminals still display public titles inside the graph.
    const [list,shelf]=await Promise.all([evoList(repo,session),evoShelf(repo)]);
    list.data.documents=shelf.data.documents;
    return list;
  }
  if (path === '/session' && !write) return result(sessionInfo(session));
  if (!session) fail(401,denied);
  if (path === '/logout' && write) {
    await repo.write('sessions','DELETE',{digest:'eq.'+session.digest,select:'digest'});
    return result(sessionInfo(null));
  }
  if (path === '/admin' || path.startsWith('/admin/')) {
    if (session.uid !== 0) fail(403,'Требуется учётная запись администратора.');
    if(path==='/admin/evo/edition'&&!write)return edition(repo,url.searchParams,true);
    if(path==='/admin/evo/file'&&!write)return result(await liveFile(repo,positiveId(url.searchParams.get('accountId')),true));
    if(path==='/admin/enrollment/edit'&&write)return changeSubmission(repo,await jsonBody(request,1536*1024));
    if(path==='/admin/enrollment')return write?reviewEnrollment(repo,await jsonBody(request,32*1024)):enrollmentDesk(repo,url.searchParams.get('id'));
    if(path==='/admin/enrollment/config'&&write)return editEnrollmentConfig(repo,await jsonBody(request,1024*1024));
    if (path === '/admin/tasks' && !write) return adminTasks(repo);
    if (path === '/admin/tasks' && write) return saveTask(repo,await jsonBody(request,640*1024));
    if (path === '/admin/task-art' && write) return adminTaskArt(repo,await jsonBody(request));
    if (path === '/admin/items' && write) return editCatalog(repo,await jsonBody(request,16*1024));
    if (path === '/admin/history' && !write) return historyPage(repo,url.searchParams);
    if (path === '/admin/remove' && write) return adminRemove(repo,await jsonBody(request));
    if (path === '/admin/undo' && write) return restoreChange(repo,await jsonBody(request));
    if(path==='/admin/garage'&&write)return garageRequest(repo,session,await jsonBody(request,32*1024),true);
    if (path === '/admin/evo' && !write) return adminEvo(repo);
    if (path === '/admin/evo/character' && write) return saveCharacter(repo,await jsonBody(request,2560*1024));
    if (path === '/admin/evo/document' && write) return saveEvoDocument(repo,await jsonBody(request,192*1024));
    if (path === '/admin/archive') {
      return write ? saveArticle(repo,await jsonBody(request,384*1024)) : archiveList(repo,true);
    }
    if (path === '/admin/archive/images' && write) return uploadArchiveImage(repo,request);
    if (path === '/admin' && !write) return adminList(repo);
    if (path === '/admin/catalog' && write) return upload(repo,request,url.searchParams);
    if (write) return adminWrite(repo,path,await jsonBody(request));
    fail(404,'Страница не найдена.');
  }
  if (!session.uid) fail(403,'Требуется учётная запись игрока.');
  if(path==='/evo/garage'&&write)return garageRequest(repo,session,await jsonBody(request,32*1024),false);
  if (path === '/evo/task' && write) return playerTask(repo,session.uid,await jsonBody(request));
  if (path === '/evo/inventory' && write) return updateInventory(repo,session.uid,await jsonBody(request,640*1024),false);
  if (path === '/evo/take' && write) return updateInventory(repo,session.uid,await jsonBody(request),true);
  if (path === '/collection' && !write) {
    const items = await repo.rpc('owned',{p_uid:session.uid,p_item:null});
    return result({items:items.map(row=>viewItem(row,true))});
  }
  if (path === '/redeem' && write) {
    await rate(repo,'redeem/'+session.uid,30,300);
    const data = await jsonBody(request);
    const value = typeof data.code === 'string' ? data.code.toUpperCase().replace(/[\s-]/g,'') : '';
    if (!/^[0-9A-F]{24}$/.test(value)) fail(400,invalidCode);
    const [item] = await repo.rpc('redeem',{p_uid:session.uid,p_digest:await hash(value)});
    if (!item) fail(400,invalidCode);
    return result({item:viewItem(item,true)});
  }
  const media = /^\/media-url\/(\d+)$/.exec(path);
  if (media && !write) {
    const [item] = await repo.rpc('owned',{p_uid:session.uid,p_item:positiveId(media[1])});
    if (!item) fail(404,'Запись недоступна.');
    const expiresIn=300;
    return result({url:await repo.signedUrl(item.media_key,expiresIn),expiresIn});
  }
  fail(404,'Страница не найдена.');
}

export function createHandler(config, repo = new Repository(config.project,config.serviceKey)) {
  return async request => {
    const origin = request.headers.get('Origin');
    const headers = {
      'Cache-Control':'private, no-store','Content-Type':'application/json; charset=utf-8',
      'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Vary':'Origin',
    };
    if (origin) {
      if (!browserOrigins.has(origin)) return new Response(null,{status:403,headers});
      headers['Access-Control-Allow-Origin']=origin;
    }
    if (request.method === 'OPTIONS') {
      return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers':'Authorization, Content-Type, X-CSRF-Token, apikey','Access-Control-Max-Age':'600'}});
    }
    try {
      const {data,status}=await route(repo,request);
      if(data instanceof Uint8Array){
        headers['Content-Type']='application/octet-stream';
        return new Response(data,{status,headers});
      }
      return new Response(JSON.stringify(data),{status,headers});
    } catch (error) {
      if (error instanceof ApiError) return new Response(JSON.stringify({error:error.message}),{status:error.status,headers});
      console.error('PPK service request failed',error.name);
      return new Response(JSON.stringify({error:'Сервис временно недоступен.'}),{status:503,headers});
    }
  };
}
