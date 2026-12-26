// Lines, surfaces and table tops: outlines, templates and measurements.
import { terrainBox } from './terrain.js';
import { polygonArea, emptyBox, growBox, nearestOnSegment, compose } from './geom.js';

/**
 * Drawn outline of an object with corners. A corner [x, y, r] is rounded with radius r
 * (limited to what fits between its neighbours).
 */
export function outlinePoints(o) {
  const pts = o.points, n = pts.length, closed = o.closed !== false;
  if (!pts.some((p) => p[2])) return pts;
  const out = [];
  pts.forEach((p, i) => {
    const r = p[2] || 0;
    if (!r || (!closed && (i === 0 || i === n - 1))) { out.push([p[0], p[1]]); return; }
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    if (la < 1e-6 || lb < 1e-6) { out.push([p[0], p[1]]); return; }
    const ua = [(a[0] - p[0]) / la, (a[1] - p[1]) / la], ub = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb];
    const half = Math.acos(Math.max(-1, Math.min(1, ua[0] * ub[0] + ua[1] * ub[1]))) / 2;
    if (half > 1.57 || half < 0.01) { out.push([p[0], p[1]]); return; }
    const t = Math.min(r / Math.tan(half), la / 2, lb / 2), R = t * Math.tan(half), d = R / Math.sin(half);
    const m = [ua[0] + ub[0], ua[1] + ub[1]], q = Math.hypot(...m), c = [p[0] + (m[0] / q) * d, p[1] + (m[1] / q) * d];
    const s = [p[0] + ua[0] * t, p[1] + ua[1] * t], e = [p[0] + ub[0] * t, p[1] + ub[1] * t];
    const a0 = Math.atan2(s[1] - c[1], s[0] - c[0]);
    let sweep = Math.atan2(e[1] - c[1], e[0] - c[0]) - a0;
    if (sweep > Math.PI) sweep -= 2 * Math.PI;
    if (sweep < -Math.PI) sweep += 2 * Math.PI;
    const k = Math.max(4, Math.ceil(Math.abs(sweep) * 12));
    for (let j = 0; j <= k; j++) out.push([c[0] + R * Math.cos(a0 + (sweep * j) / k), c[1] + R * Math.sin(a0 + (sweep * j) / k)]);
  });
  return out;
}

export const rectangle = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
export const circle = (x, y, r, n = 48) => Array.from({ length: n }, (_, i) => [x + r * Math.cos((2 * Math.PI * i) / n), y + r * Math.sin((2 * Math.PI * i) / n)]);
export function template(kind, x, y, { w, h, arm }) {
  if (kind === 'L') return [[x, y], [x + w, y], [x + w, y + arm], [x + arm, y + arm], [x + arm, y + h], [x, y + h]];
  if (kind === 'U') return [[x, y], [x + w, y], [x + w, y + h], [x + w - arm, y + h], [x + w - arm, y + arm], [x + arm, y + arm], [x + arm, y + h], [x, y + h]];
  return rectangle(x, y, w, h);
}

export const areaOf = (o) => polygonArea(outlinePoints(o));
export function boxOf(coll, o) {
  const b = emptyBox();
  if (coll === 'texts') {
    const lines = o.text.split('\n'), w = Math.max(...lines.map((t) => t.length)) * o.size * 0.56 + o.size * 0.1, h = lines.length * o.size * 1.2;
    return cornersBox(b, o, w, h);
  }
  if (coll === 'images') return cornersBox(b, o, o.width, o.height);
  if (coll === 'terrain') return terrainBox(o);
  if (coll === 'dimensions') { growBox(b, ...o.a); return growBox(b, ...o.b); }
  for (const p of outlinePoints(o)) growBox(b, p[0], p[1]);
  return b;
}
/** Corners of a text or image: `at` is the top left, angle counterclockwise. */
export function cornersOf(o, w, h) {
  const f = { x: o.at[0], y: o.at[1], h: o.angle || 0 };
  return [[0, 0], [w, 0], [w, h], [0, h]].map(([x, y]) => { const p = compose(f, { f: -y, l: -x, turn: 0 }); return [p.x, p.y]; });
}
function cornersBox(b, o, w, h) {
  for (const p of cornersOf(o, w, h)) growBox(b, ...p);
  return b;
}
export function sizeOfText(o) {
  const lines = o.text.split('\n');
  return [Math.max(1, ...lines.map((t) => t.length)) * o.size * 0.56 + o.size * 0.1, lines.length * o.size * 1.2];
}
export function edgeDistance(o, x, y) {
  const p = outlinePoints(o), closed = o.closed !== false;
  let best = Infinity;
  for (let i = closed ? 0 : 1; i < p.length; i++) {
    const a = p[(i + p.length - 1) % p.length];
    best = Math.min(best, nearestOnSegment(a[0], a[1], p[i][0], p[i][1], x, y).d);
  }
  return best;
}
/** Index of the edge (between corner i and i + 1) nearest to a point. */
export function nearestEdge(o, x, y) {
  let best = { d: Infinity, i: 0 };
  const n = o.points.length, last = o.closed === false ? n - 1 : n;
  for (let i = 0; i < last; i++) {
    const a = o.points[i], b = o.points[(i + 1) % n], q = nearestOnSegment(a[0], a[1], b[0], b[1], x, y);
    if (q.d < best.d) best = { d: q.d, i, x: q.x, y: q.y };
  }
  return best;
}
