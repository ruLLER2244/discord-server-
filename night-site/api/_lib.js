'use strict';
const crypto = require('crypto');

/* ---------- Redis (Upstash REST) с запасным вариантом в памяти для проверки ---------- */
const RURL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const RTOK = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const mem = new Map();

function memCmd(a) {
  const c = String(a[0]).toUpperCase(), k = a[1];
  if (c === 'GET') return mem.has(k) ? mem.get(k) : null;
  if (c === 'SET') { mem.set(k, String(a[2])); return 'OK'; }
  if (c === 'HSET') { const h = mem.get(k) || new Map(); h.set(a[2], String(a[3])); mem.set(k, h); return 1; }
  if (c === 'HGET') { const h = mem.get(k); return h && h.has(a[2]) ? h.get(a[2]) : null; }
  if (c === 'HDEL') { const h = mem.get(k); if (h) h.delete(a[2]); return 1; }
  if (c === 'HGETALL') { const h = mem.get(k), out = []; if (h) h.forEach((v, f) => out.push(f, v)); return out; }
  throw new Error('cmd ' + c);
}
async function redis(args) {
  if (!RURL) return memCmd(args);
  const r = await fetch(RURL, { method: 'POST', headers: { Authorization: 'Bearer ' + RTOK, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}
async function hgetall(key) {
  const r = await redis(['HGETALL', key]);
  const out = {};
  if (Array.isArray(r)) for (let i = 0; i < r.length; i += 2) out[r[i]] = r[i + 1];
  else if (r && typeof r === 'object') Object.assign(out, r);
  return out;
}
function parse(s) { try { return JSON.parse(s); } catch (e) { return null; } }

/* ---------- подпись сессии ---------- */
function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error('SESSION_SECRET не задан или слишком короткий');
  return s;
}
function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const mac = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  return body + '.' + mac;
}
function verify(tok) {
  if (!tok || typeof tok !== 'string') return null;
  const i = tok.indexOf('.'); if (i < 1) return null;
  const body = tok.slice(0, i), mac = tok.slice(i + 1);
  const want = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  const a = Buffer.from(mac), b = Buffer.from(want);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const p = parse(Buffer.from(body, 'base64url').toString());
  if (!p || (p.exp && Date.now() > p.exp)) return null;
  return p;
}
function cookies(req) {
  const out = {};
  String(req.headers.cookie || '').split(';').forEach((c) => { const i = c.indexOf('='); if (i > 0) out[c.slice(0, i).trim()] = decodeURIComponent(c.slice(i + 1).trim()); });
  return out;
}
function setCookie(res, name, value, maxAge) {
  const prev = res.getHeader('Set-Cookie');
  const c = name + '=' + encodeURIComponent(value) + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + maxAge;
  res.setHeader('Set-Cookie', prev ? [].concat(prev, c) : c);
}
function getUser(req) {
  const p = verify(cookies(req).night_s);
  return p && /^[0-9]{5,25}$/.test(String(p.id)) ? { id: String(p.id) } : null;
}
function isOwner(u) { return !!(u && process.env.OWNER_ID && String(u.id) === String(process.env.OWNER_ID).trim()); }
function baseUrl(req) {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/+$/, '');
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0];
  return proto + '://' + host;
}
function send(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(obj));
}
function needHeader(req) { return req.headers['x-night'] === '1'; }
function avatarUrl(id, hash) {
  return hash && /^[A-Za-z0-9_]+$/.test(hash) && /^[0-9]+$/.test(id) ? 'https://cdn.discordapp.com/avatars/' + id + '/' + hash + '.png?size=64' : '';
}
module.exports = { redis, hgetall, parse, sign, verify, cookies, setCookie, getUser, isOwner, baseUrl, send, needHeader, avatarUrl };
