'use strict';
const crypto = require('crypto');
const L = require('./_lib');
module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST' || !L.needHeader(req)) return L.send(res, 400, { error: 'Неверный запрос.' });
    const u = L.getUser(req);
    if (!u) return L.send(res, 401, { error: 'Сначала войди.' });
    const data = String((req.body || {}).data || '');
    if (!/^[A-Za-z0-9+/=]+$/.test(data) || Math.floor(data.length * 3 / 4) > 150000) return L.send(res, 413, { error: 'Файл слишком большой.' });
    const buf = Buffer.from(data, 'base64');
    if (!(buf[0] === 0xff && buf[1] === 0xd8)) return L.send(res, 400, { error: 'Нужна картинка JPEG.' });
    const id = crypto.randomBytes(16).toString('hex');
    await L.redis(['SET', 'night:blob:' + id, JSON.stringify({ type: 'image/jpeg', data })]);
    const prof = L.parse(await L.redis(['HGET', 'night:prof', u.id])) || {};
    prof.blob = id;
    await L.redis(['HSET', 'night:prof', u.id, JSON.stringify(prof)]);
    L.send(res, 200, { ok: true, id });
  } catch (e) { L.send(res, 500, { error: String(e.message) }); }
};
