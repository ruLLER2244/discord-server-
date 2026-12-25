'use strict';
const fs = require('fs');
const path = require('path');
const L = require('./_lib');
function sniff(buf) {
  if (buf[0] === 0x89 && buf[1] === 0x50) return 'image/png';
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg';
  if (buf[0] === 0x47 && buf[1] === 0x49) return 'image/gif';
  if (buf.slice(0, 4).toString() === 'RIFF') return 'image/webp';
  return 'application/octet-stream';
}
module.exports = async (req, res) => {
  try {
    const id = String((req.query || {}).id || '');
    if (!/^[0-9a-f]{32}$/.test(id)) { res.statusCode = 404; return res.end(); }
    let buf = null, type = '';
    const r = L.parse(await L.redis(['GET', 'night:blob:' + id]));
    if (r && r.data) { buf = Buffer.from(r.data, 'base64'); type = r.type; }
    if (!buf) {
      for (const dir of [path.join(process.cwd(), 'blobs'), path.join(__dirname, '..', 'blobs')]) {
        try { buf = fs.readFileSync(path.join(dir, id)); break; } catch (e) {}
      }
      if (buf) type = sniff(buf);
    }
    if (!buf) { res.statusCode = 404; return res.end(); }
    res.statusCode = 200; res.setHeader('Content-Type', type); res.setHeader('Cache-Control', 'public, max-age=86400'); res.end(buf);
  } catch (e) { res.statusCode = 500; res.end(); }
};
