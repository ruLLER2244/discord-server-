'use strict';
/* Начало входа через Discord (OAuth2 + PKCE, Client Secret не нужен) */
const crypto = require('crypto');
const L = require('./_lib');
module.exports = (req, res) => {
  try {
    const cid = String(process.env.DISCORD_CLIENT_ID || '').trim();
    if (!cid) return L.send(res, 500, { error: 'DISCORD_CLIENT_ID не задан' });
    const state = crypto.randomBytes(16).toString('base64url');
    const verifier = crypto.randomBytes(48).toString('base64url');
    const u = L.getUser(req); // если уже вошли по нику, Discord привяжется к этому аккаунту
    L.setCookie(res, 'night_oa', L.sign({ s: state, v: verifier, uid: u ? u.id : '', exp: Date.now() + 600e3 }), 600);
    const q = new URLSearchParams({
      client_id: cid, response_type: 'code', redirect_uri: L.baseUrl(req) + '/api/callback',
      scope: 'identify guilds.members.read', state,
      code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256'
    });
    res.statusCode = 302; res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Location', 'https://discord.com/oauth2/authorize?' + q.toString()); res.end();
  } catch (e) { L.send(res, 500, { error: String(e.message) }); }
};
