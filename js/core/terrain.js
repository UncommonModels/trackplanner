// Hills, valleys, lakes and rivers. Heights of terrain count from the table top below it; the
// result of a field is an absolute height, as for track: track at height z rests on terrain
// of height z. Track is never changed here. Original design, see docs/decisions.md.
import { partOf, geomOf, isVisible } from './doc.js';
import { heightsOf, heightAlong } from './heights.js';
import { poseOnChain } from './path.js';
import { compose, nearestOnSegment, pointInPolygon, polygonArea, toLocal, emptyBox, growBox } from './geom.js';
import { outlinePoints } from './shapes.js';

export const GROUNDS = { grass: ['Grass', '#8fb168'], rock: ['Rock', '#9a958c'], sand: ['Sand', '#d8c492'], earth: ['Earth', '#9b7d58'], snow: ['Snow', '#eef3f6'] };
export const PROFILES = { gentle: 'Gentle', even: 'Even', steep: 'Steep', cliff: 'Cliff' };
export const TABLE_THICKNESS = 16;
export const DEEPEST = -1000;
/** Terrain runs level into a module end over this length. */
export const EASE = 60;
export const SIDE_SLOPE = 1.5;

const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
export const smooth = (t) => { const x = clamp01(t); return x * x * (3 - 2 * x); };
/** Share of the full height at a share t of the way up the slope. */
export const rise = (profile, t) => {
  const x = clamp01(t);
  if (profile === 'even') return x;
  if (profile === 'steep') return 1 - (1 - x) ** 3;
  return smooth(profile === 'cliff' ? x / 0.2 : x);
};

/** A curve through all points; every number of a point is carried along. */
export function curveThrough(points, closed, step = 8) {
  const n = points.length, out = [], at = (i) => points[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  if (n < 3) return points.map((p) => [...p]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], gap = (p, q) => Math.max(1e-3, Math.hypot(p[0] - q[0], p[1] - q[1]) ** 0.5), k = [gap(a, b), gap(b, c), gap(c, d)];
    const m = Math.max(2, Math.min(24, Math.ceil(k[1] ** 2 / step)));
    // Centripetal tangents: no loops next to short sides.
    const slope = (p, q, r, u, v) => (q - p) / u - (r - p) / (u + v) + (r - q) / v;
    for (let j = 0; j < m; j++) {
      const t = j / m, t2 = t * t, t3 = t2 * t, h = [2 * t3 - 3 * t2 + 1, t3 - 2 * t2 + t, -2 * t3 + 3 * t2, t3 - t2];
      out.push(b.map((v, q) => {
        if (q > 1) return v + (c[q] - v) * t;
        return h[0] * v + h[1] * k[1] * slope(a[q], v, c[q], k[0], k[1]) + h[2] * c[q] + h[3] * k[1] * slope(v, c[q], d[q], k[1], k[2]);
      }));
    }
  }
  if (!closed) out.push([...points[n - 1]]);
  return out;
}

const cache = new WeakMap();
/** Everything about one object that does not depend on its neighbours. */
export function shapeOf(o) {
  let s = cache.get(o);
  if (!s) cache.set(o, (s = o.kind === 'river' ? river(o) : area(o)));
  return s;
}
function boxAround(points, pad) {
  const b = emptyBox();
  for (const p of points) growBox(b, p[0], p[1]);
  return { x1: b.x1 - pad, y1: b.y1 - pad, x2: b.x2 + pad, y2: b.y2 + pad };
}
const within = (b, x, y) => x >= b.x1 && x <= b.x2 && y >= b.y1 && y <= b.y2;

function area(o) {
  const pts = o.smooth ? curveThrough(o.points.map((p) => p.slice(0, 2)), true) : o.points.map((p) => [p[0], p[1]]), n = pts.length;
  const X = new Float64Array(n + 1), Y = new Float64Array(n + 1);
  pts.forEach((p, i) => { X[i] = p[0]; Y[i] = p[1]; });
  X[n] = X[0]; Y[n] = Y[0];
  /** Distance to the edge, positive inside. */
  const depth = (x, y) => {
    let best = Infinity, inside = false;
    for (let i = 0; i < n; i++) {
      const ax = X[i], ay = Y[i], dx = X[i + 1] - ax, dy = Y[i + 1] - ay, px = x - ax, py = y - ay, l = dx * dx + dy * dy;
      let t = l ? (px * dx + py * dy) / l : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = px - t * dx, ey = py - t * dy, d = ex * ex + ey * ey;
      if (d < best) best = d;
      if (ay > y !== Y[i + 1] > y && x < (dx * (y - ay)) / dy + ax) inside = !inside;
    }
    return inside ? Math.sqrt(best) : -Math.sqrt(best);
  };
  // The point farthest from the edge, and how far that is.
  const b = boxAround(pts, 0);
  let mid = [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2], R = depth(...mid), w = (b.x2 - b.x1) / 2, h = (b.y2 - b.y1) / 2;
  for (let round = 0; round < 7; round++) {
    const [cx, cy] = mid, N = round ? 3 : 12;
    for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) { const p = [cx + (w * i) / N, cy + (h * j) / N], d = depth(...p); if (d > R + 1e-9) { R = d; mid = p; } }
    w /= round ? 3 : 10; h /= round ? 3 : 10;
  }
  R = Math.max(R, 0.5);
  const s = { outline: pts, depth, middle: mid, radius: R, bank: Math.max(0, o.bank || 0) };
  if (o.kind === 'lake') return { ...s, box: boxAround(pts, s.bank), level: () => o.level };
  const run = Math.max(1, R - Math.max(0, o.flat || 0) / 2), base = (d) => o.z * rise(o.profile, d / run);
  s.box = boxAround(pts, 0);
  s.run = run;
  const marks = (o.marks || []).filter((m) => depth(m[0], m[1]) > 0.5);
  s.height = (x, y) => { const d = depth(x, y); return d <= 0 ? null : base(d); };
  if (marks.length) {
    // Height points bend the hill: smooth bumps that hit each point and die out at the edge.
    const near = (i) => marks.reduce((m, q, j) => (i === j ? m : Math.min(m, Math.hypot(q[0] - marks[i][0], q[1] - marks[i][1]))), Infinity);
    const reach = marks.map((_, i) => Math.max(R * 0.15, Math.min(R * 0.7, near(i) * 0.9))), edge = marks.map((m) => Math.min(depth(m[0], m[1]), R * 0.35));
    const bump = (i, x, y, d) => Math.exp(-(((x - marks[i][0]) ** 2 + (y - marks[i][1]) ** 2) / reach[i] ** 2) * 1.6) * smooth(d / edge[i]);
    const size = solve(marks.map((m) => marks.map((_, i) => bump(i, m[0], m[1], depth(m[0], m[1])))), marks.map((m) => m[2] - base(depth(m[0], m[1]))));
    s.height = (x, y) => { const d = depth(x, y); if (d <= 0) return null; let v = base(d); for (let i = 0; i < marks.length; i++) v += size[i] * bump(i, x, y, d); return v; };
  }
  return s;
}
/** Gaussian elimination for the few height points of a hill. */
function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    if (Math.abs(M[c][c]) < 1e-9) { M[c][c] = 1; M[c][n] = 0; for (let k = c + 1; k < n; k++) M[c][k] = 0; }
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}

function river(o) {
  const line = o.smooth ? curveThrough(o.points, false) : o.points, n = line.length, bank = Math.max(0, o.bank || 0), wide = Math.max(...line.map((p) => p[2])) / 2;
  const sides = [[], []];
  line.forEach((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
    sides[0].push([p[0] + (nx * p[2]) / 2, p[1] + (ny * p[2]) / 2]);
    sides[1].push([p[0] - (nx * p[2]) / 2, p[1] - (ny * p[2]) / 2]);
  });
  const near = { half: 0, level: 0 };
  const depth = (x, y) => {
    let best = Infinity;
    for (let i = 1; i < n; i++) {
      const a = line[i - 1], b = line[i], dx = b[0] - a[0], dy = b[1] - a[1], px = x - a[0], py = y - a[1], l = dx * dx + dy * dy, t = l ? clamp01((px * dx + py * dy) / l) : 0, d = Math.hypot(px - t * dx, py - t * dy), half = (a[2] + (b[2] - a[2]) * t) / 2;
      if (d - half < best) { best = d - half; near.half = half; near.level = a[3] + (b[3] - a[3]) * t; }
    }
    return -best;
  };
  return { line, sides, outline: [...sides[0], ...sides[1].toReversed()], depth, bank, radius: wide, middle: line[n >> 1], box: boxAround(line, wide + bank), level: () => near.level, half: () => near.half };
}
/** Points of a river whose level is higher than the one before. */
export const risingPoints = (o) => (o.kind === 'river' ? o.points.flatMap((p, i) => (i && p[3] > o.points[i - 1][3] + 1e-6 ? [i] : [])) : []);

/** End plates of the module(s) in a plan: terrain has to meet them at their own height. */
export function platesOf(doc) {
  if (doc.plates) return doc.plates;
  return (doc.module?.interfaces || []).map((f) => ({ at: f.at, heading: f.heading, width: f.width, inset: f.faceInset || 0, z: f.z || 0, level: f.slot ? 12.7 : 0 }));
}
export const groupOf = (o) => o.of ?? '';

/**
 * Natural terrain of one group (the plan itself, or one module of a set-up), without track.
 * at(x, y) → height above the table; details are left in `info` to save objects.
 */
export function groundField(objects, plates = []) {
  const hills = objects.filter((o) => o.kind === 'hill').map((o) => ({ o, s: shapeOf(o) })), waters = objects.filter((o) => o.kind !== 'hill').map((o) => ({ o, s: shapeOf(o) }));
  const info = { hill: null, under: null, edge: 0, water: null, level: 0, wet: 0, bank: 1, dry: 0 };
  const ends = plates.map((p) => ({ ...p, pose: { x: p.at[0], y: p.at[1], h: p.heading } }));
  const at = (x, y) => {
    let up = 0, down = 0, top = -Infinity;
    info.hill = info.under = info.water = null; info.edge = info.wet = 0; info.bank = 1;
    for (const { o, s } of hills) {
      if (!within(s.box, x, y)) continue;
      const v = s.height(x, y);
      if (v === null) continue;
      if (v > up) up = v;
      if (v < down) down = v;
      if (Math.abs(v) >= top) { top = Math.abs(v); info.under = info.hill; info.hill = o; info.edge = s.depth(x, y); }
    }
    let h = up + down, bed = Infinity;
    for (const { o, s } of waters) {
      if (!within(s.box, x, y)) continue;
      const d = s.depth(x, y), level = s.level();
      if (d >= 0) {
        // A lake drops to its full depth over the width of its bank, a river over a third of its width.
        const over = Math.max(0.5, o.kind === 'river' ? s.half() * 0.65 : Math.min(s.bank || 1, s.radius * 0.9)), b = level - o.depth * smooth(d / over);
        if (b < bed) { bed = b; info.water = o; info.level = level; info.wet = level - b; }
      } else if (-d < s.bank) { const k = smooth(-d / s.bank); h = level + (h - level) * k; info.bank = Math.min(info.bank, k); }
    }
    let dry = info.water ? info.level : h;
    if (info.water) h = bed;
    for (const e of ends) {
      const [f, l] = toLocal(e.pose, x, y), d = -f - e.inset;
      if (d > e.level + EASE || d < -20 || Math.abs(l) > e.width) continue;
      const k = smooth((d - e.level) / EASE);
      h = e.z + (h - e.z) * k; dry = e.z + (dry - e.z) * k;
    }
    info.dry = dry;
    return h;
  };
  /** Distance from the nearest hill or bank, 0 on it. */
  const away = (x, y) => {
    let best = Infinity;
    for (const { s } of hills) best = Math.min(best, gap(s, x, y, best));
    for (const { s } of waters) best = Math.min(best, gap(s, x, y, best) - s.bank);
    return Math.max(0, best);
  };
  const box = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity };
  for (const { s } of [...hills, ...waters]) { box.x1 = Math.min(box.x1, s.box.x1); box.y1 = Math.min(box.y1, s.box.y1); box.x2 = Math.max(box.x2, s.box.x2); box.y2 = Math.max(box.y2, s.box.y2); }
  return { at, info, away, box, hills, waters };
}
const gap = (s, x, y, limit) => (s.box.x1 - x > limit || x - s.box.x2 > limit || s.box.y1 - y > limit || y - s.box.y2 > limit ? limit : -s.depth(x, y));

const memo = new WeakMap();
/** Natural fields by group. Kept as long as the objects themselves stay the same. */
export function fieldsOf(doc) {
  let r = memo.get(doc);
  if (r) return r;
  r = new Map();
  const groups = new Map();
  for (const o of doc.terrain || []) if (isVisible(doc, o)) { const g = groupOf(o); (groups.get(g) || groups.set(g, []).get(g)).push(o); }
  const plates = platesOf(doc);
  for (const [g, list] of groups) r.set(g, groundField(list, plates.filter((p) => groupOf(p) === g)));
  memo.set(doc, r);
  return r;
}
/** The table under a point: the highest one that is not above `below`. */
export function tableAt(doc, x, y, below = Infinity) {
  let best = null;
  for (const t of doc.tableTops) if (isVisible(doc, t) && (t.z || 0) <= below && (!best || (t.z || 0) > (best.z || 0)) && pointInPolygon(outlinePoints(t), x, y)) best = t;
  return best;
}
/** Natural ground height at a point as {z, field, table}, or null where there is no terrain. */
export function groundAt(doc, x, y, below) {
  const fields = fieldsOf(doc);
  if (!fields.size) return null;
  const table = tableAt(doc, x, y, below), f = fields.get(table ? groupOf(table) : '');
  if (!f || (!table && doc.tableTops.length)) return null;
  return { z: (table?.z || 0) + f.at(x, y), field: f, table };
}

/** Samples along a route: pose, height and distance from its start. */
function along(H, p, part, g, r, step) {
  const high = heightAlong(H, p.id, part, g, r), n = Math.max(2, Math.ceil(r.len / step));
  return Array.from({ length: n + 1 }, (_, i) => { const s = (r.len * i) / n, q = poseOnChain(r.segs, s); return { x: q.x, y: q.y, h: q.h, s, z: high(q, s) }; });
}
export const tunnelHeight = (doc) => Math.max(4, doc.settings.minClearance || 0);

/**
 * The ground as it has to be built: cut away and filled up along the track. Bridges only
 * cut, tunnels do neither. {height(group, base, x, y), portals, info(group)}.
 */
export function earthworks(doc, { step = 6 } = {}) {
  const fields = fieldsOf(doc), H = heightsOf(doc), m = doc.settings.sideSlope || SIDE_SLOPE, high = tunnelHeight(doc), groups = new Map(), portals = [];
  let steepest = high * 2;
  const segs = [];
  if (fields.size) for (const p of doc.pieces) {
    if (!isVisible(doc, p)) continue;
    const part = partOf(doc, p), g = geomOf(doc, p), hw = (part.roadbedWidth || part.gauge * 2) / 2 + step * 1.1;
    for (const r of g.routes) {
      const q = along(H, p, part, g, r, Math.min(step, 8));
      for (const a of q) {
        const n = groundAt(doc, a.x, a.y, p.style === 'hidden' ? Infinity : a.z + 1);
        a.group = n ? (n.table ? groupOf(n.table) : '') : null;
        a.natural = n?.z ?? -Infinity;
        a.away = n ? n.field.away(a.x, a.y) : Infinity;
        a.covered = p.style === 'hidden' && a.natural >= a.z + high * 0.9;
        a.portal = Infinity;
        if (n && a.away === 0) steepest = Math.max(steepest, Math.abs(a.natural - a.z));
      }
      if (p.style === 'hidden') {
        for (let i = 1; i < q.length; i++) if (q[i].covered !== q[i - 1].covered) mouth(q, i);
        for (const [a, end] of [[q[0], r.from], [q.at(-1), r.to]]) if (a.covered && !goesOn(doc, p, end, high)) mouthAt(q, a, a === q[0] ? 1 : -1, hw);
      }
      for (let i = 1; i < q.length; i++) if (q[i].group !== null && q[i - 1].group !== null) segs.push({ a: q[i - 1], b: q[i], hw, piece: p.id, group: q[i].group, bridge: p.style === 'bridge', cover: q[i].covered && q[i - 1].covered });
      function mouth(list, i) { const out = list[i].covered ? list[i - 1] : list[i], a = list[i].covered ? list[i] : list[i - 1]; mouthAt(list, a, list[i].covered ? 1 : -1, hw, out); }
    }
  }
  /** dir: 1 when the tunnel goes on towards the end of the route. */
  function mouthAt(q, a, dir, hw) {
    for (const b of q) { const d = (a.s - b.s) * dir; if (Math.abs(d) < Math.abs(b.portal)) b.portal = d; }
    portals.push({ x: a.x, y: a.y, h: dir > 0 ? (a.h + 180) % 360 : a.h, z: a.z, half: hw - step * 1.1, high, group: a.group });
  }
  // Portals also shape the ground beside the pieces next to them.
  for (const p of portals) for (const s of segs) for (const e of [s.a, s.b]) {
    if (e.portal !== Infinity || Math.abs(e.x - p.x) > high * m * 2 || Math.abs(e.y - p.y) > high * m * 2 || Math.abs(e.z - p.z) > 3) continue;
    const [f] = toLocal(p, e.x, e.y);
    if (f > -1) e.portal = Math.max(0, f);
  }
  const reach = Math.min(400, steepest * m + 40), hash = new Map(), key = (i, j) => i * 73856 + j;
  for (const s of segs) for (let i = Math.floor((Math.min(s.a.x, s.b.x) - s.hw - reach) / reach); i <= Math.floor((Math.max(s.a.x, s.b.x) + s.hw + reach) / reach); i++) for (let j = Math.floor((Math.min(s.a.y, s.b.y) - s.hw - reach) / reach); j <= Math.floor((Math.max(s.a.y, s.b.y) + s.hw + reach) / reach); j++) { const k = key(i, j); (hash.get(k) || hash.set(k, []).get(k)).push(s); }

  const found = new Map();
  const height = (group, base, x, y) => {
    const f = fields.get(group);
    if (!f) return base;
    const natural = base + f.at(x, y);
    let T = natural;
    const near = hash.get(key(Math.floor(x / reach), Math.floor(y / reach)));
    if (!near) return T;
    found.clear();
    for (const s of near) {
      if (s.group !== group) continue;
      const dx = s.b.x - s.a.x, dy = s.b.y - s.a.y, px = x - s.a.x, py = y - s.a.y, l = dx * dx + dy * dy, t = l ? clamp01((px * dx + py * dy) / l) : 0, ex = px - t * dx, ey = py - t * dy, d = ex * ex + ey * ey, was = found.get(s.piece);
      if (!was || d < was.d) found.set(s.piece, { d, s, t });
    }
    const on = f.info.hill !== null || f.info.water !== null || f.info.bank < 1, list = [];
    for (const n of found.values()) { const { s, t } = n; n.z = s.a.z + (s.b.z - s.a.z) * t; n.side = Math.max(0, Math.sqrt(n.d) - s.hw); list.push(n); }
    // The nearest track is served last, and the lower one where two cross.
    list.sort((a, b) => b.side - a.side || b.z - a.z);
    const last = list.at(-1);
    for (const n of list) {
      const { s, t, z, side } = n, p = Math.abs(s.a.portal) < Infinity && Math.abs(s.b.portal) < Infinity ? s.a.portal + (s.b.portal - s.a.portal) * t : Infinity;
      if (s.cover) { if (n === last && p !== Infinity) T = Math.min(T, z + high + (side + Math.abs(p)) / m); continue; }
      if (last.s.cover && last !== n && last.side < n.side) continue;
      let hi = z + side / m;
      if (p < high * m && p >= 0) hi += high * (1 - p / (high * m)) * smooth((side - 0.1 * s.hw) / (0.5 * s.hw));
      if (on && T > hi) T = Math.max(hi, Math.min(T, z));
      if (s.bridge) continue;
      const lo = z - side / m - (s.a.away + (s.b.away - s.a.away) * t) / m;
      if (T < lo) T = lo;
    }
    return T;
  };
  return { height, portals, fields, step, info: (g) => fields.get(g).info };
}
/** Whether the tunnel continues in the next piece. */
function goesOn(doc, p, end, high) {
  const o = doc.joints.find((j) => (j.a[0] === p.id && j.a[1] === end) || (j.b[0] === p.id && j.b[1] === end));
  if (!o) return false;
  const q = doc.pieces.find((x) => x.id === (o.a[0] === p.id && o.a[1] === end ? o.b[0] : o.a[0]));
  if (q?.style !== 'hidden') return false;
  const e = geomOf(doc, p).ends[end], n = groundAt(doc, e.x, e.y);
  return !!n && n.z >= heightsOf(doc).z(p.id, end) + high * 0.9;
}

/** Problems between terrain, tables and track; `fix` names a style that solves one. */
export function terrainWarnings(doc, { len, name }) {
  const fields = fieldsOf(doc), out = [];
  if (!fields.size) return out;
  const H = heightsOf(doc), clear = doc.settings.minClearance, under = new Map(), wet = new Map();
  for (const p of doc.pieces) {
    if (!isVisible(doc, p) || p.style === 'hidden') continue;
    const g = geomOf(doc, p);
    if (![...fields.values()].some((f) => f.box.x1 < g.box.x2 && f.box.x2 > g.box.x1 && f.box.y1 < g.box.y2 && f.box.y2 > g.box.y1)) continue;
    for (const r of g.routes) for (const q of along(H, p, partOf(doc, p), g, r, 8)) {
      const n = groundAt(doc, q.x, q.y, q.z + 1);
      if (!n) continue;
      const over = n.z - q.z, w = n.field.info.water;
      if (w) { if (p.style !== 'bridge' && !wet.has(p.id)) wet.set(p.id, { p, x: q.x, y: q.y }); }
      else if (p.style !== 'bridge' && over > clear + 1e-6 && over > (under.get(p.id)?.over || 0)) under.set(p.id, { p, over, x: q.x, y: q.y });
    }
  }
  const groups = (map) => {
    const left = new Set(map.keys()), all = [];
    while (left.size) {
      const todo = [left.values().next().value], ids = [];
      left.delete(todo[0]);
      while (todo.length) { const id = todo.pop(); ids.push(id); for (const j of doc.joints) { const o = j.a[0] === id ? j.b[0] : j.b[0] === id ? j.a[0] : null; if (o && left.delete(o)) todo.push(o); } }
      all.push(ids);
    }
    return all;
  };
  const who = (ids) => (ids.length === 1 ? name(doc.pieces.find((p) => p.id === ids[0])) : `${ids.length} connected pieces`);
  for (const ids of groups(under)) { const m = ids.map((id) => under.get(id)).reduce((a, b) => (b.over > a.over ? b : a)); out.push({ type: 'tunnel', level: 'warning', text: `${who(ids)}: the ground is up to ${len(m.over)} above the track`, pieces: ids, x: m.x, y: m.y, fix: { label: 'Make tunnel', style: 'hidden' } }); }
  for (const ids of groups(wet)) { const m = wet.get(ids[0]); out.push({ type: 'water', level: 'warning', text: `${who(ids)}: the track crosses water without a bridge`, pieces: ids, x: m.x, y: m.y, fix: { label: 'Make bridge', style: 'bridge' } }); }
  for (const o of doc.terrain) {
    if (!isVisible(doc, o)) continue;
    const s = shapeOf(o), what = nameOf(o), up = risingPoints(o)[0];
    if (up) out.push({ type: 'river', level: 'warning', text: `${what}: the water would run uphill to point ${up + 1}, from ${len(o.points[up - 1][3])} to ${len(o.points[up][3])}`, pieces: [], objects: [o.id], x: o.points[up][0], y: o.points[up][1] });
    const spots = o.kind === 'river' ? s.line.filter((_, i) => i % 4 === 0) : [s.middle, ...(o.marks || [])];
    let worst = null;
    for (const [x, y] of spots) {
      const n = groundAt(doc, x, y);
      if (!n || (n.table && groupOf(n.table) !== groupOf(o))) continue;
      const thick = n.table?.thickness ?? TABLE_THICKNESS, low = (n.table?.z || 0) - n.z;
      if (low > thick + 1e-6 && (!worst || low - thick > worst.low - worst.thick)) worst = { low, thick, x, y };
    }
    if (worst) out.push({ type: 'depth', level: 'warning', text: `${what}: ${len(worst.low)} below the surface, but the table top is only ${len(worst.thick)} thick`, pieces: [], objects: [o.id], x: worst.x, y: worst.y });
  }
  return out;
}
export const nameOf = (o) => o.name || { hill: o.z < 0 ? 'Valley' : o.z ? 'Hill' : 'Ground', lake: 'Lake', river: 'River' }[o.kind];

// ---- contour lines ---------------------------------------------------------

/** A round interval in the shown unit that gives at most ten lines up to the greatest height. */
export function contourStep(unit, most) {
  const list = unit === 'mm' || unit === 'cm' ? [2, 5, 10, 20, 50, 100, 200, 500] : [0.125, 0.25, 0.5, 1, 2, 5, 10, 20].map((v) => v * 25.4);
  return list.find((v) => most / v <= 10) || list.at(-1);
}
/**
 * Contours of f on a grid: [{level, points, closed}], with the higher ground on the right of
 * the direction of travel as seen on the screen. Every point is refined to the true height.
 */
export function contours(f, box, step, levels) {
  const nx = Math.max(2, Math.ceil((box.x2 - box.x1) / step)) + 2, ny = Math.max(2, Math.ceil((box.y2 - box.y1) / step)) + 2, x0 = box.x1 - step, y0 = box.y1 - step, v = new Float64Array((nx + 1) * (ny + 1)), W = nx + 1, X = (i) => x0 + i * step, Y = (j) => y0 + j * step;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v[j * W + i] = f(X(i), Y(j));
  const out = [];
  for (const level of levels) {
    const next = new Map(), pts = new Map();
    const cross = (i, j, down) => {
      const k = (j * W + i) * 2 + down;
      if (!pts.has(k)) {
        let a = [X(i), Y(j)], b = down ? [X(i), Y(j + 1)] : [X(i + 1), Y(j)], va = v[j * W + i] - level, vb = v[down ? (j + 1) * W + i : j * W + i + 1] - level, p = a;
        for (let n = 0; n < 12; n++) {
          // False position with a halving step in between, which also handles cliffs.
          const t = n % 3 === 2 ? 0.5 : va / (va - vb);
          p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
          const c = f(...p) - level;
          if (Math.abs(c) < 1e-3) break;
          if (c > 0 === va > 0) { a = p; va = c; } else { b = p; vb = c; }
        }
        pts.set(k, p);
      }
      return k;
    };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const c = [v[j * W + i], v[j * W + i + 1], v[(j + 1) * W + i + 1], v[(j + 1) * W + i]].map((q) => q >= level), code = c[0] + 2 * c[1] + 4 * c[2] + 8 * c[3];
      if (code === 0 || code === 15) continue;
      const side = [() => cross(i, j, 0), () => cross(i + 1, j, 1), () => cross(i, j + 1, 0), () => cross(i, j, 1)];
      // Walk round the cell: where the ground drops below the level a line starts, where it rises again one ends.
      const leave = [], enter = [];
      for (let q = 0; q < 4; q++) if (c[q] !== c[(q + 1) % 4]) (c[q] ? leave : enter).push(q);
      const mid = leave.length > 1 && (v[j * W + i] + v[j * W + i + 1] + v[(j + 1) * W + i] + v[(j + 1) * W + i + 1]) / 4 >= level;
      leave.forEach((q) => { const e = leave.length === 1 ? enter[0] : mid ? enter.find((r) => r === (q + 1) % 4) : enter.find((r) => r === (q + 3) % 4); next.set(side[q](), side[e]()); });
    }
    while (next.size) {
      const start = next.keys().next().value, chain = [pts.get(start)];
      let k = next.get(start);
      next.delete(start);
      while (k !== undefined && k !== start) { chain.push(pts.get(k)); const n = next.get(k); next.delete(k); k = n; }
      if (chain.length > 2) out.push({ level, points: chain, closed: k === start });
    }
  }
  return out;
}

let kept = [];
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
/**
 * What the flat drawings show of the terrain in a plan: [{clip, grounds, lines, waters}],
 * one entry per group. Independent of the track, so moving track costs nothing.
 */
export function terrainArt(doc, unit = 'mm') {
  const list = (doc.terrain || []).filter((o) => isVisible(doc, o));
  if (!list.length) return [];
  const key = [unit, doc.settings.workArea.join(), ...list, ...doc.tableTops, ...(doc.plates || doc.module?.interfaces || [])], hit = kept.find((k) => same(k.key, key));
  if (hit) return hit.art;
  const art = [];
  for (const [group, f] of fieldsOf(doc)) {
    const tables = doc.tableTops.filter((t) => isVisible(doc, t) && groupOf(t) === group).map(outlinePoints), [w, h] = doc.settings.workArea;
    if (!tables.length && doc.tableTops.length) continue;
    const dry = (x, y) => { f.at(x, y); return f.info.dry; }, size = Math.max(f.box.x2 - f.box.x1, f.box.y2 - f.box.y1), step = Math.max(2, Math.min(12, size / 130));
    let hi = 0, lo = 0;
    for (const { o } of f.hills) { hi = Math.max(hi, o.z, ...(o.marks || []).map((m) => m[2])); lo = Math.min(lo, o.z, ...(o.marks || []).map((m) => m[2])); }
    const gapZ = contourStep(unit, Math.max(hi, -lo)), levels = [];
    for (let k = Math.ceil(lo / gapZ + 1e-6); k < hi / gapZ - 1e-6; k++) if (k) levels.push(k * gapZ);
    const lines = f.hills.length && levels.length ? contours(dry, joined(f.hills), step, levels) : [];
    art.push({ group, step: gapZ, clip: tables.length ? tables.map(oriented) : [[[0, 0], [w, 0], [w, h], [0, h]]], grounds: [...f.hills].sort((a, b) => Math.abs(a.o.z) - Math.abs(b.o.z)).map(({ o, s }) => ({ o, outline: oriented(s.outline) })), lines: lines.filter((l) => l.closed), waters: f.waters.map(({ o, s }) => ({ o, outline: oriented(s.outline), line: s.line })) });
  }
  kept = [{ key, art }, ...kept].slice(0, 60);
  return art;
}
const joined = (list) => list.reduce((b, { s }) => ({ x1: Math.min(b.x1, s.box.x1), y1: Math.min(b.y1, s.box.y1), x2: Math.max(b.x2, s.box.x2), y2: Math.max(b.y2, s.box.y2) }), { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity });
function oriented(p) { let a = 0; p.forEach(([x, y], i) => { const q = p[(i + 1) % p.length]; a += x * q[1] - q[0] * y; }); return a < 0 ? p.toReversed() : p; }

/** Every mouth of a tunnel, for the plan. */
export const portalsOf = (doc) => (doc.pieces.some((p) => p.style === 'hidden') && fieldsOf(doc).size ? earthworks(doc).portals : []);

// ---- editing ---------------------------------------------------------------

/** Outline, handles and hit tests of an object. */
export const terrainOutline = (o) => shapeOf(o).outline;
export const terrainBox = (o) => boxAround(shapeOf(o).outline, 0);
export function terrainEdge(o, x, y) {
  const p = terrainOutline(o);
  let best = Infinity;
  p.forEach((a, i) => { const b = p[(i + 1) % p.length]; best = Math.min(best, nearestOnSegment(a[0], a[1], b[0], b[1], x, y).d); });
  return best;
}
export const terrainArea = (o) => polygonArea(terrainOutline(o));
/** Offsets of a pose, for drawings of portals. */
export const portalLine = (p) => [1, -1].map((s) => { const q = compose(p, { f: 0, l: s * p.half * 1.5, turn: 0 }), e = compose(p, { f: p.half * 0.7, l: s * p.half * 2, turn: 0 }); return [[q.x, q.y], [e.x, e.y]]; });
