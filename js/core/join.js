// Connecting two open ends with straights, arcs or one smooth curve.
import { toLocal, wrap180, sind, cosd, tand, RAD } from './geom.js';
import { chainLength, chainMinRadius, bezierTo, bezDeriv } from './path.js';

const deg = (r) => r / RAD;
const line = (len) => ({ t: 'line', len });
const arc = (r, a) => ({ t: 'arc', r, a });
const clean = (segs) => segs.filter((g) => (g.t === 'line' ? g.len > 1e-7 : Math.abs(g.a) > 1e-7));
const pack = (shape, segs) => ({ shape, segs, length: chainLength(segs), minR: chainMinRadius(segs) });

/** End 2 in the frame of a train leaving end 1 (both ends are {x, y, h} with outward h). */
export function relativeEnd(e1, e2) {
  const [f, l] = toLocal(e1, e2.x, e2.y);
  return { f, l, turn: wrap180(e2.h + 180 - e1.h) };
}

/** Straight, or one arc with straights. Radius is the largest possible unless given. */
export function singleCurve(g, radius) {
  if (Math.abs(g.turn) < 1e-3 && Math.abs(g.l) < 1e-3) return g.f > 0 ? pack('arc', [line(g.f)]) : null;
  const sn = sind(g.turn);
  if (Math.abs(sn) < 1e-6) return null;
  const b = g.l / sn, a = g.f - b * cosd(g.turn);
  if (!(a > 0 && b > 0)) return null;
  const k = Math.abs(tand(g.turn / 2)), max = Math.min(a, b) / k, R = Math.min(radius || max, max);
  return { ...pack('arc', clean([line(a - R * k), arc(R, g.turn), line(b - R * k)])), maxR: max };
}

/** Two arcs with equal tangent lengths, meeting smoothly. */
export function biarc(g) {
  const c = cosd(g.turn), s = sind(g.turn), vv = g.f * g.f + g.l * g.l;
  const vt = g.f * (1 + c) + g.l * s;
  let d;
  if (1 - c > 1e-9) d = (-vt + Math.sqrt(vt * vt + 2 * (1 - c) * vv)) / (2 * (1 - c));
  else d = vv / (4 * (g.f * c + g.l * s));
  if (!(d > 1e-9) || !Number.isFinite(d)) return null;
  const mf = (d + g.f - d * c) / 2, ml = (g.l - d * s) / 2;
  const a1 = 2 * deg(Math.atan2(ml, mf));
  const a2 = 2 * wrap180(g.turn - deg(Math.atan2(g.l - ml, g.f - mf)));
  if (Math.abs(a1) > 270 || Math.abs(a2) > 270) return null;
  const part = (a) => (Math.abs(a) < 1e-6 ? line(2 * d) : arc(d / Math.abs(tand(a / 2)), a));
  return pack('scurve', clean([part(a1), part(a2)]));
}

/** Shortest curve-straight-curve path with both curves of radius R. */
export function curveStraightCurve(g, R) {
  let best = null;
  for (const s1 of [1, -1]) for (const s2 of [1, -1]) {
    const dx = g.f - s2 * R * sind(g.turn), dy = g.l + s2 * R * cosd(g.turn) - s1 * R;
    const D = Math.hypot(dx, dy);
    let run = D, th = deg(Math.atan2(dy, dx));
    if (s1 !== s2) {
      if (D < 2 * R) continue;
      run = Math.sqrt(D * D - 4 * R * R);
      th += deg(Math.atan2(2 * s1 * R, run));
    }
    const pos = (a) => { const m = ((a % 360) + 360) % 360; return m > 360 - 1e-6 ? 0 : m; };
    const a1 = pos(s1 * th), a2 = pos(s2 * (g.turn - th));
    if (a1 > 270 || a2 > 270) continue;
    const p = pack('scurve', clean([arc(R, s1 * a1), line(run), arc(R, s2 * a2)]));
    if (!best || p.length < best.length) best = p;
  }
  return best;
}

function roughMinRadius(p) {
  let k = 0;
  for (let i = 0; i <= 32; i++) {
    const t = i / 32, [dx, dy] = bezDeriv(p, t), m = 6 * (1 - t), n = 6 * t;
    const ex = m * (p[2][0] - 2 * p[1][0] + p[0][0]) + n * (p[3][0] - 2 * p[2][0] + p[1][0]);
    const ey = m * (p[2][1] - 2 * p[1][1] + p[0][1]) + n * (p[3][1] - 2 * p[2][1] + p[1][1]);
    k = Math.max(k, Math.abs(dx * ey - dy * ex) / Math.max(1e-9, Math.hypot(dx, dy) ** 3));
  }
  return 1 / Math.max(k, 1e-12);
}
/** Handle length that makes a Bézier follow a circular arc over the given chord and turn. */
export function arcHandle(chord, turn) {
  const a = Math.abs(turn);
  if (a < 1e-6) return chord / 3;
  return ((4 / 3) * tand(a / 4) * chord) / (2 * sind(a / 2));
}
/** The Bézier between two ends whose tightest radius is as large as possible. */
export function smoothCurve(g) {
  const chord = Math.hypot(g.f, g.l);
  if (chord < 1e-6) return null;
  if (Math.abs(g.l) < 1e-6 && Math.abs(g.turn) < 1e-6 && g.f > 0) return pack('smooth', [bezierTo(g, chord / 3, chord / 3)]);
  const score = (a, b) => {
    const s = bezierTo(g, a, b), p = [[0, 0], ...s.p];
    // Among nearly equal radii prefer the shorter handles, i.e. the shorter track.
    return roughMinRadius(p) * (1 - 0.02 * ((a + b) / chord));
  };
  let best = [chord / 3, chord / 3, 0];
  const attempt = (a, b) => {
    if (a < 0.15 * chord || b < 0.15 * chord || a > 1.5 * chord || b > 1.5 * chord) return;
    const v = score(a, b);
    if (v > best[2]) best = [a, b, v];
  };
  attempt(chord / 3, chord / 3);
  const circular = Math.abs(wrap180(2 * deg(Math.atan2(g.l, g.f)) - g.turn)) < 1;
  if (circular && Math.abs(g.turn) < 300) {
    const k = arcHandle(chord, g.turn);
    attempt(k, k);
  }
  for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) attempt(chord * (0.15 + (1.35 * i) / 11), chord * (0.15 + (1.35 * j) / 11));
  for (let step = chord * 0.06; step > chord * 5e-4; step /= 2) {
    for (let moved = true, n = 0; moved && n < 20; n++) {
      const [a, b, v] = best;
      for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) attempt(a + i * step, b + j * step);
      moved = best[2] > v;
    }
  }
  return pack('smooth', [bezierTo(g, best[0], best[1])]);
}

/**
 * All usable ways to connect two ends, best first.
 * shape: 'arc' | 'scurve' | 'smooth' | undefined (all).
 */
export function joinEnds(e1, e2, { shape, radius } = {}) {
  const g = relativeEnd(e1, e2), out = [];
  if (!shape || shape === 'arc') out.push(singleCurve(g, radius));
  if (!shape || shape === 'scurve') {
    const b = biarc(g);
    out.push(radius && !(b && radius >= b.minR - 1e-9) ? curveStraightCurve(g, radius) || b : b || fallback(g));
  }
  if (!shape || shape === 'smooth') out.push(smoothCurve(g));
  const list = out.filter(Boolean);
  // A single arc cannot be beaten in kind; the others compete on radius, then length.
  return shape ? list : list.sort((a, b) => (b.shape === 'arc') - (a.shape === 'arc') || b.minR - a.minR || a.length - b.length);
}
function fallback(g) {
  const chord = Math.hypot(g.f, g.l);
  for (let R = chord * 2; R > chord / 40; R *= 0.9) {
    const p = curveStraightCurve(g, R);
    if (p) return p;
  }
  return null;
}
