'use strict';
const crypto = require('crypto');
const L = require('./_lib');
module.exports = async (req, res) => {
  try {
    const cid = process.env.DISCORD_CLIENT_ID;
    if (!cid) return L.send(res, 500, { error: 'DISCORD_CLIENT_ID не задан' });
    const state = crypto.randomBytes(16).toString('hex');
    L.setCookie(res, 'night_o', state, 600);
    const q = new URLSearchParams({ client_id: cid, response_type: 'code', scope: 'identify', redirect_uri: L.baseUrl(req) + '/api/callback', state, prompt: 'none' });
    res.statusCode = 302; res.setHeader('Location', 'https://discord.com/oauth2/authorize?' + q); res.end();
  } catch (e) { L.send(res, 500, { error: String(e.message) }); }
};
