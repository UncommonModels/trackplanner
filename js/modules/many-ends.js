// Modules with one, three or four ends whose track is worked out from the pieces themselves:
// branches, wyes, crossings, balloon loops, sidings. Same frame as shape.js: interface A at
// (0, 0), travel along +f, +l to the left; everything is drawn for the left-hand version.
//
// A run of track is {from, to, steps}. `from` is a lane or [key, end] of a piece laid before;
// a step is {segs}, {turnout: left | right, key, enter, leave}, {cross: true, ...}, {buffer: true}
// or {gap: true}, an insulated joint.
import { cosd, sind, wrap180 } from '../core/geom.js';
import { placeChain, chainEnd, chainLength } from '../core/path.js';
import { lanesFor } from './profile.js';
import { makeLanes, fittingWidth, along } from './shape.js';

export const MANY = new Set(['branch', 'wye', 'cross', 'split', 'balloon', 'siding', 'spur']);
const line = (len) => ({ t: 'line', len }), arc = (r, a) => ({ t: 'arc', r, a });
const clean = (segs) => segs.filter((g) => (g.t === 'line' ? g.len > 1e-6 : Math.abs(g.a) > 1e-6));
/** From the middle of the outermost track to the edge of the board, away from the plates. */
const MARGIN = 50;
/** Straight pieces come in steps of 62 mm; the adjustable piece reaches from 78 to 108 mm. */
const STEP = 62, EXPANSION = 78;

const go = (p, segs) => { const e = chainEnd(segs); return { f: p.f + cosd(p.turn) * e.f - sind(p.turn) * e.l, l: p.l + sind(p.turn) * e.f + cosd(p.turn) * e.l, turn: wrap180(p.turn + e.turn) }; };
const beside = (p, l) => [p.f - sind(p.turn) * l, p.l + cosd(p.turn) * l];
/** Points [f, l] on a path that starts at p. */
function dots(p, segs) {
  const ws = placeChain(segs, { x: -p.l, y: -p.f, h: p.turn });
  return along(ws, 0, chainLength(segs)).map((q) => ({ f: -q.y, l: -q.x, turn: q.h }));
}
function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const side = (list) => { const out = []; for (const q of list) { while (out.length > 1 && turn(out.at(-2), out.at(-1), q) <= 1e-6) out.pop(); out.push(q); } return out.slice(0, -1); };
  return [...side(p), ...side([...p].reverse())].reverse();
}

export function manyEnds(profile, type, p) {
  const T = profile.turnout, e = Math.max(...lanesFor(profile, p.tracks).map(Math.abs)), lead = p.endStraight || 0, inset = p.faceInset, two = p.tracks === 2;
  const face = (id, at, tracks = p.tracks) => { const lanes = makeLanes(profile, id, tracks); return { id, ...at, z: 0, front: null, width: p[`width${id}`] || p.width || fittingWidth(profile, tracks, lanes), lanes }; };
  const at = (f, l, turn) => ({ f, l, turn }), A = face('A', at(0, 0, 180));
  /** The lane of a face that lies `side` (+1 left, -1 right) of travel out of the module. */
  const lane = (i, side) => (i.lanes.length === 1 ? i.lanes[0].id : i.lanes[side > 0 ? 0 : 1].id);
  /** Corners of a plate, left and right looking out, moved back to the edge of the board. */
  const corner = (i, side) => { const q = go(i, [line(1)]), b = { f: i.f - (q.f - i.f) * inset, l: i.l - (q.l - i.l) * inset, turn: i.turn }; return beside(b, (side * i.width) / 2); };
  const T1 = { f: T.radius * sind(T.angle), l: T.radius * (1 - cosd(T.angle)), turn: T.angle };
  const base = { interfaces: [], tracks: [], error: null, sided: true };
  /** Where the edge of an end's own board meets the edge l = w of the main board. */
  const meet = (i, side, w) => { const [f, l] = corner(i, side); return [f - ((l - w) * cosd(i.turn)) / sind(i.turn), w]; };

  if (type === 'branch') {
    const B = face('B', at(p.length, 0, 0)), w = Math.max(A.width, B.width) / 2, from = Math.max(p.from || 0, lead), bend = p.angle - T.angle;
    const start = { f: from + T1.f, l: e + T1.l, turn: T.angle }, curve = clean([arc(p.radius, bend)]), end = curve.length ? go(start, curve) : start;
    const C0 = face('C', end, 1), least = (w + (C0.width / 2) * cosd(p.angle) - end.l) / sind(p.angle) + 2;
    // The third plate has to stand clear of the main board, in whole pieces of track.
    let s = Math.max(p.branchStraight ?? lead, 0);
    while (s < least) s += STEP;
    const C = { ...C0, ...go(end, [line(s)]) }, notch = meet(C, -1, w), rest = p.length - from - T.length;
    const main = { from: lane(A, two ? -1 : 1), to: lane(B, 1), steps: [{ segs: clean([line(from)]) }, { turnout: 'left', key: 't' }, { segs: clean([line(rest)]) }] };
    const need = Math.max(from + T.length + lead, Math.max(notch[0], corner(C, -1)[0]) + inset + 20);
    return {
      ...base, interfaces: [A, B, C], centre: [line(p.length)],
      error: p.angle < T.angle ? 'The branch needs at least the angle of the turnout, 15°.' : p.length < need - 1e-6 ? { need: Math.ceil(need), text: 'too short for this branch' } : null,
      outline: [corner(A, -1), corner(C, 1), corner(C, -1), notch, corner(B, 1), corner(B, -1), corner(A, 1)],
      tracks: [main, ...(two ? [{ from: lane(A, 1), to: lane(B, -1), steps: [{ segs: [line(p.length)] }] }] : []), { from: ['t', 'C'], to: 'C1', steps: [{ segs: [...curve, line(s)] }] }],
    };
  }
  if (type === 'split') {
    const e2 = Math.max(...lanesFor(profile, 2).map(Math.abs)), A2 = face('A', at(0, 0, 180), 2);
    let s = lead;
    const arm = (n) => [line(lead), arc(p.radius, p.angle), line(n)], half = () => { const q = go({ f: 0, l: e2, turn: 0 }, clean(arm(s))); return face('C', q, 1); };
    while (corner(half(), -1)[1] < 6 && s < 5000) s += STEP;
    const C = half(), B = { ...face('B', { ...at(C.f, -C.l, -C.turn) }, 1) }, clear = (i, side) => { const [f, l] = corner(i, side); return f - (l * cosd(p.angle)) / sind(p.angle); };
    const notch = [Math.max(clear(C, -1), inset + 1), 0], segs = clean(arm(s));
    return {
      ...base, interfaces: [A2, B, C], centre: [line(Math.max(notch[0] - 5, 20))], sided: false,
      outline: [corner(A2, -1), corner(C, 1), corner(C, -1), notch, corner(B, 1), corner(B, -1), corner(A2, 1)],
      tracks: [{ from: lane(A2, -1), to: 'C1', steps: [{ segs }] }, { from: lane(A2, 1), to: 'B1', steps: [{ segs: segs.map((g) => (g.t === 'arc' ? { ...g, a: -g.a } : g)) }] }],
    };
  }
  if (type === 'wye') {
    const R = p.radius;
    let L, m, y, tracks;
    if (two) {
      // Each side of the triangle has a track of its own, so no turnout is needed.
      L = 2 * (lead + R + e); m = L / 2; y = e + R + lead;
    } else {
      // A right-hand turnout at C: its branch turns to A, its straight way to B.
      let q = null;
      for (const extra of [0, 29, 33, 38, 45.5, STEP]) { const b = (R * cosd(90 - T.angle) + T.length - T1.f + extra) / sind(90 - T.angle); q = { extra, b }; if (b >= EXPANSION) break; }
      const legA = clean([arc(R, 90 - 2 * T.angle), line(q.b)]), legB = clean([arc(R, -(90 - T.angle)), line(q.extra)]);
      const endA = go({ f: lead + T1.f, l: T1.l, turn: T.angle }, legA);
      m = endA.f + T1.l;
      const yT = endA.l + T1.f, dB = go({ f: 0, l: 0, turn: 180 - T.angle }, legB);
      y = yT + lead;
      L = m - dB.f + T1.f + lead;
      tracks = [
        { steps: [{ segs: clean([line(lead)]) }, { turnout: 'left', key: 'a' }, { segs: clean([line(L - 2 * lead - 2 * T.length)]) }, { turnout: 'right', key: 'b', enter: 'B' }, { segs: clean([line(lead)]) }] },
        { from: 'C1', to: null, steps: [{ segs: clean([line(lead)]) }, { turnout: 'right', key: 'c' }] },
        // One side of the triangle is insulated, because a train comes out of it turned round.
        { from: ['a', 'C'], to: ['c', 'C'], gapAtEnd: true, steps: [{ gap: true }, { segs: legA }] },
        { from: ['b', 'C'], to: ['c', 'B'], steps: [{ segs: legB }] },
      ];
    }
    const B = face('B', at(L, 0, 0)), C = face('C', at(m, y, 90));
    if (two) {
      const bend = (a, straight = lead) => [line(straight), { gap: true }, arc(R, a), { gap: true }, line(lead)];
      const steps = (list) => { const out = []; let run = []; for (const g of [...list, null]) if (!g || g.gap) { if (clean(run).length) out.push({ segs: clean(run) }); if (g) out.push(g); run = []; } else run.push(g); return out; };
      tracks = [{ from: lane(A, 1), to: lane(B, -1), steps: [{ segs: [line(L)] }] }, { from: lane(A, -1), to: lane(C, 1), steps: [{ segs: clean([line(lead), arc(R, 90), line(lead)]) }] }, { from: lane(B, 1), to: lane(C, -1), steps: steps(bend(-90)) }];
    } else { tracks[0].from = 'A1'; tracks[0].to = 'B1'; }
    const tight = corner(C, 1)[0] < corner(A, -1)[0] + 1 || corner(C, -1)[0] > corner(B, 1)[0] - 1;
    return { ...base, interfaces: [A, B, C], centre: [line(L)], tracks, error: tight ? 'The end plates get in each other\'s way. Use a longer straight, a wider curve or a narrower plate.' : null, outline: [corner(A, -1), corner(C, 1), corner(C, -1), corner(B, 1), corner(B, -1), corner(A, 1)] };
  }
  if (type === 'cross') {
    const L = p.length, W = p.across, m = L / 2, B = face('B', at(L, 0, 0)), C = face('C', at(m, W / 2, 90)), Dd = face('D', at(m, -W / 2, -90)), core = profile.cross.size, n = p.tracks, main = Math.max(A.width, B.width) / 2, side = Math.max(C.width, Dd.width) / 2;
    const rows = two ? [1, -1] : [1], tracks = [], need = 2 * Math.max(main, side) + 2 * inset + 2, gapF = (L - n * core) / 2, gapL = (W - n * core) / 2;
    // Rows from A to B lay the crossings, columns from C and D run up to them.
    rows.forEach((s, r) => tracks.push({ from: lane(A, -s), to: lane(B, s), steps: [{ segs: clean([line(gapF)]) }, ...rows.map((_, k) => ({ cross: true, key: `x${r}${k}` })), { segs: clean([line(gapF)]) }] }));
    rows.forEach((s, k) => { const col = two ? (k ? 1 : -1) : 1; tracks.push({ from: lane(C, -col), to: ['x0' + k, 'D'], steps: [{ segs: clean([line(gapL)]) }] }, { from: lane(Dd, col), to: [`x${rows.length - 1}${k}`, 'C'], steps: [{ segs: clean([line(gapL)]) }] }); });
    return {
      ...base, sided: false, interfaces: [A, B, C, Dd], centre: [line(L)], tracks, error: L < need ? { need, text: 'too short for these end plates' } : W < need ? { need, text: 'too short across for these end plates' } : null,
      outline: [corner(A, -1), [m - side, A.width / 2], corner(C, 1), corner(C, -1), [m + side, B.width / 2], corner(B, 1), corner(B, -1), [m + side, -B.width / 2], corner(Dd, 1), corner(Dd, -1), [m - side, -A.width / 2], corner(A, 1)],
    };
  }
  if (type === 'balloon') {
    const r = p.radius, path = two ? teardrop(r, e) : loopBack(T, T1, r);
    if (!path) return { ...base, interfaces: [A], outline: [[0, 0], [1, 0], [1, 1]], tracks: [], centre: [line(100)], error: 'No loop fits this radius.' };
    const start = two ? at(lead, e, 0) : at(lead + T1.f, T1.l, T.angle), pts = dots(start, path), far = Math.max(...pts.map((q) => q.f)), edge = pts.flatMap((q) => [beside(q, MARGIN), beside(q, -MARGIN)]).filter(([f]) => f > lead);
    const gap = { gap: true };
    return {
      ...base, sided: !two, interfaces: [A], centre: [line(far - 0.3 * r)], outline: hull([corner(A, -1), corner(A, 1), ...edge]),
      tracks: two ? [{ from: lane(A, -1), to: lane(A, 1), steps: [{ segs: clean([line(lead)]) }, gap, { segs: path }, gap, { segs: clean([line(lead)]) }] }]
        : [{ from: 'A1', to: null, steps: [{ segs: clean([line(lead)]) }, { turnout: 'left', key: 't' }] }, { from: ['t', 'C'], to: ['t', 'B'], gapAtEnd: true, steps: [gap, { segs: path }] }],
    };
  }
  // A siding or a spur beside the main line.
  const L = p.length, B = face('B', at(L, 0, 0)), off = e + 2 * T1.l, w = Math.max(A.width, B.width) / 2, out = Math.max(w, off + profile.roadbed / 2 + 12), both = type === 'siding', from = Math.max(p.from || 0, lead);
  const need = both ? from + lead + 4 * T1.f + EXPANSION : from + 2 * T1.f + profile.buffer.length + STEP + 40, back = arc(T.radius, -T.angle), long = L - from - lead - 4 * T1.f;
  const main = [{ segs: clean([line(from)]) }, { turnout: 'left', key: 't' }, ...(both ? [{ segs: clean([line(L - from - lead - 2 * T.length)]) }, { turnout: 'right', key: 'u', enter: 'B' }, { segs: clean([line(lead)]) }] : [{ segs: clean([line(L - from - T.length)]) }])];
  const room = Math.floor((L - inset - from - 2 * T1.f - profile.buffer.length - 40) / STEP) * STEP;
  return {
    ...base, interfaces: [A, B], centre: [line(L)], error: L < need ? { need: Math.ceil(need), text: `too short for ${both ? 'a siding' : 'a spur'}` } : null,
    outline: [corner(A, -1), ...(out > w + 0.5 ? [[from, w], [from + T.length, out], [L - (both ? lead + T.length : 60), out], [L - (both ? lead : inset + 1), w]] : []), corner(B, 1), corner(B, -1), corner(A, 1)],
    tracks: [{ from: lane(A, two ? -1 : 1), to: lane(B, 1), steps: main }, ...(two ? [{ from: lane(A, 1), to: lane(B, -1), steps: [{ segs: [line(L)] }] }] : []),
      both ? { from: ['t', 'C'], to: ['u', 'C'], steps: [{ segs: clean([back, line(long), back]) }] } : { from: ['t', 'C'], to: null, steps: [{ segs: clean([back, line(room)]) }, { buffer: true }] }],
  };
}

/** Double track: out by 60°, round by 300° and in by 60°. With radii 33 mm apart it closes by itself. */
function teardrop(r, e) {
  const R = r + 2 * e, a = 60;
  return [arc(r, a), arc(R, -180 - 2 * a), arc(r, a)];
}
/** Single track: from the branch of a turnout round to its straight way, in curves of 15°. */
function loopBack(T, T1, r) {
  let best = null;
  for (let a = 0; a <= 75; a += 15) for (let b = 15; b <= 75; b += 15) {
    const list = (x, y) => clean([arc(r, a), line(x), arc(r, -(180 + T.angle + a + b)), line(y), arc(r, b)]), start = { f: T1.f, l: T1.l, turn: T.angle }, end = go(start, list(0, 0)), u = T.angle + a, v = 180 - b;
    // Two straight pieces bring the end to the straight way of the turnout, at (length, 0).
    const df = T.length - end.f, dl = -end.l, det = cosd(u) * sind(v) - sind(u) * cosd(v);
    if (Math.abs(det) < 1e-3) continue;
    const x = (df * sind(v) - dl * cosd(v)) / det, y = (cosd(u) * dl - sind(u) * df) / det;
    // v is the direction before the last curve: 180 - b, reached by turning right.
    const fits = (q) => Math.abs(q) < 1e-6 || q >= EXPANSION;
    if (!fits(x) || !fits(y)) continue;
    const segs = list(x, y), len = chainLength(segs);
    if (!best || len < best.len) best = { segs, len };
  }
  return best?.segs || null;
}
