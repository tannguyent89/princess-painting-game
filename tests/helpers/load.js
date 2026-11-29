/**
 * Test helper: loads browser "classic" scripts into a Node vm context,
 * mimicking the browser global (window === globalThis), and returns PG.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');

/**
 * @param {string[]} relPaths paths relative to the repo root
 * @param {object} [extra] extra globals to expose
 * @returns {object} the PG namespace from the context
 */
function loadPG(relPaths, extra = {}) {
  const context = vm.createContext({ console, Math, Date, JSON, ...extra });
  context.window = context;
  context.globalThis = context;
  for (const rel of relPaths) {
    const file = path.join(ROOT, rel);
    vm.runInContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
  }
  return context.PG;
}

module.exports = { loadPG, ROOT };
