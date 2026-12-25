'use strict';
const L = require('./_lib');
const API = 'https://discord.com/api/v10';

function back(res, code) { res.statusCode = 302; res.setHeader('Location', '/?login=' + code); res.end(); }

module.exports = async (req, res) => {
  try {
    const q = req.query || {};
    const oa = L.verify(L.cookies(req).night_oa);
    L.setCookie(res, 'night_oa', '', 0);
    if (!oa || !q.code || String(q.state) !== oa.s) return back(res, 'cancel');

    const tr = await fetch(API + '/oauth2/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: String(process.env.DISCORD_CLIENT_ID || '').trim(), grant_type: 'authorization_code',
        code: String(q.code), redirect_uri: L.baseUrl(req) + '/api/callback', code_verifier: oa.v
      }).toString()
    });
    const tok = await tr.json().catch(() => ({}));
    if (!tr.ok || !tok.access_token) { console.error('discord token', tr.status, tok.error, tok.error_description); return back(res, 'token'); }

    const auth = { headers: { Authorization: 'Bearer ' + tok.access_token } };
    const ur = await fetch(API + '/users/@me', auth);
    const user = await ur.json().catch(() => ({}));
    if (!ur.ok || !/^[0-9]{15,22}$/.test(String(user.id))) return back(res, 'user');

    const guild = String(process.env.DISCORD_GUILD_ID || '1550090091001544776').trim();
    let member = null, onServer = null;
    const mr = await fetch(API + '/users/@me/guilds/' + encodeURIComponent(guild) + '/member', auth);
    if (mr.ok) { member = await mr.json(); onServer = true; } else if (mr.status === 404) onServer = false;

    const did = String(user.id);
    const linked = await L.redis(['HGET', 'night:dlink', did]);
    let uid = linked || did;
    if (oa.uid) { // привязка к аккаунту, в который уже вошли
      const now = L.getUser(req);
      if (!now || now.id !== oa.uid) return back(res, 'cancel');
      if (linked && linked !== oa.uid && linked !== did) return back(res, 'busy');
      uid = oa.uid;
    }
    const prof = L.parse(await L.redis(['HGET', 'night:prof', uid])) || {};
    if (prof.did && prof.did !== did) await L.redis(['HDEL', 'night:dlink', prof.did]);
    const dname = String(user.global_name || user.username || 'игрок').slice(0, 32);
    Object.assign(prof, {
      did, dname, avatar: user.avatar || '', onServer,
      snick: member && member.nick ? String(member.nick).slice(0, 32) : '',
      roles: member && Array.isArray(member.roles) ? member.roles.length : 0
    });
    if (!prof.name) prof.name = (prof.snick || dname).slice(0, 24);
    await L.redis(['HSET', 'night:prof', uid, JSON.stringify(prof)]);
    await L.redis(['HSET', 'night:dlink', did, uid]);
    L.setCookie(res, 'night_s', L.sign({ id: uid, exp: Date.now() + 30 * 864e5 }), 30 * 86400);
    back(res, onServer === false ? 'noserver' : 'ok');
  } catch (e) { console.error(e); back(res, 'error'); }
};
