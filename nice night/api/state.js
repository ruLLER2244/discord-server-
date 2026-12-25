'use strict';
const L = require('./_lib');
module.exports = async (req, res) => {
  try {
    if (req.method === 'POST') {
      if (!L.needHeader(req)) return L.send(res, 400, { error: 'bad request' });
      const u = L.getUser(req);
      if (!L.isOwner(u)) return L.send(res, 403, { error: 'only owner' });
      const st = req.body;
      if (!st || typeof st !== 'object' || Array.isArray(st) || !st.name) return L.send(res, 400, { error: 'bad state' });
      const s = JSON.stringify(st);
      if (s.length > 400000) return L.send(res, 413, { error: 'too large' });
      await L.redis(['SET', 'night:state', s]);
      return L.send(res, 200, { ok: true });
    }
    const s = await L.redis(['GET', 'night:state']);
    if (!s) return L.send(res, 404, {});
    res.statusCode = 200; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(s);
  } catch (e) { L.send(res, 500, { error: String(e.message) }); }
};
