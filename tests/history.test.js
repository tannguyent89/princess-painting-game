'use strict';
const test = require('node:test');
const assert = require('./helpers/assert');
const { loadPG } = require('./helpers/load');

const load = () => loadPG(['js/core/history.js']);
const s = (n) => ({ n });

test('undo/redo walk snapshots', () => {
  const h = new (load().History)();
  const [s0, s1, s2] = [s(0), s(1), s(2)];
  h.reset(s0); h.push(s1); h.push(s2);
  assert.equal(h.undo(), s1);
  assert.equal(h.undo(), s0);
  assert.equal(h.undo(), null);
  assert.equal(h.redo(), s1);
  assert.equal(h.current(), s1);
});

test('push after undo drops the redo branch', () => {
  const h = new (load().History)();
  const [s0, s1, s2] = [s(0), s(1), s(2)];
  h.reset(s0); h.push(s1); h.undo(); h.push(s2);
  assert.equal(h.canRedo(), false);
  assert.equal(h.undo(), s0);
  assert.equal(h.redo(), s2);
});

test('limit drops oldest but keeps current', () => {
  const h = new (load().History)(3);
  h.reset(s(0));
  const last = s(5);
  [s(1), s(2), s(3), s(4), last].forEach((x) => h.push(x));
  assert.equal(h.current(), last);
  assert.ok(h.undo()); assert.ok(h.undo());
  assert.equal(h.undo(), null);
});

test('canUndo/canRedo reflect position', () => {
  const h = new (load().History)();
  h.reset(s(0));
  assert.equal(h.canUndo(), false); assert.equal(h.canRedo(), false);
  h.push(s(1));
  assert.equal(h.canUndo(), true);
  h.undo();
  assert.equal(h.canRedo(), true); assert.equal(h.canUndo(), false);
});
