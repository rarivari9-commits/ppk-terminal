import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createHandler, verifier } from '../functions/ppk/app.mjs';
import { Repository } from '../functions/ppk/supabase.mjs';

const base = 'https://example.supabase.co/functions/v1/ppk';
const allowed = 'https://rarivari9-commits.github.io';
function request(path, { origin, token, body, method } = {}) {
  const headers = new Headers();
  if (origin) headers.set('Origin', origin);
  if (token) headers.set('Authorization', 'Bearer ' + token);
  if (body) headers.set('Content-Type', 'application/json');
  return new Request(base + path, {
    headers, method: method ?? (body ? 'POST' : 'GET'),
    body: body ? JSON.stringify(body) : null,
  });
}
test('cross-origin checks run before any database access', async () => {
  const edge = createHandler({}, {});
  const denied = await edge(request('/session', { origin: 'https://example.org' }));
  assert.equal(denied.status, 403);
  assert.equal(denied.headers.get('Access-Control-Allow-Origin'), null);
  const allowedPreflight = await edge(request('/login', { origin: allowed, method: 'OPTIONS' }));
  assert.equal(allowedPreflight.status, 204);
  assert.equal(allowedPreflight.headers.get('Access-Control-Allow-Origin'), allowed);
  const session = await edge(request('/session', { origin: allowed }));
  assert.deepEqual(await session.json(), {user:null,csrf:null});
  assert.equal(session.headers.get('Cache-Control'), 'private, no-store');
  assert.equal((await edge(request('/admin'))).status, 401);
});
test('login issues an opaque bearer and only a digest is stored', async () => {
  const login = 'тестер';
  const password = crypto.randomUUID(), stored = await verifier(password);
  const account = {id:18,login,active:true,epoch:1,verifier:stored};
  let session, rateLimited = false, active = true;
  const repo = {
    async rpc(name, args) {
      if (name === 'limit') return !rateLimited;
      if (name === 'lookup_login') return args.p_login === login ? [account] : [];
      if (name === 'owned') { assert.equal(args.p_uid, 18); return []; }
      throw new Error('unexpected rpc');
    },
    async write(name, method, query, value) {
      assert.equal(name, 'sessions');
      if (method === 'POST') session = value;
      else if (method === 'DELETE') session = undefined;
      else assert.fail('unexpected write');
    },
    async select(name, query) {
      if (name === 'settings') return [];
      if (name === 'sessions') return session && query.digest === 'eq.' + session.digest ? [session] : [];
      if (name === 'accounts') return active && query.id === 'eq.18' && query.epoch === 'eq.1' ? [account] : [];
      throw new Error('unexpected read');
    },
  };
  const edge = createHandler({}, repo);
  const sign = (body) => edge(request('/login', {body}));
  assert.equal((await sign({login,password,role:'admin'})).status, 401);
  assert.equal((await sign({login,password:'wrong',role:'player'})).status, 401);
  const response = await sign({login,password,role:'player'});
  const {token, user} = await response.json();
  assert.deepEqual(user, {id:18,login,role:'player'});
  assert.match(token, /^[a-f0-9]{64}$/);
  assert.notEqual(session.digest, token);
  account.display_name = 'Ирина Каменная';
  assert.equal((await (await edge(request('/session', {token}))).json()).user.displayName, account.display_name);
  const firstSession = session;
  const named = await sign({login,password,role:'player'});
  assert.equal((await named.json()).user.displayName, account.display_name);
  session = firstSession;
  assert.equal((await edge(request('/collection', {token}))).status, 200);
  assert.equal((await edge(request('/admin', {token}))).status, 403);
  assert.equal((await edge(request('/media-url/31', {token}))).status, 404);
  active = false;
  assert.equal((await edge(request('/collection', {token}))).status, 401);
  active = true;
  assert.equal((await edge(request('/logout', {token,body:{}}))).status, 200);
  assert.equal((await edge(request('/collection', {token}))).status, 401);
  rateLimited = true;
  assert.equal((await sign({login,password,role:'player'})).status, 429);
});
test('Storage signs only the requested private object in the same project', async () => {
  const repo = new Repository('https://example.supabase.co','sb_secret_test');
  const key = 'uploads/cassette-sample.mp3';
  let payload = '/object/sign/ppk-collection/' + key + '?token=fixture';
  repo.request = async (path, opts) => {
    assert.equal(path, '/storage/v1/object/sign/ppk-collection/' + key);
    assert.deepEqual(JSON.parse(opts.body), {expiresIn:300});
    return Response.json({signedURL:payload});
  };
  assert.equal(await repo.signedUrl(key, 300), 'https://example.supabase.co/storage/v1' + payload);
  payload = 'https://example.org/storage/v1/object/sign/ppk-collection/' + key;
  await assert.rejects(() => repo.signedUrl(key, 300), /Invalid storage response/);
  payload = '/object/sign/ppk-collection/uploads/unrelated.mp3';
  await assert.rejects(() => repo.signedUrl(key, 300), /Invalid storage response/);
});
