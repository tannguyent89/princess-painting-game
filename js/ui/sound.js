/**
 * sound.js — Tiny synthesized sound effects (Web Audio), so no audio files are needed
 * and the game works from file://. Mute state persists in localStorage when available.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});
  const KEY = 'pg.muted';

  let ac = null;
  let muted = false;
  try {
    muted = root.localStorage && root.localStorage.getItem(KEY) === '1';
  } catch (e) {
    muted = false;
  }

  /** [frequency Hz, duration s, wave, start offset s] */
  const RECIPES = {
    pop: [[660, 0.07, 'sine', 0], [990, 0.07, 'sine', 0.05]],
    brush: [[440, 0.05, 'triangle', 0]],
    click: [[880, 0.035, 'square', 0]],
    undo: [[540, 0.06, 'sine', 0], [400, 0.08, 'sine', 0.05]],
    success: [[523, 0.1, 'triangle', 0], [659, 0.1, 'triangle', 0.1], [784, 0.18, 'triangle', 0.2]],
    tada: [[523, 0.12, 'triangle', 0], [659, 0.12, 'triangle', 0.12], [784, 0.12, 'triangle', 0.24], [1047, 0.35, 'triangle', 0.36]],
  };

  function context() {
    if (!ac) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      try {
        ac = new AC();
      } catch (e) {
        return null;
      }
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  }

  /**
   * Plays a named effect (no-op when muted or Web Audio is unavailable).
   * @param {'pop'|'brush'|'click'|'undo'|'success'|'tada'} name
   */
  function play(name) {
    if (muted || !RECIPES[name]) return;
    const a = context();
    if (!a) return;
    const t0 = a.currentTime;
    for (const [freq, dur, wave, off] of RECIPES[name]) {
      const osc = a.createOscillator();
      const gain = a.createGain();
      osc.type = wave;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0 + off);
      gain.gain.exponentialRampToValueAtTime(0.18, t0 + off + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + off + dur);
      osc.connect(gain).connect(a.destination);
      osc.start(t0 + off);
      osc.stop(t0 + off + dur + 0.02);
    }
  }

  function setMuted(b) {
    muted = !!b;
    try {
      root.localStorage.setItem(KEY, muted ? '1' : '0');
    } catch (e) {
      /* storage unavailable: mute still works for this session */
    }
  }

  PG.Sound = { play, setMuted, isMuted: () => muted };
})(typeof window !== 'undefined' ? window : globalThis);
