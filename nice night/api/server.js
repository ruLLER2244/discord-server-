'use strict';
/* Живые данные сервера из официального виджета Discord (включается в настройках сервера) */
const L = require('./_lib');
module.exports = async (req, res) => {
  try {
    const guild = String(process.env.DISCORD_GUILD_ID || '1550090091001544776').trim();
    const r = await fetch('https://discord.com/api/guilds/' + encodeURIComponent(guild) + '/widget.json', { signal: AbortSignal.timeout(2500) });
    if (!r.ok) return L.send(res, 200, {});
    const j = await r.json();
    L.send(res, 200, { online: Number.isInteger(j.presence_count) ? j.presence_count : null });
  } catch (e) { L.send(res, 200, {}); }
};
