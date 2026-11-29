/**
 * brushes.js — Freehand stroke painters for the paint canvas.
 * Each call draws only the newest segment of a stroke (between the last two points),
 * so strokes render live while the pointer moves.
 */
(function (root) {
  'use strict';
  const PG = (root.PG = root.PG || {});

  /** Linear mix of two "#rrggbb" colors, t in [0,1]. */
  function mix(a, b, t) {
    const pa = parseInt(a.slice(1), 16);
    const pb = parseInt(b.slice(1), 16);
    const ch = (shift) => Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t);
    return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
  }

  /** Solid stroke color for a Fill; gradients ping-pong along the stroke. */
  function strokeColor(fill, index) {
    if (typeof fill === 'string') return fill;
    const t = Math.abs(((index / 40) % 2) - 1);
    return mix(fill.from, fill.to, 1 - t);
  }

  function stamp(ctx, x, y, size, color, rng) {
    ctx.fillStyle = color;
    ctx.fill(new Path2D(PG.Art.star(x, y, size * 0.7, 5, 0.42, rng() * 72)));
    ctx.beginPath();
    ctx.arc(x + size * 0.9, y - size * 0.6, Math.max(1.5, size * 0.12), 0, Math.PI * 2);
    ctx.arc(x - size * 0.8, y + size * 0.7, Math.max(1.2, size * 0.09), 0, Math.PI * 2);
    ctx.fill();
  }

  /**
   * Draws the newest segment of a stroke.
   * @param {CanvasRenderingContext2D} ctx
   * @param {'brush'|'pencil'|'eraser'|'rainbow'|'sparkle'} tool
   * @param {{x:number,y:number}[]} points stroke so far (canvas px)
   * @param {{color: *, size: number, neon: boolean, hueStart: number, state: object}} opts
   *        size is in canvas pixels; state is a per-stroke scratch object
   * @returns {number} hue to pass as hueStart next time (rainbow)
   */
  function stroke(ctx, tool, points, opts) {
    const n = points.length;
    if (!n) return opts.hueStart || 0;
    const b = points[n - 1];
    const a = points[n - 2] || b;
    let hue = opts.hueStart || 0;
    const color = strokeColor(opts.color, n);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (tool === 'sparkle') {
      const st = opts.state || (opts.state = {});
      if (!st.rng) st.rng = PG.Geometry.mulberry32(Math.round(b.x * 31 + b.y));
      const dist = st.last ? Math.hypot(b.x - st.last.x, b.y - st.last.y) : Infinity;
      if (dist >= opts.size * 1.2) {
        if (opts.neon) {
          ctx.shadowBlur = opts.size;
          ctx.shadowColor = color;
        }
        stamp(ctx, b.x, b.y, opts.size, color, st.rng);
        st.last = { x: b.x, y: b.y };
      }
      ctx.restore();
      return hue;
    }

    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    if (tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = opts.size;
    } else if (tool === 'pencil') {
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.min(6, Math.max(1, opts.size / 4));
    } else if (tool === 'rainbow') {
      hue = (hue + 4) % 360;
      ctx.strokeStyle = 'hsl(' + hue + ',95%,60%)';
      ctx.lineWidth = opts.size;
    } else {
      ctx.strokeStyle = color;
      ctx.lineWidth = opts.size;
    }
    if (opts.neon && tool !== 'eraser') {
      ctx.shadowBlur = opts.size;
      ctx.shadowColor = ctx.strokeStyle;
    }
    ctx.stroke();
    ctx.restore();
    return hue;
  }

  PG.Brushes = { stroke, mix, strokeColor };
})(typeof window !== 'undefined' ? window : globalThis);
