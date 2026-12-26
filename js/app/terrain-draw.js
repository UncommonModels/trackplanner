// Hills and water on the plan canvas.
import { DEEP, LINE, flowOf, labelsOf, lit, lookOf, terrainArt } from '../core/terrain-look.js';
import { portalLine } from '../core/terrain.js';
import { pointInPolygon } from '../core/geom.js';
import { caption } from './draw.js';

const paths = new WeakMap();
const add = (p, pts, close) => { pts.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]))); if (close) p.closePath(); };
/** Ready-made paths of one group, kept as long as its drawing stays the same. */
function pathsOf(a) {
  let r = paths.get(a);
  if (r) return r;
  r = { clip: new Path2D(), grounds: [], levels: new Map(), sides: [new Path2D(), new Path2D(), new Path2D(), new Path2D(), new Path2D(), new Path2D()], water: new Path2D() };
  for (const p of a.clip) add(r.clip, p, true);
  for (const g of a.grounds) { const p = new Path2D(); add(p, g.outline, true); r.grounds.push([p, lookOf(g.o)[0]]); }
  for (const l of a.lines) {
    if (!r.levels.has(l.level)) r.levels.set(l.level, new Path2D());
    add(r.levels.get(l.level), l.points, true);
    const main = Math.round(l.level / a.step) % 5 === 0 ? 3 : 0;
    lit(l).forEach((parts, side) => { for (const q of parts) add(r.sides[main + (side && l.level < 0 ? 2 : side)], q); });
  }
  for (const w of a.waters) add(r.water, w.outline, true);
  paths.set(a, r);
  return r;
}
export function drawTerrain(ctx, doc, { px, unit, lines = true, labels = true, bare = false, pass = 'both' }) {
  for (const a of terrainArt(doc, unit)) {
    const P = pathsOf(a), top = a.grounds.at(-1)?.o;
    ctx.save();
    ctx.clip(P.clip);
    ctx.lineJoin = 'round';
    if (pass !== 'lines') for (const [p, c] of P.grounds) { ctx.fillStyle = c; ctx.fill(p); ctx.strokeStyle = 'rgba(110, 124, 76, 0.45)'; ctx.lineWidth = px; ctx.stroke(p); }
    if (pass !== 'lines') for (const [v, p] of P.levels) { ctx.fillStyle = v < 0 ? DEEP : lookOf(top)[1]; ctx.fill(p, 'evenodd'); }
    if (pass === 'fill') { ctx.restore(); continue; }
    if (lines) P.sides.forEach((p, i) => { ctx.strokeStyle = [LINE.light, LINE.shade, LINE.low][i % 3]; ctx.globalAlpha = i % 3 ? 0.7 : 0.85; ctx.lineWidth = (i > 2 ? 1.7 : 1) * px; ctx.stroke(p); });
    ctx.globalAlpha = 1;
    if (a.waters.length) {
      ctx.strokeStyle = LINE.shore; ctx.lineWidth = 2.4 * px; ctx.stroke(P.water);
      ctx.fillStyle = LINE.water; ctx.fill(P.water);
      // Lighter along the shore, as shallow water is.
      ctx.save(); ctx.clip(P.water); ctx.strokeStyle = LINE.shallow; ctx.globalAlpha = 0.75; for (const w of a.waters) { const p = new Path2D(); add(p, w.outline, true); ctx.lineWidth = Math.min(14, w.line ? w.line[0][2] * 0.3 : 14); ctx.stroke(p); } ctx.fillStyle = LINE.water; ctx.globalAlpha = 1;
      if (a.waters.length > 1) for (const w of a.waters) ctx.fill(mouthOf(w, a.waters));
      ctx.restore();
      ctx.strokeStyle = LINE.flow; ctx.lineWidth = 1.4 * px; ctx.lineCap = 'round';
      for (const w of a.waters) if (w.line) for (const [x, y, t, b] of flowOf(w.line)) { const s = Math.min(9, b * 0.28), c = Math.cos(t), n = Math.sin(t), q = (u, v) => [x + u * c - v * n, y + u * n + v * c]; if (s < 3 * px) continue; ctx.beginPath(); ctx.moveTo(...q(-s * 0.5, -s * 0.6)); ctx.lineTo(...q(s * 0.5, 0)); ctx.lineTo(...q(-s * 0.5, s * 0.6)); ctx.stroke(); }
    }
    if (labels && lines && !bare) {
      const put = [];
      for (const t of labelsOf(a, unit)) {
        if (t.len / px <= 110 || !(Math.round(t.level / a.step) % 2 === 0 || a.lines.length < 5) || put.some((q) => Math.hypot(q.x - t.x, q.y - t.y) < 34 * px)) continue;
        put.push(t);
        caption(ctx, t.text, t.x, t.y, px, { size: 9.5, colour: '#5d4f22', turn: t.turn });
      }
    }
    ctx.restore();
  }
}
/** The mouth of a river lies in open water: no shallow edge there. */
function mouthOf(w, all) {
  const p = new Path2D();
  if (w.line) for (const o of all) if (o !== w && !o.line) for (const [x, y, wide] of w.line) if (pointInPolygon(o.outline, x, y)) { const r = wide * 0.62; p.moveTo(x + r, y); p.arc(x, y, r, 0, 7); }
  return p;
}
export function drawPortals(ctx, portals, px) {
  ctx.strokeStyle = '#33393f'; ctx.lineWidth = 2.4 * px; ctx.lineJoin = 'round';
  for (const p of portals) { const [[a, b], [c, d]] = portalLine(p); ctx.beginPath(); ctx.moveTo(...b); ctx.lineTo(...a); ctx.lineTo(...c); ctx.lineTo(...d); ctx.stroke(); }
}
