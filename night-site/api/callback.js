'use strict';
const L = require('./_lib');
function back(res, to) { res.statusCode = 302; res.setHeader('Location', to); res.end(); }
module.exports = async (req, res) => {
  try {
    const q = req.query || {};
    const ck = L.cookies(req);
    if (!q.code || !q.state || !ck.night_o || ck.night_o !== q.state) return back(res, '/?login=error');
    const form = new URLSearchParams({ client_id: process.env.DISCORD_CLIENT_ID, client_secret: process.env.DISCORD_CLIENT_SECRET, grant_type: 'authorization_code', code: String(q.code), redirect_uri: L.baseUrl(req) + '/api/callback' });
    const tr = await fetch('https://discord.com/api/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: form });
    const tok = await tr.json();
    if (!tok.access_token) return back(res, '/?login=error');
    const ur = await fetch('https://discord.com/api/users/@me', { headers: { Authorization: 'Bearer ' + tok.access_token } });
    const u = await ur.json();
    if (!u || !/^[0-9]{5,25}$/.test(String(u.id))) return back(res, '/?login=error');
    const name = String(u.global_name || u.username || 'Игрок').slice(0, 32);
    await L.redis(['HSET', 'night:prof', u.id, JSON.stringify({ name, avatar: u.avatar || '' })]);
    const had = await L.redis(['HGET', 'night:links', u.id]);
    if (!had) await L.redis(['HSET', 'night:links', u.id, JSON.stringify({ name, at: Date.now() })]);
    L.setCookie(res, 'night_s', L.sign({ id: u.id, exp: Date.now() + 30 * 864e5 }), 30 * 86400);
    L.setCookie(res, 'night_o', '', 0);
    back(res, '/');
  } catch (e) { back(res, '/?login=error'); }
};
