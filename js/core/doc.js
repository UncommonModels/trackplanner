// The plan document and every operation on it. Documents are treated as immutable:
// each operation returns a new document that shares whatever did not change, so undo is
// a list of documents and derived data can be cached per object.
import {
  compose, solveFrame, movePose, norm360, wrap180, joinMove, emptyBox, growBox, joinBox, dist, movePoint,
} from './geom.js';
import {
  placeChain, chainBox, chainEnd, chainLength, chainMinRadius, mirrorSeg, splitChain, nearestOnChain, reverseChain,
} from './path.js';
import { formatExact } from './units.js';
import { mate } from '../modules/mate.js';
import { mirrorFit, findRoute, CUTTABLE } from './parts.js';

export const FORMAT = 'web-trackplan';
export const FORMAT_VERSION = 1;
export const COLLECTIONS = ['tableTops', 'terrain', 'images', 'shapes', 'texts', 'dimensions'];
export const STYLES = ['normal', 'hidden', 'bridge', 'embankment'];
export const EXACT = { distance: 0.05, angle: 0.05 };

export const uuid = () => globalThis.crypto.randomUUID();
const ek = (id, end) => `${id}|${end}`;
export const endKey = ek;

export const SCALES = {
  Z: [220, 6.5], N: [160, 9], TT: [120, 12], H0: [87, 16.5], '00': [76.2, 16.5], 'OO (US)': [76.2, 19.05], S: [64, 22.5],
  0: [45, 32], O: [48, 31.75], 1: [32, 45], II: [22.5, 64], H0m: [87, 12], H0e: [87, 9], H0i: [87, 6.5], HOn2: [87.1, 7], Nn3: [160, 6.5],
  T: [450, 3.2], TTi: [120, 4.5], H0n3: [87, 10.5], EM: [76.2, 18.2], P4: [76.2, 18.83], Sn3: [64, 14.3], On3: [48, 19.05], On30: [48, 16.5], On14: [43.5, 14],
  G: [22.5, 45], G2: [22.5, 50.8], F: [20.32, 70.6], LEGO: [38, 37.5], Wood: [55, 26], '5 1/2 in': [10, 139.7], '5 in': [11.3, 127], '7 1/4 in': [8, 184.15], '7 1/2 in': [8, 190.5],
};
/** Scales as people write them. Files keep the keys above. */
export const scaleName = (s) => ({ '00': 'OO', 'OO (US)': 'American OO', G2: 'G, 2 in', LEGO: 'LEGO', Wood: 'Wooden toy' })[s] || s.replace(/^H0/, 'HO');
/** NEM 111 permitted minima, rounded as the specification quotes them. */
export const defaultRadii = (gauge) =>
  gauge === 16.5 ? [355, 413, 495] : gauge === 9 ? [194, 225, 270] : [21.5, 25, 30].map((k) => Math.round(k * gauge));
const CLEAR = { N: 33, H0: 59, '00': 59, 0: 109 };
export const defaultClearance = (scale) => (CLEAR[scale] ?? Math.round((59 * 87) / SCALES[scale][0])) + 10;

/** Room to start with: a sheet of 4 by 8 feet or its metric like, and more for the large scales. */
export const defaultArea = (scale, imperial = false) => (SCALES[scale][1] < 30 ? (imperial ? [2438.4, 1219.2] : [2400, 1200]) : imperial ? [4876.8, 3048] : [5000, 3000]);

export function defaultSettings(scale = 'H0') {
  return {
    displayUnit: 'mm', decimals: 1, workArea: defaultArea(scale), scale,
    minRadii: defaultRadii(SCALES[scale][1]), cautionGrade: 2.5, maxGrade: 4, gradeUnit: '%',
    minClearance: defaultClearance(scale), fitTolerance: { distance: 1, angle: 1 },
    autoConnect: true, mixedTrack: false, levelTurnouts: false, genericStock: 914, gridStep: 0, yUp: false,
  };
}
export function newDoc({ scale = 'H0', workArea, title = '', app = '', now = new Date() } = {}) {
  const settings = defaultSettings(scale);
  if (workArea) settings.workArea = workArea;
  return {
    format: FORMAT, formatVersion: FORMAT_VERSION,
    meta: { id: uuid(), title, notes: '', created: now.toISOString().replace(/\.\d+Z$/, 'Z'), app },
    settings,
    layers: [{ id: 'L1', name: 'Track', visible: true, locked: false, color: '#2f5d7c' }],
    activeLayer: 'L1',
    partDefs: {}, pieces: [], joints: [], heights: [], sections: [],
    tableTops: [], terrain: [], shapes: [], texts: [], dimensions: [], images: [],
  };
}

/**
 * What an empty plan takes over from the library of its first piece: scale, limits, fit
 * tolerance and, while it still has the default size, the work area. Returns the same
 * document when nothing has to change.
 */
export function adoptLibrary(doc, lib, imperial = false) {
  if (doc.pieces.length || doc.module || doc.setup || !lib) return doc;
  const s = doc.settings, scale = lib.scale in SCALES ? lib.scale : s.scale, need = lib.fitTolerance || 0, next = { ...s };
  let tables = doc.tableTops;
  if (scale !== s.scale) {
    Object.assign(next, { scale, minRadii: defaultRadii(SCALES[scale][1]), minClearance: defaultClearance(scale) });
    const same = (a, b) => Math.abs(a[0] - b[0]) < 0.5 && Math.abs(a[1] - b[1]) < 0.5, was = s.workArea;
    if ([true, false].some((i) => same(was, defaultArea(s.scale, i)))) {
      const [w, h] = (next.workArea = defaultArea(scale, imperial)), all = [[0, 0], [was[0], 0], was, [0, was[1]]];
      // A table made along with the plan covers exactly the work area, so it grows with it.
      if (tables.length === 1 && tables[0].points.length === 4 && tables[0].points.every((p, i) => same(p, all[i]))) tables = [{ ...tables[0], points: [[0, 0], [w, 0], [w, h], [0, h]] }];
    }
  }
  if (need > s.fitTolerance.distance) next.fitTolerance = { ...s.fitTolerance, distance: need };
  return scale === s.scale && next.fitTolerance === s.fitTolerance ? doc : { ...doc, settings: next, tableTops: tables };
}

// ---- lookups --------------------------------------------------------------

const byIdCache = new WeakMap();
export function idMap(list) {
  let m = byIdCache.get(list);
  if (!m) byIdCache.set(list, (m = new Map(list.map((x) => [x.id, x]))));
  return m;
}
export const pieceOf = (doc, id) => idMap(doc.pieces).get(id);
export const partOf = (doc, piece) => doc.partDefs[piece.part];

const jointCache = new WeakMap();
/** Map from "piece|end" to {joint, id, end} of the other side. */
export function links(doc) {
  let m = jointCache.get(doc.joints);
  if (!m) {
    m = new Map();
    for (const j of doc.joints) {
      m.set(ek(...j.a), { joint: j, id: j.b[0], end: j.b[1] });
      m.set(ek(...j.b), { joint: j, id: j.a[0], end: j.a[1] });
    }
    jointCache.set(doc.joints, m);
  }
  return m;
}
export const poseOf = (piece) => ({ x: piece.at[0], y: piece.at[1], h: piece.heading });

const geomCache = new WeakMap();
/** World geometry of a piece: {ends, routes, box, minR}. */
export function geomOf(doc, piece) {
  let g = geomCache.get(piece);
  if (g) return g;
  const part = partOf(doc, piece), pose = poseOf(piece);
  const ends = {}, box = emptyBox(), routes = [];
  let minR = Infinity;
  const add = (r, segs, start) => {
    const ws = placeChain(segs, start);
    chainBox(ws, box);
    minR = Math.min(minR, chainMinRadius(segs));
    routes.push({ id: r.id, from: r.from, to: r.to, leg: r.leg, segs: ws, len: chainLength(segs) });
    return ws;
  };
  if (piece.shape) {
    const r = part.routes[0], ws = add(r, piece.shape.segs, pose), last = ws[ws.length - 1];
    ends[r.from] = { x: pose.x, y: pose.y, h: norm360(pose.h + 180) };
    ends[r.to] = { x: last.x2, y: last.y2, h: last.h2 };
  } else {
    for (const [k, [f, l, turn]] of Object.entries(part.ends)) ends[k] = compose(pose, { f, l, turn });
    for (const r of part.routes) add(r, r.segs, { ...ends[r.from], h: norm360(ends[r.from].h + 180) });
  }
  // A placed module is known by its board; its track is drawn from its own plan.
  let outline;
  if (part.outline) { outline = part.outline.map(([f, l]) => { const q = compose(pose, { f, l, turn: 0 }); growBox(box, q.x, q.y); return [q.x, q.y]; }); }
  g = { ends, routes, box, minR, len: routes[0]?.len ?? 0, ...(outline && { outline }) };
  geomCache.set(piece, g);
  return g;
}
export const endPose = (doc, id, end) => geomOf(doc, pieceOf(doc, id)).ends[end];
export const usableEnds = (doc, piece) => {
  const part = partOf(doc, piece), names = Object.keys(part.ends);
  return part.dead ? names.filter((e) => !part.dead.includes(e)) : names;
};

/**
 * May something still be joined to this end? A module end can be joined as a whole or on one
 * of its tracks ("B" or "B:B1"), but only once.
 */
export function isOpen(doc, piece, end) {
  const L = links(doc), part = partOf(doc, piece);
  if (part.kind !== 'module') return !L.has(ek(piece.id, end));
  const face = end.split(':')[0];
  return !Object.keys(part.ends).some((e) => e.split(':')[0] === face && L.has(ek(piece.id, e)));
}
/** All places where something can be joined, with the single tracks of double module ends. */
export function joinableEnds(doc) {
  if (!doc.setup) return openEnds(doc);
  return doc.pieces.flatMap((p) => { const g = geomOf(doc, p); return usableEnds(doc, p).filter((e) => isOpen(doc, p, e)).map((e) => ({ id: p.id, end: e, ...g.ends[e] })); });
}
const openCache = new WeakMap();
/** Every unconnected end: {id, end, x, y, h}. */
export function openEnds(doc) {
  const hit = openCache.get(doc.pieces);
  if (hit && hit.joints === doc.joints) return hit.list;
  const L = links(doc), list = [];
  for (const p of doc.pieces) {
    const g = geomOf(doc, p);
    for (const e of usableEnds(doc, p)) if (doc.setup ? !e.includes(':') && isOpen(doc, p, e) : !L.has(ek(p.id, e))) list.push({ id: p.id, end: e, ...g.ends[e] });
  }
  openCache.set(doc.pieces, { joints: doc.joints, list });
  return list;
}

export function compatible(doc, idA, idB, endA, endB) {
  return endsFit(doc.settings, partOf(doc, pieceOf(doc, idA)), endA, partOf(doc, pieceOf(doc, idB)), endB);
}
const moduleRules = (a, b) => a.kind === 'module' || b.kind === 'module';
/** Like partsFit, for two given ends: module ends have rules of their own. */
export const endsFit = (settings, a, endA, b, endB) => (moduleRules(a, b) ? !!endA && !!endB && mate(a, endA, b, endB).ok : partsFit(settings, a, b));
const railsOf = (part) => part.rails || 2;
/**
 * Radius that counts for warnings. Where a maker publishes only the end of a branch the drawn
 * curve is ours, so the part names the real radius, or null when nobody has published one.
 */
export const radiusOf = (doc, piece) => { const part = partOf(doc, piece); return part.checkRadius === undefined ? geomOf(doc, piece).minR : part.checkRadius ?? Infinity; };
/** Rail heights of two parts when both are known and differ: they need a transition joiner. */
export const railStep = (a, b) => (a.code && b.code && a.code !== b.code ? [a.code, b.code].sort((x, y) => x - y) : null);
/** Three-rail track never joins two-rail track, whatever the settings say. */
export const partsFit = (settings, a, b) => a.gauge === b.gauge && railsOf(a) === railsOf(b) && (a.family === b.family || a.family === '*' || b.family === '*' || !!settings.mixedTrack);

const groupCache = new WeakMap();
/** All pieces reachable from the given ones through joints. */
export function connected(doc, ids) {
  let c = groupCache.get(doc.joints);
  if (!c) {
    c = new Map();
    for (const j of doc.joints) {
      const [a, b] = [j.a[0], j.b[0]];
      if (!c.has(a)) c.set(a, []);
      if (!c.has(b)) c.set(b, []);
      c.get(a).push(b);
      c.get(b).push(a);
    }
    groupCache.set(doc.joints, c);
  }
  const seen = new Set(ids), todo = [...seen];
  while (todo.length) for (const n of c.get(todo.pop()) || []) if (!seen.has(n)) { seen.add(n); todo.push(n); }
  return seen;
}
export const layerOf = (doc, obj) => idMap(doc.layers).get(obj.layer);
export const isVisible = (doc, obj) => layerOf(doc, obj)?.visible !== false;
/** Lanes of a module are part of its ends and never selected themselves. */
export const isEditable = (doc, obj) => { const l = layerOf(doc, obj); return !(doc.module && String(obj.id).startsWith('lane:')) && (!l || (l.visible && !l.locked)); };

/** First reason why these pieces may not be moved or deleted, or null. */
export function blockedBy(doc, ids) {
  for (const id of ids) {
    const p = pieceOf(doc, id);
    if (!p) continue;
    if (partOf(doc, p).kind === 'lane') return 'it is joined to the module end';
    if (p.glued) return `${partOf(doc, p).number} is glued down`;
    if (layerOf(doc, p)?.locked) return `Layer "${layerOf(doc, p).name}" is locked`;
  }
  return null;
}
export function unionBox(doc, ids) {
  const b = emptyBox();
  for (const id of ids) { const p = pieceOf(doc, id); if (p) joinBox(b, geomOf(doc, p).box); }
  return b;
}
export function findObject(doc, id) {
  for (const c of COLLECTIONS) { const o = idMap(doc[c]).get(id); if (o) return { coll: c, obj: o }; }
  return null;
}

// ---- pieces ---------------------------------------------------------------

export const withPart = (doc, part) =>
  Object.hasOwn(doc.partDefs, part.id) ? doc : { ...doc, partDefs: { ...doc.partDefs, [part.id]: part } };

export function makePiece(doc, part, pose, extra = {}) {
  const p = { id: uuid(), part: part.id, layer: doc.activeLayer, at: [pose.x, pose.y], heading: norm360(pose.h), style: part.style || 'normal', glued: false, label: '', ...extra };
  if (part.kind === 'module') p.z = part.baseZ;
  if (part.kind === 'flex' && !p.shape) p.shape = { segs: part.routes[0].segs };
  return p;
}
export function addPiece(doc, part, pose, extra) {
  const d = withPart(doc, part), piece = makePiece(d, part, pose, extra);
  return { doc: { ...d, pieces: [...d.pieces, piece] }, piece };
}
/** Pose for a part (or its own shape) so that end `end` meets the open end `target`. */
export function poseAtEnd(part, end, target, shape) {
  let e = part.ends[end];
  if (shape && end === part.routes[0].to) { const c = chainEnd(shape.segs); e = [c.f, c.l, c.turn]; }
  return solveFrame({ f: e[0], l: e[1], turn: e[2] }, { x: target.x, y: target.y, h: target.h + 180 });
}
export function updatePieces(doc, ids, change) {
  const set = ids instanceof Set ? ids : new Set(ids);
  return { ...doc, pieces: doc.pieces.map((p) => (set.has(p.id) ? { ...p, ...(typeof change === 'function' ? change(p) : change) } : p)) };
}
export function movePieces(doc, ids, move) {
  return updatePieces(doc, ids, (p) => { const q = movePose(move, poseOf(p)); return { at: [q.x, q.y], heading: q.h }; });
}
export function moveObject(coll, o, move) {
  const pt = ([x, y]) => movePoint(move, x, y);
  if (coll === 'texts' || coll === 'images') return { ...o, at: pt(o.at), angle: norm360((o.angle || 0) + move.rot) };
  if (coll === 'dimensions') return { ...o, a: pt(o.a), b: pt(o.b) };
  const all = (list) => list.map(([x, y, ...rest]) => [...pt([x, y]), ...rest]);
  return { ...o, points: all(o.points), ...(o.marks ? { marks: all(o.marks) } : {}) };
}
export function moveObjects(doc, ids, move) {
  const set = new Set(ids), out = { ...doc };
  for (const c of COLLECTIONS) {
    if (doc[c].some((o) => set.has(o.id))) out[c] = doc[c].map((o) => (set.has(o.id) && !o.locked ? moveObject(c, o, move) : o));
  }
  return out;
}
export function addObject(doc, coll, obj) {
  const o = { id: uuid(), layer: doc.activeLayer, ...obj };
  return { doc: { ...doc, [coll]: [...doc[coll], o] }, obj: o };
}
export function updateObject(doc, id, change) {
  const hit = findObject(doc, id);
  if (!hit) return doc;
  return { ...doc, [hit.coll]: doc[hit.coll].map((o) => (o.id === id ? { ...o, ...(typeof change === 'function' ? change(o) : change) } : o)) };
}

// ---- joints ---------------------------------------------------------------

export function connect(doc, a, b, extra = {}) {
  const L = links(doc);
  if (L.has(ek(...a)) || L.has(ek(...b))) return doc;
  let heights = doc.heights;
  const ha = heights.find((h) => h.end[0] === a[0] && h.end[1] === a[1]);
  const hb = heights.find((h) => h.end[0] === b[0] && h.end[1] === b[1]);
  // One height per joint: the side being joined to (b) wins.
  if (ha && hb) heights = heights.filter((h) => h !== (ha.lane ? hb : ha));
  return { ...doc, heights, joints: [...doc.joints, { a, b, isolated: false, ...extra }] };
}
export const disconnectJoint = (doc, joint) => ({ ...doc, joints: doc.joints.filter((j) => j !== joint) });
export const disconnectPieces = (doc, ids) => {
  const s = new Set(ids);
  return { ...doc, joints: doc.joints.filter((j) => !s.has(j.a[0]) && !s.has(j.b[0])) };
};
/** Release the pieces from everything outside the set. */
export const detach = (doc, ids) => {
  const s = new Set(ids);
  return { ...doc, joints: doc.joints.filter((j) => s.has(j.a[0]) === s.has(j.b[0])) };
};
export function residual(doc, joint) {
  const a = endPose(doc, ...joint.a), b = endPose(doc, ...joint.b);
  return { distance: dist(a.x, a.y, b.x, b.y), angle: Math.abs(wrap180(a.h + 180 - b.h)) };
}
export const isMisfit = (r) => r.distance > EXACT.distance || r.angle > EXACT.angle;

/** Join open ends of the given pieces to any other open end already within fit tolerance. */
export function autoConnect(doc, ids) {
  const set = ids instanceof Set ? ids : new Set(ids);
  const tol = doc.settings.fitTolerance, open = joinableEnds(doc), cell = Math.max(5, tol.distance * 2);
  const grid = new Map(), key = (x, y) => `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
  for (const e of open) { const k = key(e.x, e.y); (grid.get(k) || grid.set(k, []).get(k)).push(e); }
  const pairs = [];
  for (const m of open) {
    if (!set.has(m.id)) continue;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      for (const f of grid.get(key(m.x + i * cell, m.y + j * cell)) || []) {
        if (f.id === m.id) continue;
        const d = dist(m.x, m.y, f.x, f.y), a = Math.abs(wrap180(f.h + 180 - m.h));
        if (d <= tol.distance && a <= tol.angle && compatible(doc, m.id, f.id, m.end, f.end)) pairs.push({ m, f, d });
      }
    }
  }
  pairs.sort((p, q) => p.d - q.d);
  const used = new Set();
  let out = doc;
  for (const { m, f } of pairs) {
    const a = ek(m.id, m.end.split(':')[0]), b = ek(f.id, f.end.split(':')[0]);
    if (used.has(a) || used.has(b)) continue;
    used.add(a);
    used.add(b);
    out = connect(out, [m.id, m.end], [f.id, f.end]);
  }
  return out;
}

/** Add a part joined to an open end. Returns {doc, piece}. */
export function attachPart(doc, part, end, target, extra = {}) {
  const t = endPose(doc, target.id, target.end);
  const r = addPiece(doc, part, poseAtEnd(part, end, t, extra.shape), extra);
  let d = connect(r.doc, [r.piece.id, end], [target.id, target.end]);
  d = autoConnect(d, [r.piece.id]);
  return { doc: d, piece: r.piece };
}
/** The exit of a piece that continues the main route from `end`. */
export function mainExit(part, end) {
  if (part.kind === 'module') return Object.keys(part.ends).find((e) => !e.includes(':') && e !== end.split(':')[0]) || null;
  const r = part.routes.find((q) => q.from === end || q.to === end);
  if (!r) return Object.keys(part.ends).find((e) => e !== end) || null;
  const other = r.from === end ? r.to : r.from;
  return part.dead?.includes(other) ? null : other;
}

/** Move a group so that its end `m` meets `f`, then connect. */
export function joinGroup(doc, ids, m, f) {
  const mv = joinMove(endPose(doc, m.id, m.end), endPose(doc, f.id, f.end));
  let d = movePieces(doc, ids, mv);
  d = pinEnd(d, m, endPose(d, f.id, f.end));
  d = connect(d, [m.id, m.end], [f.id, f.end]);
  return autoConnect(d, ids);
}
// Re-derive the joined piece from the fixed side, so rounding never accumulates along a chain.
function pinEnd(doc, m, target) {
  return updatePieces(doc, [m.id], (p) => {
    const q = poseAtEnd(partOf(doc, p), m.end, target, p.shape);
    return { at: [q.x, q.y], heading: q.h };
  });
}

// ---- delete, flip, cut, merge ---------------------------------------------

export function deleteItems(doc, ids) {
  const s = new Set(ids), out = { ...doc };
  if (doc.pieces.some((p) => s.has(p.id))) {
    out.pieces = doc.pieces.filter((p) => !s.has(p.id));
    out.joints = doc.joints.filter((j) => !s.has(j.a[0]) && !s.has(j.b[0]));
    // A fixed height recorded on the deleted side of a joint still belongs to the neighbour.
    const L = links(doc);
    out.heights = doc.heights.flatMap((h) => {
      if (!s.has(h.end[0])) return [h];
      const o = L.get(ek(...h.end));
      return o && !s.has(o.id) ? [{ ...h, end: [o.id, o.end] }] : [];
    });
  }
  for (const c of COLLECTIONS) if (doc[c].some((o) => s.has(o.id))) out[c] = doc[c].filter((o) => !s.has(o.id));
  return out;
}

const mirrorPose = (cx, p) => ({ x: 2 * cx - p.x, y: p.y, h: norm360(-p.h) });

/** Mirror pieces about the vertical line x = cx. Returns {doc} or {problems: [part numbers]}. */
export function flipPieces(doc, ids, cx, findPart) {
  const set = new Set(ids), done = new Map(), problems = new Set();
  let d = doc;
  for (const id of set) {
    const p = pieceOf(doc, id), part = partOf(doc, p);
    if (p.shape) {
      const q = mirrorPose(cx, poseOf(p));
      done.set(id, { at: [q.x, q.y], heading: q.h, shape: { ...p.shape, segs: p.shape.segs.map(mirrorSeg) }, map: null });
      continue;
    }
    const other = part.mirror ? doc.partDefs[part.mirror] || findPart?.(part.mirror) : part;
    const fit = other && mirrorFit(part, other);
    if (!fit) { problems.add(part.number); continue; }
    // mirrorFit works in a frame at heading 0; carry it into the mirrored world pose.
    const w = mirrorPose(cx, poseOf(p));
    const q = compose(w, { f: -fit.pose.y, l: -fit.pose.x, turn: fit.pose.h });
    d = withPart(d, other);
    const change = { part: other.id, at: [q.x, q.y], heading: q.h, map: fit.map };
    if (p.sections) {
      change.sections = {};
      for (const r of part.routes) {
        if (p.sections[r.id]) change.sections[findRoute(other, fit.map[r.from], fit.map[r.to]).id] = p.sections[r.id];
      }
    }
    done.set(id, change);
  }
  if (problems.size) return { problems: [...problems] };
  const ren = ([id, e]) => [id, done.get(id)?.map?.[e] ?? e];
  d = updatePieces(d, set, (p) => { const { map, ...rest } = done.get(p.id); return rest; });
  d.joints = doc.joints.map((j) => (set.has(j.a[0]) || set.has(j.b[0]) ? { ...j, a: ren(j.a), b: ren(j.b) } : j));
  d.heights = doc.heights.map((h) => (set.has(h.end[0]) ? { ...h, end: ren(h.end) } : h));
  return { doc: d };
}

export const MIN_CUT = 5;
export function canCut(doc, piece) {
  const part = partOf(doc, piece);
  return CUTTABLE.has(part.kind) && !piece.helix && !part.dead;
}
/** Cut a plain piece at distance s from its first end. */
export function cutPiece(doc, id, s, unit = 'mm') {
  const p = pieceOf(doc, id), part = partOf(doc, p), g = geomOf(doc, p);
  if (!canCut(doc, p)) return { error: 'This piece cannot be cut' };
  if (s < MIN_CUT - 1e-9 || g.len - s < MIN_CUT - 1e-9) return { error: `Each part must be at least ${formatExact(MIN_CUT, unit)} long` };
  const segs = p.shape ? p.shape.segs : part.routes[0].segs;
  const [one, two] = splitChain(segs, s), { from, to } = part.routes[0];
  const flags = part.kind === 'flex' ? {} : { cut: true, cutOf: p.cutOf || uuid() };
  const mid = compose(poseOf(p), chainEnd(one));
  const first = { ...p, shape: { segs: one }, ...flags };
  const second = { ...p, id: uuid(), label: '', at: [mid.x, mid.y], heading: mid.h, shape: { segs: two }, ...flags };
  const move = ([i, e]) => (i === id && e === to ? [second.id, e] : [i, e]);
  return {
    doc: {
      ...doc,
      pieces: doc.pieces.flatMap((q) => (q.id === id ? [first, second] : [q])),
      joints: [...doc.joints.map((j) => ({ ...j, a: move(j.a), b: move(j.b) })), { a: [id, to], b: [second.id, from], isolated: false }],
      heights: doc.heights.map((h) => ({ ...h, end: move(h.end) })),
    },
    ids: [id, second.id],
  };
}

/** Merge two adjacent flex pieces, or two parts cut from one piece. */
export function mergePieces(doc, idA, idB, unit = 'mm') {
  const a = pieceOf(doc, idA), b = pieceOf(doc, idB), L = links(doc);
  const part = partOf(doc, a);
  if (a.part !== b.part || !a.shape || !b.shape || a.helix || b.helix) return { error: 'Choose two flex pieces of one kind, or two parts of one cut piece' };
  if (part.kind !== 'flex' && a.cutOf !== b.cutOf) return { error: 'These parts were cut from different pieces' };
  const { from, to } = part.routes[0];
  const e = [from, to].find((x) => L.get(ek(idA, x))?.id === idB);
  if (!e) return { error: 'The two pieces are not connected' };
  if (isMisfit(residual(doc, L.get(ek(idA, e)).joint))) return { error: 'The joint has a gap' };
  const eb = L.get(ek(idA, e)).end;
  // Build the result running away from a's free end.
  const flipA = e === from, flipB = eb === to;
  const sa = flipA ? reverseChain(a.shape.segs) : a.shape.segs;
  const sb = flipB ? reverseChain(b.shape.segs) : b.shape.segs;
  const segs = fuse([...sa, ...sb]), len = chainLength(segs), max = maxLength(doc.settings, part);
  if (len > max + 1e-6) return { error: `Together they are longer than the part (${formatExact(max, unit)})` };
  const ga = geomOf(doc, a).ends[flipA ? to : from];
  const merged = { ...a, at: [ga.x, ga.y], heading: norm360(ga.h + 180), shape: { segs } };
  if (merged.cut && Math.abs(len - part.length) < 1e-6) {
    delete merged.cut;
    delete merged.cutOf;
    // A right-hand run keeps its shape: the library draws this curve to the left.
    if (!(segs[0].a < 0)) delete merged.shape;
  }
  const ren = ([i, x]) => (i === idA ? [idA, from] : i === idB ? [idA, to] : [i, x]);
  const gone = L.get(ek(idA, e)).joint;
  return {
    doc: {
      ...doc, pieces: doc.pieces.flatMap((q) => (q.id === idA ? [merged] : q.id === idB ? [] : [q])),
      joints: doc.joints.filter((j) => j !== gone).map((j) => ({ ...j, a: ren(j.a), b: ren(j.b) })),
      heights: doc.heights.filter((h) => !(h.end[0] === idA && h.end[1] === e) && !(h.end[0] === idB && h.end[1] === eb)).map((h) => ({ ...h, end: ren(h.end) })),
    },
    id: idA,
  };
}
function fuse(segs) {
  const out = [];
  for (const g of segs) {
    const p = out[out.length - 1];
    if (p && p.t === 'line' && g.t === 'line') out[out.length - 1] = { t: 'line', len: p.len + g.len };
    else if (p && p.t === 'arc' && g.t === 'arc' && Math.abs(p.r - g.r) < 1e-9 && p.a > 0 === g.a > 0) out[out.length - 1] = { t: 'arc', r: p.r, a: p.a + g.a };
    else out.push(g);
  }
  return out;
}
export const maxLength = (settings, part) =>
  part.kind === 'flex' ? (part.generic ? settings.genericStock : part.stockLength) : part.length;

/** Split a long flex into stock lengths. */
export function divideFlex(doc, id) {
  const max = maxLength(doc.settings, partOf(doc, pieceOf(doc, id))), len = geomOf(doc, pieceOf(doc, id)).len;
  const n = Math.ceil(len / max - 1e-9), ids = [id];
  let d = doc, cur = id;
  for (let i = 1; i < n; i++) {
    const r = cutPiece(d, cur, len / n);
    if (r.error) return { error: r.error };
    d = r.doc;
    cur = r.ids[1];
    ids.push(cur);
  }
  return { doc: d, ids };
}

export function setShape(doc, id, shape, pose) {
  return updatePieces(doc, [id], (p) => {
    const q = { shape };
    if (pose) { q.at = [pose.x, pose.y]; q.heading = norm360(pose.h); }
    return q;
  });
}

// ---- clipboard ------------------------------------------------------------

export function copyItems(doc, ids) {
  const s = new Set(ids), pieces = doc.pieces.filter((p) => s.has(p.id));
  const out = { format: `${FORMAT}-clip`, formatVersion: FORMAT_VERSION, partDefs: {}, pieces,
    joints: doc.joints.filter((j) => s.has(j.a[0]) && s.has(j.b[0])), heights: [] };
  for (const p of pieces) out.partDefs[p.part] = doc.partDefs[p.part];
  const L = links(doc);
  for (const h of doc.heights) {
    if (s.has(h.end[0])) out.heights.push(h);
    else { const o = L.get(ek(...h.end)); if (o && s.has(o.id)) out.heights.push({ ...h, end: [o.id, o.end] }); }
  }
  for (const c of COLLECTIONS) out[c] = doc[c].filter((o) => s.has(o.id));
  return out;
}
export function pasteItems(doc, clip, move) {
  const ren = new Map(), cuts = new Map();
  const fresh = (id) => (ren.has(id) ? ren.get(id) : ren.set(id, uuid()).get(id));
  const known = new Set(doc.sections.map((s) => s.id));
  let d = { ...doc, partDefs: { ...clip.partDefs, ...doc.partDefs } };
  const pieces = clip.pieces.map((p) => {
    const q = movePose(move, poseOf(p));
    const n = { ...p, id: fresh(p.id), layer: doc.activeLayer, at: [q.x, q.y], heading: q.h, glued: false };
    if (p.cutOf) n.cutOf = cuts.get(p.cutOf) || cuts.set(p.cutOf, uuid()).get(p.cutOf);
    if (p.sections) n.sections = Object.fromEntries(Object.entries(p.sections).filter(([, v]) => known.has(v)));
    return n;
  });
  d.pieces = [...doc.pieces, ...pieces];
  d.joints = [...doc.joints, ...clip.joints.map((j) => ({ ...j, a: [fresh(j.a[0]), j.a[1]], b: [fresh(j.b[0]), j.b[1]] }))];
  d.heights = [...doc.heights, ...clip.heights.map((h) => ({ ...h, end: [fresh(h.end[0]), h.end[1]] }))];
  for (const c of COLLECTIONS) {
    d[c] = [...doc[c], ...clip[c].map((o) => ({ ...moveObject(c, o, move), id: fresh(o.id), layer: doc.activeLayer }))];
  }
  return { doc: d, ids: [...ren.values()] };
}

// ---- routes through the plan ----------------------------------------------

/** The way on from `end` when the piece offers no choice there: plain track, or one half of a double track. */
export function onlyExit(part, end) {
  if (Object.keys(part.ends).length !== 2 && !part.separate) return null;
  const r = part.routes.find((q) => q.from === end || q.to === end);
  const to = r && (r.from === end ? r.to : r.from);
  return to && !part.dead?.includes(to) ? { route: r, to } : null;
}
/** All pieces along the line through `id`, up to an open end, a turnout or a crossing. */
export function logicalRun(doc, id) {
  const L = links(doc), run = [id], seen = new Set(run), part = partOf(doc, pieceOf(doc, id));
  if (Object.keys(part.ends).length !== 2 && !part.separate) return run;
  for (const start of usableEnds(doc, pieceOf(doc, id))) {
    let cur = L.get(ek(id, start));
    const walked = new Set();
    while (cur && cur.id !== id && !walked.has(cur.id)) {
      const p = partOf(doc, pieceOf(doc, cur.id));
      if (Object.keys(p.ends).length !== 2 && !p.separate) break;
      walked.add(cur.id);
      if (!seen.has(cur.id)) { seen.add(cur.id); run.push(cur.id); }
      const next = onlyExit(p, cur.end);
      cur = next && L.get(ek(cur.id, next.to));
    }
  }
  return run;
}

/** Shortest way by length between two pieces: list of piece ids, or null. */
export function shortestRoute(doc, from, to) {
  if (from === to) return [from];
  const L = links(doc), best = new Map(), todo = [];
  for (const e of usableEnds(doc, pieceOf(doc, from))) todo.push({ id: from, end: e, d: 0, prev: null });
  while (todo.length) {
    let k = 0;
    for (let i = 1; i < todo.length; i++) if (todo[i].d < todo[k].d) k = i;
    const cur = todo.splice(k, 1)[0], out = ek(cur.id, cur.end);
    if (best.has(out)) continue;
    best.set(out, cur);
    const n = L.get(out);
    if (!n) continue;
    if (n.id === to) {
      const ids = [to];
      for (let c = cur; c; c = c.prev) ids.unshift(c.id);
      return ids;
    }
    for (const r of geomOf(doc, pieceOf(doc, n.id)).routes) {
      const exit = r.from === n.end ? r.to : r.to === n.end ? r.from : null;
      if (exit) todo.push({ id: n.id, end: exit, d: cur.d + r.len, prev: cur });
    }
  }
  return null;
}

/**
 * Order a set of pieces as one path. Returns [{id, from, to, route, len}] or null
 * if they branch, form several runs, or do not connect.
 */
export function asPath(doc, ids) {
  const set = new Set(ids), L = links(doc);
  if (![...set].every((id) => pieceOf(doc, id))) return null;
  const inner = (id, e) => { const n = L.get(ek(id, e)); return n && set.has(n.id) ? n : null; };
  const walk = (id, from) => {
    const path = [], seen = new Set();
    while (id && !seen.has(id)) {
      const exits = geomOf(doc, pieceOf(doc, id)).routes.filter((r) => r.from === from || r.to === from)
        .map((r) => ({ id, from, to: r.from === from ? r.to : r.from, route: r, len: r.len }));
      const on = exits.filter((x) => inner(id, x.to));
      if (on.length > 1 || !exits.length) return null;
      const step = on[0] || exits[0], n = inner(id, step.to);
      seen.add(id);
      path.push(step);
      if (!n) break;
      id = n.id;
      from = n.end;
    }
    return path.length === set.size ? path : null;
  };
  let tips = 0;
  for (const id of set) for (const e of usableEnds(doc, pieceOf(doc, id))) {
    if (inner(id, e)) continue;
    tips++;
    const path = walk(id, e);
    if (path) return path;
  }
  if (tips || !set.size) return null;
  const id = set.values().next().value, path = walk(id, usableEnds(doc, pieceOf(doc, id))[0]);
  if (path) path.loop = true;
  return path;
}

export const distanceAlong = (doc, id, x, y) => nearestOnChain(geomOf(doc, pieceOf(doc, id)).routes[0].segs, x, y);
