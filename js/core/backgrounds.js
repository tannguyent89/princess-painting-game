/**
 * backgrounds.js — Background scenes. draw() is the single renderer used by both
 * the on-screen background canvas and the PNG exporter, so they always match.
 * Decorations use a fixed seed per scene, making every render identical.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  const LIST = [
    { id: 'white', name: 'White', swatch: '#ffffff' },
    { id: 'pastel', name: 'Pastel Dream', swatch: 'linear-gradient(135deg,#ffd6e7,#e6d5ff,#cfe8ff)' },
    { id: 'stage', name: 'Concert Stage', swatch: 'radial-gradient(circle at 50% 20%,#ff7eb6,#4c1d95 60%,#14001f)' },
    { id: 'stars', name: 'Starry Night', swatch: 'radial-gradient(circle,#3a0ca3,#0f0c29)' },
    { id: 'grid', name: 'Neon Grid', swatch: 'linear-gradient(#14001f,#3a0ca3)' },
    { id: 'sakura', name: 'Cherry Blossom', swatch: 'linear-gradient(#fff0f6,#ffc6dd)' },
  ];

  /** Filled n-point star centred at (x, y). */
  function star(ctx, x, y, r, points = 5, inner = 0.45) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const rad = i % 2 ? r * inner : r;
      const a = (Math.PI * i) / points - Math.PI / 2;
      ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
  }

  /** Fills the whole canvas with an evenly spaced linear gradient. */
  function linear(ctx, w, h, stops, x1 = 0, y1 = 0, x2 = 0, y2 = h) {
    const g = ctx.createLinearGradient(x1, y1, x2, y2);
    stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  function dot(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const painters = {
    white(ctx, w, h) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
    },
    pastel(ctx, w, h, rng) {
      linear(ctx, w, h, ['#ffd6e7', '#e6d5ff', '#cfe8ff'], 0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (let i = 0; i < 24; i++) dot(ctx, rng() * w, rng() * h, 10 + rng() * 50);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (let i = 0; i < 12; i++) star(ctx, rng() * w, rng() * h, 6 + rng() * 10, 4, 0.35);
    },
    stage(ctx, w, h, rng) {
      linear(ctx, w, h, ['#14001f', '#4c1d95', '#2a0845']);
      for (let i = 0; i < 3; i++) {
        const x = w * (0.2 + 0.3 * i);
        const g = ctx.createRadialGradient(x, 0, 0, x, 0, h * 0.9);
        g.addColorStop(0, i === 1 ? 'rgba(255,126,182,0.55)' : 'rgba(0,240,255,0.35)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x - w * 0.04, 0);
        ctx.lineTo(x + w * 0.04, 0);
        ctx.lineTo(x + w * 0.3, h);
        ctx.lineTo(x - w * 0.3, h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 40; i++) dot(ctx, rng() * w, h * 0.85 + rng() * h * 0.15, 2 + rng() * 4);
    },
    stars(ctx, w, h, rng) {
      linear(ctx, w, h, ['#0f0c29', '#302b63', '#3a0ca3']);
      for (let i = 0; i < 120; i++) {
        ctx.fillStyle = 'rgba(255,255,255,' + (0.4 + rng() * 0.6).toFixed(2) + ')';
        dot(ctx, rng() * w, rng() * h, 0.8 + rng() * 2.2);
      }
      ctx.fillStyle = '#fde68a';
      for (let i = 0; i < 10; i++) star(ctx, rng() * w, rng() * h, 8 + rng() * 14);
    },
    grid(ctx, w, h, rng) {
      linear(ctx, w, h, ['#14001f', '#3a0ca3', '#7c1fa3']);
      const horizon = h * 0.55;
      const sun = ctx.createLinearGradient(0, horizon - 220, 0, horizon);
      sun.addColorStop(0, '#f9ff00');
      sun.addColorStop(1, '#ff2bd6');
      ctx.fillStyle = sun;
      ctx.beginPath();
      ctx.arc(w / 2, horizon, 200, Math.PI, 0);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = 'rgba(255,43,214,0.8)';
      for (let i = 0; i <= 14; i++) {
        const y = horizon + (h - horizon) * Math.pow(i / 14, 2);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(0,240,255,0.7)';
      for (let i = -12; i <= 12; i++) {
        ctx.beginPath();
        ctx.moveTo(w / 2 + i * 12, horizon);
        ctx.lineTo(w / 2 + i * w * 0.12, h);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      for (let i = 0; i < 30; i++) dot(ctx, rng() * w, rng() * horizon * 0.6, 1 + rng() * 1.5);
    },
    sakura(ctx, w, h, rng) {
      linear(ctx, w, h, ['#fff0f6', '#ffd6e7', '#ffc6dd']);
      for (let i = 0; i < 45; i++) {
        const x = rng() * w, y = rng() * h, r = 8 + rng() * 12, rot = rng() * Math.PI * 2;
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255,143,177,0.75)' : 'rgba(255,255,255,0.85)';
        for (let p = 0; p < 5; p++) {
          const a = rot + (p * Math.PI * 2) / 5;
          ctx.beginPath();
          ctx.ellipse(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.55, r * 0.32, a, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },
  };

  const SEEDS = { pastel: 11, stage: 23, stars: 37, grid: 41, sakura: 53 };

  /**
   * Draws a background scene.
   * @param {CanvasRenderingContext2D} ctx
   * @param {string} bg LIST id or "solid:#rrggbb"
   * @param {number} w
   * @param {number} h
   */
  function draw(ctx, bg, w, h) {
    if (typeof bg === 'string' && bg.startsWith('solid:')) {
      ctx.fillStyle = bg.slice(6);
      ctx.fillRect(0, 0, w, h);
      return;
    }
    const id = painters[bg] ? bg : 'white';
    painters[id](ctx, w, h, PG.Geometry.mulberry32(SEEDS[id] || 1));
  }

  PG.Backgrounds = { LIST, draw };
})(typeof window !== 'undefined' ? window : globalThis);
