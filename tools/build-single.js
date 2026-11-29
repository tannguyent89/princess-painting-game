#!/usr/bin/env node
/**
 * build-single.js — Inlines style.css and every <script src> referenced by index.html
 * into dist/painting-game-single.html, a single self-contained file for easy sharing.
 * Usage: node tools/build-single.js [output path, default dist/painting-game-single.html]
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

let html = read('index.html');

// the single file has no separate files to cache or install: drop the manifest/icon links and
// tell script.js not to register the service worker
html = html.replace(/\s*<link rel="(manifest|apple-touch-icon|icon)"[^>]*>/g, '');
html = html.replace('<script src="js/core/registry.js"></script>', '<script>window.PG_SINGLE_FILE = true;</script>\n  <script src="js/core/registry.js"></script>');

html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, href) => '<style>\n' + read(href) + '\n</style>');
html = html.replace(/<script src="([^"]+)"><\/script>/g, (_, src) => {
  // "</script" inside inlined code would end the tag early
  const code = read(src).replace(/<\/script/gi, '<\\/script');
  return '<script>/* ' + src + ' */\n' + code + '\n</script>';
});

const out = path.resolve(ROOT, process.argv[2] || 'dist/painting-game-single.html');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log('Wrote ' + path.relative(ROOT, out) + ' (' + Math.round(html.length / 1024) + ' KB)');
