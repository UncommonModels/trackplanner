// Electrical blocks. In the file they are `sections`; `block` holds the ID that detectors, decoders
// and control programs use, and `name` stays free text. Each route of a piece belongs to one block.
import * as D from './doc.js';
import { poseOnChain } from './path.js';

export const COLOURS = ['#cc8800', '#2f7ed8', '#3a9d4a', '#c2468c', '#8250c4', '#c4502e', '#1a9c9c', '#7a7a2a'];
export const MAX_ID = 24;
/** What stands on the plan: the ID, or the name of a block that has none. */
export const blockLabel = (s) => s.block || s.name || '?';
/** ID and name for lists. */
export const blockTitle = (s) => [...new Set([s.block, s.name].filter(Boolean))].join(' ') || 'Block without an ID';
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** The block that already uses an ID; upper and lower case count as the same. */
export const blockWith = (doc, id, except = null) => doc.sections.find((s) => s.id !== except && s.block && same(s.block, id)) || null;
/** B9 becomes B10, IB007 becomes IB008, Yard becomes Yard2. */
export function after(id) {
  const m = /^(.*?)(\d+)$/.exec(id);
  return m ? m[1] + String(BigInt(m[2]) + 1n).padStart(m[2].length, '0') : `${id}2`;
}
/** `n` free IDs that go on from `first`, or from the block added last. */
export function freeIds(doc, n = 1, first = '') {
  const last = doc.sections.findLast((s) => s.block)?.block, out = [];
  let id = first.trim() || (last ? after(last) : 'B1');
  while (out.length < n) { if (!blockWith(doc, id)) out.push(id); id = after(id); }
  return out;
}

const routeKey = (p, r) => `${p}|${r}`;
/**
 * Track that hangs together electrically, as far as insulated joints and open ends:
 * [{routes: [[piece, route]], len, blocks: Set}], from left to right.
 */
export function areasOf(doc) {
  const up = new Map(), root = (k) => { let q = k; while (up.get(q) !== q) q = up.get(q); while (up.get(k) !== q) { const n = up.get(k); up.set(k, q); k = n; } return q; }, at = new Map(), out = new Map();
  const tie = (a, b) => up.set(root(a), root(b));
  for (const p of doc.pieces) for (const r of D.partOf(doc, p).routes) {
    const k = routeKey(p.id, r.id);
    up.set(k, k);
    for (const e of [r.from, r.to]) { const q = D.endKey(p.id, e); if (at.has(q)) tie(k, at.get(q)); else at.set(q, k); }
  }
  for (const j of doc.joints) { const [a, b] = [j.a, j.b].map((e) => at.get(D.endKey(...e))); if (!j.isolated && a && b) tie(a, b); }
  for (const p of doc.pieces) for (const r of D.geomOf(doc, p).routes) {
    const k = root(routeKey(p.id, r.id)), a = out.get(k) || out.set(k, { routes: [], len: 0, blocks: new Set(), x: Infinity, y: 0 }).get(k), m = poseOnChain(r.segs, r.len / 2);
    a.routes.push([p.id, r.id]); a.len += r.len;
    if (p.sections?.[r.id]) a.blocks.add(p.sections[r.id]);
    if (m.x < a.x) { a.x = m.x; a.y = m.y; }
  }
  return [...out.values()].sort((a, b) => a.x - b.x || a.y - b.y);
}
/** Put routes [[piece, route]] into a block. */
export function assignRoutes(doc, sid, routes) {
  const by = new Map();
  for (const [p, r] of routes) (by.get(p) || by.set(p, []).get(p)).push(r);
  return D.updatePieces(doc, [...by.keys()], (p) => ({ sections: { ...p.sections, ...Object.fromEntries(by.get(p.id).map((r) => [r, sid])) } }));
}
/** One new block for every insulated area without one. {doc, made}. `plain`: the plan as ordinary track. */
export function blocksFromGaps(doc, first = '', plain = doc) {
  const free = areasOf(plain).filter((a) => !a.blocks.size), ids = freeIds(doc, free.length, first), made = free.map((a, i) => ({ id: D.uuid(), block: ids[i], name: '', purpose: '', color: COLOURS[(doc.sections.length + i) % COLOURS.length] }));
  let d = { ...doc, sections: [...doc.sections, ...made] };
  const routes = new Map(free.flatMap((a, i) => a.routes.map(([p, r]) => [routeKey(p, r), made[i].id])));
  d = D.updatePieces(d, [...new Set(free.flatMap((a) => a.routes.map(([p]) => p)))], (p) => ({ sections: { ...p.sections, ...Object.fromEntries(D.partOf(d, p).routes.filter((r) => routes.has(routeKey(p.id, r.id))).map((r) => [r.id, routes.get(routeKey(p.id, r.id))])) } }));
  return { doc: d, made };
}

const spotCache = new WeakMap();
/** Where each label goes: on the track nearest to the middle of its block. [{s, x, y, piece}] */
export function labelSpots(doc) {
  const hit = spotCache.get(doc.pieces);
  if (hit && hit.sections === doc.sections && hit.layers === doc.layers) return hit.list;
  const by = new Map(doc.sections.map((s) => [s.id, { s, n: 0, x: 0, y: 0, at: [] }])), list = [];
  for (const p of doc.pieces) {
    if (!p.sections || !D.isVisible(doc, p)) continue;
    for (const r of D.geomOf(doc, p).routes) { const q = by.get(p.sections[r.id]); if (!q) continue; const m = poseOnChain(r.segs, r.len / 2); q.n += r.len; q.x += m.x * r.len; q.y += m.y * r.len; q.at.push([m.x, m.y, p]); }
  }
  for (const q of by.values()) {
    if (!q.at.length) continue;
    const x = q.x / q.n, y = q.y / q.n, best = q.at.reduce((a, b) => (Math.hypot(b[0] - x, b[1] - y) < Math.hypot(a[0] - x, a[1] - y) - 1e-6 ? b : a));
    list.push({ s: q.s, x: best[0], y: best[1], piece: best[2] });
  }
  spotCache.set(doc.pieces, { sections: doc.sections, layers: doc.layers, list });
  return list;
}
/** Dark or white text, whichever reads better on a colour. */
export function inkOn(color) {
  const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(color.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }), l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return l > 0.179 ? '#1c2733' : '#ffffff';
}

/** Blocks with IDs that meet at joints without insulation: [{a, b, joints, pieces, x, y}]. */
export function openBorders(doc) {
  const of = new Map(doc.sections.filter((s) => s.block).map((s) => [s.id, s])), out = new Map();
  if (of.size < 2) return [];
  const blockAt = (p, e) => of.get(D.partOf(doc, p).routes.filter((r) => r.from === e || r.to === e).map((r) => p.sections?.[r.id]).find(Boolean));
  for (const j of doc.joints) {
    if (j.isolated) continue;
    const [p, q] = [j.a, j.b].map(([id]) => D.pieceOf(doc, id)), a = blockAt(p, j.a[1]), b = blockAt(q, j.b[1]);
    // In a set-up every module keeps its own blocks.
    if (!a || !b || a === b || p.of !== q.of) continue;
    const k = [a.id, b.id].sort().join(), [first, second] = doc.sections.indexOf(a) < doc.sections.indexOf(b) ? [a, b] : [b, a], r = out.get(k) || out.set(k, { a: first, b: second, joints: [], pieces: [], ...(({ x, y }) => ({ x, y }))(D.endPose(doc, ...j.a)) }).get(k);
    r.joints.push([j.a, j.b]); r.pieces.push(p, q);
  }
  return [...out.values()];
}
