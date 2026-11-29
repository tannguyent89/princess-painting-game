'use strict';
const test = require('node:test');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const assert = require('./helpers/assert');
const { ROOT } = require('./helpers/load');

test('build-single inlines all scripts and styles', () => {
  execFileSync(process.execPath, [path.join(ROOT, 'tools/build-single.js')], { cwd: ROOT });
  const out = path.join(ROOT, 'dist/painting-game-single.html');
  assert.ok(fs.existsSync(out));
  const html = fs.readFileSync(out, 'utf8');
  assert.ok(!/<script[^>]+src=/.test(html), 'no external scripts');
  assert.ok(!/<link[^>]+stylesheet/.test(html), 'no external stylesheet');
  assert.equal((html.match(/\/\* assets\/characters\/[a-z-]+\.js \*\//g) || []).length, 10, 'ten characters inlined');
  assert.ok(html.includes('.app {'), 'css inlined');
  assert.ok(!/<\/script>[^<]*<\/script>/.test(html.replace(/\s/g, '')));
});
