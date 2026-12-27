// Ends that nearly meet. Some makers do not publish the size of a turnout or crossing, so a loop
// through such a piece may miss by more than the plan allows without being wrong. These ends are
// offered for joining, never joined silently.
import { joinableEnds, compatible, links, endKey, partOf, pieceOf } from './doc.js';
import { dist, wrap180 } from './geom.js';

const cache = new WeakMap();
/** Pieces on the shortest way from one piece to another along joints, or null. */
function way(doc, from, to) {
  const next = new Map(), prev = new Map([[from, null]]), queue = [from];
  for (const [k, o] of links(doc)) { const id = k.slice(0, k.lastIndexOf('|')); (next.get(id) || next.set(id, []).get(id)).push(o.id); }
  for (const id of queue) {
    if (id === to) { const out = []; for (let k = to; k !== null; k = prev.get(k)) out.push(k); return out; }
    for (const n of next.get(id) || []) if (!prev.has(n)) { prev.set(n, id); queue.push(n); }
  }
  return null;
}
/** [{a, b, distance, angle, part}]: open ends of one loop, and the uncertain part that explains the gap. */
export function nearMisses(doc) {
  const loose = doc.setup ? [] : Object.values(doc.partDefs).filter((p) => p.uncertain);
  if (!loose.length) return [];
  const hit = cache.get(doc.pieces);
  if (hit && hit.joints === doc.joints && hit.tol === doc.settings.fitTolerance) return hit.list;
  const tol = doc.settings.fitTolerance, reach = Math.max(...loose.map((p) => p.uncertain)), open = joinableEnds(doc).sort((p, q) => p.x - q.x), list = [];
  for (let i = 0; i < open.length; i++) for (let j = i + 1; j < open.length && open[j].x - open[i].x <= reach; j++) {
    const a = open[i], b = open[j], distance = dist(a.x, a.y, b.x, b.y), angle = Math.abs(wrap180(a.h + 180 - b.h));
    if (a.id === b.id || distance <= tol.distance || distance > reach || angle > Math.max(1, tol.angle) || !compatible(doc, a.id, b.id, a.end, b.end)) continue;
    const parts = (way(doc, a.id, b.id) || []).map((id) => partOf(doc, pieceOf(doc, id))).filter((p) => p.uncertain >= distance);
    if (parts.length) list.push({ a: [a.id, a.end], b: [b.id, b.end], distance, angle, part: parts.sort((p, q) => q.uncertain - p.uncertain)[0], x: a.x, y: a.y });
  }
  cache.set(doc.pieces, { joints: doc.joints, tol, list });
  return list;
}
export const nearKey = (n) => [endKey(...n.a), endKey(...n.b)].sort().join(' ');
