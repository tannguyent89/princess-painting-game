'use strict';
const test = require('node:test');
const assert = require('./helpers/assert');
const { loadPG } = require('./helpers/load');

const load = () => loadPG(['js/core/history.js', 'js/core/state.js']);
const regions = [{ id: 'a-hair-1', part: 'hair' }, { id: 'a-skin-1', part: 'skin' }, { id: 'a-top-1', part: 'top' }];

test('withFill is immutable and keeps paint reference', () => {
  const { State } = load();
  const paint = { fake: true };
  const s0 = State.withPaint(State.empty(), paint);
  const s1 = State.withFill(s0, 'a-hair-1', '#ff0000');
  assert.deepEqual(s0.fills, {});
  assert.equal(s1.fills['a-hair-1'], '#ff0000');
  assert.equal(s1.paint, paint);
  assert.notEqual(s1, s0);
});

test('withTheme fills only mapped parts and keeps others', () => {
  const { State } = load();
  const s0 = State.withFill(State.empty(), 'a-top-1', '#000000');
  const s1 = State.withTheme(s0, regions, { hair: '#111111', skin: '#222222' });
  assert.deepEqual(s1.fills, { 'a-top-1': '#000000', 'a-hair-1': '#111111', 'a-skin-1': '#222222' });
});

test('completion rounds and handles zero regions', () => {
  const { State } = load();
  assert.equal(State.completion(State.withFill(State.empty(), 'a-hair-1', '#ff0000'), regions), 33);
  assert.equal(State.completion(State.empty(), []), 0);
});

test('randomize fills all regions', () => {
  const { State } = load();
  const s1 = State.randomize(State.empty(), regions, () => 0.5, () => '#abcdef');
  assert.equal(State.completion(s1, regions), 100);
});

test('withBackground sets background', () => {
  const { State } = load();
  assert.equal(State.withBackground(State.empty(), 'stars').background, 'stars');
  assert.equal(State.empty().background, 'white');
});

test('SessionStore keeps per-character state', () => {
  const PG = load();
  const store = new PG.SessionStore();
  store.get('a').history.push(PG.State.withFill(PG.State.empty(), 'a-hair-1', '#ff0000'));
  assert.equal(store.get('b').history.canUndo(), false);
  assert.equal(store.get('a').history.canUndo(), true);
  assert.equal(store.get('a').history.current().fills['a-hair-1'], '#ff0000');
  store.clear('a');
  assert.equal(store.get('a').history.canUndo(), false);
});

test('withStroke records stroke colors and clearing paint resets them', () => {
  const { State } = load();
  const s1 = State.withStroke(State.empty(), { fake: 1 }, '#AA0000');
  assert.deepEqual(s1.strokeColors, ['#aa0000']);
  assert.equal(State.withStroke(s1, { fake: 2 }, '#aa0000').strokeColors.length, 1);
  assert.deepEqual(State.withPaint(s1, null).strokeColors, []);
  assert.deepEqual(State.empty().strokeColors, []);
});

test('usedColors merges fills, gradients and visible strokes', () => {
  const { State } = load();
  const snap = { ...State.empty(), fills: { a: '#FF0000', b: { type: 'gradient', from: '#00FF00', to: '#0000FF', angle: 90 } }, strokeColors: ['rainbow'] };
  assert.deepEqual(State.usedColors(snap).slice().sort(), ['#0000ff', '#00ff00', '#ff0000', 'rainbow']);
});

test('a blank snapshot has an empty picture fill layer', () => {
  const PG = load();
  const e = PG.State.empty();
  assert.equal(e.fill, null);
  assert.deepEqual(e.fillColors, []);
});

test('withLayerFill records the fill and its color; clearing paint keeps it', () => {
  const PG = load();
  const ref = { kind: 'full' };
  const s = PG.State.withLayerFill(PG.State.empty(), ref, '#FF0000');
  assert.equal(s.fill, ref);
  assert.ok(PG.State.usedColors(s).includes('#ff0000'));
  const g = PG.State.withLayerFill(s, ref, ['#00FF00', '#0000ff']);
  assert.deepEqual(g.fillColors, ['#ff0000', '#00ff00', '#0000ff']);
  assert.equal(PG.State.withPaint(s, null).fill, ref);
});
