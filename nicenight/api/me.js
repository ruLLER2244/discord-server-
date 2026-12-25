'use strict';
const L = require('./_lib');
module.exports = async (req, res) => {
  try {
    const u = L.getUser(req);
    const on = !!process.env.DISCORD_CLIENT_ID;
    if (!u) return L.send(res, 200, { discordOn: on });
    const prof = L.parse(await L.redis(['HGET', 'night:prof', u.id])) || {};
    L.send(res, 200, { id: u.id, name: prof.name || '', owner: L.isOwner(u), discordOn: on,
      discord: prof.did ? { name: prof.dname || '', onServer: prof.onServer, nick: prof.snick || '', roles: prof.roles || 0 } : null });
  } catch (e) { L.send(res, 500, { error: String(e.message) }); }
};
