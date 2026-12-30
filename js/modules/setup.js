// Everything a set-up reports: problems at its joints, closure gaps, sizes, through tracks
// and the inventory. Works on the set-up plan as it is held in memory (convert.js).
import * as D from '../core/doc.js';
import { wrap180, forward, leftOf, polygonArea, emptyBox, growBox } from '../core/geom.js';
import { mate, faceName, isTrackEnd, lanePairs, singleDouble } from './mate.js';
import { placedHeights, flatten } from './convert.js';
import { reversingNotes } from '../core/polarity.js';
import { checkModule, summary } from './rules.js';
import { profileOf } from './profile.js';
import { formatLength } from '../core/units.js';

export const modulesOf = (doc) => doc.pieces.filter((p) => D.partOf(doc, p).kind === 'module');
export const titleOf = (doc, p) => p.label || D.partOf(doc, p).number;
export const jointsOf = (doc) => doc.joints.filter((j) => [j.a, j.b].every(([id]) => D.partOf(doc, D.pieceOf(doc, id)).kind === 'module'));
const partFor = (doc, id) => D.partOf(doc, D.pieceOf(doc, id));

// ---- closing a loop --------------------------------------------------------

const NEAR = 600, OVERLAP = 60;
/**
 * For every chain of modules whose two ends nearly meet: the gap, seen from the last end.
 * along: still missing in the direction of the track (negative: overlap); across: to the left.
 */
export function closureGaps(doc) {
  const open = D.openEnds(doc).filter((e) => partFor(doc, e.id).kind === 'module'), out = [], group = new Map();
  for (const e of open) if (!group.has(e.id)) { const g = D.connected(doc, [e.id]); for (const id of g) group.set(id, g); }
  for (let i = 0; i < open.length; i++) for (let k = i + 1; k < open.length; k++) {
    const a = open[i], b = open[k], g = group.get(a.id);
    if (a.id === b.id || g !== group.get(b.id) || g.size < 3) continue;
    const [p, q] = [partFor(doc, a.id), partFor(doc, b.id)];
    if (!mate(p, a.end, q, b.end).ok) continue;
    // Seen from the end placed last, so that the numbers say how much its chain lacks.
    const order = (e) => doc.pieces.findIndex((x) => x.id === e.id), [to, from] = order(a) < order(b) ? [a, b] : [b, a];
    const dx = to.x - from.x, dy = to.y - from.y, f = forward(from.h), l = leftOf(from.h);
    const gap = { from, to, distance: Math.hypot(dx, dy), along: dx * f[0] + dy * f[1], across: dx * l[0] + dy * l[1], angle: wrap180(from.h + 180 - to.h), vector: [dx, dy], ids: g };
    if (gap.distance < NEAR && gap.along > -OVERLAP && Math.abs(gap.angle) < 15) out.push(gap);
  }
  return out.sort((a, b) => a.distance - b.distance).filter((g, i, all) => all.findIndex((h) => h.ids === g.ids) === i);
}
/** T-TRAK: filler track that closes the gap, and the straight modules beside which it goes. */
export function fillerFor(doc, gap) {
  if (doc.setup.standard !== 't-trak' || Math.abs(gap.angle) > 0.5) return null;
  const n = Math.round(gap.distance / 33);
  if (n < 1 || Math.abs(gap.distance - 33 * n) > 0.5 || Math.min(Math.abs(gap.along), Math.abs(gap.across)) > 0.5) return null;
  // Walk the chain from its first end to the last and look for sides that run towards the gap.
  const L = D.links(doc), u = gap.vector.map((v) => v / gap.distance), beside = [], corners = [];
  let cur = { id: gap.to.id, end: gap.to.end };
  const seen = new Set();
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    const p = D.pieceOf(doc, cur.id), exit = D.mainExit(D.partOf(doc, p), cur.end);
    if (!exit) break;
    const a = D.endPose(doc, cur.id, cur.end), b = D.endPose(doc, cur.id, exit), way = forward(b.h);
    if (Math.abs(wrap180(a.h + 180 - b.h)) < 0.1) { if (way[0] * u[0] + way[1] * u[1] > 0.99) beside.push(titleOf(doc, p)); } else corners.push(titleOf(doc, p));
    cur = L.get(D.endKey(cur.id, exit));
  }
  return { count: n, per: 33, total: 33 * n, beside: [...new Set(beside)] };
}

// ---- problems --------------------------------------------------------------

/** Open module ends that touch although nothing joins them. */
function touching(doc) {
  const open = D.openEnds(doc).filter((e) => partFor(doc, e.id).kind === 'module'), out = [];
  for (let i = 0; i < open.length; i++) for (let k = i + 1; k < open.length; k++) {
    const a = open[i], b = open[k];
    if (a.id === b.id || Math.abs(wrap180(a.h + 180 - b.h)) > 1) continue;
    const dx = b.x - a.x, dy = b.y - a.y, f = forward(a.h), l = leftOf(a.h), along = dx * f[0] + dy * f[1], across = Math.abs(dx * l[0] + dy * l[1]);
    const [fa, fb] = [partFor(doc, a.id).faces[a.end], partFor(doc, b.id).faces[b.end]];
    if (Math.abs(along) <= 3 && across < (fa.width + fb.width) / 2 - 1) out.push({ a, b, across });
  }
  return out;
}
const cache = new WeakMap();
/** [{level: error | warning | info, text, ids, x, y}] */
export function setupIssues(doc, unit = 'mm') {
  const hit = cache.get(doc);
  if (hit?.unit === unit) return hit.list;
  const out = [], len = (v) => formatLength(v, unit, unit === 'mm' ? 2 : 3), at = (id, end) => { const e = D.endPose(doc, id, end); return { x: e.x, y: e.y }; }, H = placedHeights(doc), said = new Map();
  const add = (level, text, ids, where) => {
    // The same remark at many joints is one line with a count.
    const k = `${level}|${text}`, old = said.get(k);
    if (old) { old.count++; old.ids.push(...ids); return; }
    const row = { level, text, ids: [...ids], count: 1, ...where };
    said.set(k, row);
    out.push(row);
  };
  for (const j of jointsOf(doc)) {
    const m = mate(partFor(doc, j.a[0]), j.a[1], partFor(doc, j.b[0]), j.b[1]), ids = [j.a[0], j.b[0]], where = at(...j.a), r = D.residual(doc, j);
    for (const t of m.warnings) add('warning', t, ids, where);
    for (const t of m.infos) add('info', t, ids, where);
    if (r.distance > 0.01 || r.angle > 0.001) add('info', `A joint closes with ${len(r.distance)} and ${r.angle.toFixed(3)}° to spare.`, ids, where);
  }
  for (const j of H.clashes) { const d = Math.abs(zAt(doc, H, j.a) - zAt(doc, H, j.b)); add('error', `Two ends meet at different heights: ${len(d)} apart.`, [j.a[0], j.b[0]], at(...j.a)); }
  const gaps = closureGaps(doc), known = (t) => gaps.some((g) => [g.from.id, g.to.id].includes(t.a.id) && [g.from.id, g.to.id].includes(t.b.id));
  for (const t of touching(doc)) {
    // A chain that nearly closes is reported as a gap instead.
    if (known(t)) continue;
    const [pa, pb] = [partFor(doc, t.a.id), partFor(doc, t.b.id)], m = mate(pa, t.a.end, pb, t.b.end), names = `${titleOf(doc, D.pieceOf(doc, t.a.id))} and ${titleOf(doc, D.pieceOf(doc, t.b.id))}`;
    const single = pa.standard === 'free-trak' && pb.standard === 'free-trak' && pa.faces[t.a.end].lanes.length !== pb.faces[t.b.end].lanes.length;
    add('error', `${single ? `${singleDouble('free-trak')}: the` : 'The'} end plates of ${names} meet, but no track connects. ${m.ok ? 'Move one of them until they join.' : `${m.reason}.`}`, [t.a.id, t.b.id], { x: t.a.x, y: t.a.y });
  }
  for (const p of modulesOf(doc)) {
    const part = D.partOf(doc, p), profile = profileOf(part.standard, part.class);
    if (!profile?.maxHeight) continue;
    for (const f of Object.values(part.faces)) {
      const z = H.z.get(p.id) + f.z, hi = profile.rules.find((r) => r.check === 'railHeight' && r.max), lo = profile.rules.find((r) => r.check === 'railHeight' && r.min);
      if (z > profile.maxHeight + 0.1) add('error', `${profile.name} ${profile.version}, ${hi.clause}: rail height ${len(z)} is above the limit of ${len(profile.maxHeight)}.`, [p.id], at(p.id, f.id));
      if (z < profile.standHeight - 0.1) add('error', `${profile.name} ${profile.version}, ${lo.clause}: rail height ${len(z)} is below ${len(profile.standHeight)}.`, [p.id], at(p.id, f.id));
    }
  }
  const odd = modulesOf(doc).filter((p) => { const q = D.partOf(doc, p); return profileOf(q.standard)?.types.find((t) => t.id === q.type)?.nonStandard; });
  if (odd.length % 2) { const p = odd[0], rule = profileOf('t-trak').rules.find((r) => r.id === 'TT-P1'); add('warning', `T-TRAK ${profileOf('t-trak').version}, ${rule.clause}: non-standard modules come in pairs or with filler track; there ${odd.length === 1 ? 'is one' : `are ${odd.length}`}.`, odd.map((q) => q.id), { x: p.at[0], y: p.at[1] }); }
  const flat = flatten(doc), of = new Map(flat.pieces.map((p) => [p.id, p.of || p.id]));
  for (const n of reversingNotes(flat, (v) => formatLength(v, unit, unit === 'mm' ? 0 : 1))) add(n.level === 'advice' ? 'info' : n.level, n.text, [...new Set(n.ids.map((id) => of.get(id)))], { x: n.x, y: n.y });
  cache.set(doc, { unit, list: out });
  return out;
}
const zAt = (doc, H, [id, end]) => H.z.get(id) + partFor(doc, id).faces[faceName(end)].z;

// ---- sizes -----------------------------------------------------------------

function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const half = (list) => { const out = []; for (const q of list) { while (out.length > 1 && turn(out.at(-2), out.at(-1), q) <= 1e-9) out.pop(); out.push(q); } return out.slice(0, -1); };
  return p.length < 3 ? p : [...half(p), ...half([...p].reverse())];
}
/** Smallest rectangle around points: one of its sides lies on the hull. */
export function smallestRectangle(pts) {
  const h = hull(pts);
  let best = null;
  h.forEach((a, i) => {
    const b = h[(i + 1) % h.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d < 1e-6) return;
    const u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], s = h.map((p) => p[0] * u[0] + p[1] * u[1]), t = h.map((p) => p[1] * u[0] - p[0] * u[1]), w = Math.max(...s) - Math.min(...s), k = Math.max(...t) - Math.min(...t);
    if (!best || w * k < best.area - 1e-6) best = { size: [Math.max(w, k), Math.min(w, k)], area: w * k, angle: (Math.atan2(u[1], u[0]) * 180) / Math.PI };
  });
  return best;
}
export function setupSize(doc) {
  const all = modulesOf(doc), b = emptyBox(), pts = [];
  let area = 0;
  for (const p of all) { const o = D.geomOf(doc, p).outline; area += Math.abs(polygonArea(o)); for (const q of o) { growBox(b, ...q); pts.push(q); } }
  if (!all.length) return null;
  return { box: b, size: [b.x2 - b.x1, b.y2 - b.y1], tight: smallestRectangle(pts).size, area };
}

// ---- track through the set-up ----------------------------------------------

/**
 * Main tracks followed from module to module: [{len, loop, turns, modules, ends}], `turns` being the
 * number of balloon loops at which a train comes back on the same track, and `open`, the
 * main tracks that stop at a module end: [{id, face, lane, joined}].
 */
export function throughTracks(doc) {
  const mates = new Map(), key = (id, lane) => `${id}|${lane}`, seen = new Set(), tracks = [], open = [];
  for (const j of jointsOf(doc)) for (const [a, b] of lanePairs(partFor(doc, j.a[0]), j.a[1], partFor(doc, j.b[0]), j.b[1])) { mates.set(key(j.a[0], a.id), [j.b[0], b.id]); mates.set(key(j.b[0], b.id), [j.a[0], a.id]); }
  const ways = new Map();
  for (const p of modulesOf(doc)) {
    for (const t of checkModule(D.partOf(doc, p).plan).through) {
      if (!t.to) continue;
      ways.set(key(p.id, t.from), { to: [p.id, t.to], len: t.len, back: t.back });
      if (!ways.has(key(p.id, t.to))) ways.set(key(p.id, t.to), { to: [p.id, t.from], len: t.len });
    }
    for (const f of Object.values(D.partOf(doc, p).faces)) for (const l of f.lanes) if (l.role === 'main' && !mates.has(key(p.id, l.id))) open.push({ id: p.id, face: f.id, lane: l.id, joined: !D.isOpen(doc, p, f.id) });
  }
  const walk = (start) => {
    let cur = start, len = 0, n = 0, turns = 0;
    for (;;) {
      const w = ways.get(key(...cur));
      if (!w || seen.has(key(...cur))) return { len, modules: n, turns, loop: !!w && n > 0 && key(...cur) === key(...start), end: cur };
      seen.add(key(...cur)); seen.add(key(...w.to));
      len += w.len; n++; if (w.back) turns++;
      const next = mates.get(key(...w.to));
      if (!next || (w.back && n > 1)) return { len, modules: n, turns, loop: false, end: w.to };
      if (key(...next) === key(...start)) return { len, modules: n, turns, loop: true };
      cur = next;
    }
  };
  // Runs with an end first, then those between balloon loops; what is left over runs in circles.
  for (const o of [...open, ...[...ways].filter(([, w]) => w.back).map(([k]) => { const i = k.lastIndexOf('|'); return { id: k.slice(0, i), lane: k.slice(i + 1) }; })]) if (!seen.has(key(o.id, o.lane)) && ways.has(key(o.id, o.lane))) tracks.push(walk([o.id, o.lane]));
  for (const k of ways.keys()) if (!seen.has(k)) { const i = k.lastIndexOf('|'), t = walk([k.slice(0, i), k.slice(i + 1)]); if (t.modules) tracks.push(t); }
  return { tracks, open };
}

// ---- results ---------------------------------------------------------------

export function inventory(doc) {
  const rows = new Map();
  for (const p of modulesOf(doc)) {
    const part = D.partOf(doc, p);
    if (!rows.has(part.id)) {
      const m = part.plan.module, c = checkModule(part.plan), profile = profileOf(m.standard, m.class);
      rows.set(part.id, { part, ids: [], number: m.number || '', name: part.name, owner: m.owner || '', type: profile?.types.find((t) => t.id === m.type)?.name || m.type, standard: profile ? `${profile.name}${profile.className ? ` ${profile.className}` : ''}` : m.standard, size: part.size, rules: summary(c.counts), waivers: m.waivers });
    }
    rows.get(part.id).ids.push(p.id);
  }
  return [...rows.values()].map((r) => ({ ...r, count: r.ids.length })).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}
/** Bridge rails: two for every track at every joint, where the rails stop short of the end. */
export function bridgeRails(doc) {
  let n = 0;
  for (const j of jointsOf(doc)) { const [a, b] = [j.a, j.b].map(([id, e]) => ({ part: partFor(doc, id), face: partFor(doc, id).faces[faceName(e)] })); if (a.face.railInset > 1 && b.face.railInset > 1) n += 2 * lanePairs(a.part, j.a[1], b.part, j.b[1]).length; }
  return n;
}
export function results(doc, unit = 'mm') {
  const H = placedHeights(doc), z = modulesOf(doc).flatMap((p) => Object.values(D.partOf(doc, p).faces).map((f) => H.z.get(p.id) + f.z));
  return { size: setupSize(doc), ...throughTracks(doc), gaps: closureGaps(doc), issues: setupIssues(doc, unit), inventory: inventory(doc), bridgeRails: bridgeRails(doc), heights: z.length ? [Math.min(...z), Math.max(...z)] : null, count: modulesOf(doc).length };
}

// ---- lists -----------------------------------------------------------------

const cell = (v) => { const t = typeof v === 'string' && /^[=+\-@\t]/.test(v) ? `'${v}` : String(v); return `"${t.replace(/"/g, '""')}"`; };
export const csv = (rows) => `${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
export const inventoryCsv = (doc, unit) => {
  const len = (v) => +(v / (unit === 'mm' || unit === 'cm' ? 1 : 25.4)).toFixed(3), sign = unit === 'mm' || unit === 'cm' ? 'mm' : 'in';
  return csv([['Number', 'Name', 'Owner', 'Standard', 'Type', `Length (${sign})`, `Depth (${sign})`, 'Count', 'Rules', 'Accepted deviations'], ...inventory(doc).map((r) => [r.number, r.name, r.owner, r.standard, r.type, len(r.size[0]), len(r.size[1]), r.count, [r.rules.text, r.rules.hand].filter(Boolean).join('; '), r.waivers.map((w) => `${w.rule}${w.reason ? `: ${w.reason}` : ''}`).join('; ')])]);
};

// ---- adding a module -------------------------------------------------------

/** Ways to attach a part at an open module end, in the order R goes through them: [{end, target}]. */
export function attachments(doc, part, target) {
  const other = partFor(doc, target.id), face = faceName(target.end), goals = isTrackEnd(target.end) ? [target.end, ...Object.keys(other.ends).filter((e) => faceName(e) === face && e !== target.end)] : Object.keys(other.ends).filter((e) => faceName(e) === face), out = [];
  for (const end of Object.keys(part.ends)) for (const goal of goals) if (mate(part, end, other, goal).ok) out.push({ end, target: { id: target.id, end: goal } });
  return out;
}
/** Why nothing fits: the reason for the plain combination of ends. */
export function refusal(doc, part, target) {
  const other = partFor(doc, target.id), reasons = Object.keys(part.ends).filter((e) => !isTrackEnd(e)).map((e) => mate(part, e, other, faceName(target.end)).reason).filter(Boolean);
  return reasons[0] || 'These ends do not fit';
}
