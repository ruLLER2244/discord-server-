'use strict';
const crypto = require('crypto');
const L = require('./_lib');
const TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
module.exports = async (req, res) => {
  try {
    if (req.method !== 'POST' || !L.needHeader(req)) return L.send(res, 400, { error: 'bad request' });
    if (!L.isOwner(L.getUser(req))) return L.send(res, 403, { error: 'only owner' });
    const b = req.body || {};
    if (TYPES.indexOf(b.type) < 0 || typeof b.data !== 'string') return L.send(res, 400, { error: 'bad file' });
    const size = Math.floor(b.data.length * 3 / 4);
    if (size > 600000) return L.send(res, 413, { error: 'too large' });
    const id = crypto.randomBytes(16).toString('hex');
    await L.redis(['SET', 'night:blob:' + id, JSON.stringify({ type: b.type, data: b.data })]);
    L.send(res, 200, { id, url: '/_blob/' + id, sizeBytes: size, contentType: b.type });
  } catch (e) { L.send(res, 500, { error: String(e.message) }); }
};
