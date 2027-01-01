// Heights at joints and open ends. Fixed points are entered; all others follow from
// minimising sum(dz^2 / length), which is a resistor network: a uniform grade between two
// fixed points, a length-weighted mean at a turnout, and level branches.
import { links, geomOf, partOf, endKey, usableEnds, pieceOf, asPath, onlyExit } from './doc.js';
import { nearestOnChain, poseOnChain } from './path.js';

const LEVELLED = new Set(['turnout', 'wye', 'threeway', 'curvedTurnout', 'crossing', 'doubleSlip', 'singleSlip', 'doubleCrossover', 'turntable']);
const cache = new WeakMap();

/** {z(id, end), fixed(id, end)} for a document. */
export function heightsOf(doc) {
  const hit = cache.get(doc.pieces), level = doc.settings.levelTurnouts;
  if (hit && hit.joints === doc.joints && hit.heights === doc.heights && hit.level === level) return hit.result;
  const result = solve(doc);
  cache.set(doc.pieces, { joints: doc.joints, heights: doc.heights, level, result });
  return result;
}

function solve(doc) {
  const L = links(doc), fixedAt = new Map();
  for (const h of doc.heights) {
    fixedAt.set(endKey(...h.end), h);
    const o = L.get(endKey(...h.end));
    if (o) fixedAt.set(endKey(o.id, o.end), h);
  }
  const fixed = (id, end) => fixedAt.get(endKey(id, end)) || null;
  if (!doc.heights.length) return { z: () => 0, fixed };

  const node = new Map(), known = [];
  let count = 0;
  for (const p of doc.pieces) {
    for (const e of Object.keys(partOf(doc, p).ends)) {
      const k = endKey(p.id, e), o = L.get(k);
      const n = (o && node.get(endKey(o.id, o.end))) ?? count++;
      node.set(k, n);
      const h = fixedAt.get(k);
      if (h) known[n] = h.z;
    }
  }
  const root = Array.from({ length: count }, (_, i) => i);
  const find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  if (doc.settings.levelTurnouts) {
    for (const p of doc.pieces) {
      if (!LEVELLED.has(partOf(doc, p).kind)) continue;
      const ns = Object.keys(partOf(doc, p).ends).map((e) => node.get(endKey(p.id, e)));
      for (const n of ns) {
        const a = find(ns[0]), b = find(n);
        if (a === b) continue;
        if (known[a] === undefined) known[a] = known[b];
        root[b] = a;
      }
    }
  }
  const wire = Array.from({ length: count }, () => new Map());
  const add = (a, b, w) => {
    if (a === b) return;
    wire[a].set(b, (wire[a].get(b) || 0) + w);
    wire[b].set(a, (wire[b].get(a) || 0) + w);
  };
  for (const p of doc.pieces) {
    for (const r of geomOf(doc, p).routes) {
      add(find(node.get(endKey(p.id, r.from))), find(node.get(endKey(p.id, r.to))), 1 / Math.max(r.len, 1e-6));
    }
  }
  // Eliminate free nodes, fewest neighbours first (star-mesh), then substitute back.
  const isFree = new Set(), gone = new Set(), order = [], buckets = [];
  for (let i = 0; i < count; i++) if (root[i] === i && known[i] === undefined) isFree.add(i);
  const push = (i) => (buckets[wire[i].size] ||= []).push(i);
  isFree.forEach(push);
  while (gone.size < isFree.size) {
    let d = 0;
    while (!buckets[d]?.length) d++;
    const i = buckets[d].pop();
    if (gone.has(i) || wire[i].size !== d) continue;
    gone.add(i);
    const near = [...wire[i]], sum = near.reduce((n, [, w]) => n + w, 0);
    order.push([i, near, sum]);
    for (const [a] of near) wire[a].delete(i);
    for (let a = 0; a < near.length; a++) {
      for (let b = a + 1; b < near.length; b++) add(near[a][0], near[b][0], (near[a][1] * near[b][1]) / sum);
    }
    for (const [a] of near) if (isFree.has(a) && !gone.has(a)) push(a);
  }
  const z = Array.from({ length: count }, (_, i) => known[i] ?? 0);
  for (let k = order.length - 1; k >= 0; k--) {
    const [i, near, sum] = order[k];
    z[i] = sum ? near.reduce((n, [a, w]) => n + w * z[a], 0) / sum : 0;
  }
  return { z: (id, end) => z[find(node.get(endKey(id, end)))] ?? 0, fixed };
}

/** Grade of a route in percent, positive uphill from r.from to r.to. */
export function gradeOf(doc, piece, route) {
  const H = heightsOf(doc);
  return route.len ? (100 * (H.z(piece.id, route.to) - H.z(piece.id, route.from))) / route.len : 0;
}
export function meanHeight(doc, piece) {
  if (!doc.heights.length) return 0;
  const H = heightsOf(doc), e = Object.keys(partOf(doc, piece).ends);
  return e.reduce((n, k) => n + H.z(piece.id, k), 0) / e.length;
}
export const maxGradeOf = (doc, piece) =>
  geomOf(doc, piece).routes.reduce((n, r) => Math.max(n, Math.abs(gradeOf(doc, piece, r))), 0);

const same = (doc, h, id, end) => {
  if (h.end[0] === id && h.end[1] === end) return true;
  const o = links(doc).get(endKey(id, end));
  return !!o && h.end[0] === o.id && h.end[1] === o.end;
};
/** Fix a height. Locked points are left alone unless `force`. */
export function setHeight(doc, id, end, z, { force = true, locked } = {}) {
  const old = doc.heights.find((h) => same(doc, h, id, end));
  // The height of a module end belongs to the module.
  if (old?.lane || (old?.locked && !force)) return doc;
  const next = { end: old ? old.end : [id, end], z, locked: locked ?? old?.locked ?? false };
  return { ...doc, heights: old ? doc.heights.map((h) => (h === old ? next : h)) : [...doc.heights, next] };
}
export const clearHeight = (doc, id, end, { force = true } = {}) => ({
  ...doc, heights: doc.heights.filter((h) => !same(doc, h, id, end) || h.lane || (h.locked && !force)),
});
export function setPiecesHeight(doc, ids, z) {
  let d = doc;
  for (const id of ids) for (const e of usableEnds(d, pieceOf(d, id))) d = setHeight(d, id, e, z, { force: false });
  return d;
}
export function shiftHeights(doc, ids, by) {
  const s = new Set(ids), L = links(doc);
  return {
    ...doc, heights: doc.heights.map((h) => {
      const o = L.get(endKey(...h.end));
      return !h.locked && (s.has(h.end[0]) || (o && s.has(o.id))) ? { ...h, z: h.z + by } : h;
    }),
  };
}
/** Plain track from (id, end) through piece `id`, up to the next open end, turnout or fixed point. */
export function slopeRun(doc, id, end) {
  const H = heightsOf(doc), L = links(doc), seen = new Set();
  let len = 0, cur = { id, end };
  for (;;) {
    const way = onlyExit(partOf(doc, pieceOf(doc, cur.id)), cur.end);
    if (!way || seen.has(cur.id)) break;
    seen.add(cur.id);
    len += geomOf(doc, pieceOf(doc, cur.id)).routes.find((r) => r.id === way.route.id).len;
    cur = { id: cur.id, end: way.to };
    const n = L.get(endKey(cur.id, cur.end));
    if (!n || H.fixed(cur.id, cur.end) || seen.has(n.id) || !onlyExit(partOf(doc, pieceOf(doc, n.id)), n.end)) break;
    cur = { id: n.id, end: n.end };
  }
  return { len, id: cur.id, end: cur.end, pieces: [...seen] };
}
export function createSlope(doc, id, end, { grade, height }) {
  const run = slopeRun(doc, id, end);
  if (!run.len) return { error: 'There is no plain track in that direction' };
  const z0 = heightsOf(doc).z(id, end), z1 = height ?? z0 + (run.len * grade) / 100;
  const d = setHeight(doc, id, end, z0);
  return { doc: setHeight(d, run.id, run.end, z1), run };
}
export function smoothSlope(doc, ids) {
  const path = asPath(doc, ids);
  if (!path || path.loop) return { error: 'Select one unbranched run of connected track' };
  const H = heightsOf(doc), a = path[0], b = path[path.length - 1];
  const z0 = H.z(a.id, a.from), z1 = H.z(b.id, b.to);
  let d = doc;
  for (const s of path.slice(0, -1)) d = clearHeight(d, s.id, s.to, { force: false });
  return { doc: setHeight(setHeight(d, a.id, a.from, z0), b.id, b.to, z1) };
}

const surfaces = new WeakMap();
const ease = (t) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
/**
 * The plane a turnout or crossing lies in: {at(x, y): height, off: {end: height above it}}.
 * Its routes share ground, so they must share heights too. Null for plain track.
 */
function surfaceOf(H, id, part, g) {
  let by = surfaces.get(H);
  if (!by) surfaces.set(H, by = new Map());
  if (by.has(id)) return by.get(id);
  by.set(id, null);
  if (g.routes.length < 2 || part.separate || part.kind === 'turntable') return null;
  const q = [...new Set(g.routes.flatMap((r) => [r.from, r.to]))].map((e) => ({ e, x: g.ends[e].x, y: g.ends[e].y, z: H.z(id, e) })), mean = (k) => q.reduce((n, p) => n + p[k], 0) / q.length;
  if (q.every((p) => Math.abs(p.z - q[0].z) < 1e-9)) return null;
  const mx = mean('x'), my = mean('y'), mz = mean('z'), sum = (f) => q.reduce((n, p) => n + f(p.x - mx, p.y - my, p.z - mz), 0);
  const xx = sum((x) => x * x), yy = sum((x, y) => y * y), xy = sum((x, y) => x * y), xz = sum((x, y, z) => x * z), yz = sum((x, y, z) => y * z), det = xx * yy - xy * xy;
  if (det < 1e-6 * (xx + yy) ** 2) return null;
  const gx = (xz * yy - yz * xy) / det, gy = (yz * xx - xz * xy) / det, at = (x, y) => mz + gx * (x - mx) + gy * (y - my);
  const out = { at, off: Object.fromEntries(q.map((p) => [p.e, p.z - at(p.x, p.y)])) };
  by.set(id, out);
  return out;
}
/** Height along a route: (pose, s) => mm, for the pose `s` mm from its start. Every end has exactly its own height. */
export function heightAlong(H, id, part, g, r) {
  const f = surfaceOf(H, id, part, g), za = H.z(id, r.from), zb = H.z(id, r.to);
  if (!f) return (q, s) => za + ((zb - za) * s) / (r.len || 1);
  const a = f.off[r.from], b = f.off[r.to], short = Math.min(...g.routes.map((o) => o.len)) * 0.4;
  return (q, s) => f.at(q.x, q.y) + a * (1 - ease(s / short)) + b * (1 - ease((r.len - s) / short));
}
/**
 * Ground beside a route of a turnout or crossing: (pose, s, x, y) => mm above the centre line there.
 * Each track lies level; the ground between two tracks passes from one height to the other. It depends
 * on the place only, so that the routes agree where they overlap, and fades out at the ends, where
 * the next piece is level. Null where nothing slopes across.
 */
export function riseBeside(H, id, part, g, r) {
  if (!surfaceOf(H, id, part, g)) return null;
  const lines = g.routes.map((o) => ({ o, z: heightAlong(H, id, part, g, o) })), own = lines.find((l) => l.o === r).z, short = Math.min(...g.routes.map((o) => o.len)) * 0.15;
  return (q, s, x, y) => {
    let sum = 0, w = 0;
    for (const { o, z } of lines) { const n = nearestOnChain(o.segs, x, y), k = 1 / (n.d * n.d + 1e-3); sum += k * z(poseOnChain(o.segs, n.s), n.s); w += k; }
    return (sum / w - own(q, s)) * ease(Math.min(s, r.len - s) / short);
  };
}
