import { Repository } from './supabase.mjs';
import '../../../room/evo/market-model.js';
import '../../../room/evo/inventory-model.js';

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
  const user = (await repo.select('accounts',{id:'eq.'+session.uid,active:'eq.true',epoch:'eq.'+session.epoch,select:accountFields}))[0];
  return user ? {...session, login:user.login,displayName:user.display_name} : null;
}

async function adminList(repo) {
  const [users,items,codes] = await Promise.all([
    repo.select('accounts',{select:'id,login,active,display_name',order:'login.asc,id.asc'},true),
    repo.select('items',{select:'id,title,description,color,media_key',order:'id.asc'},true),
    repo.select('codes',{select:'id,uid,item,hint,active,redeemed',order:'id.desc'},true),
  ]);
  const grants = new Map();
  for (const code of codes) {
    if (!grants.has(code.uid)) grants.set(code.uid,[]);
    grants.get(code.uid).push({id:code.id,itemId:code.item,hint:code.hint,active:code.active,redeemed:code.redeemed !== null});
  }
  return result({users:users.map(u=>({...u,codes:grants.get(u.id)||[]})),items:items.map(item=>viewItem(item))});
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
      id:'eq.' + positiveId(profileRoute[1]), select:'id,display_name'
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
    const rows = await repo.write('codes','PATCH',{id:'eq.'+positiveId(revoked[1]),select:'id'},{active:false});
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

const sheetFields = 'uid,version,accepted,profile,injuries,inventory';
const documentFields = 'id,season,title,body,hidden,version';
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
    role:archiveText(value.role ?? '',100),bio:archiveText(value.bio ?? '',6000)};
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
    return mark;
  });
}

// Only upgrade trusted v23 data read from the database. A stale browser cannot
// obtain the demo grant or reset a wallet by posting an old inventory shape.
const legacyGear = inv => Object.hasOwn(inv,'gear') && !Object.hasOwn(inv,'wallet');
const storedInventory = (inv,demo) => legacyGear(inv) ? globalThis.PPKInventoryModel.upgrade(inv,demo) : inv;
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
      injuries:[],inventory:globalThis.PPKInventoryModel.empty()};
  }
  return {...account,accountId:row.uid,version:row.version,accepted:row.accepted,
    profile:row.profile,injuries:row.injuries,inventory:storedInventory(row.inventory,demo)};
}
function evoDocument(row, admin) {
  const {id,season,title,body:text,hidden,version} = row;
  return admin ? {id,season,title,text,hidden,version} : {id,season,title,text};
}
async function evoList(repo, uid) {
  const [roster,docs,[own]] = await Promise.all([
    repo.select('evo_roster',{select:'id,name,callsign,race,role',order:'name.asc,id.asc'},true),
    repo.select('evo_documents',{select:'id,season,title,body',hidden:'eq.false',order:'created_at.desc,id.desc'},true),
    uid ? repo.select('evo_characters',{uid:'eq.'+uid,accepted:'eq.true',select:sheetFields}) : [],
  ]);
  return result({
    roster:roster.map(({id,name,callsign:callSign,race,role})=>({id,name,callSign,race,role})),
    documents:docs.map(row=>evoDocument(row,false)),
    character:own ? sheet(own,null,await legacyDemo(repo,uid,own.inventory)) : null,
  });
}
async function adminEvo(repo) {
  const [users,sheets,docs,[demo]] = await Promise.all([
    repo.select('accounts',{select:'id,login,active,display_name',order:'login.asc,id.asc'},true),
    repo.select('evo_characters',{select:sheetFields,order:'uid.asc'},true),
    repo.select('evo_documents',{select:documentFields,order:'created_at.desc,id.desc'},true),
    repo.rpc('evo_credentials',{}),
  ]);
  const byUser = new Map(sheets.map(row=>[row.uid,row]));
  return result({
    characters:users.map(user=>sheet(byUser.get(user.id),user,demo?.uid === user.id)),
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
  const {accepted,inventory} = data;
  const uid = positiveId(data.accountId);
  if (!uid || typeof accepted !== 'boolean') fail(400,'Укажите игрока и статус анкеты.');
  const profile = normalizeProfile(data.profile,accepted);
  const injuries = normalizeInjuries(data.injuries);
  const error = globalThis.PPKInventoryModel.validate(inventory);
  if (error) fail(400,error);
  const [user] = await repo.select('accounts',{id:'eq.'+uid,select:'id,login,active'});
  if (!user) fail(404,'Игрок не найден.');
  const row = await saveEvoRow(repo,'evo_characters',sheetFields,{uid:'eq.'+uid},version,
    {uid,accepted,profile,injuries,inventory});
  return result({character:sheet(row,user)},version ? 200 : 201);
}
async function updateInventory(repo, uid, data, take) {
  const field = take ? 'offerId' : 'inventory';
  if (Object.keys(data).length !== 2 || !Object.hasOwn(data,field)) fail(400,'Проверьте параметры операции.');
  if (take && (typeof data.offerId !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(data.offerId))) {
    fail(400,'Выберите лот.');
  }
  const version = evoVersion(data.version);
  const filter = {uid:'eq.'+uid,accepted:'eq.true'};
  const [current] = await repo.select('evo_characters',{...filter,select:'version,inventory'});
  if (!current) fail(403,'Для этого действия нужен принятый персонаж.');
  if (current.version !== version) fail(409,staleMessage);
  const before = storedInventory(current.inventory,await legacyDemo(repo,uid,current.inventory));
  const model = globalThis.PPKInventoryModel;
  let inventory;
  if (take) {
    // Both free loot and paid stock are personal to this sheet. Never trust a
    // client-supplied item, quantity, currency, price, balance, or placement.
    const result = globalThis.PPKMarketModel.take(before,data.offerId,crypto.randomUUID());
    if (result.error) fail(400,result.error);
    inventory = result.inventory;
  } else {
    const problem = model.validateMove(before,data.inventory);
    if (problem) fail(400,problem);
    // Keep stack order but copy only placement onto server-side possessions.
    const items = new Map(before.items.map(item=>[item.id,item]));
    inventory = {...before,items:data.inventory.items.map(({id,slot,x,y,rot})=>
      ({...items.get(id),slot,x,y,rot}))};
  }
  const error = model.validate(inventory);
  if (error) fail(400,error);
  // A single conditional PATCH commits gear, balance and stock together, or
  // none of them if a concurrent purchase, move or GM edit changed the version.
  const row = await saveEvoRow(repo,'evo_characters',sheetFields,filter,version,{inventory});
  return result({character:sheet(row)});
}
async function saveEvoDocument(repo, data) {
  const version = evoVersion(data.version,true);
  if (version && (typeof data.id !== 'string' || !uuid.test(data.id))) fail(400,'Выберите документ.');
  if (data.hidden !== undefined && typeof data.hidden !== 'boolean') fail(400,'Проверьте видимость документа.');
  const next = {};
  if (data.hidden !== undefined) next.hidden = data.hidden;
  if (!version || data.title !== undefined || data.text !== undefined || data.season !== undefined) {
    next.title = archiveText(data.title,160,true);
    next.season = archiveText(data.season,80,true);
    next.body = archiveText(data.text,40000,true);
  } else if (data.hidden === undefined) fail(400,'Укажите изменения.');
  const row = await saveEvoRow(repo,'evo_documents',documentFields,{id:'eq.'+data.id},version,next);
  return result({document:evoDocument(row,true)},version ? 200 : 201);
}

async function route(repo, request) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/(?:functions\/v1\/)?ppk(?=\/|$)/,'');
  const write = request.method === 'POST';
  if (!write && request.method !== 'GET') fail(405,'Метод недоступен.');
  if (path === '/login' && write) return login(repo,request,await jsonBody(request));
  if (path === '/archive' && !write) return archiveList(repo,false);
  const session = await resolveSession(repo,request);
  if (path === '/evo' && !write) return evoList(repo,session?.uid);
  if (path === '/session' && !write) return result(sessionInfo(session));
  if (!session) fail(401,denied);
  if (path === '/logout' && write) {
    await repo.write('sessions','DELETE',{digest:'eq.'+session.digest,select:'digest'});
    return result(sessionInfo(null));
  }
  if (path === '/admin' || path.startsWith('/admin/')) {
    if (session.uid !== 0) fail(403,'Требуется учётная запись администратора.');
    if (path === '/admin/evo' && !write) return adminEvo(repo);
    if (path === '/admin/evo/character' && write) return saveCharacter(repo,await jsonBody(request,1024*1024));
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
      return new Response(JSON.stringify(data),{status,headers});
    } catch (error) {
      if (error instanceof ApiError) return new Response(JSON.stringify({error:error.message}),{status:error.status,headers});
      console.error('PPK service request failed',error.name);
      return new Response(JSON.stringify({error:'Сервис временно недоступен.'}),{status:503,headers});
    }
  };
}
