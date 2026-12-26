// Terrain in 3D: tables with a shaped surface, water and tunnel portals. No DOM, no WebGL.
import * as D from '../core/doc.js';
import { compose, toLocal } from '../core/geom.js';
import { earthworks, fieldsOf, groundAt, groupOf, smooth, tableAt, tunnelHeight, TABLE_THICKNESS } from '../core/terrain.js';
import { groundColour, rgb } from '../core/terrain-look.js';
import { nearestOnChain } from '../core/path.js';
import { edgeDistance, outlinePoints } from '../core/shapes.js';
import { triangulate } from './mesh.js';

const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const ROCK = rgb('#8f887c'), SAND = rgb('#c9b98d'), BED = rgb('#5a6a58'), STONE = rgb('#8b8680'), COPE = rgb('#a9a49c'), DARK = rgb('#17191b'), WATER = rgb('#4f93b5'), DEEPER = rgb('#2f6d8f');

/** Smooth random pattern between 0 and 1, the same on every run. */
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j), r = (a, b) => { let n = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
  return (r(i, j) * (1 - u) + r(i + 1, j) * u) * (1 - v) + (r(i, j + 1) * (1 - u) + r(i + 1, j + 1) * u) * v;
}
const sizeOf = (p) => ({ w: p.half * 1.2, out: p.half * 1.2 + Math.max(8, p.half * 0.9) });
/** Part of a polygon inside a convex one that turns the same way as `sign` says. */
function clip(poly, conv) {
  let out = poly, a2 = 0;
  conv.forEach((p, i) => { const q = conv[(i + 1) % conv.length]; a2 += p[0] * q[1] - q[0] * p[1]; });
  const sg = a2 < 0 ? -1 : 1;
  for (let i = 0; i < conv.length && out.length; i++) {
    const a = conv[i], b = conv[(i + 1) % conv.length], side = (p) => sg * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])), next = [];
    for (let j = 0; j < out.length; j++) {
      const p = out[j], q = out[(j + 1) % out.length], sp = side(p), sq = side(q);
      if (sp >= 0) next.push(p);
      if (sp > 0 !== sq > 0 && sp !== sq && Math.abs(sp - sq) > 1e-12) { const t = sp / (sp - sq); if (t > 0 && t < 1) next.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
    out = next;
  }
  return out.length > 2 ? out : [];
}

/**
 * Prepare the terrain of a plan. Returns null when there is none, else
 * {height(x, y, below): ground including tables, tables(mesh), water(mesh), portals(mesh)}.
 */
export function landOf(doc, base, C) {
  if (!fieldsOf(doc).size) return null;
  const [W, H] = doc.settings.workArea, all = doc.tableTops.filter((t) => D.isVisible(doc, t)), tables = all.length ? all : [{ id: '', points: [[0, 0], [W, 0], [W, H], [0, H]], z: 0 }], fields = fieldsOf(doc), shaped = tables.filter((t) => fields.has(groupOf(t)));
  let sum = 0;
  for (const t of shaped) { const b = around(outlinePoints(t)); sum += (b.x2 - b.x1) * (b.y2 - b.y1); }
  const step = Math.max(4, Math.min(30, Math.sqrt(sum / 32000))), E = earthworks(doc, { step });
  const topAt = (x, y, below) => (all.length ? tableAt(doc, x, y, below) : x >= 0 && x <= W && y >= 0 && y <= H ? tables[0] : null);
  const open = doc.pieces.filter((p) => p.style !== 'hidden' && D.isVisible(doc, p) && D.geomOf(doc, p).routes.length);
  // Behind a portal the ground reaches at least over its wall, so that no lining shows from the side.
  const headland = (g, x, y, z) => {
    let top = z;
    for (const p of E.portals) {
      if (p.group !== g || Math.abs(p.x - x) > 160 || Math.abs(p.y - y) > 160) continue;
      const [f, l] = toLocal(p, x, y), s = sizeOf(p), h = p.z + p.high * 1.38 + 0.5 - Math.max(0, Math.abs(l) - s.w - step) * 0.9 - Math.max(0, -f - step * 4) * 0.9;
      if (f <= 0 && h > top && !open.some((q) => D.geomOf(doc, q).routes.some((r) => nearestOnChain(r.segs, x, y).d < p.half * 1.7))) top = h;
    }
    return top;
  };
  const over = (t, x, y) => headland(groupOf(t), x, y, E.height(groupOf(t), t.z || 0, x, y));
  return {
    step,
    height: (x, y, below = Infinity) => { const t = topAt(x, y, below + base + 1); return t && fields.has(groupOf(t)) ? over(t, x, y) - base : null; },
    shaped: new Set(shaped),
    /** Whether track at height z lies inside the ground here. */
    covers: (x, y, z) => { const n = groundAt(doc, x, y); return !!n && n.z >= z + tunnelHeight(doc) * 0.9 && !E.portals.some((p) => Math.hypot(p.x - x, p.y - y) < Math.max(step * 2.6, p.half * 3)); },
    tables(m) { for (const t of shaped) surface(m, t); },
    water(m) { for (const t of shaped) for (const w of fields.get(groupOf(t)).waters) sheet(m, t, w); },
    portals(m) { for (const p of E.portals) portal(m, p); },
  };

  function surface(m, t) {
    const pts = outlinePoints(t), g = groupOf(t), z0 = t.z || 0, b = around(pts), nx = Math.max(1, Math.ceil((b.x2 - b.x1) / step)), ny = Math.max(1, Math.ceil((b.y2 - b.y1) / step)), sx = (b.x2 - b.x1) / nx, sy = (b.y2 - b.y1) / ny, w = nx + 1, tris = triangulate(pts);
    const Z = new Float32Array(w * (ny + 1)), N = new Float32Array(w * (ny + 1) * 3), K = new Float32Array(w * (ny + 1) * 3), plain = t.fill ? rgb(t.fill) : C.table, info = E.info(g);
    const others = all.filter((o) => o !== t && (o.z || 0) > z0), seen = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const x = b.x1 + i * sx, y = b.y1 + j * sy, k = j * w + i, free = !others.length || topAt(x, y, Infinity) === t || !topAt(x, y, Infinity);
      Z[k] = free ? headland(g, x, y, E.height(g, z0, x, y)) : z0;
      if (!free) { info.hill = info.under = info.water = null; info.bank = 1; }
      seen[k] = { wet: info.water ? info.wet : 0, ground: info.hill, under: info.under, edge: info.edge, bank: info.water ? 0 : info.bank };
    }
    // Points on and just beyond the board edge take the ground of their neighbours.
    const bare = [];
    seen.forEach((s, k) => { const i = k % w, j = (k - i) / w; if (!s.ground && !inside(pts, b.x1 + i * sx, b.y1 + j * sy)) for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const o = i + u >= 0 && i + u <= nx && seen[k + v * w + u]; if (o?.ground) { bare.push([k, { ...o, wet: s.wet, bank: s.bank, edge: Infinity }]); break; } } });
    for (const [k, s] of bare) seen[k] = s;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
      const k = j * w + i, dx = (Z[k + (i < nx ? 1 : 0)] - Z[k - (i ? 1 : 0)]) / (sx * ((i < nx) + (i > 0))), dy = (Z[k + (j < ny ? w : 0)] - Z[k - (j ? w : 0)]) / (sy * ((j < ny) + (j > 0))), l = Math.hypot(dx, dy, 1), s = seen[k], x = b.x1 + i * sx, y = b.y1 + j * sy;
      N[k * 3] = -dx / l; N[k * 3 + 1] = -dy / l; N[k * 3 + 2] = 1 / l;
      const slope = Math.hypot(dx, dy), rough = noise(x / 38, y / 38) * 0.6 + noise(x / 11, y / 11) * 0.4;
      let c = plain;
      if (s.ground) {
        const look = (o) => { const own = rgb(groundColour(o)); return (o.ground === 'snow' ? own : mix(own, ROCK, smooth((slope - 0.75 + (rough - 0.5) * 0.5) / 0.7) * 0.9)).map((v) => v * (0.88 + rough * 0.22)); };
        c = mix(s.under ? look(s.under) : plain, look(s.ground), s.under || edgeDistance(t, x, y) > step * 1.5 ? smooth(s.edge / (step * 1.2)) : 1);
      }
      if (s.wet) c = mix(SAND, BED, smooth(s.wet / 7)); else if (s.bank < 1) c = mix(SAND.map((v) => v * (0.92 + rough * 0.14)), c, smooth(s.bank / 0.55));
      K.set(c, k * 3);
    }
    const dip = Z.reduce((a, v) => Math.min(a, v), Infinity), bottom = Math.min(z0 - (t.thickness || TABLE_THICKNESS), dip - 2) - base;
    const put = (x, y) => {
      const u = Math.max(0, Math.min(nx - 1e-6, (x - b.x1) / sx)), v = Math.max(0, Math.min(ny - 1e-6, (y - b.y1) / sy)), i = Math.floor(u), j = Math.floor(v), a = u - i, e = v - j, q = [j * w + i, j * w + i + 1, (j + 1) * w + i, (j + 1) * w + i + 1], r = [(1 - a) * (1 - e), a * (1 - e), (1 - a) * e, a * e], blend = (A, c, n) => r.reduce((s, f, h) => s + f * A[q[h] * n + c], 0);
      return [x, y, blend(Z, 0, 1) - base, blend(N, 0, 3), blend(N, 1, 3), blend(N, 2, 3), blend(K, 0, 3), blend(K, 1, 3), blend(K, 2, 3)];
    };
    const full = (k) => [b.x1 + (k % w) * sx, b.y1 + Math.floor(k / w) * sy, Z[k] - base, N[k * 3], N[k * 3 + 1], N[k * 3 + 2], K[k * 3], K[k * 3 + 1], K[k * 3 + 2]];
    const out = m.v, tri = (p, q, r) => { out.push(...p, ...q, ...r); };
    // Cells on the edge of the board are cut to it; the mouth of a tunnel stays open.
    const crossed = new Set();
    pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], n = Math.max(1, Math.ceil((Math.hypot(q[0] - p[0], q[1] - p[1]) / Math.min(sx, sy)) * 3)); for (let k = 0; k <= n; k++) { const u = (p[0] + ((q[0] - p[0]) * k) / n - b.x1) / sx, v = (p[1] + ((q[1] - p[1]) * k) / n - b.y1) / sy; for (const du of [-0.01, 0.01]) for (const dv of [-0.01, 0.01]) crossed.add(Math.floor(v + dv) * w + Math.floor(u + du)); } });
    const holes = E.portals.filter((p) => p.group === g);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = j * w + i, x = b.x1 + (i + 0.5) * sx, y = b.y1 + (j + 0.5) * sy;
      if (holes.some((p) => Math.abs(p.x - x) < 60 && Math.abs(p.y - y) < 60 && inMouth(p, x, y))) continue;
      if (crossed.has(k)) {
        const cell = [[x - sx / 2, y - sy / 2], [x + sx / 2, y - sy / 2], [x + sx / 2, y + sy / 2], [x - sx / 2, y + sy / 2]];
        for (const T of tris) { const c = clip(cell, T).map((p) => put(...p)); for (let q = 2; q < c.length; q++) tri(c[0], c[q - 1], c[q]); }
      } else if (inside(pts, x, y)) { const [p, q, r, s] = [k, k + 1, k + w + 1, k + w].map(full); if (Math.abs(p[2] - r[2]) < Math.abs(q[2] - s[2])) { tri(p, q, r); tri(p, r, s); } else { tri(p, q, s); tri(q, r, s); } }
    }
    // The sides follow the surface.
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length], cuts = [0, 1];
      for (const [c, o, s] of [[0, b.x1, sx], [1, b.y1, sy]]) { const d = q[c] - p[c]; if (Math.abs(d) > 1e-9) for (let n = Math.ceil((Math.min(p[c], q[c]) - o) / s); o + n * s < Math.max(p[c], q[c]); n++) cuts.push((o + n * s - p[c]) / d); }
      cuts.sort((a, c) => a - c);
      for (let n = 1; n < cuts.length; n++) { const [a, c] = [cuts[n - 1], cuts[n]].map((f) => put(p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f)); if (cuts[n] - cuts[n - 1] > 1e-9) m.quad([a[0], a[1], bottom], [c[0], c[1], bottom], [c[0], c[1], c[2]], [a[0], a[1], a[2]], C.edge); }
    });
  }
  function inMouth(p, x, y) { const [f, l] = toLocal(p, x, y); return f < step * 0.75 && f > -step * 0.75 && Math.abs(l) < sizeOf(p).w + step * 0.45; }

  function sheet(m, t, { o, s }) {
    const parts = triangulate(outlinePoints(t)), z0 = (t.z || 0) - base, flat = (poly, zOf, col) => { for (const T of parts) { const c = clip(poly, T); for (let i = 2; i < c.length; i++) for (const p of [c[0], c[i - 1], c[i]]) m.v.push(p[0], p[1], zOf(p), 0, 0, 1, ...(typeof col === 'function' ? col(p) : col)); } };
    const tint = (p) => { const d = s.depth(p[0], p[1]); return mix(WATER, DEEPER, smooth(d / Math.max(10, s.radius * 0.7))); };
    if (o.kind === 'lake') {
      // Small cells, so that the colour can deepen towards the middle.
      const cell = Math.max(12, s.radius / 6), b = around(s.outline);
      for (let x = b.x1; x < b.x2; x += cell) for (let y = b.y1; y < b.y2; y += cell) { const c = clip(s.outline, [[x, y], [x + cell, y], [x + cell, y + cell], [x, y + cell]]); for (const T of c.length > 4 ? triangulate(c) : c.length ? [c] : []) flat(T, () => z0 + o.level, tint); }
      return;
    }
    const lakes = fields.get(groupOf(t)).waters.filter((q) => q.o.kind === 'lake'), [L, R] = s.sides, n = s.line.length;
    for (let i = 1; i < n; i++) {
      const a = s.line[i - 1], b = s.line[i];
      // Inside a lake the lake's own surface is enough.
      if (lakes.some((o) => [L[i - 1], L[i], R[i - 1], R[i]].every((c) => inside(o.s.outline, c[0], c[1])))) continue;
      const dx = b[0] - a[0], dy = b[1] - a[1], q = dx * dx + dy * dy || 1, zOf = (p) => z0 + a[3] + (b[3] - a[3]) * Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / q));
      const sides = [[L[i - 1], a, b, L[i]], [a, R[i - 1], R[i], b]];
      if (!lakes.some((o) => [L[i - 1], L[i], R[i - 1], R[i], a, b].some((c) => inside(o.s.outline, c[0], c[1])))) { for (const q4 of sides) flat(q4, zOf, tint); continue; }
      // Across the shore of a lake, only the part outside it.
      const n4 = 12, mid = (p, q2, k) => [p[0] + (q2[0] - p[0]) * k, p[1] + (q2[1] - p[1]) * k];
      for (const [p, q2, r, s4] of sides) for (let u = 0; u < n4; u++) for (let v = 0; v < n4; v++) {
        const at = (k, h) => mid(mid(p, q2, k / n4), mid(s4, r, k / n4), h / n4), c = at(u + 0.5, v + 0.5);
        if (!lakes.some((o) => inside(o.s.outline, c[0], c[1]))) flat([at(u, v), at(u + 1, v), at(u + 1, v + 1), at(u, v + 1)], zOf, tint);
      }
    }
  }
  function portal(m, p) {
    const { w, out } = sizeOf(p), z = p.z - base, spring = z + p.high * 0.55, crown = z + p.high * 1.05, top = z + p.high * 1.38, thick = Math.max(3, p.half * 0.3), at = (f, l, h) => { const q = compose(p, { f, l, turn: 0 }); return [q.x, q.y, h]; }, arch = (l) => spring + (crown - spring) * Math.sqrt(Math.max(0, 1 - (l / w) ** 2)), n = 14, F = thick * 0.4, B = -Math.max(step * 2.6, p.half * 3);
    // Front with its arch, the lining behind it, and the dark at the end.
    for (const s of [1, -1]) { m.quad(at(F, s * w, z - 3), at(F, s * out, z - 3), at(F, s * out, top), at(F, s * w, top), STONE); m.quad(at(F, s * out, z - 3), at(-thick, s * out, z - 3), at(-thick, s * out, top), at(F, s * out, top), STONE); m.quad(at(F, s * w, z - 2), at(B, s * w, z - 2), at(B, s * w, arch(w)), at(F, s * w, arch(w)), DARK.map((v) => v * 2.2)); }
    for (let i = 0; i < n; i++) {
      const a = -w + (2 * w * i) / n, b = -w + (2 * w * (i + 1)) / n;
      m.quad(at(F, a, arch(a)), at(F, b, arch(b)), at(F, b, top), at(F, a, top), STONE);
      m.quad(at(F, a, arch(a)), at(F, b, arch(b)), at(B, b, arch(b)), at(B, a, arch(a)), DARK.map((v) => v * 1.8));
      m.quad(at(B, a, z - 2), at(B, b, z - 2), at(B, b, arch(b)), at(B, a, arch(a)), DARK);
      // Voussoirs stand a little proud of the wall.
      const o = 1.16, ring = (l) => spring + (crown + p.high * 0.14 - spring) * Math.sqrt(Math.max(0, 1 - (l / (w * o)) ** 2));
      m.quad(at(F + 0.6, a, arch(a)), at(F + 0.6, b, arch(b)), at(F + 0.6, b * o, ring(b * o)), at(F + 0.6, a * o, ring(a * o)), COPE);
    }
    m.quad(at(F, -out, top), at(F, out, top), at(-thick, out, top), at(-thick, -out, top), COPE);
    m.quad(at(F, -w, z - 1.5), at(F, w, z - 1.5), at(B, w, z - 1.5), at(B, -w, z - 1.5), DARK.map((v) => v * 2));
    m.box({ ...p }, F, F + thick * 0.4, -out - 1.5, out + 1.5, top - p.high * 0.1, top + p.high * 0.04, COPE, { bottom: true });
    // Ground over the lining, where the surface was left open.
    m.quad(at(-thick, -w - step, top - 1), at(-thick, w + step, top - 1), at(B, w + step, top - 1), at(B, -w - step, top - 1), rgb('#86a262'));
  }
}
const around = (pts) => { const x = pts.map((p) => p[0]), y = pts.map((p) => p[1]); return { x1: Math.min(...x), y1: Math.min(...y), x2: Math.max(...x), y2: Math.max(...y) }; };
function inside(pts, x, y) { let r = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [c, d] = pts[j]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) r = !r; } return r; }
