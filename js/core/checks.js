// Things worth telling the user about: crossings, clearances, radii, grades and misfits.
import { terrainWarnings } from './terrain.js';
import { reversingNotes } from './polarity.js';
import { openBorders, blockLabel } from './blocks.js';
import { formatLength, formatFine } from './units.js';
import { boxesMeet, segmentCross, pointInPolygon, wrap180, dist } from './geom.js';
import { flattenChain, nearestOnChain, poseOnChain } from './path.js';
import { nearMisses } from './near.js';
import { geomOf, partOf, radiusOf, railStep, residual, isMisfit, maxLength, links, SCALES, layerOf } from './doc.js';
import { heightsOf, heightAlong, gradeOf } from './heights.js';

const polyCache = new WeakMap();
const polyOf = (route) => {
  let p = polyCache.get(route);
  if (!p) polyCache.set(route, (p = flattenChain(route.segs)));
  return p;
};

/** Pairs of pieces whose boxes meet, found through a coarse grid. */
function nearPairs(doc, pad) {
  const cell = 250, grid = new Map(), out = [], seen = new Set();
  const items = doc.pieces.map((p, i) => ({ p, i, g: geomOf(doc, p) }));
  for (const it of items) {
    const b = it.g.box;
    for (let x = Math.floor((b.x1 - pad) / cell); x <= Math.floor((b.x2 + pad) / cell); x++) {
      for (let y = Math.floor((b.y1 - pad) / cell); y <= Math.floor((b.y2 + pad) / cell); y++) {
        const k = x * 100003 + y;
        let list = grid.get(k);
        if (!list) grid.set(k, (list = []));
        for (const o of list) {
          const id = o.i * 1e6 + it.i;
          if (seen.has(id)) continue;
          seen.add(id);
          if (boxesMeet(o.g.box, b, pad)) out.push([o, it]);
        }
        list.push(it);
      }
    }
  }
  return out;
}
const joined = (doc) => {
  const s = new Set();
  for (const j of doc.joints) { s.add(j.a[0] + j.b[0]); s.add(j.b[0] + j.a[0]); }
  return s;
};

const crossCache = new WeakMap();
/** Places where routes of two unconnected pieces cross: {a, b, x, y, za, zb, dz} plus route ids and distances. */
export function crossings(doc) {
  const hit = crossCache.get(doc.pieces);
  if (hit && hit.joints === doc.joints && hit.heights === doc.heights) return hit.list;
  const J = joined(doc), H = heightsOf(doc), list = [];
  for (const [A, B] of nearPairs(doc, 0)) {
    if (J.has(A.p.id + B.p.id)) continue;
    for (const ra of A.g.routes) for (const rb of B.g.routes) {
      const pa = polyOf(ra), pb = polyOf(rb);
      for (let i = 1; i < pa.length; i++) for (let j = 1; j < pb.length; j++) {
        const q = segmentCross(pa[i - 1], pa[i], pb[j - 1], pb[j]);
        if (!q) continue;
        const sa = pa[i - 1][2] + q.t * (pa[i][2] - pa[i - 1][2]), sb = pb[j - 1][2] + q.w * (pb[j][2] - pb[j - 1][2]);
        // Two open ends lying against each other are a gap, not a crossing.
        const tip = (s, r) => Math.min(s, r.len - s) < 1;
        if (tip(sa, ra) && tip(sb, rb)) continue;
        if (list.some((c) => c.a === A.p.id && c.b === B.p.id && dist(c.x, c.y, q.x, q.y) < 5)) continue;
        const at = (o, r, s) => heightAlong(H, o.p.id, partOf(doc, o.p), o.g, r)(poseOnChain(r.segs, s), s);
        const za = at(A, ra, sa), zb = at(B, rb, sb);
        list.push({ a: A.p.id, b: B.p.id, x: q.x, y: q.y, za, zb, dz: Math.abs(za - zb), ra: ra.id, rb: rb.id, sa, sb });
      }
    }
  }
  crossCache.set(doc.pieces, { joints: doc.joints, heights: doc.heights, list });
  return list;
}

/** Radius limits for a gauge other than the plan's own are scaled with the gauge. */
export function radiusLimits(settings, part) {
  if (part.minRadii) return part.minRadii;
  const main = SCALES[settings.scale]?.[1] || 16.5;
  return settings.minRadii.map((r) => (r * part.gauge) / main);
}
/** 0 fine, 1 generous limit missed, 2 middle limit missed, 3 too tight. */
export function radiusLevel(settings, part, r) {
  const [a, b, c] = radiusLimits(settings, part), e = 1e-9;
  if (r < a - e || (part.kind === 'flex' && part.minRadius && r < part.minRadius - e)) return 3;
  return r < b - e ? 2 : r < c - e ? 1 : 0;
}
export const isOverLong = (settings, piece, part, len) => part.kind === 'flex' && !piece.helix && len > maxLength(settings, part) + 1e-9;

const SPACING = { 9: 25, 16.5: 46 };

// Track may reach the very edge of a table, and stands a little over the end of a module.
const EDGE = 2;

/** Every warning: {type, level: 'error' | 'warning' | 'advice', text, pieces, x, y}. */
export function warningsOf(doc, unit = 'mm') {
  const len = (v, d = 1) => formatLength(v, unit, d);
  const out = [], S = doc.settings, name = (p) => { const q = partOf(doc, p); return p.label || q.number; };
  const add = (type, level, text, pieces, x, y) => out.push({ type, level, text, pieces: pieces.map((p) => p.id), x, y });
  const shown = (p) => layerOf(doc, p)?.visible !== false;
  for (const p of doc.pieces) {
    const part = partOf(doc, p), g = geomOf(doc, p), mid = poseOnChain(g.routes[0].segs, g.routes[0].len / 2);
    const R = radiusOf(doc, p), lvl = radiusLevel(S, part, R);
    if (lvl) add('radius', lvl === 3 ? 'warning' : 'advice', `${name(p)}: radius ${len(R, 0)} is ${lvl === 3 ? 'too tight' : lvl === 2 ? 'tight' : 'below the comfortable limit'}`, [p], mid.x, mid.y);
    if (isOverLong(S, p, part, g.len)) add('length', 'warning', `${name(p)}: ${len(g.len)} is longer than one length of track (${len(maxLength(S, part))})`, [p], mid.x, mid.y);
    let steep = 0;
    for (const r of g.routes) { const v = Math.abs(gradeOf(doc, p, r)); if (v > steep) steep = v; }
    if (steep > S.maxGrade + 1e-6) add('grade', 'warning', `${name(p)}: grade ${steep.toFixed(2)} % is above the maximum`, [p], mid.x, mid.y);
    else if (steep > S.cautionGrade + 1e-6) add('grade', 'advice', `${name(p)}: grade ${steep.toFixed(2)} % is steep`, [p], mid.x, mid.y);
    if (doc.tableTops.length && shown(p)) {
      const off = g.routes.some((r) => [EDGE, r.len / 2, r.len - EDGE].map((s) => Math.min(Math.max(s, 0), r.len)).some((s) => {
        const q = poseOnChain(r.segs, s);
        return !doc.tableTops.some((t) => pointInPolygon(t.points, q.x, q.y));
      }));
      if (off) add('table', 'warning', `${name(p)} runs off the table top`, [p], mid.x, mid.y);
    }
  }
  out.push(...terrainWarnings(doc, { len, name }));
  for (const n of reversingNotes(doc, (v) => len(v, 0))) out.push({ type: 'polarity', level: n.level, text: n.text, pieces: n.ids, x: n.x, y: n.y, ...(n.joints.length ? { fix: { label: 'Insulate both ends', joints: n.joints } } : {}) });
  for (const b of openBorders(doc)) out.push({ type: 'block', level: 'advice', text: `Blocks ${blockLabel(b.a)} and ${blockLabel(b.b)} meet without an insulated joint, so they cannot be told apart electrically`, pieces: [...new Set(b.pieces.map((p) => p.id))], x: b.x, y: b.y, fix: { label: 'Insulate', joints: b.joints } });
  const byId = new Map(doc.pieces.map((p) => [p.id, p]));
  for (const j of doc.joints) {
    const [pa, pb] = [byId.get(j.a[0]), byId.get(j.b[0])], step = railStep(partOf(doc, pa), partOf(doc, pb));
    if (step) { const e = geomOf(doc, pa).ends[j.a[1]]; add('rail', 'advice', `Rail heights differ, code ${step[0]} and code ${step[1]}: ${name(pa)} and ${name(pb)} need a transition joiner`, [pa, pb], e.x, e.y); }
    const r = residual(doc, j);
    if (!isMisfit(r)) continue;
    const e = geomOf(doc, byId.get(j.a[0])).ends[j.a[1]];
    add('misfit', 'advice', `Joint is off by ${formatFine(r.distance, unit)} and ${r.angle.toFixed(2)}°`, [byId.get(j.a[0]), byId.get(j.b[0])], e.x, e.y);
  }
  for (const n of nearMisses(doc)) add('near', 'advice', `Gap of ${formatFine(n.distance, unit)}, which the uncertain size of ${n.part.number} may explain`, [byId.get(n.a[0]), byId.get(n.b[0])], n.x, n.y);
  const crossed = new Set();
  for (const c of crossings(doc)) {
    crossed.add(c.a + c.b);
    const [a, b] = [byId.get(c.a), byId.get(c.b)];
    if (c.dz < 1) add('collision', 'error', `${name(a)} and ${name(b)} collide: they cross at the same height`, [a, b], c.x, c.y);
    else if (c.dz < S.minClearance - 1e-9) add('clearance', 'warning', `Low clearance: ${len(c.dz)} between ${name(a)} and ${name(b)}`, [a, b], c.x, c.y);
  }
  out.push(...sideBySide(doc, crossed, len));
  return out;
}

// Track lying on top of other track, or running parallel to it too closely.
function sideBySide(doc, crossed, len) {
  const out = [], J = joined(doc), L = links(doc), H = heightsOf(doc);
  const near = (p) => Object.keys(partOf(doc, p).ends).map((e) => L.get(`${p.id}|${e}`)?.id).filter(Boolean);
  for (const [A, B] of nearPairs(doc, 50)) {
    const pa = partOf(doc, A.p), pb = partOf(doc, B.p);
    if (J.has(A.p.id + B.p.id) || crossed.has(A.p.id + B.p.id)) continue;
    const share = near(A.p).some((id) => near(B.p).includes(id));
    if (share && (partOf(doc, A.p).routes.length > 1 || near(A.p).length < 3)) continue;
    const limit = pa.gauge === pb.gauge ? SPACING[pa.gauge] || 0 : 0, body = (pa.gauge + pb.gauge) / 2;
    let hit = null;
    for (const [P, Q] of [[A, B], [B, A]]) for (const r of P.g.routes) for (const t of [0.25, 0.5, 0.75]) {
      const at = poseOnChain(r.segs, r.len * t);
      for (const q of Q.g.routes) {
        const n = nearestOnChain(q.segs, at.x, at.y);
        if (n.d >= Math.max(limit, body) - 0.05 || (hit && n.d >= hit.d)) continue;
        const o = poseOnChain(q.segs, n.s), skew = Math.abs(wrap180(2 * (at.h - o.h))) / 2;
        if (n.s < 0.5 || n.s > q.len - 0.5) continue;
        if (n.d >= body * 0.9 && (skew > 3 || share)) continue;
        const z = (o, e, s) => heightAlong(H, o.p.id, partOf(doc, o.p), o.g, e)(poseOnChain(e.segs, s), s);
        const dz = Math.abs(z(P, r, r.len * t) - z(Q, q, n.s));
        if (dz < doc.settings.minClearance) hit = { d: n.d, x: at.x, y: at.y, over: n.d < body * 0.9 };
      }
    }
    if (!hit) continue;
    const text = hit.over
      ? `${pa.number} and ${pb.number} lie on top of each other`
      : `${pa.number} and ${pb.number} run only ${len(hit.d)} apart`;
    out.push({ type: hit.over ? 'overlap' : 'spacing', level: hit.over ? 'error' : 'advice', text, pieces: [A.p.id, B.p.id], x: hit.x, y: hit.y });
  }
  return out;
}
