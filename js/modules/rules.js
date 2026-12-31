// Checks a module against the rules of its standard. Rules are data (modules/*.json); each
// names one of the checks below. States: pass, info, advice, hand, warning, error, waived.
import * as D from '../core/doc.js';
import { chainMinRadius, chainLength, chainEnd, flattenChain, reverseChain } from '../core/path.js';
import { wrap180, nearestOnSegment, segmentCross, compose, tand, toLocal } from '../core/geom.js';
import { gradeOf, heightsOf } from '../core/heights.js';
import { EASE as EASE_LENGTH } from '../core/terrain.js';
import { formatLength } from '../core/units.js';
import { reversingNotes } from '../core/polarity.js';
import { isLane, laneId, laneOf, flatten } from './convert.js';
import { profileOf, citation } from './profile.js';
import { lanePose, moduleShape, widthNeeded } from './shape.js';
import { Q4_FEET_ADVICE, Q6_SHARED_OVERHANG } from './questions.js';

const WORST = ['pass', 'info', 'hand', 'advice', 'waived', 'warning', 'error'];
const EPS = 1e-6;

/** Published frog number, or one from the angle. {n, sure} */
export function frogNumber(part) {
  const m = /#(\d+(?:\.\d+)?)/.exec(part.name);
  if (m) return { n: +m[1], sure: true };
  return part.angle ? { n: 1 / (2 * tand(part.angle / 2)), sure: false } : null;
}
const TURNOUTS = new Set(['turnout', 'wye', 'threeway', 'curvedTurnout', 'doubleSlip', 'singleSlip', 'singleCrossover', 'doubleCrossover']);
const isTurnout = (part) => TURNOUTS.has(part.kind);
/** Rail code by library, where it is known. */
const CODES = { 'kato-n': 80, 'kato-n-double': 80, 'kato-unitram': 80, 'atlas-n-80': 80 };
const isKato = (part) => part.library === 'kato-n' || part.library === 'kato-n-double' || part.library === 'kato-unitram';

// ---- routes ---------------------------------------------------------------

/** All ways from one lane by length: Map "piece|exit" -> {id, from, to, route, d, prev}. */
function explore(doc, lane, avoid) {
  const L = D.links(doc), best = new Map(), first = L.get(D.endKey(laneId(lane), 'A')), todo = first ? [{ id: first.id, from: first.end, d: 0, prev: null }] : [];
  while (todo.length) {
    let k = 0;
    for (let i = 1; i < todo.length; i++) if (todo[i].d < todo[k].d) k = i;
    const cur = todo.splice(k, 1)[0], p = D.pieceOf(doc, cur.id);
    if (isLane(p.id)) continue;
    for (const r of D.geomOf(doc, p).routes) {
      const to = r.from === cur.from ? r.to : r.to === cur.from ? r.from : null;
      if (!to || best.has(D.endKey(p.id, to))) continue;
      const step = { id: p.id, from: cur.from, to, route: r, d: cur.d + r.len, prev: cur.step || null }, n = L.get(D.endKey(p.id, to));
      best.set(D.endKey(p.id, to), step);
      if (n && !avoid?.(n.id)) todo.push({ id: n.id, from: n.end, d: step.d, step });
    }
  }
  return best;
}
const unwind = (step) => { const out = []; for (let s = step; s; s = s.prev) out.unshift(s); return out; };
/** Path of a route in travel order: one list of segments. */
const segsOf = (steps) => steps.flatMap((s) => (s.route.from === s.from ? s.route.segs.map((w) => w.src || w) : reverseChain(s.route.segs.map((w) => w.src || w))));

/**
 * Through routes: the shortest way from each main lane to a main lane of another end, or
 * on a module with one end the way round to it or else the longest way in; `back` marks a way that
 * returns to its own track. A way marked by the user replaces those.
 */
export function throughRoutes(doc) {
  const m = doc.module, L = D.links(doc), out = [], seen = new Set(), marked = m.throughRoutes.map((r) => new Set(r.pieces || []));
  const main = m.interfaces.flatMap((f) => f.lanes.filter((l) => l.role === 'main').map((l) => ({ face: f.id, lane: l.id })));
  for (const { face, lane } of main) {
    const start = L.get(D.endKey(laneId(lane), 'A'));
    if (!start) continue;
    const only = marked.find((s) => s.has(start.id)), ways = explore(doc, lane, only && ((id) => !isLane(id) && !only.has(id)));
    let best = null;
    for (const [k, step] of ways) {
      const o = L.get(k), end = o && isLane(o.id) ? laneOf(o.id) : null, hit = end && main.find((q) => q.lane === end && q.face !== face);
      if (hit && (!best || step.d < best.step.d)) best = { step, to: hit.lane };
    }
    if (!best && m.interfaces.length === 1) {
      const home = (k) => { const o = L.get(k); return o && isLane(o.id) && main.some((q) => q.lane === laneOf(o.id)) ? laneOf(o.id) : null; }, round = [...ways].filter(([k]) => home(k)).sort((a, b) => a[1].d - b[1].d)[0];
      if (round) best = { step: round[1], to: home(round[0]) };
      else for (const step of ways.values()) if (!best || step.d > best.step.d) best = { step, to: null };
    }
    if (!best) { out.push({ from: lane, to: null, steps: [], broken: true }); continue; }
    const key = [lane, best.to].sort().join();
    if (best.to && seen.has(key)) continue;
    seen.add(key);
    const steps = unwind(best.step);
    out.push({ from: lane, to: best.to, steps, len: best.step.d, segs: segsOf(steps), marked: !!only, back: best.to === lane });
  }
  return out;
}

// ---- measuring ------------------------------------------------------------

/** Straight and level distance from a lane inward: {len, why, id}. */
function straightFrom(doc, face, lane) {
  const L = D.links(doc), H = heightsOf(doc), p0 = lanePose(face, lane.offset), way = p0.h + 180;
  let cur = L.get(D.endKey(laneId(lane.id), 'A')), len = 0;
  if (!cur) return null;
  const z0 = H.z(cur.id, cur.end), seen = new Set();
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    const p = D.pieceOf(doc, cur.id), part = D.partOf(doc, p), g = D.geomOf(doc, p);
    if (isTurnout(part)) return { len, why: 'a turnout starts', id: p.id };
    const r = g.routes.find((q) => q.from === cur.end || q.to === cur.end), segs = r.from === cur.end ? r.segs : reverseWorld(r.segs), to = r.from === cur.end ? r.to : r.from;
    for (const w of segs) {
      if (w.t !== 'line' || Math.abs(wrap180(w.h1 - way)) > 0.05) return { len, why: 'a curve starts', id: p.id };
      if (Math.abs(H.z(p.id, to) - z0) > 1e-6) return { len, why: 'the grade starts', id: p.id };
      len += w.len;
    }
    cur = L.get(D.endKey(p.id, to));
    if (cur && isLane(cur.id)) return { len, whole: true };
  }
  return { len, why: 'the track ends', id: [...seen].at(-1), end: true };
}
/** Straight pieces of a placed route seen from its other end. */
const reverseWorld = (segs) => segs.map((w) => ({ ...w, h1: w.h2 + 180, h2: w.h1 + 180 })).reverse();

/** Distance from every lane to the first turnout: {len, id}. */
function firstTurnout(doc, lane) {
  let best = null;
  for (const s of explore(doc, lane).values()) if (isTurnout(D.partOf(doc, D.pieceOf(doc, s.id)))) { const at = s.d - s.route.len; if (!best || at < best.len) best = { len: at, id: s.id }; }
  return best;
}
/** Shortest straight between two curves that turn opposite ways. */
function reverseGap(route) {
  let last = 0, gap = 0, worst = null, at = 0;
  const where = [];
  for (const s of route.steps) where.push([(at += s.route.len), s.id]);
  at = 0;
  for (const g of route.segs) {
    const len = chainLength([g]), turn = g.t === 'line' || !Number.isFinite(chainMinRadius([g])) ? 0 : bendOf(g);
    if (!turn) gap += len;
    else { if (last && turn !== last && (!worst || gap < worst.len)) worst = { len: gap, id: where.find(([s]) => at < s - 1e-6)?.[1] }; last = turn; gap = 0; }
    at += len;
  }
  return worst;
}
/** Which way a curve turns overall: 1 left, -1 right. */
const bendOf = (g) => Math.sign(chainEnd([g]).turn);
const leastRadius = (route) => chainMinRadius(route.segs.map((w) => w.src || w));

/** Edges of the board that are not end plates. */
export function sideEdges(board, faces) {
  const pts = board.points, out = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length], plate = faces.some((f) => [a, b].every((q) => { const h = { x: f.at[0], y: f.at[1], h: f.heading }, d = [q[0] - h.x, q[1] - h.y], n = compose({ x: 0, y: 0, h: h.h }, { f: 1, l: 0, turn: 0 }), s = d[0] * n.x + d[1] * n.y; return Math.abs(s + f.faceInset) < 0.6 && Math.hypot(...d) < f.width + 1; }));
    if (!plate) out.push([a, b]);
  });
  return out;
}
/** Smallest distance of any track centre line to the side of the board. */
function sideDistance(doc, board, faces) {
  const edges = sideEdges(board, faces);
  let best = null;
  for (const p of doc.pieces) {
    if (isLane(p.id)) continue;
    for (const r of D.geomOf(doc, p).routes) {
      for (const q of flattenChain(r.segs)) for (const [a, b] of edges) { const n = nearestOnSegment(a[0], a[1], b[0], b[1], q[0], q[1]); if (!best || n.d < best.len) best = { len: n.d, id: p.id, x: q[0], y: q[1] }; }
    }
  }
  return best;
}
/** Ends of the cut square to a pose, across the board: [a, b] or null. */
export function chordAt(points, c) {
  let left = null, right = null;
  const reach = (l) => { const q = compose(c, { f: 0, l, turn: 0 }); return [q.x, q.y]; };
  for (const [sg, set] of [[1, (x) => { left = x; }], [-1, (x) => { right = x; }]]) {
    let near = Infinity;
    points.forEach((p, i) => { const x = segmentCross([c.x, c.y], reach(sg * 1e4), p, points[(i + 1) % points.length]), d = x && Math.hypot(x.x - c.x, x.y - c.y); if (x && d < near) { near = d; set([x.x, x.y]); } });
  }
  return left && right ? [left, right] : null;
}
/** Least width of the board, square to a centre line given by poses. */
export function leastWidth(points, poses) {
  let best = null;
  for (const c of poses) {
    const a = compose(c, { f: 0, l: 5000, turn: 0 }), b = compose(c, { f: 0, l: -5000, turn: 0 }), hits = [[], []];
    points.forEach((p, i) => { const q = points[(i + 1) % points.length], x = segmentCross([a.x, a.y], [b.x, b.y], p, q); if (x) { const l = (x.x - c.x) * (a.x - c.x) + (x.y - c.y) * (a.y - c.y); hits[l > 0 ? 0 : 1].push(Math.hypot(x.x - c.x, x.y - c.y)); } });
    if (!hits[0].length || !hits[1].length) continue;
    const w = Math.min(...hits[0]) + Math.min(...hits[1]);
    if (!best || w < best.len) best = { len: w, x: c.x, y: c.y };
  }
  return best;
}
/** Poses along the middle of the module: its own centre line, or straight between the ends. */
export function centrePoses(doc, profile) {
  const m = doc.module, A = m.interfaces[0];
  let segs = null;
  try { const s = profile && moduleShape(profile, m.type, m.params); if (s && !s.error) segs = s.centre; } catch { /* an unknown type: straight across */ }
  segs ||= [{ t: 'line', len: m.interfaces[1] ? Math.hypot(m.interfaces[1].at[0] - A.at[0], m.interfaces[1].at[1] - A.at[1]) : m.params.length || 100 }];
  const out = [], len = chainLength(segs), n = Math.max(8, Math.ceil(len / 20));
  let at = { x: A.at[0], y: A.at[1], h: A.heading + 180 }, s = 0;
  for (const g of segs) {
    const L = chainLength([g]), k = Math.max(2, Math.ceil((n * L) / len));
    for (let i = 0; i <= k; i++) { const q = compose(at, partOfSeg(g, i / k)); out.push({ x: q.x, y: q.y, h: q.h, s: s + (L * i) / k }); }
    at = compose(at, partOfSeg(g, 1));
    s += L;
  }
  return out.filter((q) => q.s > A.faceInset + 0.5 && q.s < len - (m.interfaces[1]?.faceInset ?? 0) - 0.5);
}
const partOfSeg = (g, t) => (g.t === 'line' ? { f: g.len * t, l: 0, turn: 0 } : (() => { const a = Math.abs(g.a) * t, r = (a * Math.PI) / 180, sg = Math.sign(g.a); return { f: g.r * Math.sin(r), l: sg * g.r * (1 - Math.cos(r)), turn: sg * a }; })());

// ---- the checks -----------------------------------------------------------

const list = (v) => [...new Set(v)].join(' and ');
const mains = (f) => f.lanes.filter((l) => l.role === 'main');
const byFace = (c, fn) => c.m.interfaces.map((f) => ({ f, v: fn(f) }));
/** Result from one value for each end: fails when any of them does. */
function ends(c, value, ok, show = c.len) {
  const all = byFace(c, value).filter((q) => q.v !== null && q.v !== undefined), wrong = all.filter((q) => !ok(q.v, q.f));
  if (!all.length) return { state: 'pass', value: 'none' };
  const at = wrong[0]?.f;
  return wrong.length ? { state: 'fail', value: wrong.map((q) => `${q.f.id}: ${show(q.v)}`).join(', '), at: at && { x: at.at[0], y: at.at[1] } } : { state: 'pass', value: list(all.map((q) => show(q.v))) };
}
const sizeOf = (c) => { const p = c.board.points, x = p.map((q) => q[0]), y = p.map((q) => q[1]); return [Math.max(...x) - Math.min(...x), Math.max(...y) - Math.min(...y)]; };
const skip = (c, r) => r.types && !r.types.includes(c.m.type);

const CHECKS = {
  note: () => ({ state: 'info', value: '' }),
  hand: (c, r) => ({ state: c.m.manualChecks[r.id] ? 'pass' : 'hand', value: c.m.manualChecks[r.id] ? 'checked by you' : 'check by hand' }),
  setup: () => ({ state: 'info', value: 'looked at in the set-up' }),
  moduleWidth(c, r) { const w = leastWidth(c.board.points, c.poses); return w ? { state: w.len >= r.min - EPS ? 'pass' : 'fail', value: c.len(w.len), at: w } : { state: 'hand', value: 'check by hand' }; },
  sectionWidth(c, r) {
    const cuts = c.m.sectionCuts.map((q) => ({ len: Math.hypot(q.a[0] - q.b[0], q.a[1] - q.b[1]), x: (q.a[0] + q.b[0]) / 2, y: (q.a[1] + q.b[1]) / 2 })), bad = cuts.find((q) => q.len < r.min - EPS);
    return cuts.length ? { state: bad ? 'fail' : 'pass', value: list(cuts.map((q) => c.len(q.len))), at: bad } : { state: 'pass', value: 'in one piece' };
  },
  plateWidth: (c, r) => ends(c, (f) => f.width, (v) => v >= r.min - EPS && v <= r.max + EPS),
  plateHeight: (c, r) => ends(c, (f) => f.height, (v) => Math.abs(v - r.value) <= r.tol + EPS),
  plateSize(c, r) {
    const pick = (f) => (r.tracks && mains(f).length !== r.tracks ? null : [f.width, f.height]), okW = (w) => (r.widths ? r.widths.some((x) => Math.abs(w - x) <= r.tol) : r.minWidth ? w >= r.minWidth - EPS : Math.abs(w - r.width) <= r.tol + EPS);
    const out = ends(c, pick, ([w, h]) => okW(w) && Math.abs(h - r.height) <= r.tol + EPS, ([w, h]) => `${c.len(w)} × ${c.len(h)}`);
    if (out.state === 'pass' && r.adviseWidth && c.m.interfaces.some((f) => f.width < r.adviseWidth - r.tol)) return { ...out, state: 'warning' };
    return out;
  },
  slot(c, r) {
    if (!c.m.interfaces.some((f) => f.slot)) return { state: 'hand', value: 'check by hand' };
    return ends(c, (f) => f.slot?.[r.part], (v) => (r.min === undefined || v >= r.min - EPS) && (r.above === undefined || v > r.above) && (r.max === undefined || v <= r.max + EPS));
  },
  mainCentred(c, r) {
    const unlaid = [], off = ends(c, (f) => (r.only && mains(f).length !== r.only ? null : mains(f)), (l) => {
      if (!r.counts.includes(l.length)) return false;
      const mid = l.reduce((n, q) => n + q.offset, 0) / l.length;
      return r.value ? l.every((q) => Math.abs(Math.abs(q.offset) - r.value) <= r.tol) : Math.abs(mid) <= r.tol;
    }, (l) => (r.value ? l.map((q) => c.len(Math.abs(q.offset))).join(' / ') : `${l.length} at ${c.len(l.reduce((n, q) => n + q.offset, 0) / l.length)}`));
    if (off.state !== 'pass' || !r.make) return off;
    for (const f of c.m.interfaces) for (const l of mains(f)) { const o = c.L.get(D.endKey(laneId(l.id), 'A')); if (o && !isKato(D.partOf(c.doc, D.pieceOf(c.doc, o.id)))) unlaid.push(o.id); }
    return unlaid.length ? { state: 'fail', value: 'a main track ends in other track than Unitrack', ids: unlaid } : off;
  },
  make(c) {
    const bad = c.m.interfaces.flatMap((f) => f.lanes.map((l) => c.L.get(D.endKey(laneId(l.id), 'A'))).filter((o) => o && !isKato(D.partOf(c.doc, D.pieceOf(c.doc, o.id)))).map((o) => o.id));
    return bad.length ? { state: 'fail', value: 'other track at an end', ids: bad } : { state: 'pass', value: 'Kato Unitrack' };
  },
  spacing(c, r) {
    const gaps = (f) => { const o = f.lanes.map((l) => l.offset).sort((a, b) => b - a); return o.length < 2 ? null : o.slice(1).map((v, i) => o[i] - v); };
    if (r.counts && c.m.interfaces.some((f) => !r.counts.includes(f.lanes.length))) return { state: 'fail', value: list(c.m.interfaces.map((f) => `${f.lanes.length} tracks`)) };
    return ends(c, gaps, (g) => g.every((v) => Math.abs(v - r.value) <= r.tol + EPS || (r.except && Math.abs(v - r.except) <= r.tol)), (g) => list(g.map((v) => c.len(v))));
  },
  spacingIs(c, r) { const hit = c.m.interfaces.some((f) => f.lanes.some((a) => f.lanes.some((b) => Math.abs(Math.abs(a.offset - b.offset) - r.value) <= r.tol))); return { state: hit ? 'fail' : 'pass', value: hit ? 'used here' : 'not used' }; },
  middleMain(c) {
    // One-sided extra tracks are fine: the main line is centred on the plate (questions.js, Q8).
    const bad = c.m.interfaces.find((f) => { const roles = [...f.lanes].sort((a, b) => b.offset - a.offset).map((l) => l.role === 'main'), i = roles.indexOf(true), j = roles.lastIndexOf(true); return i < 0 || roles.slice(i, j + 1).includes(false); });
    return { state: bad ? 'fail' : 'pass', value: bad ? `${bad.id}: a main track is not in the middle` : 'main tracks in the middle' };
  },
  overhang(c, r) {
    const out = ends(c, (f) => f.faceInset, (v) => v >= (r.min ?? -Infinity) - 1e-9 && v <= (r.max ?? Infinity) + 1e-9);
    if (out.state !== 'pass') return out;
    const far = c.m.interfaces.flatMap((f) => f.lanes.map((l) => ({ l, o: c.L.get(D.endKey(laneId(l.id), 'A')) }))).filter((q) => q.o && D.residual(c.doc, q.o.joint).distance > 0.01 + EPS);
    return far.length ? { state: 'fail', value: `track ${far[0].l.id} misses the joint by ${c.fine(D.residual(c.doc, far[0].o.joint).distance)}`, ids: far.map((q) => q.o.id) } : out;
  },
  overhangShared: (c) => { const r = ends(c, (f) => f.faceInset, (v) => Math.abs(v - Q6_SHARED_OVERHANG) < 1e-9); return r.state === 'pass' ? r : { ...r, value: `${r.value}. Would not meet T-TRAK, which needs at least ${c.len(1)}` }; },
  flush: (c) => { const r = ends(c, (f) => f.faceInset + f.railInset, (v) => Math.abs(v) < 0.05); return r; },
  railInset: (c, r) => ends(c, (f) => f.railInset, (v) => Math.abs(v - r.value) <= r.tol),
  turnouts(c, r) {
    const ids = r.scope === 'all' ? c.doc.pieces.map((p) => p.id) : c.through.flatMap((t) => t.steps.map((s) => s.id)), bad = [], other = [], low = [];
    let least = null;
    for (const id of new Set(ids)) {
      const part = D.partOf(c.doc, D.pieceOf(c.doc, id));
      if (!isTurnout(part)) continue;
      const q = frogNumber(part);
      if (r.make && !isKato(part)) other.push(id);
      if (!q) { bad.push(id); continue; }
      if (least === null || q.n < least) least = q.n;
      if (q.n < r.min - (q.sure ? 0 : 0.3)) (r.belowMin === 'warning' ? low : bad).push(id);
    }
    if (least === null && !bad.length) return { state: 'pass', value: 'no turnouts' };
    const value = least === null ? 'number unknown' : `smallest is #${+least.toFixed(1)}`;
    if (other.length) return { state: 'fail', value: 'not from Kato', ids: other };
    return bad.length ? { state: 'fail', value, ids: bad } : low.length ? { state: 'warning', value, ids: low } : { state: 'pass', value };
  },
  radius(c, r) {
    const all = c.through.filter((t) => t.steps.length).map((t) => ({ t, r: chainMinRadius(t.segs) })), least = Math.min(Infinity, ...all.map((q) => q.r));
    if (!all.length) return { state: 'pass', value: 'no through track yet' };
    if (!Number.isFinite(least)) return { state: 'pass', value: 'straight' };
    if (least >= r.min * (1 - 1e-6)) return { state: 'pass', value: c.len(least) };
    return { state: 'fail', value: c.len(least), ids: [...new Set(all.flatMap((q) => q.t.steps.filter((s) => leastRadius(s.route) < r.min * (1 - 1e-6)).map((s) => s.id)))] };
  },
  cornerRadii(c, r) {
    if (skip(c, r)) return null;
    const bad = [], seen = new Set();
    for (const t of c.through) for (const s of t.steps) for (const w of s.route.segs) if (w.t !== 'line') { const R = chainMinRadius([w.src]); seen.add(Math.round(R * 10) / 10); if (!r.values.some((v) => Math.abs(v - R) < 0.05)) bad.push(s.id); }
    return { state: bad.length ? 'fail' : 'pass', value: seen.size ? [...seen].map((v) => c.len(v)).join(', ') : 'none', ids: bad };
  },
  straightZone(c, r) {
    let least = null;
    for (const f of c.m.interfaces) for (const l of f.lanes) { if (r.scope === 'main' && l.role !== 'main') continue; const q = straightFrom(c.doc, f, l); if (q && !q.whole && !q.end && (!least || q.len < least.len)) least = { ...q, lane: l.id }; }
    if (!least || least.len >= r.min - 1e-6) return { state: 'pass', value: least ? c.len(least.len) : 'straight throughout' };
    return { state: 'fail', value: `${c.fine(least.len)} at ${least.lane}, where ${least.why}`, ids: [least.id] };
  },
  points(c, r) {
    let least = null;
    for (const f of c.m.interfaces) for (const l of f.lanes) { const q = firstTurnout(c.doc, l.id); if (q && (!least || q.len < least.len)) least = q; }
    return !least ? { state: 'pass', value: 'no turnouts' } : { state: least.len >= r.min - 1e-6 ? 'pass' : 'fail', value: c.len(least.len), ids: [least.id] };
  },
  reverse(c, r) {
    const all = c.through.filter((t) => t.steps.length).map(reverseGap).filter(Boolean).sort((a, b) => a.len - b.len)[0];
    return !all ? { state: 'pass', value: 'no reverse curves' } : { state: all.len >= r.min - 1e-6 ? 'pass' : 'fail', value: c.len(all.len), ids: all.id ? [all.id] : [] };
  },
  grade(c, r) {
    let worst = { g: 0 };
    for (const t of c.through) for (const s of t.steps) { const g = Math.abs(gradeOf(c.doc, D.pieceOf(c.doc, s.id), s.route)); if (g > worst.g) worst = { g, id: s.id }; }
    return { state: worst.g <= r.max + 1e-6 ? 'pass' : 'fail', value: `${worst.g.toFixed(2)} %`, ids: worst.id ? [worst.id] : [] };
  },
  heightStep(c, r) {
    const z = c.m.interfaces.map((f) => f.z), bad = z.find((v) => { const k = (v - z[0]) / r.value; return Math.abs(k - Math.round(k)) * r.value > r.tol + EPS; });
    return { state: bad === undefined ? 'pass' : 'fail', value: z.length < 2 ? 'one end' : list(z.map((v) => c.len(v - z[0]))) };
  },
  railHeight(c, r) {
    // A module sits at the nominal height with its lowest end; the set-up checks the real heights.
    const z = c.m.interfaces.map((f) => f.z), base = c.m.standHeight || r.min || r.base, lo = base, hi = base + Math.max(...z) - Math.min(...z);
    return { state: (r.min === undefined || lo >= r.min - EPS) && (r.max === undefined || hi <= r.max + EPS) ? 'pass' : 'fail', value: lo === hi ? c.len(lo) : `${c.len(lo)} to ${c.len(hi)}` };
  },
  standHeight: (c, r) => ({ state: c.m.standHeight >= r.min - 0.3 && c.m.standHeight <= r.max + EPS ? 'pass' : 'fail', value: c.len(c.m.standHeight) }),
  sideDistance(c, r) { const q = sideDistance(c.doc, c.board, c.m.interfaces); return !q ? { state: 'pass', value: 'no track' } : { state: q.len >= r.min - 1e-3 ? 'pass' : 'fail', value: c.len(q.len), ids: [q.id], at: q }; },
  laneToSide: (c, r) => ends(c, (f) => Math.min(...f.lanes.map((l) => f.width / 2 - Math.abs(l.offset))), (v) => v >= r.min - 1e-3),
  railCode(c, r) {
    const through = new Set(c.through.flatMap((t) => t.steps.map((s) => s.id))), bad = [];
    let unknown = false;
    for (const p of c.doc.pieces) {
      if (isLane(p.id)) continue;
      const code = CODES[D.partOf(c.doc, p).library];
      if (!code) { unknown = true; continue; }
      if (r.exact ? through.has(p.id) && code !== r.through : through.has(p.id) ? code < r.through : code < r.other || code > 83) bad.push(p.id);
    }
    if (bad.length) return { state: 'fail', value: `code ${CODES[D.partOf(c.doc, D.pieceOf(c.doc, bad[0])).library]}`, ids: bad };
    return unknown && !c.m.manualChecks[c.rule.id] ? { state: 'hand', value: 'not known for this track: check by hand' } : { state: 'pass', value: unknown ? 'checked by you' : 'as required' };
  },
  flexMake(c) {
    const unknown = c.doc.pieces.some((p) => !isLane(p.id) && !isKato(D.partOf(c.doc, p)) && !['atlas-n-80', 'peco-setrack-n'].includes(D.partOf(c.doc, p).library));
    return unknown && !c.m.manualChecks[c.rule.id] ? { state: 'hand', value: 'check the make by hand' } : { state: 'pass', value: unknown ? 'checked by you' : 'as required' };
  },
  deviation(c) { const n = c.m.waivers.length; return n ? { state: 'hand', value: `${n} ${n === 1 ? 'deviation' : 'deviations'}: put the label from the data sheet on the mating face` } : { state: 'pass', value: 'no deviations' }; },
  bodyLength(c, r) { if (skip(c, r)) return null; const w = sizeOf(c)[0]; return { state: r.values.some((v) => Math.abs(v - w) <= r.tol + EPS) ? 'pass' : 'fail', value: c.len(w) }; },
  bodyDepth(c, r) { if (skip(c, r)) return null; const d = sizeOf(c)[1], ok = d >= r.min - 0.5 && d <= r.max + 0.5; return { state: ok ? 'pass' : r.outside === 'info' ? 'info' : 'fail', value: ok || r.outside !== 'info' ? c.len(d) : `${c.len(d)}, outside this range; see the wider one` }; },
  body(c, r) { if (skip(c, r)) return null; const a = sizeOf(c).sort((x, y) => y - x), b = [...r.size].sort((x, y) => y - x); return { state: a.every((v, i) => Math.abs(v - b[i]) <= r.tol + EPS) ? 'pass' : 'fail', value: `${c.len(a[0])} × ${c.len(a[1])}` }; },
  bodyRadius(c, r) { if (skip(c, r)) return null; const a = sizeOf(c), s = r.sizes.find(([R]) => Math.abs(R - c.m.params.radius) < 0.5); return { state: s && a.every((v) => Math.abs(v - s[1]) <= r.tol) ? 'pass' : 'fail', value: a.map((v) => c.len(v)).join(' × ') }; },
  largeCorner(c, r) {
    if (skip(c, r)) return null;
    const outer = (c.m.params.radius || 0) + c.profile.spacing, a = sizeOf(c), ok = a.every((v) => Math.abs(v - outer - r.add) <= r.tol + EPS);
    return { state: ok ? 'info' : 'fail', value: `${a.map((v) => c.len(v)).join(' × ')}${ok ? '. A non-standard module: tell the organiser, and use it in pairs or with filler track' : ''}` };
  },
  setback(c, r) {
    const front = (f) => {
      if (f.front !== 'left' && f.front !== 'right') return null;
      // Distance from the interface point to the edge of the board on the audience's side.
      const sg = f.front === 'left' ? 1 : -1, inside = compose({ x: f.at[0], y: f.at[1], h: f.heading }, { f: -f.faceInset - 1, l: 0, turn: 0 }), far = compose(inside, { f: 0, l: sg * 2000, turn: 0 });
      const hit = c.board.points.map((p, i) => segmentCross([inside.x, inside.y], [far.x, far.y], p, c.board.points[(i + 1) % c.board.points.length])).filter(Boolean).map((x) => Math.hypot(x.x - inside.x, x.y - inside.y));
      const lane = Math.max(...f.lanes.map((l) => sg * l.offset));
      return hit.length ? Math.min(...hit) - lane - (r.roadbed ?? c.profile.roadbed / 2) : null;
    };
    return ends(c, front, (v) => Math.abs(v - r.value) <= r.tol + 1.1);
  },
};
/** 152.40 mm reads better as 152.4 mm. */
const tidy = (t) => t.replace(/(\.\d*?)0+(?=\D|$)/, '$1').replace(/\.(?=\D|$)/, '');
const TEXT = { fail: { required: 'error', recommended: 'warning', advice: 'advice' } };

const cache = new WeakMap();
/**
 * {rows: [{rule, state, value, ids, at, cite, waiver}], counts, through}. unit: for the texts.
 */
export function checkModule(doc, unit = 'mm') {
  const hit = cache.get(doc);
  if (hit?.unit === unit) return hit.result;
  const m = doc.module, profile = profileOf(m.standard, m.class);
  const result = profile ? run(doc, m, profile, unit) : { rows: [], counts: {}, through: [], unknown: true };
  cache.set(doc, { unit, result });
  return result;
}
function run(doc, m, profile, unit) {
  const board = doc.tableTops.find((t) => t.id === m.board);
  const c = {
    doc, m, profile, board: board || { points: [[0, 0], [1, 0], [1, 1]] }, L: D.links(doc), through: throughRoutes(doc), poses: [],
    len: (v) => tidy(formatLength(v, unit, unit === 'mm' ? 2 : 3)), fine: (v) => formatLength(v, unit, unit === 'mm' ? 2 : 3),
  };
  if (board) c.poses = centrePoses(doc, profile);
  const waived = new Map(m.waivers.map((w) => [w.rule, w])), rows = [];
  for (const rule of profile.rules) {
    c.rule = rule;
    const r = (CHECKS[rule.check] || CHECKS.hand)(c, rule);
    if (!r) continue;
    let state = r.state === 'fail' ? TEXT.fail[rule.level] : r.state;
    const waiver = waived.get(rule.id);
    if (waiver && (state === 'error' || state === 'warning')) state = 'waived';
    rows.push({ rule, state, value: r.value, ids: r.ids || [], at: r.at || null, cite: citation(profile, rule), waiver });
  }
  rows.push(...own(c));
  const counts = Object.fromEntries(WORST.map((s) => [s, rows.filter((r) => r.state === s).length]));
  return { rows, counts, through: c.through, profile };
}
/** Our own notes. They name no clause, because no standard asks for them. */
function own(c) {
  const out = [], note = (id, title, state, value, ids = [], at = null) => out.push({ rule: { id, title, level: 'own', original: '', limit: '' }, state, value, ids, at, cite: 'Planner' });
  const loose = c.m.interfaces.flatMap((f) => mains(f).filter((l) => !c.L.has(D.endKey(laneId(l.id), 'A'))).map((l) => l.id));
  const thin = c.m.interfaces.filter((f) => !f.front && f.lanes.length && widthNeeded(c.profile, f.lanes) > f.width + EPS);
  if (thin.length) note('plate', 'The tracks fit on the end plates', 'warning', thin.map((f) => `${f.id}: ${c.len(f.width)} wide, needs ${c.len(widthNeeded(c.profile, f.lanes))}`).join(', '), [], { x: thin[0].at[0], y: thin[0].at[1] });
  note('laid', 'Main tracks reach the ends', loose.length ? 'warning' : 'pass', loose.length ? `nothing is joined to ${loose.join(', ')}` : 'all joined');
  const broken = c.through.filter((t) => t.broken).map((t) => t.from);
  if (broken.length) note('through', 'Main tracks run through', 'warning', `no way through from ${broken.join(', ')}`);
  const pts = c.board.points, outside = c.doc.pieces.filter((p) => !isLane(p.id) && D.geomOf(c.doc, p).routes.some((r) => flattenChain(r.segs).some((q) => !within(pts, q, c.m.interfaces)))).map((p) => p.id);
  note('outside', 'Track lies on the board', outside.length ? 'warning' : 'pass', outside.length ? `${outside.length} ${outside.length === 1 ? 'piece reaches' : 'pieces reach'} past the outline` : 'yes', outside);
  for (const n of reversingNotes(flatten(c.doc), c.len)) note('polarity', 'Trains can turn round here', n.level === 'warning' ? 'warning' : 'info', n.text, n.ids, { x: n.x, y: n.y });
  const known = new Set(c.m.interfaces.flatMap((f) => f.lanes.map((l) => c.L.get(D.endKey(laneId(l.id), 'A'))).filter(Boolean).map((o) => D.endKey(o.id, o.end))));
  const cross = D.openEnds(c.doc).filter((e) => !isLane(e.id) && !known.has(D.endKey(e.id, e.end)) && c.m.interfaces.some((f) => { const d = [e.x - f.at[0], e.y - f.at[1]], n = compose({ x: 0, y: 0, h: f.heading }, { f: 1, l: 0, turn: 0 }); return Math.abs(d[0] * n.x + d[1] * n.y) < 5 && Math.hypot(...d) < f.width / 2; }));
  const river = (c.doc.terrain || []).filter((o) => o.kind === 'river' && [o.points[0], o.points.at(-1)].some((p) => c.doc.module.interfaces.some((f) => { const [a, l] = toLocal({ x: f.at[0], y: f.at[1], h: f.heading }, p[0], p[1]); return a > -EASE_LENGTH && Math.abs(l) < f.width / 2; })));
  if (river.length) note('water', 'A river ends at an end plate', 'info', 'the ground rises to the end plate there, so the water stops short of it', [], { x: river[0].points[0][0], y: river[0].points[0][1] });
  if (cross.length) note('undeclared', 'Every track at an end plate is a declared track', 'warning', 'add the track under Edit end', cross.map((e) => e.id), cross[0]);
  if (c.profile.faq) { const r = Math.min(Infinity, ...c.doc.pieces.map((p) => D.radiusOf(c.doc, p))); if (r < c.profile.faq.radius) out.push({ rule: { id: 'faq', title: 'Radius away from the main line', level: 'recommended', original: '> 15"', limit: '381', url: c.profile.faq.url }, state: 'warning', value: c.len(r), ids: c.doc.pieces.filter((p) => D.geomOf(c.doc, p).minR < c.profile.faq.radius).map((p) => p.id), at: null, cite: `${c.profile.name} FAQ` }); }
  if (c.profile.id === 'free-trak') note('feet', 'Adjustable feet', 'info', `Free-Trak gives no range; T-TRAK feet reach ${c.len(Q4_FEET_ADVICE)}`);
  return out;
}
/** On the board, or in the small gap between the end plate and the joint. */
function within(pts, q, faces) {
  let inside = false, near = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
    near = Math.min(near, nearestOnSegment(a[0], a[1], b[0], b[1], q[0], q[1]).d);
  }
  return inside || near < 0.5 || faces.some((f) => { const d = [q[0] - f.at[0], q[1] - f.at[1]]; return near <= f.faceInset + 0.5 && Math.hypot(...d) < f.width; });
}

export const STATE_NAMES = { pass: 'Pass', info: 'Note', hand: 'By hand', advice: 'Advice', waived: 'Accepted', warning: 'Warning', error: 'Error' };
/** One line for the head of the panel. It never says that a module is certified. */
export function summary(counts) {
  const n = (k, one, many = `${one}s`) => `${counts[k]} ${counts[k] === 1 ? one : many}`;
  const head = counts.error ? n('error', 'error') + (counts.warning ? `, ${n('warning', 'warning')}` : '') : counts.warning ? `Pass with ${n('warning', 'warning')}` : 'Pass';
  return { text: head, hand: counts.hand ? `${n('hand', 'rule')} to check by hand` : '', state: counts.error ? 'error' : counts.warning ? 'warning' : 'pass' };
}
