'use strict';
const L = require('./_lib');
const KEYS = { players: 'night:players', links: 'night:links' };
const PATH = /^(players|links)\/([0-9]{5,25})$/;

async function profs() {
  const raw = await L.hgetall('night:prof'), out = {};
  Object.keys(raw).forEach((id) => { out[id] = L.parse(raw[id]) || {}; });
  return out;
}
function decoratePlayer(id, d, pr) {
  d = d && typeof d === 'object' ? d : {};
  const p = pr[id] || {};
  const out = Object.assign({}, d);
  if (!out.nick && p.name) out.nick = p.name;
  const a = /^[0-9a-f]{32}$/.test(p.blob || '') ? p.blob : L.avatarUrl(p.did || id, p.avatar); if (a) out.avatarUrl = a; else delete out.avatarUrl;
  return out;
}
module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      const c = String((req.query || {}).c || ''), id = (req.query || {}).id;
      if (!KEYS[c]) return L.send(res, 400, { error: 'bad collection' });
      const pr = c === 'players' ? await profs() : {};
      if (id) {
        if (!/^[0-9]{5,25}$/.test(String(id))) return L.send(res, 400, { error: 'bad id' });
        const d = L.parse(await L.redis(['HGET', KEYS[c], String(id)]));
        return L.send(res, 200, { id: String(id), data: d ? (c === 'players' ? decoratePlayer(String(id), d, pr) : d) : null });
      }
      const all = await L.hgetall(KEYS[c]), docs = [];
      Object.keys(all).forEach((k) => { const d = L.parse(all[k]); if (d) docs.push({ id: k, data: c === 'players' ? decoratePlayer(k, d, pr) : d }); });
      return L.send(res, 200, { docs });
    }
    if (req.method !== 'POST') return L.send(res, 405, { error: 'method' });
    if (!L.needHeader(req)) return L.send(res, 400, { error: 'bad request' });
    const u = L.getUser(req);
    if (!u) return L.send(res, 401, { error: 'login' });
    const b = req.body || {}, m = PATH.exec(String(b.path || ''));
    if (!m) return L.send(res, 400, { error: 'bad path' });
    const col = m[1], id = m[2], owner = L.isOwner(u);
    if (col === 'links' && !owner) return L.send(res, 403, { error: 'owner only' });
    if (col === 'players' && !owner && id !== u.id) return L.send(res, 403, { error: 'not yours' });
    if (b.op === 'delete') {
      if (!owner) return L.send(res, 403, { error: 'owner only' });
      await L.redis(['HDEL', KEYS[col], id]);
      return L.send(res, 200, { ok: true });
    }
    if (b.op !== 'set' && b.op !== 'update') return L.send(res, 400, { error: 'bad op' });
    let d = b.data;
    if (!d || typeof d !== 'object' || Array.isArray(d)) return L.send(res, 400, { error: 'bad data' });
    d = JSON.parse(JSON.stringify(d)); delete d.id; delete d.avatarUrl;
    if (JSON.stringify(d).length > 30000) return L.send(res, 413, { error: 'too large' });
    if (b.op === 'update') {
      const cur = L.parse(await L.redis(['HGET', KEYS[col], id])) || {};
      d = Object.assign(cur, d);
    }
    if (col === 'players' && !d.nick) { const p = (await profs())[id]; if (p && p.name) d.nick = p.name; }
    await L.redis(['HSET', KEYS[col], id, JSON.stringify(d)]);
    L.send(res, 200, { ok: true });
  } catch (e) { L.send(res, 500, { error: String(e.message) }); }
};
