// Turns a plan into triangles. Plan x and y stay as they are; z points up. A vertex is
// nine numbers: position, normal, colour. No DOM and no WebGL here.
import * as D from '../core/doc.js';
import { heightsOf, heightAlong, riseBeside } from '../core/heights.js';
import { poseOnChain, nearestOnChain } from '../core/path.js';
import { compose, pointInPolygon } from '../core/geom.js';
import { landOf } from './land.js';
import { rgb } from '../core/terrain-look.js';
import { tableAt, TABLE_THICKNESS } from '../core/terrain.js';
import { outlinePoints, areaOf, boxOf } from '../core/shapes.js';

const C = { bed: rgb('#9b9385'), tie: rgb('#5d4a38'), rail: rgb('#b9bfc4'), deck: rgb('#b8955f'), post: rgb('#a5824f'), girder: rgb('#4d5a63'), pier: rgb('#9aa0a3'), bank: rgb('#7f9156'), table: rgb('#c9b48d'), edge: rgb('#8a7247'), roof: rgb('#7a3b2e'), leaf: rgb('#5f8c46'), trunk: rgb('#6b4b32') };

export class Mesh {
  constructor() { this.v = []; }
  tri(a, b, c, col) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    const n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx], k = Math.hypot(...n) || 1;
    for (const p of [a, b, c]) this.v.push(p[0], p[1], p[2], n[0] / k, n[1] / k, n[2] / k, col[0], col[1], col[2]);
  }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  /** Box standing on a pose: along f1..f2, across l1..l2, between heights. */
  box(p, f1, f2, l1, l2, z1, z2, col, { bottom = false } = {}) {
    const q = [[f1, l1], [f2, l1], [f2, l2], [f1, l2]].map(([f, l]) => { const o = compose(p, { f, l, turn: 0 }); return [o.x, o.y]; });
    const tilt = q.map((c) => (p.rise ? p.rise(...c) : 0)), lo = q.map((c, i) => [...c, z1 + tilt[i]]), hi = q.map((c, i) => [...c, z2 + tilt[i]]);
    this.quad(hi[0], hi[1], hi[2], hi[3], col);
    if (bottom) this.quad(lo[3], lo[2], lo[1], lo[0], col);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(lo[i], lo[j], hi[j], hi[i], col); }
  }
  /** Sweep a profile [[left, up], ...] along poses that carry z. */
  sweep(poses, profile, col, closed = true) {
    const ring = poses.map((p) => profile.map(([l, u]) => { const o = compose(p, { f: 0, l, turn: 0 }); return [o.x, o.y, p.z + u + (p.rise ? p.rise(o.x, o.y) : 0)]; }));
    for (let i = 1; i < ring.length; i++) for (let j = closed ? 0 : 1; j < profile.length; j++) { const k = (j + profile.length - 1) % profile.length; this.quad(ring[i - 1][k], ring[i][k], ring[i][j], ring[i - 1][j], col); }
  }
  /** Upright prism over a simple polygon. */
  prism(pts, z1, z2, top, side = top) {
    for (const [a, b, c] of triangulate(pts)) this.tri([...a, z2], [...b, z2], [...c, z2], top);
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; if (z2 > z1) this.quad([p[0], p[1], z1], [q[0], q[1], z1], [q[0], q[1], z2], [p[0], p[1], z2], side); });
  }
  get data() { return new Float32Array(this.v); }
}

/** Ear clipping. */
export function triangulate(points) {
  const pts = points.map((p) => [p[0], p[1]]), out = [], idx = pts.map((_, i) => i);
  let sum = 0;
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; sum += p[0] * q[1] - q[0] * p[1]; });
  if (sum < 0) idx.reverse();
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let guard = pts.length * pts.length + 10;
  while (idx.length > 3 && guard-- > 0) {
    const n = idx.length;
    let cut = false;
    for (let i = 0; i < n; i++) {
      const a = pts[idx[(i + n - 1) % n]], b = pts[idx[i]], c = pts[idx[(i + 1) % n]], k = cross(a, b, c);
      if (k < 0) continue;
      if (k > 0 && idx.some((j) => { const p = pts[j]; return p !== a && p !== b && p !== c && cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0 && !(p[0] === a[0] && p[1] === a[1]) && !(p[0] === c[0] && p[1] === c[1]); })) continue;
      if (k > 0) out.push([a, b, c]);
      idx.splice(i, 1);
      cut = true;
      break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) out.push(idx.map((i) => pts[i]));
  return out;
}

/** Heights of rail, sleeper and bed below the rail top, as shares of the gauge. */
export const depthOf = (gauge) => ({ rail: 0.15 * gauge, tie: 0.27 * gauge, bed: 0.6 * gauge });

export function buildScene(doc, { hidden = true } = {}) {
  const solid = new Mesh(), glass = new Mesh(), water = new Mesh(), H = heightsOf(doc), base = depthOf(D.SCALES[doc.settings.scale][1]).bed;
  const tables = doc.tableTops.filter((t) => D.isVisible(doc, t)), pieces = doc.pieces.filter((p) => D.isVisible(doc, p));
  const [W, T] = doc.settings.workArea, top = (t) => (t.z || 0) - base;
  const land = landOf(doc, base, C);
  if (land) { land.tables(solid); land.water(water); land.portals(solid); }
  if (!tables.length && !land) solid.prism([[0, 0], [W, 0], [W, T], [0, T]], -base - 12, -base, C.table, C.edge);
  for (const t of tables) if (!land?.shaped.has(t)) solid.prism(outlinePoints(t), top(t) - (t.thickness || TABLE_THICKNESS), top(t), t.fill ? rgb(t.fill) : C.table, C.edge);
  const floor = Math.min(-base, ...tables.map(top));
  const ground = (x, y, below) => { const h = land?.height(x, y, below); if (h != null) return h; let z = null; for (const t of tables) if (pointInPolygon(t.points, x, y) && top(t) <= below + 1 && (z === null || top(t) > z)) z = top(t); return z ?? floor; };

  for (const p of pieces) {
    if (p.style === 'hidden' && !hidden) continue;
    const part = D.partOf(doc, p), g = D.geomOf(doc, p), G = part.gauge, d = depthOf(G), w = (part.roadbedWidth || G * 2) / 2;
    if (part.kind === 'turntable') { turntable(p.style === 'hidden' ? glass : solid, part, g, H.z(p.id, g.routes[0].from), d); continue; }
    for (const r of g.routes) {
      const high = heightAlong(H, p.id, part, g, r), beside = riseBeside(H, p.id, part, g, r), at = (s) => { const q = poseOnChain(r.segs, s); return { ...q, z: high(q, s), rise: beside && ((x, y) => beside(q, s, x, y)) }; };
      const n = !beside && r.segs.every((s) => s.t === 'line') && !(land && p.style === 'hidden') ? 1 : Math.max(2, Math.ceil(r.len / Math.max(3, Math.min((Number.isFinite(g.minR) && g.minR ? g.minR : 100) * 0.09, 40)))), poses = Array.from({ length: n + 1 }, (_, i) => at((r.len * i) / n));
      // Tunnel track is only hidden where there is ground above it.
      const mesh = (q) => (p.style === 'hidden' && !(land && !land.covers(q.x, q.y, q.z)) ? glass : solid), runs = [];
      for (let i = 1; i < poses.length; i++) { const m = mesh(at((r.len * (i - 0.5)) / n)); if (runs.at(-1)?.m === m) runs.at(-1).poses.push(poses[i]); else runs.push({ m, poses: [poses[i - 1], poses[i]] }); }
      // Where the ground slopes across, the bed needs more points to follow it.
      const parts = beside ? 12 : 1, top = Array.from({ length: parts + 1 }, (_, i) => [w * 0.8 * ((2 * i) / parts - 1), -d.tie]);
      for (const { m, poses: piece } of runs) {
        m.sweep(piece, [...top, [w, -d.bed], [-w, -d.bed]], C.bed);
        for (const s of part.rails === 3 ? [-1, 0, 1] : [-1, 1]) { const c = (s * G) / 2; m.sweep(piece, [[c - G * 0.035, 0], [c + G * 0.035, 0], [c + G * 0.035, -d.rail], [c - G * 0.035, -d.rail]], C.rail); }
      }
      const ties = Math.max(1, Math.round(r.len / (G * 0.46)));
      for (let i = 0; i < ties; i++) { const q = at(((i + 0.5) * r.len) / ties); for (const [l1, l2] of beside ? [[-0.8, -0.4], [-0.4, 0], [0, 0.4], [0.4, 0.8]] : [[-0.8, 0.8]]) mesh(q).box(q, -G * 0.08, G * 0.08, G * l1, G * l2, q.z - d.tie, q.z - d.rail * 0.9, C.tie); }
      if (p.style !== 'hidden') supports(solid, doc, pieces, H, { p, r, poses, at, w, d, G, ground });
    }
  }
  const objects = doc.shapes.filter((o) => D.isVisible(doc, o)).sort((a, b) => areaOf(b) - areaOf(a));
  objects.forEach((o, i) => shape(solid, o, (o.z || 0) - base, 0.15 + (i / objects.length) * 0.6, land && ((x, y) => (land.height(x, y) ?? -base) + base - (tableAt(doc, x, y)?.z || 0))));
  return { solid: solid.data, glass: glass.data, water: water.data, base, floor };
}

function supports(m, doc, pieces, H, { p, r, poses, at, w, d, G, ground }) {
  const mid = at(r.len / 2), low = ground(mid.x, mid.y, mid.z - d.bed), rise = mid.z - d.bed - low, bridge = p.style === 'bridge';
  if (rise < 1.5 && !bridge) return;
  if (p.style === 'embankment') {
    for (const s of [1, -1]) {
      const ring = poses.map((q) => { const b = q.z - d.bed, z = ground(q.x, q.y, b), a = compose(q, { f: 0, l: s * w, turn: 0 }), e = compose(q, { f: 0, l: s * (w + (b - z) * 1.2), turn: 0 }); return [[a.x, a.y, b], [e.x, e.y, z]]; });
      for (let i = 1; i < ring.length; i++) m.quad(ring[i - 1][0], ring[i][0], ring[i][1], ring[i - 1][1], C.bank);
    }
    return;
  }
  const t = bridge ? G * 0.35 : 9;
  const parts = poses[0].rise ? 12 : 1;
  m.sweep(poses, [...Array.from({ length: parts + 1 }, (_, i) => [w * ((2 * i) / parts - 1), -d.bed]), [w, -d.bed - t], [-w, -d.bed - t]], bridge ? C.girder : C.deck);
  if (bridge) for (const s of [1, -1]) m.sweep(poses, [[s * w, G * 0.1], [s * (w + G * 0.08), G * 0.1], [s * (w + G * 0.08), -d.bed - t], [s * w, -d.bed - t]], C.girder);
  if (rise < t + 4) return;
  const n = Math.max(1, Math.round(r.len / 190));
  for (let i = 0; i < n; i++) {
    const q = at(((i + 0.5) * r.len) / n), z = q.z - d.bed - t, foot = ground(q.x, q.y, z);
    // A pier never stands on other track.
    const blocked = pieces.some((o) => o !== p && D.geomOf(doc, o).box.x1 - G * 2 < q.x && D.geomOf(doc, o).box.x2 + G * 2 > q.x && D.geomOf(doc, o).box.y1 - G * 2 < q.y && D.geomOf(doc, o).box.y2 + G * 2 > q.y && D.geomOf(doc, o).routes.some((k) => nearestOnChain(k.segs, q.x, q.y).d < G * 2 && H.z(o.id, k.from) < q.z - 5));
    if (blocked) continue;
    const foot0 = { ...q, rise: null };
    if (bridge) m.box(foot0, -G * 0.4, G * 0.4, -w * 0.75, w * 0.75, foot, z, C.pier); else m.box(foot0, -5, 5, -w * 0.45, w * 0.45, foot, z, C.post);
  }
}
function turntable(m, part, g, z, d) {
  const r = g.routes[0], c = poseOnChain(r.segs, r.len / 2), R = (part.housing || part.length) / 2, B = (part.bridge || part.length) / 2, G = part.gauge, ring = (q) => Array.from({ length: 48 }, (_, i) => [c.x + q * Math.cos((i * Math.PI) / 24), c.y + q * Math.sin((i * Math.PI) / 24)]);
  m.prism(ring(R), z - d.bed, z - d.tie, C.pier);
  m.prism(ring(B), z - d.tie, z - d.tie + 0.4, C.edge);
  m.box(c, -B, B, -G, G, z - d.tie, z - d.rail, C.girder);
  for (const s of [-1, 1]) m.box(c, -B, B, (s * G) / 2 - G * 0.035, (s * G) / 2 + G * 0.035, z - d.rail, z, C.rail);
}
/** land(x, y): height of the terrain under a point. */
function shape(m, o, flat, lift, land) {
  if (land && o.closed === false) { const pts = outlinePoints(o); drape(m, o, pts, flat, lift, land); return; }
  const b0 = land && boxOf('shapes', o), hs = land && !(o.symbol === 'tree') ? [...outlinePoints(o), [(b0.x1 + b0.x2) / 2, (b0.y1 + b0.y2) / 2]].map((p) => land(p[0], p[1])) : land ? [land((b0.x1 + b0.x2) / 2, (b0.y1 + b0.y2) / 2)] : [0], low = Math.min(...hs), high = Math.max(...hs), z = flat + (o.height ? low : high);
  // A building on a slope gets a plinth down to the lowest corner.
  if (land && o.height && o.symbol !== 'tree' && o.closed !== false && high - low > 0.5 && o.fill) { m.prism(outlinePoints(o), z - 1, z + high - low, C.pier); solidShape(m, o, z + high - low, lift); return; }
  solidShape(m, o, z, lift);
}
/** Roads and walls follow the ground. */
function drape(m, o, pts, z, lift, land) {
  const w = Math.max(o.width || 1, o.height ? 4 : 0) / 2, t = o.height || 0, line = [];
  if (!(o.width > 3 || t)) return;
  pts.forEach((p, i) => { if (!i) { line.push(p); return; } const a = pts[i - 1], n = Math.max(1, Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / 8)); for (let k = 1; k <= n; k++) line.push([a[0] + ((p[0] - a[0]) * k) / n, a[1] + ((p[1] - a[1]) * k) / n]); });
  const poses = line.map((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], h = (Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])) * 180) / Math.PI, at = { x: p[0], y: p[1], h }; return { ...at, z: z + Math.max(land(p[0], p[1]), ...[1, -1].map((s) => { const e = compose(at, { f: 0, l: s * w, turn: 0 }); return land(e.x, e.y); })) + 0.3 }; });
  m.sweep(poses, [[-w, t || lift], [w, t || lift], [w, -4], [-w, -4]], rgb(o.stroke || '#888888'));
}
function solidShape(m, o, z, lift) {
  const pts = outlinePoints(o), fill = o.fill && rgb(o.fill), t = o.height || 0;
  if (o.closed === false) {
    if (o.width > 3 || t) {
      const line = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; return { x: p[0], y: p[1], h: (Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])) * 180) / Math.PI, z }; }), w = Math.max(o.width || 1, t ? 4 : 0) / 2;
      m.sweep(line, [[-w, t || lift], [w, t || lift], [w, 0], [-w, 0]], rgb(o.stroke || '#888888'));
    }
    return;
  }
  if (!fill) return;
  if (o.symbol === 'tree') {
    const b = boxOf('shapes', o), x = (b.x1 + b.x2) / 2, y = (b.y1 + b.y2) / 2, R = (b.x2 - b.x1) / 2;
    m.box({ x, y, h: 0 }, -R * 0.1, R * 0.1, -R * 0.1, R * 0.1, z, z + t * 0.35, C.trunk);
    for (const [k, a, e] of [[1, 0.25, 0.75], [0.72, 0.5, 1]]) for (let i = 0; i < 9; i++) { const u = (i * Math.PI) / 4.5, v = ((i + 1) * Math.PI) / 4.5, P = (w) => [x + R * k * Math.cos(w), y + R * k * Math.sin(w), z + t * a]; m.tri(P(u), P(v), [x, y, z + t * e], C.leaf); }
    return;
  }
  m.prism(pts, z, z + (t || lift), t ? fill.map((c) => c * 0.8) : fill, fill);
  if (t && pts.length === 4 && (o.symbol === 'gable' || o.symbol === 'hip')) roof(m, pts, z + t, o.symbol === 'hip', o.roof ? rgb(o.roof) : C.roof, fill);
}
function roof(m, q, z, hip, col, wall) {
  const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), p = len(q[0], q[1]) >= len(q[1], q[2]) ? q : [q[1], q[2], q[3], q[0]];
  const mid = (a, b, t = 0.5) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], span = len(p[1], p[2]), long = len(p[0], p[1]), up = z + span * 0.42;
  const e1 = mid(p[0], p[3]), e2 = mid(p[1], p[2]), k = hip ? Math.min(0.5, span / 2 / long) : 0, a = [...mid(e1, e2, k), up], b = [...mid(e1, e2, 1 - k), up], P = p.map((c) => [c[0], c[1], z]);
  m.quad(P[0], P[1], b, a, col);
  m.quad(P[2], P[3], a, b, col);
  m.tri(P[3], P[0], a, hip ? col : wall);
  m.tri(P[1], P[2], b, hip ? col : wall);
}
export function buildTrain(bodies, gauge) {
  const m = new Mesh();
  for (const b of bodies) {
    const L = b.len / 2, w = b.width / 2, col = b.loco ? rgb('#b3261e') : rgb('#2d5f8b'), z = b.z + b.height * 0.22;
    m.box(b, -L, L, -w, w, z, b.z + b.height * 0.86, col, { bottom: true });
    m.box(b, -L * 0.96, L * 0.96, -w * 0.75, w * 0.75, b.z + b.height * 0.86, b.z + b.height, rgb('#8b9298'));
    for (const s of [1, -1]) { m.box(b, (s * b.base) / 2 - gauge * 0.7, (s * b.base) / 2 + gauge * 0.7, -gauge * 0.55, gauge * 0.55, b.z, z, rgb('#2b2f33')); m.box(b, -L * 0.9, L * 0.9, s * w * 1.01 - 0.1, s * w * 1.01 + 0.1, b.z + b.height * 0.52, b.z + b.height * 0.72, rgb('#1e2a33')); }
  }
  return m.data;
}
