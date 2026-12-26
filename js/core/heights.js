// Heights at joints and open ends. Fixed points are entered; all others follow from
// minimising sum(dz^2 / length), which is a resistor network: a uniform grade between two
// fixed points, a length-weighted mean at a turnout, and level branches.
import { links, geomOf, partOf, endKey, usableEnds, pieceOf, asPath, onlyExit } from './doc.js';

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
