// Reversing loops on two-rail track. Seen outward from an end of a piece, one rail lies on the
// left. Along a piece and across a joint left becomes right, so every step changes sides. Where
// a way round needs an odd number of changes the left rail meets the right one: a short circuit.
import * as D from './doc.js';

// Centre-stud track has the same polarity in both rails, whatever way a train comes.
const STUDS = new Set(['maerklin-c', 'x-maerklin-k', 'x-maerklin-m']);
// Turned by hand or by motor, and wired for it.
const TURNING = new Set(['turntable', 'transferTable']);
/** Track whose two running rails carry the two sides of the supply. */
export const isTwoRail = (part) => part.rails !== 3 && !STUDS.has(part.library) && part.scale !== 'Wood' && part.scale !== 'LEGO' && part.kind !== 'module' && part.kind !== 'lane';

const key = (e) => D.endKey(e[0], e[1]);
const cache = new WeakMap();
/**
 * {loops, sections}. loops need attention: [{half, bus, ids, len, joints: [[a, b], ...], x, y}] where
 * `ids` is the stretch to insulate, `joints` its two ends (empty when there is no room for one) and
 * `half` says that a gap exists at one end only. sections are insulated at both ends:
 * [{ids, len, x, y}]. doc.ties: lists of track ends that one wire feeds with the same polarity.
 */
export function reversing(doc) {
  let r = cache.get(doc);
  if (!r) cache.set(doc, (r = find(doc)));
  return r;
}
function find(doc) {
  const edges = [], live = new Set(), plain = new Set(), lenOf = new Map();
  for (const p of doc.pieces) {
    const part = D.partOf(doc, p);
    if (!isTwoRail(part) || TURNING.has(part.kind)) continue;
    const uses = new Map(), g = D.geomOf(doc, p);
    live.add(p.id);
    for (const r of g.routes) for (const e of [r.from, r.to]) uses.set(e, (uses.get(e) || 0) + 1);
    for (const r of g.routes) {
      const e = { u: D.endKey(p.id, r.from), v: D.endKey(p.id, r.to), odd: 1, piece: p.id, len: r.len, plain: uses.get(r.from) === 1 && uses.get(r.to) === 1 };
      edges.push(e);
      if (e.plain) plain.add(e.u).add(e.v);
      lenOf.set(e.u, r.len); lenOf.set(e.v, r.len);
    }
  }
  const gaps = [];
  for (const j of doc.joints) if (live.has(j.a[0]) && live.has(j.b[0])) (j.isolated ? gaps : edges).push({ u: key(j.a), v: key(j.b), odd: 1, joint: j });
  for (const t of doc.ties || []) { const list = t.filter((e) => live.has(e[0])).map(key); for (const v of list.slice(1)) edges.push({ u: list[0], v, odd: 0, tie: true }); for (const k of list) plain.delete(k); }

  // Fix one loop at a time, on paper, so that each is told once and all fixes together suffice.
  const loops = [], cut = new Set(), given = new Set();
  let map = colour(edges, cut, given);
  for (let n = 0; n < 24; n++) {
    const bad = map.bad || gaps.find((e) => !given.has(e) && map.at.get(e.u)?.group === map.at.get(e.v)?.group && map.at.get(e.u).side === map.at.get(e.v).side);
    if (!bad) break;
    const round = [bad, ...way(map.at, bad.u, bad.v)], s = stretch(round), at = s ? s.pieces[s.pieces.length >> 1] : round.find((e) => e.piece) || {};
    const pose = middle(doc, at.piece);
    loops.push({ half: round.some((e) => e.joint?.isolated), bus: round.some((e) => e.tie), ids: s ? [...new Set(s.pieces.map((e) => e.piece))] : [...new Set(round.map((e) => e.piece).filter(Boolean))], len: s ? s.len : 0, joints: s ? s.joints.map((e) => [e.joint.a, e.joint.b]) : [], ...pose });
    if (s) for (const e of s.joints) cut.add(e); else given.add(bad);
    map = colour(edges, cut, given);
    if (s) for (const e of s.joints) if (!e.joint.isolated && !gaps.includes(e)) gaps.push(e);
  }
  return { loops, sections: loops.length ? [] : sections(doc, map.at, gaps, plain, lenOf) };
}
/** Side of the rails at every end, group by group; `bad` is a connection that contradicts it. */
function colour(edges, cut, given) {
  const next = new Map(), at = new Map();
  let bad = null;
  const put = (k, e) => (next.get(k) || next.set(k, []).get(k)).push(e);
  for (const e of edges) if (!cut.has(e) && !given.has(e)) { put(e.u, e); put(e.v, e); }
  for (const k of next.keys()) {
    if (at.has(k)) continue;
    at.set(k, { side: 0, group: k, from: null, depth: 0 });
    const todo = [k];
    for (let i = 0; i < todo.length; i++) {
      const a = todo[i], me = at.get(a);
      for (const e of next.get(a)) {
        const b = e.u === a ? e.v : e.u, q = at.get(b);
        if (!q) { at.set(b, { side: me.side ^ e.odd, group: k, from: a, by: e, depth: me.depth + 1 }); todo.push(b); } else if (!bad && q.side !== (me.side ^ e.odd)) bad = e;
      }
    }
  }
  return { at, bad };
}
/** Connections on the way from v back to u, so that they close the ring that began with u-v. */
function way(at, u, v) {
  const a = [], b = [];
  let p = u, q = v;
  while (p !== q) {
    const x = at.get(p), y = at.get(q);
    if (x.depth >= y.depth) { a.push(x.by); p = x.from; } else { b.push(y.by); q = y.from; }
  }
  return [...b, ...a.reverse()];
}
/** The longest run of plain track on a ring that has a joint at either end. */
function stretch(ring) {
  const stop = ring.findIndex((e) => e.tie || (e.piece && !e.plain));
  if (stop < 0) return null;
  let best = null, run = [];
  const close = () => {
    const i = run.findIndex((e) => e.joint), k = run.findLastIndex((e) => e.joint);
    if (i >= 0 && k > i) { const pieces = run.slice(i, k).filter((e) => e.piece), len = pieces.reduce((n, e) => n + e.len, 0); if (!best || len > best.len) best = { pieces, len, joints: [run[i], run[k]] }; }
    run = [];
  };
  for (const e of [...ring.slice(stop + 1), ...ring.slice(0, stop + 1)]) if (e.tie || (e.piece && !e.plain)) close(); else run.push(e);
  return best;
}
function middle(doc, id) {
  if (!id) return { x: 0, y: 0 };
  const g = D.geomOf(doc, D.pieceOf(doc, id)), e = Object.values(g.ends);
  return { x: e.reduce((n, q) => n + q.x, 0) / e.length, y: e.reduce((n, q) => n + q.y, 0) / e.length };
}
/** Insulated stretches that have to change polarity while a train runs through. */
function sections(doc, at, gaps, plain, lenOf) {
  const flip = new Map(), next = new Map(), groups = new Map(), out = [], told = new Set();
  for (const [k, q] of at) (groups.get(q.group) || groups.set(q.group, []).get(q.group)).push(k);
  for (const e of gaps) { const [a, b] = [at.get(e.u), at.get(e.v)]; if (!a || !b || a.group === b.group) continue; for (const [p, q] of [[a, b], [b, a]]) (next.get(p.group) || next.set(p.group, []).get(p.group)).push({ to: q.group, odd: p.side ^ q.side ^ 1 }); }
  const len = (g) => groups.get(g).reduce((n, k) => n + (lenOf.get(k) || 0), 0) / 2, simple = (g) => groups.get(g).every((k) => plain.has(k));
  for (const g of next.keys()) {
    if (flip.has(g)) continue;
    flip.set(g, 0);
    const todo = [g];
    for (let i = 0; i < todo.length; i++) for (const { to, odd } of next.get(todo[i])) {
      if (!flip.has(to)) { flip.set(to, flip.get(todo[i]) ^ odd); todo.push(to); continue; }
      if (flip.get(to) === (flip.get(todo[i]) ^ odd)) continue;
      const pick = [todo[i], to].sort((a, b) => simple(b) - simple(a) || len(a) - len(b))[0];
      if (told.has(pick)) continue;
      told.add(pick);
      const ids = [...new Set(groups.get(pick).map((k) => k.slice(0, k.lastIndexOf('|'))))];
      out.push({ ids, len: len(pick), ...middle(doc, ids[ids.length >> 1]) });
    }
  }
  return out;
}

/** The warnings in words: [{level, text, ids, x, y, joints}]. len formats a length. */
export function reversingNotes(doc, len) {
  const { loops, sections: ok } = reversing(doc);
  return [
    ...loops.map((l) => ({
      level: 'warning', ids: l.ids, x: l.x, y: l.y, joints: l.joints,
      text: `Reversing loop${l.half ? ' that is insulated at one end only' : ''}: a train comes back turned round${l.bus ? ' on the other track of the same track bus' : ''}, so left and right rail meet and short out. ${l.joints.length ? `Insulate both rails at both ends of this ${len(l.len)} stretch` : 'There is no plain track here to insulate: add some between the turnouts, insulate both of its ends'} and feed it through an auto-reverser or a reversing switch.`,
    })),
    ...ok.map((s) => ({ level: 'advice', ids: s.ids, x: s.x, y: s.y, joints: [], text: `Reversing section of ${len(s.len)}, insulated at both ends: feed it through an auto-reverser or a reversing switch. Trains must be shorter than this stretch.` })),
  ];
}
