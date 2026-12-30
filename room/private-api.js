(() => {
  'use strict';

  // Only trusted deployment configuration selects the API receiving credentials.
  let endpoint = null;
  if (location.protocol !== 'file:' && window.PPK_COLLECTION_API) {
    try {
      const url = new URL(window.PPK_COLLECTION_API);
      if (url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash) {
        endpoint = url;
        endpoint.pathname = endpoint.pathname.replace(/\/+$/, '') + '/';
      }
    } catch {}
  }

  function forRole(role) {
    if (!endpoint) return null;
    const key = 'ppk.session.v1.' + role + '.' + endpoint.href;
    let token = '';
    try { token = sessionStorage.getItem(key) || ''; } catch {}
    function remember(value) {
      token = value;
      try {
        if (value) sessionStorage.setItem(key, value);
        else sessionStorage.removeItem(key);
      } catch {}
    }

    async function request(path, options = {}) {
      if (path === 'session' && !token) return {user: null, csrf: null};
      const url = new URL(path, endpoint);
      if (url.origin !== endpoint.origin || !url.pathname.startsWith(endpoint.pathname)) {
        throw new Error('Неверный адрес запроса к архиву.');
      }
      const headers = new Headers(options.headers);
      const plate = (!options.method || options.method === 'GET') &&
        /^(?:admin\/)?evo\/edition$/.test(url.pathname.slice(endpoint.pathname.length)) &&
        url.searchParams.has('part') && url.searchParams.get('format') === 'bin';
      headers.set('Accept', plate ? 'application/octet-stream, application/json' : 'application/json');
      const sentToken = token;
      if (sentToken && path !== 'login') headers.set('Authorization', 'Bearer ' + sentToken);
      let response;
      try {
        response = await fetch(url, {...options, headers, credentials:'omit', redirect:'error', cache:'no-store', referrerPolicy:'no-referrer'});
      } catch (e) {
        if (e.name === 'AbortError') throw e;
        throw new Error('Нет связи с сервером архива. Проверьте подключение и повторите попытку.');
      }
      if (plate && response.ok && /^application\/octet-stream(?:;|$)/i.test(response.headers.get('Content-Type'))) {
        return response.arrayBuffer();
      }
      const body = await response.json().catch(() => null);
      if (!response.ok || !body) {
        if (response.status === 401 && path !== 'login' && sentToken === token) remember('');
        const error = new Error(body?.error || 'Сервер архива не смог выполнить запрос.');
        error.status = response.status;
        throw error;
      }
      if (path === 'login') {
        if (body.user?.role !== role || typeof body.token !== 'string' || !body.token) {
          throw new Error('Сервер не подтвердил вход в выбранный архив.');
        }
        remember(body.token);
        delete body.token;
      } else if ((path === 'logout' || (path === 'session' && !body.user)) && sentToken === token) {
        remember('');
      }
      return body;
    }

    async function media(id) {
      const result = await request('media-url/' + encodeURIComponent(id));
      const url = new URL(result.url, endpoint.origin);
      if (url.origin !== endpoint.origin || !url.pathname.startsWith('/storage/v1/object/sign/')) {
        throw new Error('Сервер не вернул адрес записи.');
      }
      return url.href;
    }
    return {request, media, forget:()=>remember('')};
  }

  window.PPKPrivateAPI = {forRole};
})();
