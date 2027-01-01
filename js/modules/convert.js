// Modules and set-ups in memory. A lane is a tiny fixed piece with one open end, and a placed
// module is one rigid piece whose ends are its interfaces, so that selecting, dragging,
// snapping, joining and undo work as they do for track. Files hold neither (toFile, fromFile),
// and everything that counts, draws or exports track works on flatten(doc).
import * as D from '../core/doc.js';
import { emptyBox, growBox, makeMove, movePose, norm360 } from '../core/geom.js';
import { checkPlan } from '../core/file.js';
import { platesOf } from '../core/terrain.js';
import { heightsOf } from '../core/heights.js';
import { blockTitle } from '../core/blocks.js';
import { uuid5 } from '../core/uuid5.js';
import { lanePose } from './shape.js';
import { profileOf } from './profile.js';
import { mate, lanePairs, faceName, isTrackEnd } from './mate.js';

const LANE = 'lane:';
export const laneId = (lane) => LANE + lane;
export const isLane = (id) => typeof id === 'string' && id.startsWith(LANE);
export const laneOf = (id) => id.slice(LANE.length);

function lanePart(gauge) {
  return {
    id: `module/lane-${gauge}`, number: 'Module end', name: 'Track at the module end', kind: 'lane', system: 'Module', library: 'module', family: '*', scale: '', gauge, length: 0.01, status: 'published',
    ends: { A: [0, 0, 180], S: [0.01, 0, 0] }, dead: ['S'], routes: [{ id: 'main', from: 'A', to: 'S', leg: 'through', segs: [{ t: 'line', len: 0.01 }] }],
  };
}
const tolerance = (d) => ({ distance: d.settings.fitTolerance.distance + 0.01, angle: d.settings.fitTolerance.angle + 0.01 });
const fits = (d, a, b) => { const r = D.residual(d, { a, b }), t = tolerance(d); return r.distance <= t.distance && r.angle <= t.angle; };

/**
 * (Re)build the lane pieces from the interfaces. Joints that still fit are kept;
 * lost: names of the lanes whose track came loose.
 */
export function syncLanes(doc) {
  const part = lanePart(D.SCALES[doc.settings.scale][1]), faces = doc.module.interfaces, old = doc.joints.filter((j) => isLane(j.a[0]) || isLane(j.b[0]));
  const lanes = faces.flatMap((f) => f.lanes.map((l) => { const p = lanePose(f, l.offset); return { id: laneId(l.id), part: part.id, layer: '', at: [p.x, p.y], heading: p.h, style: 'normal', glued: true, label: '' }; }));
  let d = {
    ...doc, partDefs: { ...doc.partDefs, [part.id]: part }, pieces: [...lanes, ...doc.pieces.filter((p) => !isLane(p.id))], joints: doc.joints.filter((j) => !old.includes(j)),
    heights: [...doc.heights.filter((h) => !isLane(h.end[0])), ...faces.flatMap((f) => f.lanes.map((l) => ({ end: [laneId(l.id), 'A'], z: f.z, locked: true, lane: true })))],
  };
  const lost = [];
  for (const j of old) {
    const [lane, other] = isLane(j.a[0]) ? [j.a, j.b] : [j.b, j.a];
    if (D.pieceOf(d, lane[0]) && D.pieceOf(d, other[0]) && fits(d, other, lane)) d = D.connect(d, other, lane, j.isolated ? { isolated: true } : {});
    else lost.push(laneOf(lane[0]));
  }
  return { doc: d, lost };
}

// ---- one module as a part of a set-up -------------------------------------

export const moduleKey = (m) => `module:${m.id}@${m.revision}`;
const partCache = new WeakMap();
/** The rigid part for a module plan. Its frame is the module's own plan, heading 0. */
export function modulePart(plan) {
  let part = partCache.get(plan);
  if (part) return part;
  const m = plan.module, ends = {}, faces = {}, frame = (p) => [-p.y, -p.x, p.h > 180 ? p.h - 360 : p.h];
  for (const f of m.interfaces) { faces[f.id] = f; ends[f.id] = frame({ x: f.at[0], y: f.at[1], h: f.heading }); }
  // A single-track plate may also line up on one track of a double one (questions.js, Q7).
  if (m.standard === 'free-trak') for (const f of m.interfaces) { const main = f.lanes.filter((l) => l.role === 'main'); if (main.length === 2) for (const l of main) ends[`${f.id}:${l.id}`] = frame(lanePose(f, l.offset)); }
  const board = plan.tableTops.find((t) => t.id === m.board), corners = (board?.points || boxPoints(plan)).map(([x, y]) => [x, y]), b = emptyBox();
  for (const p of corners) growBox(b, ...p);
  part = {
    id: moduleKey(m), number: m.number || plan.meta.title || 'Module', name: plan.meta.title || 'Module', kind: 'module', system: profileOf(m.standard, m.class)?.name || m.standard, library: 'module', family: `module/${m.standard}`,
    scale: plan.settings.scale, gauge: 50, length: Math.max(b.x2 - b.x1, b.y2 - b.y1), status: 'published', standard: m.standard, class: m.class || null, type: m.type, size: [b.x2 - b.x1, b.y2 - b.y1],
    ends, faces, outline: corners.map(([x, y]) => [-y, -x]), routes: [], plan, baseZ: profileOf(m.standard, m.class)?.maxHeight ? m.standHeight : 0,
  };
  partCache.set(plan, part);
  return part;
}
function boxPoints(plan) {
  const b = D.unionBox(plan, plan.pieces.map((p) => p.id));
  return [[b.x1, b.y1], [b.x2, b.y1], [b.x2, b.y2], [b.x1, b.y2]];
}

// ---- heights of placed modules --------------------------------------------

const zCache = new WeakMap();
/** Height of every placed module: {z: Map id -> mm, clashes: joints that do not meet}. */
export function placedHeights(doc) {
  const hit = zCache.get(doc.pieces);
  if (hit && hit.joints === doc.joints) return hit.result;
  const z = new Map(), clashes = [], next = new Map();
  for (const j of doc.joints) for (const [p, q] of [[j.a, j.b], [j.b, j.a]]) { if (!next.has(p[0])) next.set(p[0], []); next.get(p[0]).push([p[1], q, j]); }
  const faceZ = (id, end) => D.partOf(doc, D.pieceOf(doc, id)).faces?.[faceName(end)]?.z ?? 0;
  for (const p of doc.pieces) {
    if (z.has(p.id) || D.partOf(doc, p).kind !== 'module') continue;
    z.set(p.id, p.z ?? 0);
    const todo = [p.id];
    while (todo.length) {
      const id = todo.pop();
      for (const [end, [other, oe], j] of next.get(id) || []) {
        const want = z.get(id) + faceZ(id, end) - faceZ(other, oe);
        if (!z.has(other)) { z.set(other, want); todo.push(other); } else if (Math.abs(z.get(other) - want) > 0.1 && !clashes.includes(j)) clashes.push(j);
      }
    }
  }
  const result = { z, clashes };
  zCache.set(doc.pieces, { joints: doc.joints, result });
  return result;
}

// ---- plain track for lists, drawings and exports ---------------------------

const flatCache = new WeakMap();
/**
 * The same plan as ordinary track: lanes taken out, placed modules opened up. A plan without
 * modules is returned as it is. floor: false measures heights from the lowest module;
 * prefix: section names carry the module's name.
 */
export function flatten(doc, { floor = true, prefix = false } = {}) {
  if (!doc.module?.interfaces && !doc.setup) return doc;
  let c = flatCache.get(doc);
  if (!c) flatCache.set(doc, (c = {}));
  const k = `${floor}${prefix}`;
  return (c[k] ||= doc.module ? { ...stripLanes(doc), ties: tiesOf(doc) } : openUp(doc, floor, prefix));
}
/** Track ends at one end plate that the same bus feeds, where the standard wires all tracks alike. */
function tiesOf(doc, name = (id) => id) {
  if (profileOf(doc.module.standard, doc.module.class)?.bus !== 'same') return [];
  const L = D.links(doc);
  return doc.module.interfaces.map((f) => f.lanes.map((l) => L.get(D.endKey(laneId(l.id), 'A'))).filter((o) => o && !o.joint.isolated).map((o) => [name(o.id), o.end])).filter((t) => t.length > 1);
}
export function stripLanes(doc) {
  const { module: m, ...rest } = doc, own = (j) => !isLane(j.a[0]) && !isLane(j.b[0]);
  const plain = doc.heights.filter((h) => !isLane(h.end[0]));
  let heights = plain;
  if (plain.length || m.interfaces.some((f) => f.z)) {
    // The height of the module end stays with the track that ends there.
    const L = D.links(doc), taken = new Set(plain.map((h) => D.endKey(...h.end)));
    heights = [...plain, ...doc.heights.flatMap((h) => { const o = isLane(h.end[0]) && L.get(D.endKey(...h.end)); return o && !taken.has(D.endKey(o.id, o.end)) ? [{ end: [o.id, o.end], z: h.z, locked: false }] : []; })];
  }
  return { ...rest, ...(doc.terrain?.length ? { plates: platesOf(doc) } : {}), partDefs: Object.fromEntries(Object.entries(doc.partDefs).filter(([, p]) => p.kind !== 'lane')), pieces: doc.pieces.filter((p) => !isLane(p.id)), joints: doc.joints.filter(own), heights };
}
function openUp(doc, floor, prefix) {
  const { setup, ...rest } = doc, Z = placedHeights(doc).z, low = floor || !Z.size ? 0 : Math.min(...Z.values());
  const out = { ...rest, partDefs: {}, pieces: [], joints: [], heights: [], sections: [...doc.sections], ...Object.fromEntries(D.COLLECTIONS.map((c) => [c, [...doc[c]]])) };
  out.plates = [];
  out.ties = [];
  const laneTrack = new Map(), level = [...Z.values()].every((z) => Math.abs(z - low) < 1e-9);
  for (const p of doc.pieces) {
    const part = D.partOf(doc, p);
    if (part.kind !== 'module') { out.pieces.push(p); out.partDefs[p.part] = part; continue; }
    if (part.plan.terrain?.length) for (const f of platesOf(part.plan)) { const q = movePose(makeMove(p.heading, [0, 0], p.at), { x: f.at[0], y: f.at[1], h: f.heading }); out.plates.push({ ...f, at: [q.x, q.y], heading: q.h, of: p.id }); }
    const { plan } = part, mv = makeMove(p.heading, [0, 0], p.at), names = new Map(), id = (x) => { if (!names.has(x)) names.set(x, uuid5(p.id, x)); return names.get(x); }, z = Z.get(p.id) - low, L = D.links(plan);
    const shown = new Set(plan.pieces.filter((q) => !isLane(q.id) && D.isVisible(plan, q)).map((q) => q.id)), again = (o) => Object.fromEntries(Object.entries(o).map(([r, s]) => [r, id(s)]));
    for (const q of D.movePieces(plan, plan.pieces.map((x) => x.id), mv).pieces) {
      if (isLane(q.id)) { const o = L.get(D.endKey(q.id, 'A')); if (o && shown.has(o.id)) laneTrack.set(`${p.id}|${laneOf(q.id)}`, { end: [id(o.id), o.end], isolated: o.joint.isolated }); continue; }
      if (!shown.has(q.id)) continue;
      out.partDefs[q.part] = plan.partDefs[q.part];
      out.pieces.push({ ...q, id: id(q.id), layer: p.layer, of: p.id, from: { ns: p.id, id: q.id }, ...(q.cutOf ? { cutOf: id(q.cutOf) } : {}), ...(q.sections ? { sections: again(q.sections) } : {}) });
    }
    for (const t of tiesOf(plan, id)) out.ties.push(t);
    for (const j of plan.joints) if (shown.has(j.a[0]) && shown.has(j.b[0])) out.joints.push({ ...j, a: [id(j.a[0]), j.a[1]], b: [id(j.b[0]), j.b[1]] });
    if (!level || stripLanes(plan).heights.length) for (const h of anchored(plan, shown)) out.heights.push({ ...h, end: [id(h.end[0]), h.end[1]], z: h.z + z });
    for (const s of plan.sections) out.sections.push({ ...s, id: id(s.id), name: prefix ? `${p.label || part.name}: ${blockTitle(s)}` : s.name, ...(prefix ? { block: '' } : {}) });
    for (const c of D.COLLECTIONS) for (const o of plan[c]) if (D.isVisible(plan, o)) out[c].push({ ...D.moveObject(c, o, mv), id: id(o.id), layer: p.layer, of: p.id, ...(c === 'tableTops' || c === 'shapes' ? { z: (o.z || 0) + z } : {}) });
  }
  for (const j of doc.joints) {
    const [pa, pb] = [j.a, j.b].map(([id]) => D.partOf(doc, D.pieceOf(doc, id)));
    if (pa.kind !== 'module' || pb.kind !== 'module') { out.joints.push(j); continue; }
    for (const [la, lb] of lanePairs(pa, j.a[1], pb, j.b[1])) {
      const a = laneTrack.get(`${j.a[0]}|${la.id}`), b = laneTrack.get(`${j.b[0]}|${lb.id}`);
      if (a && b) out.joints.push({ a: a.end, b: b.end, isolated: !!(a.isolated || b.isolated) });
    }
  }
  // Both sides of a joint may have brought a height along; one is enough.
  const L = D.links(out), used = new Set();
  out.heights = out.heights.filter((h) => { const k = D.endKey(...h.end), o = L.get(k); if (used.has(k)) return false; used.add(k); if (o) used.add(D.endKey(o.id, o.end)); return true; });
  return out;
}
/** The heights of a module, with one known height in every connected run so that all can be lifted. */
function anchored(plan, shown) {
  const flat = stripLanes(plan), H = heightsOf(flat), done = D.connected(flat, flat.heights.map((h) => h.end[0])), out = flat.heights.filter((h) => shown.has(h.end[0]));
  for (const p of flat.pieces) {
    if (done.has(p.id)) continue;
    for (const id of D.connected(flat, [p.id])) done.add(id);
    const e = Object.keys(D.partOf(flat, p).ends)[0];
    if (shown.has(p.id)) out.push({ end: [p.id, e], z: H.z(p.id, e), locked: false });
  }
  return out;
}

// ---- files -----------------------------------------------------------------

/** The form that is saved. */
export function toFile(doc) {
  if (doc.module?.interfaces && doc.pieces.some((p) => isLane(p.id))) return moduleFile(doc);
  if (!doc.setup || doc.setup.placements) return doc;
  const Z = placedHeights(doc).z, modules = {}, placements = [], isModule = (id) => D.partOf(doc, D.pieceOf(doc, id)).kind === 'module';
  for (const p of doc.pieces) {
    const part = D.partOf(doc, p);
    if (part.kind !== 'module') continue;
    const key = part.id.slice(7);
    modules[key] ||= moduleFile(part.plan);
    placements.push({ id: p.id, module: key, at: p.at, heading: p.heading, z: Z.get(p.id), label: p.label || '', layer: p.layer, ...(p.glued ? { glued: true } : {}) });
  }
  const end = ([id, e]) => [id, faceName(e)], track = (e) => (isTrackEnd(e) ? e.split(':')[1] : null);
  const moduleJoints = doc.joints.filter((j) => isModule(j.a[0]) && isModule(j.b[0])).map((j) => { const t = [track(j.a[1]), track(j.b[1])]; return { a: end(j.a), b: end(j.b), ...(t.some(Boolean) ? { onTrack: t } : {}) }; });
  return {
    ...doc, partDefs: Object.fromEntries(Object.entries(doc.partDefs).filter(([, p]) => p.kind !== 'module')), pieces: doc.pieces.filter((p) => !isModule(p.id)),
    joints: doc.joints.filter((j) => !isModule(j.a[0]) && !isModule(j.b[0])), setup: { ...doc.setup, modules, placements, moduleJoints },
  };
}
const fileCache = new WeakMap();
export function moduleFile(doc) {
  let f = fileCache.get(doc);
  if (f) return f;
  const laneJoints = doc.joints.filter((j) => isLane(j.a[0]) || isLane(j.b[0])).map((j) => {
    const [lane, end] = isLane(j.a[0]) ? [j.a, j.b] : [j.b, j.a], id = laneOf(lane[0]);
    return { lane: [doc.module.interfaces.find((i) => i.lanes.some((l) => l.id === id)).id, id], end, ...(j.isolated ? { isolated: true } : {}) };
  });
  f = { ...stripLanes(doc), heights: doc.heights.filter((h) => !isLane(h.end[0])), module: { ...doc.module, laneJoints } };
  fileCache.set(doc, f);
  return f;
}

const num = (v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e7, str = (v) => typeof v === 'string', obj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const pt = (v) => Array.isArray(v) && v.length >= 2 && num(v[0]) && num(v[1]), list = (v) => (Array.isArray(v) ? v : []), name = (v) => str(v) && /^[A-Za-z0-9]{1,8}$/.test(v);
export const MODULE_VERSION = 1;

function checkModule(m) {
  if (!obj(m) || !Number.isInteger(m.version) || !str(m.id) || !m.id || m.id.length > 100 || !str(m.standard) || !Number.isInteger(m.revision)) return 'The description of the module is damaged.';
  if (!Array.isArray(m.interfaces) || !m.interfaces.length || m.interfaces.length > 20) return 'The module has no usable ends.';
  const seen = new Set();
  for (const f of m.interfaces) {
    if (!obj(f) || !name(f.id) || seen.has(f.id) || !pt(f.at) || !num(f.heading) || !num(f.width) || f.width <= 0 || !['z', 'faceInset', 'railInset', 'height'].every((k) => num(f[k] ?? 0)) || !Array.isArray(f.lanes) || !f.lanes.length || f.lanes.length > 30) return 'An end of the module is damaged.';
    if (![undefined, null, 'left', 'right', 'either'].includes(f.front) || (f.slot && !['width', 'height', 'bottom'].every((k) => num(f.slot[k])))) return 'An end of the module is damaged.';
    seen.add(f.id);
    for (const l of f.lanes) { if (!obj(l) || !name(l.id) || seen.has(l.id) || !num(l.offset)) return 'A track at a module end is damaged.'; seen.add(l.id); }
  }
  return null;
}
/** {doc, errors, notes, readOnly} for a checked plan that may hold a module or a set-up. */
export function fromFile(doc) {
  const bad = (t) => ({ doc: null, errors: [t], notes: [] });
  if (doc.module && doc.setup) return bad('A plan is either a module or a set-up, not both.');
  if (doc.module) return moduleFrom(doc, bad);
  return doc.setup ? setupFrom(doc, bad) : { doc, errors: [], notes: [] };
}
function moduleFrom(doc, bad) {
  const err = checkModule(doc.module), notes = [];
  if (err) return bad(err);
  // Made by a newer version: shown as plain track, so that nothing in it gets lost.
  if (doc.module.version > MODULE_VERSION) { const { module, ...rest } = doc; return { doc: { ...rest, newerModule: module }, errors: [], notes: ['This module was made by a newer version and is open for viewing only.'], readOnly: true }; }
  const { laneJoints, ...m } = doc.module, profile = profileOf(m.standard, m.class);
  if (!str(m.type ?? '') || !obj(m.params ?? {}) || !list(m.waivers).every((w) => obj(w) && str(w.rule)) || !list(m.holes).every((q) => obj(q) && num(q.x) && num(q.y)) || !list(m.sectionCuts).every((q) => obj(q) && pt(q.a) && pt(q.b))) return bad('The description of the module is damaged.');
  const module = {
    type: 'free', name: '', owner: '', number: '', params: {}, standHeight: profile?.standHeight ?? 0, class: null, ...m,
    ...Object.fromEntries(['throughRoutes', 'sectionCuts', 'holes', 'waivers'].map((k) => [k, list(m[k])])), manualChecks: obj(m.manualChecks) ? m.manualChecks : {},
    interfaces: m.interfaces.map((f) => ({ z: 0, front: null, height: profile?.plate.height ?? 100, faceInset: 0, railInset: 0, ...f, lanes: f.lanes.map((l) => ({ role: 'main', ...l })) })),
  };
  let d = syncLanes({ ...doc, module }).doc;
  for (const j of list(laneJoints)) {
    const lane = laneId(j?.lane?.[1]), e = j?.end, p = Array.isArray(e) && D.pieceOf(d, e[0]);
    if (!p || isLane(p.id) || !D.pieceOf(d, lane) || !Object.hasOwn(D.partOf(d, p).ends, e[1])) { notes.push('A track that should end at the module end was not found.'); continue; }
    if (!fits(d, e, [lane, 'A'])) { notes.push(`Track ${j.lane[1]} no longer meets the module end and was disconnected.`); continue; }
    d = D.connect(d, e, [lane, 'A'], j.isolated ? { isolated: true } : {});
  }
  return { doc: d, errors: [], notes };
}
function setupFrom(doc, bad) {
  const s = doc.setup, notes = [];
  if (!obj(s) || !Number.isInteger(s.version) || !obj(s.modules) || !Array.isArray(s.placements)) return bad('The set-up is damaged.');
  if (s.version > MODULE_VERSION) { const { setup, ...rest } = doc; return { doc: { ...rest, newerSetup: setup }, errors: [], notes: ['This set-up was made by a newer version and is open for viewing only.'], readOnly: true }; }
  const parts = new Map(), ids = new Set(doc.pieces.map((p) => p.id)), pieces = [...doc.pieces], partDefs = { ...doc.partDefs }, layers = new Set(doc.layers.map((l) => l.id));
  for (const [key, plan] of Object.entries(s.modules)) {
    if (!obj(plan) || plan.setup) return bad('A set-up cannot hold another set-up.');
    const c = checkPlan(plan);
    if (!c.doc) return bad(`A module in this set-up is damaged: ${c.errors[0]}`);
    if (!c.doc.module) return bad('A module in this set-up has no ends.');
    const r = fromFile(c.doc);
    if (!r.doc || r.readOnly) return bad(r.errors[0] || r.notes[0]);
    notes.push(...r.notes);
    const part = modulePart(r.doc);
    if (part.id !== `module:${key}`) return bad('A module in this set-up has the wrong id.');
    parts.set(key, part);
  }
  for (const p of s.placements) {
    if (!obj(p) || !str(p.id) || !p.id || ids.has(p.id) || !parts.has(p.module) || !pt(p.at) || !num(p.heading) || !num(p.z ?? 0)) return bad('A placed module is damaged.');
    ids.add(p.id);
    const part = parts.get(p.module);
    partDefs[part.id] = part;
    pieces.push({ id: p.id, part: part.id, layer: layers.has(p.layer) ? p.layer : doc.activeLayer, at: [p.at[0], p.at[1]], heading: norm360(p.heading), style: 'normal', glued: !!p.glued, label: str(p.label) ? p.label : '', z: p.z ?? 0 });
  }
  const { modules, placements, moduleJoints, ...setup } = s;
  let d = { ...doc, setup, pieces, partDefs };
  for (const j of list(moduleJoints)) {
    const [a, b] = [j?.a, j?.b].map((e, i) => (j?.onTrack?.[i] ? [e?.[0], `${e?.[1]}:${j.onTrack[i]}`] : [e?.[0], e?.[1]]));
    const ok = [a, b].every(([id, e]) => { const p = D.pieceOf(d, id), q = p && D.partOf(d, p); return q?.kind === 'module' && Object.hasOwn(q.ends, e) && D.isOpen(d, p, e); });
    if (!ok) { notes.push('A joint of the set-up refers to a module end that is not there or is used twice; it was left out.'); continue; }
    const m = mate(D.partOf(d, D.pieceOf(d, a[0])), a[1], D.partOf(d, D.pieceOf(d, b[0])), b[1]);
    if (!m.ok) { notes.push(`Two modules were left apart: ${m.reason}.`); continue; }
    if (!fits(d, a, b)) { notes.push('A joint of the set-up no longer fits; it was left open.'); continue; }
    d = D.connect(d, a, b);
  }
  return { doc: d, errors: [], notes };
}
