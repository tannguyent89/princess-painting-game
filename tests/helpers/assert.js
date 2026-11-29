/**
 * node:assert/strict, except deepEqual normalizes values through JSON first.
 * Objects created inside a vm context have that context's prototypes, which
 * strict deep equality would otherwise reject.
 */
'use strict';
const strict = require('node:assert/strict');

const plain = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
const assert = Object.assign((...a) => strict(...a), strict, {
  deepEqual: (a, b, msg) => strict.deepEqual(plain(a), plain(b), msg),
  notDeepEqual: (a, b, msg) => strict.notDeepEqual(plain(a), plain(b), msg),
});
module.exports = assert;
