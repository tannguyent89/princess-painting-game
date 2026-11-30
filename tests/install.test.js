'use strict';
const test = require('node:test');
const assert = require('./helpers/assert');
const { loadPG } = require('./helpers/load');

const { Install } = loadPG(['js/core/install.js']);
const IPAD_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const base = { ua: IPAD_UA, maxTouchPoints: 5, standalone: false, displayModeStandalone: false, dismissed: false };

test('install hint shows for iPad Safari not yet installed', () => {
  assert.equal(Install.needsHint(base), true);
  assert.equal(Install.needsHint({ ...base, ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1', maxTouchPoints: 5 }), true);
});

test('install hint hides when standalone, dismissed, or not an Apple touch device', () => {
  assert.equal(Install.needsHint({ ...base, standalone: true }), false);
  assert.equal(Install.needsHint({ ...base, displayModeStandalone: true }), false);
  assert.equal(Install.needsHint({ ...base, dismissed: true }), false);
  assert.equal(Install.needsHint({ ...base, maxTouchPoints: 0 }), false, 'a real Mac');
  assert.equal(Install.needsHint({ ...base, ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120 Safari/537.36' }), false);
  assert.equal(Install.needsHint({ ...base, ua: 'Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537.36' }), false);
});
