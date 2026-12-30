// Uses only the Edge runtime's server credential. Never pass caller headers to these requests.
export class Repository {
  constructor(project, key) {
    if (!project || !key) throw new Error('Missing service configuration');
    this.origin = new URL(project).origin;
    this.headers = { apikey: key };
    if (key.split('.').length === 3) this.headers.Authorization = 'Bearer ' + key;
  }

  async request(path, options = {}) {
    const response = await fetch(this.origin + path, {
      ...options, redirect: 'error', headers: { ...this.headers, ...options.headers },
    });
    if (!response.ok) {
      let code = '';
      try { code = (await response.json()).code || ''; } catch {}
      const error = new Error('Storage request failed');
      error.databaseCode = code;
      throw error;
    }
    return response;
  }

  table(name, query = {}) {
    return '/rest/v1/ppk_' + name + '?' + new URLSearchParams(query);
  }

  async select(name, query, all = false) {
    const rows = [];
    let offset = 0;
    do {
      const page = await (await this.request(this.table(name, {
        ...query, limit: all ? 200 : 1, offset,
      }))).json();
      rows.push(...page);
      if (!all || page.length < 200) break;
      offset += page.length;
    } while (true);
    return rows;
  }

  async write(name, method, query, data) {
    const res = await this.request(this.table(name, query), {
      method, headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    });
    return res.status === 204 ? [] : res.json();
  }

  async rpc(name, args) {
    const res = await this.request('/rest/v1/rpc/ppk_' + name, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(args),
    });
    return res.status === 204 ? null : res.json();
  }

  async editionBytes(args) {
    const type='application/vnd.ppk-plate';
    const response=await this.request('/rest/v1/rpc/ppk_evo_binary',{
      method:'POST',headers:{'Content-Type':'application/json',Accept:type},body:JSON.stringify(args)
    });
    if(response.headers.get('Content-Type')?.split(';')[0]!==type){
      await response.body?.cancel();
      return null;
    }
    return new Uint8Array(await response.arrayBuffer());
  }

  objectPath(key) {
    return 'ppk-collection/' + key.split('/').map(encodeURIComponent).join('/');
  }

  put(key, bytes, mime) {
    return this.request('/storage/v1/object/' + this.objectPath(key), {
      method: 'POST', headers: { 'Content-Type': mime, 'x-upsert': 'false' }, body: bytes,
    });
  }

  putArchiveImage(filename, bytes, mime) {
    return this.request('/storage/v1/object/ppk-archive/' + encodeURIComponent(filename), {
      method:'POST', headers:{'Content-Type':mime,'x-upsert':'false'}, body:bytes,
    });
  }

  remove(key) {
    return this.request('/storage/v1/object/' + this.objectPath(key), { method: 'DELETE' });
  }

  async signedUrl(key, expiresIn) {
    const response = await this.request('/storage/v1/object/sign/' + this.objectPath(key), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn }),
    });
    const { signedURL } = await response.json();
    if (typeof signedURL !== 'string') throw new Error('Missing storage signature');
    // The Storage API returns a path such as /object/sign/bucket/key?token=...
    const path = signedURL.startsWith('/object/sign/') ? '/storage/v1' + signedURL : signedURL;
    const url = new URL(path, this.origin);
    if (url.origin !== this.origin || url.pathname !== '/storage/v1/object/sign/' + this.objectPath(key)) {
      throw new Error('Invalid storage response');
    }
    return url.href;
  }
}
