'use strict';
const crypto = require('crypto');
const L = require('./_lib');
const NICK = /^[\p{L}\p{N}_ -]{3,20}$/u;

function hashPw(pw, salt) { return crypto.scryptSync(pw, salt, 32).toString('hex'); }
function same(a, b) { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); }
async function tooMany(key) {
  const r = L.parse(await L.redis(['GET', 'night:fail:' + key])) || { n: 0, t: 0 };
  return r.n >= 8 && Date.now() - r.t < 15 * 60e3;
}
async function fail(key) {
  const r = L.parse(await L.redis(['GET', 'night:fail:' + key])) || { n: 0, t: 0 };
  const n = Date.now() - r.t < 15 * 60e3 ? r.n + 1 : 1;
  await L.redis(['SET', 'night:fail:' + key, JSON.stringify({ n, t: Date.now() })]);
}
async function start(res, id, nick) {
  await L.redis(['HSET', 'night:prof', id, JSON.stringify(Object.assign(L.parse(await L.redis(['HGET', 'night:prof', id])) || {}, { name: nick }))]);
  L.setCookie(res, 'night_s', L.sign({ id, exp: Date.now() + 30 * 864e5 }), 30 * 86400);
  L.send(res, 200, { ok: true });
}
module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST' || !L.needHeader(req)) return L.send(res, 400, { error: 'Неверный запрос.' });
    const b = req.body || {}, op = b.op;
    const nick = String(b.nick || '').replace(/\s+/g, ' ').trim(), pw = String(b.password || '');
    if (!NICK.test(nick)) return L.send(res, 400, { error: 'Ник: от 3 до 20 символов, буквы, цифры, пробел, _ и -.' });
    if (pw.length < 6 || pw.length > 64) return L.send(res, 400, { error: 'Пароль: от 6 до 64 символов.' });
    const key = nick.toLowerCase();
    if (await tooMany(key)) return L.send(res, 429, { error: 'Слишком много попыток. Подожди 15 минут.' });
    const ownerNick = String(process.env.OWNER_NICK || '').trim().toLowerCase();
    if (ownerNick && key === ownerNick) {
      if (op !== 'signin') return L.send(res, 400, { error: 'Этот ник занят.' });
      if (!process.env.OWNER_PASSWORD || !same(pw, process.env.OWNER_PASSWORD)) { await fail(key); return L.send(res, 401, { error: 'Неверный ник или пароль.' }); }
      return start(res, L.OWNER_ID, String(process.env.OWNER_NICK).trim());
    }
    const acc = L.parse(await L.redis(['HGET', 'night:acc', key]));
    if (op === 'signup') {
      if (acc) return L.send(res, 400, { error: 'Этот ник уже занят.' });
      const id = String(crypto.randomInt(20000000000, 99999999999));
      const salt = crypto.randomBytes(16).toString('hex');
      await L.redis(['HSET', 'night:acc', key, JSON.stringify({ id, nick, salt, hash: hashPw(pw, salt) })]);
      return start(res, id, nick);
    }
    if (op === 'signin') {
      if (!acc || !same(hashPw(pw, acc.salt), acc.hash)) { await fail(key); return L.send(res, 401, { error: 'Неверный ник или пароль.' }); }
      return start(res, acc.id, acc.nick);
    }
    L.send(res, 400, { error: 'Неверный запрос.' });
  } catch (e) { L.send(res, 500, { error: String(e.message) }); }
};
