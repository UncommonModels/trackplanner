// Flex track shapes: editing by handles, regular curves, easements, parallels and helices.
import { compose, toLocal, wrap180, sind, cosd, dist, RAD, norm360 } from './geom.js';
import { chainEnd, chainLength, bezierTo, bezPoint, bezDeriv, segLength, placeChain, poseOnChain } from './path.js';
import { arcHandle } from './join.js';

/** Bézier description of a flex: poses at both ends and the two handle lengths. */
export function handlesOf(piece, geom) {
  const a = { x: geom.ends.A.x, y: geom.ends.A.y, h: norm360(geom.ends.A.h + 180) }, b = geom.ends.B;
  const s = piece.shape.segs, chord = dist(a.x, a.y, b.x, b.y);
  let k1 = chord / 3, k2 = chord / 3;
  if (s.length === 1 && s[0].t === 'bez') {
    const p = s[0].p;
    k1 = p[0][0];
    k2 = dist(...p[1], ...p[2]);
  } else {
    const e = chainEnd(s);
    if (Math.abs(e.turn) > 1) k1 = k2 = arcHandle(chord, e.turn);
  }
  return { a, b, k1, k2 };
}
/** Shape from the pose entering at A to the pose leaving at B. */
export function flexBetween(a, b, k1, k2) {
  const [f, l] = toLocal(a, b.x, b.y), turn = wrap180(b.h - a.h);
  const straight = Math.abs(l) < 1e-9 && Math.abs(turn) < 1e-9 && f > 0;
  return { segs: [straight ? { t: 'line', len: f } : bezierTo({ f, l, turn }, k1, k2)] };
}
/** Heading that makes the track a plain arc from pose `a` to point (x, y). */
export function arcHeading(a, x, y) {
  const [f, l] = toLocal(a, x, y);
  const turn = Math.max(-240, Math.min(240, (2 * Math.atan2(l, f)) / RAD));
  return { h: norm360(a.h + turn), turn, k: arcHandle(Math.hypot(f, l), turn) };
}

export const curveShape = (radius, angle, side) => ({ segs: [{ t: 'arc', r: radius, a: side === 'right' ? -angle : angle }] });

/** NEM 113 shift between straight and circle, by gauge. */
const SHIFTS = [[6.5, 3], [9, 4], [12, 6], [16.5, 9], [22.5, 13], [32, 18], [45, 25], [64, 36]];
export function easementLength(gauge, radius) {
  const s = SHIFTS.reduce((b, c) => (Math.abs(c[0] - gauge) < Math.abs(b[0] - gauge) ? c : b))[1];
  return Math.sqrt(24 * s * radius);
}
/** kind 'in' (straight to curve), 'out' (curve to straight) or 'both' (eased curve of a total angle). */
export function easementShape({ radius, length, side, kind, angle }) {
  const k = (side === 'right' ? -1 : 1) / radius;
  const into = { t: 'clo', len: length, k0: 0, k1: k }, out = { t: 'clo', len: length, k0: k, k1: 0 };
  if (kind === 'in') return { segs: [into] };
  if (kind === 'out') return { segs: [out] };
  const rest = angle - length / radius / RAD;
  if (rest < -1e-9) return { error: `The two easements alone turn ${(length / radius / RAD).toFixed(1)}°. Choose a larger angle or a shorter easement.` };
  return { segs: [into, ...(rest > 1e-6 ? [{ t: 'arc', r: radius, a: side === 'right' ? -rest : rest }] : []), out] };
}

export function helixShape({ radius, turns, side }) {
  const total = 360 * turns, n = Math.ceil(total / 180 - 1e-9), sg = side === 'right' ? -1 : 1;
  const segs = [];
  // Half turns at most, so every arc stays drawable and exportable on its own.
  for (let i = 0; i < n; i++) segs.push({ t: 'arc', r: radius, a: sg * Math.min(180, total - i * 180) });
  return { segs };
}

/**
 * Fit cubic Béziers to a curve given as pose(s), 0 <= s <= len, in any frame.
 * Returns chained segments that stay within tol.
 */
export function fitBeziers(pose, len, tol = 0.05, depth = 0) {
  const a = pose(0), b = pose(len), n = 24, pts = [];
  const [f, l] = toLocal(a, b.x, b.y), end = { f, l, turn: wrap180(b.h - a.h) };
  for (let i = 0; i <= n; i++) { const q = pose((len * i) / n); pts.push(toLocal(a, q.x, q.y)); }
  let u = pts.map((_, i) => i / n), seg = null, err = Infinity;
  const t2 = [-cosd(end.turn), -sind(end.turn)];
  for (let round = 0; round < 8; round++) {
    // Least squares for the two handle lengths at fixed parameters.
    let c00 = 0, c01 = 0, c11 = 0, x0 = 0, x1 = 0;
    pts.forEach(([px, py], i) => {
      const t = u[i], m = 1 - t, b1 = 3 * m * m * t, b2 = 3 * m * t * t, b3 = t * t * t;
      const rx = px - f * (b2 + b3), ry = py - l * (b2 + b3);
      const bx = t2[0] * b2, by = t2[1] * b2;
      c00 += b1 * b1; c01 += b1 * bx; c11 += bx * bx + by * by;
      x0 += b1 * rx; x1 += bx * rx + by * ry;
    });
    const q = c00 * c11 - c01 * c01;
    let k1 = (x0 * c11 - x1 * c01) / q, k2 = (c00 * x1 - c01 * x0) / q;
    if (!(k1 > 0 && k2 > 0)) k1 = k2 = Math.hypot(f, l) / 3;
    const g = bezierTo(end, k1, k2), p = [[0, 0], ...g.p];
    u = u.map((t, i) => {
      if (i === 0 || i === n) return t;
      for (let j = 0; j < 3; j++) {
        const [x, y] = bezPoint(p, t), [dx, dy] = bezDeriv(p, t);
        t -= ((x - pts[i][0]) * dx + (y - pts[i][1]) * dy) / (dx * dx + dy * dy || 1);
      }
      return Math.max(0, Math.min(1, t));
    });
    const e = Math.max(...pts.map((w, i) => dist(...bezPoint(p, u[i]), ...w)));
    if (e < err) { err = e; seg = g; }
  }
  if (err <= tol * 0.8 || depth > 6) return [seg];
  const h = len / 2;
  return [...fitBeziers(pose, h, tol, depth + 1), ...fitBeziers((s) => pose(h + s), len - h, tol, depth + 1)];
}

/** The segments of a line d to the left of a chain. Null where a curve would vanish. */
export function parallelSegs(segs, d) {
  const out = [];
  for (const g of segs) {
    if (g.t === 'line') out.push(g);
    else if (g.t === 'arc') {
      const r = g.r - Math.sign(g.a) * d;
      if (r <= 0.001) return null;
      out.push({ t: 'arc', r, a: g.a });
    } else {
      const base = placeChain([g], { x: 0, y: 0, h: 0 });
      out.push(...fitBeziers((s) => compose(poseOnChain(base, s), { f: 0, l: d, turn: 0 }), segLength(g)));
    }
  }
  return out;
}
export const shapeLength = (shape) => chainLength(shape.segs);
