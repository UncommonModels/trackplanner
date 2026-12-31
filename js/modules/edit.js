// Changes to a whole module (ends, mirroring, turning round), to the modules of a set-up,
// and the ready-made plain modules that every standard comes with.
import * as D from '../core/doc.js';
import { compose, makeMove, movePose, movePoint, norm360, toLocal } from '../core/geom.js';
import { syncLanes, stripLanes, isLane, laneId } from './convert.js';
import { mate } from './mate.js';
import { gradeLength } from './create.js';
import { uuid5 } from '../core/uuid5.js';
import { formatLength } from '../core/units.js';

const poseOf = (f) => ({ x: f.at[0], y: f.at[1], h: f.heading });
const letters = (faces) => { const used = new Set(faces.map((f) => f.id)); for (const c of 'ABCDEFGHIJKLMNOPQRST') if (!used.has(c)) return c; return null; };

/** Outline points that form the edge of an end plate, with their place along it. */
function plateCorners(board, f) {
  return board.points.map((p, i) => { const [a, l] = toLocal(poseOf(f), ...p); return { i, f: a, l }; }).filter((q) => Math.abs(q.f + f.faceInset) < 0.6 && Math.abs(Math.abs(q.l) - f.width / 2) < 0.6);
}
/**
 * Change one end. The corners of the board that belong to its plate move along.
 * {doc, lost}: lost names the lanes whose track came loose.
 */
export function changeFace(doc, id, change) {
  const m = doc.module, f = m.interfaces.find((q) => q.id === id), next = { ...f, ...change }, board = doc.tableTops.find((t) => t.id === m.board);
  let d = doc;
  const corners = board && !f.front ? plateCorners(board, f) : [];
  if (corners.length === 2) {
    const points = board.points.map((p, i) => { const c = corners.find((q) => q.i === i); if (!c) return p; const q = compose(poseOf(next), { f: -next.faceInset, l: (Math.sign(c.l) * next.width) / 2, turn: 0 }); return [q.x, q.y]; });
    d = D.updateObject(d, board.id, { points });
  }
  return reconnect(syncLanes({ ...d, module: { ...m, interfaces: m.interfaces.map((q) => (q.id === id ? next : q)) } }));
}
/** Lanes whose track lies there already are joined again. */
function reconnect({ doc, lost }) {
  const free = doc.pieces.filter((p) => isLane(p.id) && !D.links(doc).has(D.endKey(p.id, 'A'))).map((p) => p.id), d = free.length ? D.autoConnect(doc, free) : doc;
  return { doc: d, lost: lost.filter((l) => !D.links(d).has(D.endKey(laneId(l), 'A'))) };
}
export function addFace(doc, base) {
  const id = letters(doc.module.interfaces), f = { ...base, id, lanes: base.lanes.map((l, i) => ({ ...l, id: `${id}${i + 1}` })) };
  return { ...reconnect(syncLanes({ ...doc, module: { ...doc.module, interfaces: [...doc.module.interfaces, f] } })), id };
}
export const removeFace = (doc, id) => reconnect(syncLanes({ ...doc, module: { ...doc.module, interfaces: doc.module.interfaces.filter((f) => f.id !== id) } }));

const middle = (doc) => { const b = doc.tableTops.find((t) => t.id === doc.module.board), p = b ? b.points : doc.module.interfaces.map((f) => f.at), x = p.map((q) => q[0]), y = p.map((q) => q[1]); return [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2]; };
/** Lanes are always counted from left to right, seen from the module looking out. */
const renumber = (f) => ({ ...f, lanes: [...f.lanes].sort((a, b) => b.offset - a.offset).map((l, i) => ({ ...l, id: `${f.id}${i + 1}` })) });
const plainOf = (doc) => ({ ...stripLanes(doc), heights: doc.heights.filter((h) => !isLane(h.end[0])), module: doc.module });
const OTHER = { left: 'right', right: 'left' };

/** Mirror image of the whole module. {doc} or {problems}: parts without a mirror image. */
export function mirrorModule(doc, findPart) {
  const [cx] = middle(doc), m = doc.module, mx = ([x, y, ...rest]) => [2 * cx - x, y, ...rest];
  const r = D.flipPieces(plainOf(doc), new Set(doc.pieces.filter((p) => !isLane(p.id)).map((p) => p.id)), cx, findPart);
  if (r.problems) return r;
  let d = r.doc;
  for (const c of D.COLLECTIONS) for (const o of doc[c]) {
    if (o.points) d = D.updateObject(d, o.id, { points: o.points.map(mx), ...(o.marks ? { marks: o.marks.map(mx) } : {}) });
    else if (o.a) d = D.updateObject(d, o.id, { a: mx(o.a), b: mx(o.b) });
    else if (o.at) d = D.updateObject(d, o.id, { at: mx(o.at) });
  }
  const interfaces = m.interfaces.map((f) => renumber({ ...f, at: mx(f.at), heading: norm360(-f.heading), front: OTHER[f.front] || f.front, lanes: f.lanes.map((l) => ({ ...l, offset: -l.offset + 0 })) }));
  const width = (h) => m.interfaces.find((f) => f.id === h.face)?.width ?? 0;
  d.module = { ...m, interfaces, params: { ...m.params, ...(m.params.side ? { side: OTHER[m.params.side] } : {}) }, sectionCuts: m.sectionCuts.map((c) => ({ ...c, a: mx(c.a), b: mx(c.b) })), holes: m.holes.map((h) => (h.face ? { ...h, x: width(h) - h.x } : h)) };
  return reconnect(syncLanes(d));
}
/** Turn the module end for end: half a turn, after which A and B change names. */
export function reverseModule(doc) {
  const m = doc.module, mv = makeMove(180, middle(doc)), swap = m.interfaces.length > 1 ? { [m.interfaces[0].id]: m.interfaces[1].id, [m.interfaces[1].id]: m.interfaces[0].id } : {}, name = (id) => swap[id] || id, pt = (p) => movePoint(mv, ...p);
  let d = plainOf(doc);
  d = D.movePieces(d, new Set(d.pieces.map((p) => p.id)), mv);
  d = D.moveObjects(d, new Set(D.COLLECTIONS.flatMap((c) => d[c].map((o) => o.id))), mv);
  const interfaces = m.interfaces.map((f) => { const p = movePose(mv, poseOf(f)); return renumber({ ...f, id: name(f.id), at: [p.x, p.y], heading: p.h }); }).sort((a, b) => (a.id < b.id ? -1 : 1));
  d.module = { ...m, interfaces, sectionCuts: m.sectionCuts.map((c) => ({ ...c, a: pt(c.a), b: pt(c.b) })), holes: m.holes.map((h) => (h.face ? { ...h, face: name(h.face) } : h)) };
  return reconnect(syncLanes(d));
}

// ---- modules in a set-up ---------------------------------------------------

/** Put another version of a module in the place of some copies. {doc, lost: joints that no longer fit} */
export function replaceModule(doc, ids, part) {
  const set = new Set(ids), kept = doc.joints.filter((j) => !set.has(j.a[0]) && !set.has(j.b[0])), old = doc.joints.filter((j) => !kept.includes(j)), pieces = doc.pieces.map((p) => (set.has(p.id) ? { ...p, part: part.id, z: p.z ?? 0 } : p)), used = new Set(pieces.map((p) => p.part));
  let d = { ...doc, pieces, joints: kept, partDefs: Object.fromEntries(Object.entries({ ...doc.partDefs, [part.id]: part }).filter(([k]) => used.has(k))) }, lost = 0;
  for (const j of old) {
    const [a, b] = [j.a, j.b].map(([id]) => D.partOf(d, D.pieceOf(d, id))), t = d.settings.fitTolerance;
    const ok = Object.hasOwn(a.ends, j.a[1]) && Object.hasOwn(b.ends, j.b[1]) && mate(a, j.a[1], b, j.b[1]).ok, r = ok && D.residual(d, j);
    if (ok && r.distance <= t.distance && r.angle <= t.angle) d = D.connect(d, j.a, j.b); else lost++;
  }
  return { doc: d, lost };
}
/** Differences worth telling before one version replaces another. */
export function compareModules(a, b, unit) {
  const out = [], len = (v) => formatLength(v, unit, 1), size = (p) => p.size.map(len).join(' × '), tracks = (p) => Object.values(p.faces).map((f) => `${f.id}: ${f.lanes.length}`).join(', ');
  const say = (what, x, y) => { if (x !== y) out.push(`${what}: ${x || 'none'} becomes ${y || 'none'}`); };
  say('Revision', String(a.plan.module.revision), String(b.plan.module.revision));
  say('Name', a.name, b.name); say('Size', size(a), size(b)); say('Tracks at the ends', tracks(a), tracks(b)); say('Pieces of track', String(a.plan.pieces.filter((p) => !isLane(p.id)).length), String(b.plan.pieces.filter((p) => !isLane(p.id)).length));
  return out;
}

// ---- ready-made modules ----------------------------------------------------

const READY = '5b0f7ac1-3c0e-4a4e-9f55-7b7d6b1c2e10';
/** [{type, params, title, group}] for the palette of a set-up. */
export function readyMade(profile, unit = 'mm') {
  const out = [], counts = Object.keys(profile.interfaces).map((k) => (k === 'double' ? 2 : 1)).filter((n) => !profile.tracks || profile.tracks.includes(n)), len = (v) => formatLength(v, unit, unit === 'mm' ? 0 : 1).replace(/(\.\d*?)0+(?=\D|$)/, '$1').replace(/\.(?=\D|$)/, '');
  const steepest = profile.rules.find((r) => r.check === 'grade')?.max || 2;
  for (const t of profile.types) {
    if (t.custom || t.id === 'free' || t.id === 'offset') continue;
    const [key, all] = Object.entries(t.quick || {})[0] || [null, [null]], values = t.ready || all;
    for (const v of values) for (const tracks of t.tracks || counts) {
      const long = t.id === 'grade' ? { length: 304.8 * Math.ceil(gradeLength(v, steepest, profile.endStraight) / 304.8 - 1e-9) } : {};
      const params = { ...(key ? { [key]: v } : {}), ...long, ...(counts.length > 1 ? { tracks } : {}) }, what = key === 'angle' ? `${v}°` : key ? `${key === 'radius' ? 'R ' : ''}${len(v)}` : '';
      out.push({ type: t.id, params, group: t.name, title: [t.name.replace(/, .*/, ''), what, counts.length > 1 ? (tracks === 2 ? 'double' : 'single') : ''].filter(Boolean).join(' '), id: uuid5(READY, JSON.stringify([profile.id, profile.class || null, profile.version, t.id, params])) });
    }
  }
  return out;
}

