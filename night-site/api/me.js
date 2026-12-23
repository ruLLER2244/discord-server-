'use strict';
const L = require('./_lib');
module.exports = async (req, res) => {
  try {
    const u = L.getUser(req);
    if (!u) return L.send(res, 200, {});
    const prof = L.parse(await L.redis(['HGET', 'night:prof', u.id])) || {};
    L.send(res, 200, { id: u.id, name: prof.name || '', avatarUrl: L.avatarUrl(u.id, prof.avatar), owner: L.isOwner(u) });
  } catch (e) { L.send(res, 500, { error: String(e.message) }); }
};
