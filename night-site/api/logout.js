'use strict';
const L = require('./_lib');
module.exports = (req, res) => { L.setCookie(res, 'night_s', '', 0); res.statusCode = 302; res.setHeader('Location', '/'); res.end(); };
