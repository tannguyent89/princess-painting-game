#!/usr/bin/env node
/**
 * build-single.js — Inlines style.css and every <script src> referenced by index.html
 * into dist/painting-game-single.html, a single self-contained file for easy sharing.
 * Usage: node tools/build-single.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

let html = read('index.html');

html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, href) => '<style>\n' + read(href) + '\n</style>');
html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, src) => {
  // "</script" inside inlined code would end the tag early
  const code = read(src).replace(/<\/script/gi, '<\\/script');
  return '<script>/* ' + src + ' */\n' + code + '\n</script>';
});

fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
const out = path.join(ROOT, 'dist', 'painting-game-single.html');
fs.writeFileSync(out, html);
console.log('Wrote ' + path.relative(ROOT, out) + ' (' + Math.round(html.length / 1024) + ' KB)');
