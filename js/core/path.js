// Track centre lines as chains of segments. A segment is described relative to
// its own start (forward, left), so moving a piece never touches its shape:
//   {t:'line', len}
//   {t:'arc',  r, a}            a in degrees, left positive
//   {t:'bez',  p:[[k,0],[f,l],[f,l]]}   control points 2-4; the first is the origin
//   {t:'clo',  len, k0, k1}     curvature in 1/mm, linear, left positive
import {
  RAD, sind, cosd, compose, headingOf, wrap180, norm360, dist, emptyBox, growBox, nearestOnSegment, toLocal,
} from './geom.js';

const GX = [0.1834346424956498, 0.525532409916329, 0.7966664774136267, 0.9602898564975363];
const GW = [0.362683783378362, 0.3137066458778873, 0.2223810344533745, 0.1012285362903763];
function gauss(fn, a, b) {
  const m = (a + b) / 2, r = (b - a) / 2;
  let sum = 0;
  for (let i = 0; i < 4; i++) sum += GW[i] * (fn(m - r * GX[i]) + fn(m + r * GX[i]));
  return sum * r;
}

export function bezPoint(p, t) {
  const m = 1 - t, a = m * m * m, b = 3 * m * m * t, c = 3 * m * t * t, d = t * t * t;
  return [a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0],
    a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1]];
}
export function bezDeriv(p, t) {
  const m = 1 - t, a = 3 * m * m, b = 6 * m * t, c = 3 * t * t;
  return [a * (p[1][0] - p[0][0]) + b * (p[2][0] - p[1][0]) + c * (p[3][0] - p[2][0]),
    a * (p[1][1] - p[0][1]) + b * (p[2][1] - p[1][1]) + c * (p[3][1] - p[2][1])];
}
function bezCurvature(p, t) {
  const [dx, dy] = bezDeriv(p, t);
  const m = 6 * (1 - t), n = 6 * t;
  const ex = m * (p[2][0] - 2 * p[1][0] + p[0][0]) + n * (p[3][0] - 2 * p[2][0] + p[1][0]);
  const ey = m * (p[2][1] - 2 * p[1][1] + p[0][1]) + n * (p[3][1] - 2 * p[2][1] + p[1][1]);
  const v = Math.hypot(dx, dy);
  return v < 1e-9 ? 0 : (dx * ey - dy * ex) / (v * v * v);
}
export function bezSplit(p, t) {
  const mix = (a, b) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const a = mix(p[0], p[1]), b = mix(p[1], p[2]), c = mix(p[2], p[3]);
  const d = mix(a, b), e = mix(b, c), f = mix(d, e);
  return [[p[0], a, d, f], [f, e, c, p[3]]];
}

const N = 48;
const bezInfo = new WeakMap();
function infoOf(seg) {
  let info = bezInfo.get(seg);
  if (info) return info;
  const p = [[0, 0], ...seg.p];
  const speed = (t) => { const d = bezDeriv(p, t); return Math.hypot(d[0], d[1]); };
  const table = [0];
  for (let i = 0; i < N; i++) table.push(table[i] + gauss(speed, i / N, (i + 1) / N));
  let best = 0, at = 0;
  const M = 128;
  for (let i = 0; i <= M; i++) {
    const k = Math.abs(bezCurvature(p, i / M));
    if (k > best) { best = k; at = i / M; }
  }
  let lo = Math.max(0, at - 1 / M), hi = Math.min(1, at + 1 / M);
  for (let i = 0; i < 40; i++) {
    const a = lo + (hi - lo) * 0.382, b = lo + (hi - lo) * 0.618;
    if (Math.abs(bezCurvature(p, a)) > Math.abs(bezCurvature(p, b))) hi = b; else lo = a;
  }
  best = Math.max(best, Math.abs(bezCurvature(p, (lo + hi) / 2)));
  info = { p, table, len: table[N], minR: best > 1e-9 ? 1 / best : Infinity };
  bezInfo.set(seg, info);
  return info;
}
/** Bézier parameter at a given distance along it. */
function bezParam(info, s) {
  if (s <= 0) return 0;
  if (s >= info.len) return 1;
  let lo = 0, hi = N;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (info.table[m] <= s) lo = m; else hi = m; }
  const speed = (t) => { const d = bezDeriv(info.p, t); return Math.hypot(d[0], d[1]); };
  let t = (lo + (s - info.table[lo]) / (info.table[hi] - info.table[lo] || 1)) / N;
  for (let i = 0; i < 5; i++) {
    const e = info.table[lo] + gauss(speed, lo / N, t) - s;
    if (Math.abs(e) < 1e-10) break;
    t -= e / (speed(t) || 1);
  }
  return Math.max(0, Math.min(1, t));
}
const bezEndHeading = (p) => {
  let i = 2;
  while (i > 0 && dist(...p[i], ...p[3]) < 1e-9) i--;
  return Math.atan2(p[3][1] - p[i][1], p[3][0] - p[i][0]) / RAD;
};

function cloPose(seg, s) {
  const dk = (seg.k1 - seg.k0) / seg.len;
  const ang = (q) => seg.k0 * q + (dk * q * q) / 2;
  const n = Math.max(1, Math.ceil(Math.abs(ang(s)) * 4 + 1));
  let f = 0, l = 0;
  for (let i = 0; i < n; i++) {
    f += gauss((q) => Math.cos(ang(q)), (s * i) / n, (s * (i + 1)) / n);
    l += gauss((q) => Math.sin(ang(q)), (s * i) / n, (s * (i + 1)) / n);
  }
  return { f, l, turn: ang(s) / RAD };
}

export function segLength(g) {
  if (g.t === 'line' || g.t === 'clo') return g.len;
  if (g.t === 'arc') return g.r * Math.abs(g.a) * RAD;
  return infoOf(g).len;
}
export function segMinRadius(g) {
  if (g.t === 'line') return Infinity;
  if (g.t === 'arc') return g.r;
  if (g.t === 'clo') {
    const k = Math.max(Math.abs(g.k0), Math.abs(g.k1));
    return k > 1e-12 ? 1 / k : Infinity;
  }
  return infoOf(g).minR;
}
const arcPose = (r, a) => {
  const m = Math.abs(a), sg = a < 0 ? -1 : 1;
  return { f: r * sind(m), l: sg * r * (1 - cosd(m)), turn: a };
};
/** Local pose at distance s along a segment. */
export function segPose(g, s) {
  if (g.t === 'line') return { f: s, l: 0, turn: 0 };
  if (g.t === 'arc') return arcPose(g.r, (s / g.r / RAD) * Math.sign(g.a));
  if (g.t === 'clo') return cloPose(g, s);
  const info = infoOf(g), t = bezParam(info, s);
  const [f, l] = bezPoint(info.p, t), [df, dl] = bezDeriv(info.p, t);
  return { f, l, turn: t === 1 ? bezEndHeading(info.p) : t === 0 ? 0 : Math.atan2(dl, df) / RAD };
}
export function segEnd(g) {
  if (g.t === 'line') return { f: g.len, l: 0, turn: 0 };
  if (g.t === 'arc') return arcPose(g.r, g.a);
  if (g.t === 'clo') return cloPose(g, g.len);
  const p = infoOf(g).p;
  return { f: p[3][0], l: p[3][1], turn: bezEndHeading(p) };
}
const ORIGIN = { x: 0, y: 0, h: 0 };
/** A pose in a frame at heading 0 has x = -left and y = -forward. */
const asLocal = (w) => ({ f: -w.y, l: -w.x, turn: wrap180(w.h) });

export function chainEnd(segs) {
  let p = ORIGIN;
  for (const g of segs) p = compose(p, segEnd(g));
  return asLocal(p);
}
export const chainLength = (segs) => segs.reduce((n, g) => n + segLength(g), 0);
export const chainMinRadius = (segs) => segs.reduce((n, g) => Math.min(n, segMinRadius(g)), Infinity);

export function mirrorSeg(g) {
  if (g.t === 'line') return g;
  if (g.t === 'arc') return { ...g, a: -g.a };
  if (g.t === 'clo') return { ...g, k0: -g.k0 || 0, k1: -g.k1 || 0 };
  return { ...g, p: g.p.map(([f, l]) => [f, -l || 0]) };
}
export function reverseSeg(g) {
  if (g.t === 'line') return g;
  if (g.t === 'arc') return { ...g, a: -g.a };
  if (g.t === 'clo') return { ...g, k0: -g.k1 || 0, k1: -g.k0 || 0 };
  const e = segEnd(g), frame = { x: -e.l, y: -e.f, h: e.turn + 180 };
  const p = [[0, 0], ...g.p].reverse().slice(1).map(([f, l]) => toLocal(frame, -l, -f));
  p[0][1] = 0;
  return { ...g, p };
}
export const reverseChain = (segs) => segs.map(reverseSeg).reverse();

function splitSeg(g, s) {
  if (g.t === 'line') return [{ t: 'line', len: s }, { t: 'line', len: g.len - s }];
  if (g.t === 'arc') {
    const a = (s / g.r / RAD) * Math.sign(g.a);
    return [{ t: 'arc', r: g.r, a }, { t: 'arc', r: g.r, a: g.a - a }];
  }
  if (g.t === 'clo') {
    const k = g.k0 + ((g.k1 - g.k0) * s) / g.len;
    return [{ t: 'clo', len: s, k0: g.k0, k1: k }, { t: 'clo', len: g.len - s, k0: k, k1: g.k1 }];
  }
  const info = infoOf(g), t = bezParam(info, s), [a, b] = bezSplit(info.p, t);
  const at = segPose(g, s), frame = { x: -at.l, y: -at.f, h: at.turn };
  const second = b.slice(1).map(([f, l]) => toLocal(frame, -l, -f));
  second[0][1] = 0;
  return [{ t: 'bez', p: a.slice(1) }, { t: 'bez', p: second }];
}
export function splitChain(segs, s) {
  const first = [], second = [];
  let left = s;
  for (const g of segs) {
    const len = segLength(g);
    if (left <= 1e-9) second.push(g);
    else if (left >= len - 1e-9) first.push(g);
    else {
      const [a, b] = splitSeg(g, left);
      first.push(a);
      second.push(b);
    }
    left -= len;
  }
  return [first, second];
}

/** World version of a segment, with everything drawing and export need. */
export function placeSeg(g, pose) {
  const e = compose(pose, segEnd(g));
  const w = { t: g.t, src: g, x1: pose.x, y1: pose.y, h1: pose.h, x2: e.x, y2: e.y, h2: e.h, len: segLength(g) };
  if (g.t === 'arc') {
    const c = compose(pose, { f: 0, l: g.a < 0 ? -g.r : g.r, turn: 0 });
    w.cx = c.x; w.cy = c.y; w.r = g.r; w.a = g.a;
  } else if (g.t === 'bez') {
    w.p = [[pose.x, pose.y], ...g.p.map(([f, l]) => { const q = compose(pose, { f, l, turn: 0 }); return [q.x, q.y]; })];
  }
  return w;
}
export function placeChain(segs, pose) {
  const out = [];
  let p = pose;
  for (const g of segs) {
    const w = placeSeg(g, p);
    out.push(w);
    p = { x: w.x2, y: w.y2, h: w.h2 };
  }
  return out;
}
export function poseOnChain(ws, s) {
  let left = s;
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i];
    if (left <= w.len || i === ws.length - 1) {
      return compose({ x: w.x1, y: w.y1, h: w.h1 }, segPose(w.src, Math.max(0, Math.min(w.len, left))));
    }
    left -= w.len;
  }
  return null;
}

const flat = new WeakMap();
/** Polyline [x, y, s] along a placed segment; chord error about 0.02 mm. */
export function flattenSeg(w) {
  let pts = flat.get(w);
  if (pts) return pts;
  if (w.t === 'line') pts = [[w.x1, w.y1, 0], [w.x2, w.y2, w.len]];
  else {
    const r = Math.max(5, segMinRadius(w.src));
    const byTurn = w.t === 'arc'
      ? (Math.abs(w.a) * RAD) / (2 * Math.acos(Math.max(0, 1 - 0.02 / r)))
      : w.len / Math.sqrt(8 * 0.02 * Math.min(r, 5000));
    const n = Math.max(2, Math.min(200, Math.ceil(byTurn)));
    pts = [];
    for (let i = 0; i <= n; i++) {
      const s = (w.len * i) / n;
      const q = i === n ? { x: w.x2, y: w.y2 } : compose({ x: w.x1, y: w.y1, h: w.h1 }, segPose(w.src, s));
      pts.push([q.x, q.y, s]);
    }
  }
  flat.set(w, pts);
  return pts;
}
export function flattenChain(ws) {
  const out = [];
  let base = 0;
  for (const w of ws) {
    for (const [x, y, s] of flattenSeg(w)) if (!out.length || s > 0) out.push([x, y, base + s]);
    base += w.len;
  }
  return out;
}
export function nearestOnChain(ws, x, y) {
  let best = { d: Infinity, s: 0 }, base = 0;
  for (const w of ws) {
    if (w.t === 'arc') {
      const a = Math.atan2(y - w.cy, x - w.cx), a0 = Math.atan2(w.y1 - w.cy, w.x1 - w.cx);
      // Screen counterclockwise means decreasing atan2 with y down.
      let turn = norm360(((w.a > 0 ? a0 - a : a - a0)) / RAD);
      const span = Math.abs(w.a);
      if (turn > span) turn = turn - span < 360 - turn ? span : 0;
      const s = turn * RAD * w.r, q = compose({ x: w.x1, y: w.y1, h: w.h1 }, segPose(w.src, s));
      const d = dist(q.x, q.y, x, y);
      if (d < best.d) best = { d, s: base + s, x: q.x, y: q.y };
    } else {
      const pts = flattenSeg(w);
      for (let i = 1; i < pts.length; i++) {
        const q = nearestOnSegment(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], x, y);
        if (q.d < best.d) best = { d: q.d, s: base + pts[i - 1][2] + q.t * (pts[i][2] - pts[i - 1][2]), x: q.x, y: q.y };
      }
    }
    base += w.len;
  }
  return best;
}
export function chainBox(ws, box = emptyBox()) {
  for (const w of ws) for (const p of flattenSeg(w)) growBox(box, p[0], p[1]);
  return box;
}

/** A line parallel to a placed segment, d to its left. Curves other than arcs become polylines. */
export function offsetSeg(w, d) {
  const a = compose({ x: w.x1, y: w.y1, h: w.h1 }, { f: 0, l: d, turn: 0 });
  const b = compose({ x: w.x2, y: w.y2, h: w.h2 }, { f: 0, l: d, turn: 0 });
  if (w.t === 'line') return { t: 'line', x1: a.x, y1: a.y, x2: b.x, y2: b.y };
  if (w.t === 'arc') {
    return { t: 'arc', x1: a.x, y1: a.y, x2: b.x, y2: b.y, cx: w.cx, cy: w.cy, r: Math.abs(w.r - Math.sign(w.a) * d), a: w.a };
  }
  const pts = flattenSeg(w), out = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)];
    const h = i === 0 ? w.h1 : i === pts.length - 1 ? w.h2 : headingOf(q[0] - p[0], q[1] - p[1]);
    const o = compose({ x: pts[i][0], y: pts[i][1], h }, { f: 0, l: d, turn: 0 });
    out.push([o.x, o.y]);
  }
  return { t: 'poly', x1: a.x, y1: a.y, x2: b.x, y2: b.y, pts: out };
}

/** Bézier segment through the given local end pose with handle lengths k1 and k2. */
export function bezierTo(end, k1, k2) {
  const t = end.turn;
  return { t: 'bez', p: [[k1, 0], [end.f - k2 * cosd(t), end.l - k2 * sind(t)], [end.f, end.l]] };
}
