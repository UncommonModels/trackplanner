// Makes a new module: board, interfaces with their lanes, and starter track.
import * as D from '../core/doc.js';
import { compose, emptyBox, growBox } from '../core/geom.js';
import { chainLength, splitChain } from '../core/path.js';
import { moduleShape, paramsOf, placeFace } from './shape.js';
import { typeOf } from './profile.js';
import { syncLanes, laneId } from './convert.js';

const MARGIN = 100, STEP = 0.5;
/** Fewest pieces whose sizes add up to `want`; of equal numbers the one with the longest pieces. */
function combine(sizes, want, step) {
  const n = Math.round(want / step);
  if (Math.abs(n * step - want) > 1e-6 || n < 0) return null;
  const units = sizes.map((s) => Math.round(s / step)), cost = [0], from = [];
  for (let i = 1; i <= n; i++) {
    cost[i] = Infinity;
    units.forEach((u, k) => { if (u <= i) { const c = cost[i - u] + 1 - 1e-3 * (u / n) ** 2; if (c < cost[i] - 1e-12) { cost[i] = c; from[i] = k; } } });
  }
  if (!Number.isFinite(cost[n])) return null;
  const out = [];
  for (let i = n; i > 0; i -= units[from[i]]) out.push(from[i]);
  return out.sort((a, b) => units[b] - units[a]);
}
const TIERS = [['20-000', '20-010', '20-020'], ['20-000', '20-010', '20-020', '20-030', '20-040'], ['20-000', '20-010', '20-020', '20-030', '20-040', '20-091/S45', '20-092/S38', '20-092/S33', '20-091/S29']];
const CURVES = ['20-150', '20-160', '20-140', '20-130', '20-132', '20-121', '20-120', '20-111', '20-110', '20-101', '20-100', '20-171', '20-170'];
/** The way through the T-TRAK junction needs one adjustable piece: 2 x 248 + 101. */
const EXPANSION = { number: '20-050', length: 101 };

/** Track of one path in sectional Kato pieces: [{part, end, shape}] or null when none fit. */
export function fillKato(segs, find, tiers = TIERS) {
  const out = [];
  for (const g of segs) {
    let list = null;
    if (g.t === 'line') {
      for (const tier of tiers) {
        const parts = tier.map((n) => find(`kato-n/${n}`)), pick = combine(parts.map((p) => p.length), g.len, STEP);
        if (pick) { list = pick.map((k) => ({ part: parts[k], end: 'A' })); break; }
      }
    } else if (g.t === 'arc') {
      const parts = CURVES.map((n) => find(`kato-n/${n}`)).filter((p) => Math.abs(p.radius - g.r) < 1e-6), pick = parts.length && combine(parts.map((p) => p.angle), Math.abs(g.a), 1);
      if (pick) list = pick.map((k) => ({ part: parts[k], end: g.a > 0 ? 'A' : 'B' }));
    }
    if (!list) return null;
    out.push(...list);
  }
  return out;
}
/**
 * Track piece by piece: every curve and straight in sectional track where that fits, a straight of
 * an odd length with one adjustable piece, and flexible track for what is left.
 */
export function fillPieces(segs, find) {
  const out = [], loose = [];
  const flush = () => { if (loose.length) out.push({ flex: true, end: 'A', shape: { segs: loose.splice(0) } }); };
  for (const g of segs) {
    const kato = fillKato([g], find), odd = !kato && g.t === 'line' && withExpansion(g.len, find);
    if (kato || odd) { flush(); out.push(...(kato || odd)); } else loose.push(g);
  }
  flush();
  return out;
}
function withExpansion(len, find) {
  const x = find(`kato-n/${EXPANSION.number}`);
  let best = null;
  for (const tier of TIERS) {
    const parts = tier.map((n) => find(`kato-n/${n}`));
    for (let rest = Math.max(0, Math.ceil((len - x.maxLength) / STEP) * STEP); rest <= len - x.minLength + 1e-9; rest += STEP) {
      const pick = combine(parts.map((p) => p.length), rest, STEP);
      if (pick && (!best || pick.length < best.length - 1)) { best = pick.map((k) => ({ part: parts[k], end: 'A' })); best.push({ part: x, end: 'A', shape: { segs: [{ t: 'line', len: len - rest }] } }); }
    }
    if (best) return best;
  }
  return null;
}
/**
 * Where no sectional pieces fit, still end in Unitrack: straight pieces at both ends of a
 * path that begins and ends straight, with flexible track for the middle.
 */
function endPieces(segs, find) {
  const first = segs[0], last = segs.at(-1), sizes = TIERS[0].map((n) => find(`kato-n/${n}`)), pick = (len) => sizes.find((p) => p.length <= len + 1e-9);
  if (first.t !== 'line' || last.t !== 'line') return null;
  const one = segs.length === 1, a = pick(one ? first.len / 2 - 10 : first.len), b = pick(one ? first.len / 2 - 10 : last.len);
  if (!a || !b) return null;
  const [, rest] = splitChain(segs, a.length), [middle] = splitChain(rest, chainLength(rest) - b.length);
  return { a, b, middle };
}
/** Cut a path into lengths of flexible track. */
function stockLengths(segs, max) {
  const len = chainLength(segs), n = Math.max(1, Math.ceil(len / max - 1e-9)), last = len - (n - 1) * max, each = last < 60 && n > 1 ? len / n : max, out = [];
  let rest = segs;
  for (let i = 1; i < n; i++) { const [a, b] = splitChain(rest, each); out.push(a); rest = b; }
  return [...out, rest];
}

/**
 * Lay one path that starts at the open end `from` = [piece, end]; returns {doc, ids, last}.
 * levels: list of paths to be laid as separate pieces, so that heights can change between them.
 */
function lay(doc, segs, find, profile, from, levels) {
  const ids = [], kato = !levels && profile.track.fill === 'kato-n' && fillKato(segs, find);
  let d = doc, last = from;
  const put = (part, end, extra = {}) => {
    const r = D.addPiece(d, part, D.poseAtEnd(part, end, D.endPose(d, ...last), extra.shape), extra);
    d = D.connect(r.doc, [r.piece.id, end], last);
    ids.push(r.piece.id);
    last = [r.piece.id, end === 'A' ? 'B' : 'A'];
  };
  const ends = !kato && !levels && profile.track.fill === 'kato-n' && endPieces(segs, find);
  if (ends) put(ends.a, 'A');
  if (kato) for (const k of kato) put(k.part, k.end);
  else { const flex = find(profile.track.flex); for (const run of levels || [ends ? ends.middle : segs]) for (const s of stockLengths(run, D.maxLength(d.settings, flex))) put(flex, 'A', { shape: { segs: s } }); }
  if (ends) put(ends.b, 'A');
  return { doc: d, ids, last };
}

/** Lay one run of steps (many-ends.js). `laid` keeps the pieces that later runs start from. */
function layRun(doc, run, find, profile, laid) {
  const spot = (e) => (typeof e === 'string' ? [laneId(e), 'A'] : [laid.get(e[0]), e[1]]), ids = [], T = profile.turnout;
  let d = doc, last = spot(run.from), gap = false;
  const put = (part, end, leave, shape) => {
    const extra = shape ? { shape } : {}, r = D.addPiece(d, part, D.poseAtEnd(part, end, D.endPose(d, ...last), shape), extra);
    d = D.connect(r.doc, [r.piece.id, end], last, gap ? { isolated: true } : {});
    gap = false;
    ids.push(r.piece.id);
    last = [r.piece.id, leave];
    return r.piece.id;
  };
  for (const s of run.steps) {
    if (s.gap) gap = true;
    else if (s.turnout) laid.set(s.key, put(find(T[s.turnout]), s.enter || 'A', s.enter === 'B' ? 'A' : 'B'));
    else if (s.cross) laid.set(s.key, put(find(profile.cross.part), 'A', 'B'));
    else if (s.buffer) put(find(profile.buffer.part), 'A', null);
    else for (const q of fillPieces(s.segs, find)) {
      if (!q.flex) { put(q.part, q.end, q.end === 'A' ? 'B' : 'A', q.shape); continue; }
      const flex = find(profile.track.flex);
      for (const segs of stockLengths(q.shape.segs, D.maxLength(d.settings, flex))) put(flex, 'A', 'B', { segs });
    }
  }
  d = D.autoConnect(d, ids);
  if (!run.to) return { doc: d, missed: false };
  const goal = spot(run.to), free = (e) => !D.links(d).has(D.endKey(...e));
  // Flexible track is of no make, so it is joined by name.
  if (last[1] && free(last) && free(goal)) { const r = D.residual(d, { a: last, b: goal }); if (r.distance < 0.05 && r.angle < 0.05) d = D.connect(d, last, goal); }
  const o = last[1] && D.links(d).get(D.endKey(...last)), met = !!o && o.id === goal[0] && o.end === goal[1];
  if (met && run.gapAtEnd) d = { ...d, joints: d.joints.map((j) => (j === o.joint ? { ...j, isolated: true } : j)) };
  return { doc: d, missed: !met };
}

/**
 * {doc, error, notes, shape}. find(id) gives library parts; they have to be loaded before.
 * options: {starter: lay track, title, app, now, id}.
 */
export function createModule(profile, type, given, find, { starter = true, title = '', app = '', now, id = D.uuid() } = {}) {
  const params = paramsOf(profile, type, given), shape = moduleShape(profile, type, given), t = typeOf(profile, type);
  if (shape.error) return { error: shape.error, shape };
  const b = emptyBox();
  // Travel runs to the right on the screen: +f is +x and +l is up.
  const world = ([f, l], at) => { const p = compose(at, { f, l, turn: 0 }); return [p.x, p.y]; }, zero = { x: 0, y: 0, h: 270 };
  for (const p of [...shape.outline, ...shape.interfaces.map((i) => [i.f, i.l])]) growBox(b, ...world(p, zero));
  const pose = { x: Math.ceil(MARGIN - b.x1), y: Math.ceil(MARGIN - b.y1), h: 270 };
  let d = D.newDoc({ title: title || `${profile.name} ${t.name.toLowerCase()}`, scale: profile.scale, app, now, workArea: [Math.ceil(b.x2 - b.x1) + 2 * MARGIN, Math.ceil(b.y2 - b.y1) + 2 * MARGIN] });
  const board = D.addObject(d, 'tableTops', { points: shape.outline.map((p) => world(p, pose)), z: 0, name: 'Module board' });
  d = board.doc;
  d.module = {
    version: 1, id, revision: 1, standard: profile.id, standardVersion: profile.version, class: profile.class || null, type, name: title, owner: '', number: '', params, board: board.obj.id,
    interfaces: shape.interfaces.map((i) => { const p = placeFace(i, pose); return { id: i.id, at: [p.x, p.y], heading: p.h, z: i.z, width: i.width, height: profile.plate.height, front: i.front, faceInset: i.faceInset, railInset: i.railInset, ...(profile.slot ? { slot: { ...profile.slot } } : {}), lanes: i.lanes }; }),
    standHeight: profile.standHeight, throughRoutes: [], sectionCuts: [], holes: [], waivers: [], manualChecks: {},
  };
  d = syncLanes(d).doc;
  const notes = [];
  if (!starter) return { doc: d, notes, shape };
  const twin = type === 'large' && layDouble(d, params.radius, find);
  if (twin) return { doc: twin, notes, shape };
  const laid = new Map();
  for (const run of shape.tracks) {
    if (run.steps) {
      const r = layRun(d, run, find, profile, laid);
      d = r.doc;
      if (r.missed) notes.push(`The starter track does not reach ${typeof run.to === 'string' ? `track ${run.to}` : 'the turnout'}.`);
      continue;
    }
    const kato = profile.track.fill === 'kato-n';
    let { segs } = run, levels = null, stop = null;
    if (type === 'grade' && params.rise) levels = [params.endStraight, params.length - 2 * params.endStraight, params.endStraight].map((len) => [{ t: 'line', len }]);
    if (!run.to) {
      // The end of the line: a bumper where the system has one, and a little room behind it.
      const L = chainLength(segs);
      stop = kato ? find('kato-n/20-046') : null;
      let len = kato ? Math.floor(L - params.faceInset - stop.length - 10) : L - Math.max(20, (profile.sideZone || 0) + 10);
      while (kato && len > 124 && !fillKato([{ t: 'line', len }], find, TIERS.slice(0, 1))) len -= STEP;
      segs = [{ t: 'line', len }];
    }
    const r = profile.front && type === 'junction' && !run.segs.some((g) => g.t === 'arc') && kato ? layJunctionMain(d, run, find) : lay(d, segs, find, profile, [laneId(run.from), 'A'], levels);
    d = r.doc;
    if (levels) d = levelPoints(d, r.ids, levels, params.rise);
    if (stop) d = D.attachPart(d, stop, 'A', { id: r.last[0], end: r.last[1] }).doc;
    d = D.autoConnect(d, r.ids);
    if (run.to && !D.links(d).has(D.endKey(laneId(run.to), 'A'))) notes.push(`The starter track does not reach track ${run.to}.`);
  }
  return { doc: d, notes, shape };
}
/** Radii that Kato sells only as double curves: two of 45 degrees make the corner. */
const DOUBLE_CURVES = { 447: 'kato-n-double/20-185' };
function layDouble(doc, radius, find) {
  const part = DOUBLE_CURVES[radius] && find(DOUBLE_CURVES[radius]);
  if (!part) return null;
  const free = (d) => D.openEnds(d).length;
  for (const end of Object.keys(part.ends)) {
    let d = D.attachPart(doc, part, end, { id: laneId('A1'), end: 'A' });
    const first = d.piece.id;
    d = D.autoConnect(d.doc, [first]);
    const next = D.openEnds(d).find((e) => e.id === first);
    if (!next) continue;
    for (const e2 of Object.keys(part.ends)) {
      const r = D.attachPart(d, part, e2, { id: first, end: next.end }), all = D.autoConnect(r.doc, [r.piece.id]);
      if (free(all) === 0) return all;
    }
  }
  return null;
}
function layJunctionMain(doc, run, find) {
  const s = find('kato-n/20-000'), x = find(`kato-n/${EXPANSION.number}`), ids = [];
  let d = doc, last = [laneId(run.from), 'A'];
  for (const [part, extra] of [[s, {}], [x, { shape: { segs: [{ t: 'line', len: EXPANSION.length }] } }], [s, {}]]) {
    const r = D.addPiece(d, part, D.poseAtEnd(part, 'A', D.endPose(d, ...last)), extra);
    d = D.connect(r.doc, [r.piece.id, 'A'], last);
    ids.push(r.piece.id);
    last = [r.piece.id, 'B'];
  }
  return { doc: d, ids, last };
}
/** Fix the heights where the level ends of a grade begin. */
function levelPoints(doc, ids, levels, rise) {
  let s = 0;
  const first = chainLength(levels[0]), marks = [first, first + chainLength(levels[1])], heights = [...doc.heights];
  for (const id of ids) {
    s += D.geomOf(doc, D.pieceOf(doc, id)).len;
    marks.forEach((m, i) => { if (Math.abs(s - m) < 1e-6) heights.push({ end: [id, 'B'], z: i ? rise : 0, locked: false }); });
  }
  return { ...doc, heights };
}
/** Smallest length of a grade module: level ends plus the rise at the steepest permitted grade. */
export const gradeLength = (rise, percent, level) => (100 * Math.abs(rise)) / percent + 2 * level;
