/* Подменяет окружение Claude на настоящий бэкенд сайта (папка /api). Грузится до основного скрипта. */
(function () {
  'use strict';
  var R = document.documentElement;
  window.NIGHT_SA = true;
  R.setAttribute('data-sa', '1'); R.setAttribute('data-auth', '0');

  function jget(url) {
    var x = new XMLHttpRequest();
    try { x.open('GET', url, false); x.send(); } catch (e) { return null; }
    if (x.status !== 200) return null;
    try { return JSON.parse(x.responseText); } catch (e) { return null; }
  }
  var st = jget('/api/state');
  if (st && typeof st === 'object' && st.name) {
    var node = document.getElementById('state');
    if (node) node.textContent = JSON.stringify(st).replace(/</g, '\\u003c');
  }
  var srv = jget('/api/server');
  if (srv && typeof srv.online === 'number') {
    var sn = document.getElementById('state');
    try { var cur = JSON.parse(sn.textContent); cur.online = srv.online; sn.textContent = JSON.stringify(cur).replace(/</g, '\\u003c'); } catch (e) {}
  }
  var me = jget('/api/me');
  window.NIGHT_DISCORD = !!(me && me.discordOn);
  if (me && me.id) R.setAttribute('data-auth', '1'); else me = null;
  window.NIGHT_ME = me;
  var lm = /[?&]login=([a-z]+)/.exec(location.search);
  if (lm) {
    window.NIGHT_LOGIN = lm[1];
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
    if (lm[1] !== 'ok') window.addEventListener('load', function () { setTimeout(function () { var b = document.getElementById('hd-profile'); if (b) b.click(); }, 300); });
  }

  function api(method, url, body) {
    return fetch(url, {
      method: method, credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Night': '1' },
      body: body ? JSON.stringify(body) : undefined, cache: 'no-store'
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.error || ('http ' + r.status)); e.code = (r.status === 401 || r.status === 403) ? 'not_granted' : 'error'; throw e; }
        return j;
      });
    });
  }

  /* ---------- db: опрос раз в несколько секунд ---------- */
  var listeners = [], writeSeq = 0, pending = 0, timer = 0;
  function meta() { return { hasPendingWrites: false, fromCache: false }; }
  function docSnap(id, data) { return { id: id, exists: data != null, data: function () { return data; }, metadata: meta() }; }
  function pollOne(L) {
    var seq = writeSeq;
    return fetch(L.url, { credentials: 'same-origin', cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }).then(function (j) {
      if (seq !== writeSeq || pending > 0) return;
      L.errd = false;
      var s = JSON.stringify(j); if (s === L.last) return;
      L.last = s; L.cb(L.snap(j));
    }).catch(function (e) {
      L.last = '';
      if (L.err && !L.errd) { L.errd = true; try { L.err(e); } catch (x) {} }
    });
  }
  function pollAll() { listeners.slice().forEach(pollOne); }
  function ensureTimer() { if (!timer) timer = setInterval(function () { if (!document.hidden) pollAll(); }, 7000); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) pollAll(); });
  function listen(url, snap, cb, err) {
    var L = { url: url, snap: snap, cb: cb, err: err, last: '', errd: false };
    listeners.push(L); ensureTimer(); pollOne(L);
    return function () { listeners = listeners.filter(function (x) { return x !== L; }); };
  }
  function write(op, path, data) {
    pending++; writeSeq++;
    return api('POST', '/api/db', { op: op, path: path, data: data }).then(function (r) {
      pending--; writeSeq++; setTimeout(pollAll, 60); return r;
    }, function (e) { pending--; writeSeq++; throw e; });
  }
  function docRef(path) {
    var p = path.split('/'), c = p[0], id = p[1], url = '/api/db?c=' + encodeURIComponent(c) + '&id=' + encodeURIComponent(id);
    return {
      id: id,
      set: function (d) { return write('set', path, d); },
      update: function (d) { return write('update', path, d); },
      delete: function () { return write('delete', path); },
      get: function () { return fetch(url, { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) { return docSnap(id, j.data); }); },
      onSnapshot: function (cb, err) { return listen(url, function (j) { return docSnap(id, j.data); }, cb, err); }
    };
  }
  function colRef(c) {
    var url = '/api/db?c=' + encodeURIComponent(c);
    var ref = {
      limit: function () { return ref; },
      doc: function (id) { return docRef(c + '/' + id); },
      onSnapshot: function (cb, err) {
        return listen(url, function (j) {
          return { docs: (j.docs || []).map(function (d) { return docSnap(d.id, d.data); }), metadata: meta() };
        }, cb, err);
      }
    };
    return ref;
  }
  var db = { collection: colRef, doc: docRef };

  var user = {
    isOwner: function () { return Promise.resolve(!!(me && me.owner)); },
    canEdit: function () { return Promise.resolve(!!(me && me.owner)); },
    id: function () { return Promise.resolve(me ? me.id : null); },
    can: function () { return Promise.resolve(!!me); }
  };
  var artifact = {
    publish: function (html) {
      var m = /<script type="application\/json" id="state">([\s\S]*?)<\/script>/.exec(html), s;
      try { s = JSON.parse(m[1]); } catch (e) { return Promise.reject(new Error('Не удалось прочитать данные сайта.')); }
      return api('POST', '/api/state', s).then(function () { setTimeout(function () { location.reload(); }, 500); return {}; });
    }
  };
  var assets = {
    upload: function (blob, opts) {
      return new Promise(function (resolve, reject) {
        var fr = new FileReader();
        fr.onload = function () {
          var data = String(fr.result).split(',')[1] || '';
          api('POST', '/api/upload', { type: (opts && opts.type) || blob.type || 'image/jpeg', data: data }).then(resolve, reject);
        };
        fr.onerror = function () { reject(new Error('read')); };
        fr.readAsDataURL(blob);
      });
    }
  };
  function avatarBlob(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        try {
          var side = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas'); c.width = c.height = 160;
          c.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 160, 160);
          URL.revokeObjectURL(url);
          c.toBlob(function (b) { b ? resolve(b) : reject(new Error('Не удалось обработать картинку.')); }, 'image/jpeg', .88);
        } catch (e) { reject(new Error('Не удалось обработать картинку.')); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('Это не картинка.')); };
      img.src = url;
    });
  }
  window.NIGHT_AUTH = {
    signin: function (n, p) { return api('POST', '/api/auth', { op: 'signin', nick: n, password: p }); },
    signup: function (n, p) { return api('POST', '/api/auth', { op: 'signup', nick: n, password: p }); },
    avatar: function (file) {
      return avatarBlob(file).then(function (b) {
        return new Promise(function (resolve, reject) {
          var fr = new FileReader();
          fr.onload = function () { api('POST', '/api/avatar', { data: String(fr.result).split(',')[1] || '' }).then(resolve, reject); };
          fr.onerror = function () { reject(new Error('read')); };
          fr.readAsDataURL(b);
        });
      });
    }
  };
  var owner = !!(me && me.owner);
  var impl = { user: user, db: db, artifact: owner ? artifact : null, assets: owner ? assets : null };
  window.claude = { use: function (n) { return Promise.resolve(impl[n] || null); } };
})();
