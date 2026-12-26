// Put a turnout into track that is already there, as when it is laid by hand.
import { cutPiece, canCut, poseAtEnd, geomOf, partOf, pieceOf, withPart, MIN_CUT } from './doc.js';
import { norm360, RAD } from './geom.js';
import { chainLength } from './path.js';
import { design, curvedFrog } from './turnouts.js';

const REFUSE = {
  turnout: 'This is a turnout already', wye: 'This is a turnout already', threeway: 'This is a turnout already', curvedTurnout: 'This is a turnout already',
  crossing: 'A turnout cannot go into a crossing', turntable: 'A turnout cannot go into a turntable', buffer: 'A turnout cannot go into a buffer stop', expansion: 'An adjustable piece cannot be cut',
};
/** Even stretch of the piece around distance s: {t, from, to, r, sg}. */
function stretch(segs, s) {
  let at = 0;
  const list = segs.map((g) => { const len = chainLength([g]), q = { t: g.t, from: at, to: at + len, r: g.r, sg: Math.sign(g.a || 0) }; at += len; return q; });
  const same = (a, b) => a.t === b.t && (a.t === 'line' || (a.t === 'arc' && Math.abs(a.r - b.r) < 1e-6 && a.sg === b.sg));
  let i = list.findIndex((q) => s <= q.to + 1e-9), j;
  if (i < 0) i = list.length - 1;
  for (j = i; j + 1 < list.length && same(list[j + 1], list[i]);) j++;
  while (i > 0 && same(list[i - 1], list[i])) i--;
  return { ...list[i], to: list[j].to };
}
/** The radius of the second curve that gives frog number n beside a curve of radius R. */
export function branchRadius(R, n, gauge, inside) {
  const of = (r) => (inside ? curvedFrog(r, R, gauge) : curvedFrog(R, r, gauge))?.n;
  let a = inside ? gauge / 2 + 1 : R * (1 + 1e-6), b = inside ? R * (1 - 1e-6) : 1e6;
  const flat = of(b), tight = of(a);
  if (inside ? tight > n : flat > n) return { least: inside ? tight : flat };
  for (let i = 0; i < 80; i++) { const m = inside ? (a + b) / 2 : Math.sqrt(a * b), v = of(m); if (v === undefined || (inside ? v < n : v > n)) a = m; else b = m; }
  return { radius: Math.round(((a + b) / 2) * 10) / 10 };
}

/**
 * Plan an insertion at distance s of a piece. side: 1 when the branch lies to the left of the
 * piece's own direction, dir: 1 when a train running that way meets the points first.
 * Returns {error} or {input, end, start, length}: end is where the through route leaves the turnout.
 */
export function planInsert(doc, id, s, { frogNumber = 6, side = 1, dir = 1, say = (v) => `${v.toFixed(2)} mm` } = {}) {
  const p = pieceOf(doc, id), part = partOf(doc, p);
  if (p.helix) return { error: 'A turnout cannot go into a helix' };
  if (p.glued) return { error: 'This track is glued in place' };
  if (!canCut(doc, p)) return { error: REFUSE[part.kind] || 'A turnout fits only into plain straights, curves and flex track' };
  const q = stretch(geomOf(doc, p).routes[0].segs, s), base = { scale: doc.settings.scale, gauge: part.gauge, frogNumber }, all = geomOf(doc, p).len;
  let input, end = 'B', length, frog;
  if (q.t === 'line') {
    input = { ...base, type: side * dir > 0 ? 'left' : 'right' };
    const r = design(input);
    if (!r.row) return { error: r.checks.find((c) => c.level === 'error').text };
    length = r.derived.length; frog = r.values.frontTail + r.values.lead;
  } else if (q.t === 'arc') {
    const inside = side === q.sg, G = design({ ...base, type: 'crossing' }).workingGauge, b = branchRadius(q.r, frogNumber, G, inside);
    if (!b.radius) return { error: inside ? `Inside this curve the frog is at least #${b.least.toFixed(1)}` : `Outside this curve the frog is at least #${b.least.toFixed(1)}: a branch would have to bend the other way` };
    input = { scale: base.scale, gauge: base.gauge, type: 'curved', side: dir * q.sg > 0 ? 'left' : 'right', innerRadius: inside ? b.radius : q.r, outerRadius: inside ? q.r : b.radius };
    const r = design(input);
    if (!r.row) return { error: r.checks.find((c) => c.level === 'error').text };
    end = inside ? 'B' : 'C';
    length = r.values[inside ? 'outerArc' : 'innerArc'] * RAD * q.r; frog = r.derived[inside ? 'frogAlongOuter' : 'frogAlongInner'] * RAD * q.r;
  } else return { error: 'The curve changes its radius here. A turnout needs a straight or an even curve' };
  if (q.to - q.from < length - 1e-6) return { error: `The turnout needs ${say(length)}; there are ${say(q.to - q.from)} of ${q.t === 'line' ? 'straight track' : 'even curve'} here` };
  // The click marks the frog; the turnout slides along where it would not fit.
  let start = Math.max(q.from, Math.min(q.to - length, dir > 0 ? s - frog : s - length + frog));
  // A sliver of host track cannot be cut, so the turnout moves up to the joint instead.
  if (start < MIN_CUT && q.from === 0) start = 0;
  if (all - start - length < MIN_CUT && q.to > all - 1e-6) start = all - length;
  const left = [start, all - start - length];
  if (left.some((v) => v > 1e-6 && v < MIN_CUT)) return { error: `Less than ${say(MIN_CUT)} of the track would be left over` };
  return { input, end, start: Math.max(0, start), length, dir };
}

/** Carry out a planned insertion with a part made from its input. {doc, id} or {error}. */
export function insertTurnout(doc, id, plan, part) {
  const { from, to } = partOf(doc, pieceOf(doc, id)).routes[0];
  let d = withPart(doc, part), mid = id;
  if (plan.start > 1e-6) { const c = cutPiece(d, id, plan.start); if (c.error) return c; d = c.doc; mid = c.ids[1]; }
  const len = geomOf(d, pieceOf(d, mid)).len;
  if (len - plan.length > 1e-6) { const c = cutPiece(d, mid, plan.length); if (c.error) return c; d = c.doc; }
  const host = pieceOf(d, mid), name = plan.dir > 0 ? { [from]: 'A', [to]: plan.end } : { [from]: plan.end, [to]: 'A' }, e = geomOf(d, host).ends[plan.dir > 0 ? from : to];
  const at = poseAtEnd(part, 'A', { x: e.x, y: e.y, h: norm360(e.h + 180) }), { shape, cut, cutOf, sections, ...keep } = host;
  const next = { ...keep, part: part.id, at: [at.x, at.y], heading: at.h };
  const sec = sections && Object.values(sections)[0];
  if (sec) next.sections = Object.fromEntries(part.routes.map((r) => [r.id, sec]));
  const ren = ([i, k]) => (i === mid ? [i, name[k]] : [i, k]);
  return {
    id: mid,
    doc: { ...d, pieces: d.pieces.map((p) => (p.id === mid ? next : p)), joints: d.joints.map((j) => (j.a[0] === mid || j.b[0] === mid ? { ...j, a: ren(j.a), b: ren(j.b) } : j)), heights: d.heights.map((h) => ({ ...h, end: ren(h.end) })) },
  };
}

/** Exchange a part for another shape everywhere: {doc, loose: joints that no longer fit, ids}. */
export function swapPart(doc, oldId, part) {
  const ids = new Set(doc.pieces.filter((p) => p.part === oldId).map((p) => p.id)), old = doc.partDefs[oldId], routes = new Set(part.routes.map((r) => r.id));
  let d = withPart(doc, part);
  d = { ...d, pieces: d.pieces.map((p) => {
    if (!ids.has(p.id)) return p;
    const q = { ...p, part: part.id };
    if (q.sections) q.sections = Object.fromEntries(Object.entries(q.sections).filter(([k]) => routes.has(k)));
    return q;
  }) };
  const has = ([i, e]) => !ids.has(i) || (Object.hasOwn(part.ends, e) && !part.dead?.includes(e));
  const moved = new Set(Object.keys(old.ends).filter((e) => !part.ends[e] || Math.hypot(part.ends[e][0] - old.ends[e][0], part.ends[e][1] - old.ends[e][1]) > 0.01 || Math.abs(part.ends[e][2] - old.ends[e][2]) > 0.01));
  const loose = doc.joints.filter((j) => [j.a, j.b].some(([i, e]) => ids.has(i) && moved.has(e))).length;
  const { [oldId]: gone, ...defs } = d.partDefs;
  return { ids: [...ids], loose, doc: { ...d, partDefs: part.id === oldId ? { ...defs, [oldId]: part } : defs, joints: d.joints.filter((j) => has(j.a) && has(j.b)), heights: d.heights.filter((h) => has(h.end)) } };
}
