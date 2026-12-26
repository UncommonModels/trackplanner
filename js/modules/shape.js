// Interfaces, outlines and track routes of the module types, in the module's own frame:
// interface A at (0, 0), travel along +f, +l to the left.
import { cosd, sind, compose, norm360 } from '../core/geom.js';
import { chainEnd, chainLength, placeChain, poseOnChain } from '../core/path.js';
import { lanesFor, plateWidth } from './profile.js';

const line = (len) => ({ t: 'line', len }), arc = (r, a) => ({ t: 'arc', r, a });
const clean = (segs) => segs.filter((g) => (g.t === 'line' ? g.len > 1e-9 : Math.abs(g.a) > 1e-9));
/** Largest distance of a main lane from the interface point. */
const half = (offsets) => Math.max(...offsets.map(Math.abs));

/** Lanes seen from the module looking outward, from left to right: A1, A2, ... */
export function makeLanes(profile, id, tracks, { extraLeft = 0, extraRight = 0 } = {}) {
  const main = lanesFor(profile, tracks), edge = half(main), s = profile.spacing;
  const list = [
    ...Array.from({ length: extraLeft }, (_, i) => ({ offset: edge + (extraLeft - i) * s, role: 'extra' })),
    ...main.map((offset) => ({ offset, role: 'main' })),
    ...Array.from({ length: extraRight }, (_, i) => ({ offset: -edge - (i + 1) * s, role: 'extra' })),
  ];
  return list.map((l, i) => ({ id: `${id}${i + 1}`, ...l }));
}

/** S-curve that moves the track sideways by d (left positive), with a straight between the curves. */
export function sCurve(d, radius, between) {
  const want = Math.abs(d), shift = (a) => 2 * radius * (1 - cosd(a)) + between * sind(a), sg = Math.sign(d) || 1;
  if (want < 1e-9) return { segs: [], length: 0 };
  let lo = 0, hi = 90;
  if (shift(hi) < want) return null;
  for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (shift(m) < want) lo = m; else hi = m; }
  const a = (lo + hi) / 2, segs = clean([arc(radius, sg * a), line(between), arc(radius, -sg * a)]);
  return { segs, length: 2 * radius * sind(a) + between * cosd(a) };
}

/** Points along a centre line, dense enough for a smooth edge. */
function along(ws, from, to) {
  const len = ws.reduce((n, w) => n + w.len, 0), out = [];
  let s = 0;
  const stops = new Set([from, to]);
  for (const w of ws) {
    if (s > from && s < to) stops.add(s);
    if (w.t !== 'line') { const n = Math.max(2, Math.ceil(Math.abs(w.a || 30) / 4)); for (let i = 1; i < n; i++) { const q = s + (w.len * i) / n; if (q > from && q < to) stops.add(q); } }
    s += w.len;
  }
  for (const q of [...stops].sort((a, b) => a - b)) out.push({ s: q, ...poseOnChain(ws, Math.min(q, len)) });
  return out;
}
/** Outline around a centre line; its width changes evenly from wa to wb. */
function band(segs, wa, wb, insetA, insetB) {
  const ws = placeChain(segs, { x: 0, y: 0, h: 0 }), len = chainLength(segs), pts = along(ws, insetA, len - insetB);
  const minR = Math.min(Infinity, ...segs.filter((g) => g.t === 'arc').map((g) => g.r));
  const side = (sg) => pts.map((p) => {
    const w = Math.min((wa + ((wb - wa) * p.s) / len) / 2, minR - 1), q = compose(p, { f: 0, l: sg * w, turn: 0 });
    return [-q.y, -q.x];
  });
  return [...side(1), ...side(-1).reverse()];
}

const box = (f1, l1, f2, l2) => [[f1, l2], [f2, l2], [f2, l1], [f1, l1]];
export const paramsOf = (profile, type, given = {}) => ({
  tracks: profile.defaultTracks, endStraight: profile.endStraight, faceInset: profile.faceInset.default, side: 'left',
  ...(profile.types.find((t) => t.id === type)?.defaults || {}), ...given,
});

/**
 * {interfaces, outline, tracks, error}. interfaces: [{id, f, l, turn (outward), z, width, front, lanes}];
 * tracks: main routes [{from, to, segs}] by lane id; an entry without `to` ends inside the module.
 */
export function moduleShape(profile, type, given = {}) {
  const p = paramsOf(profile, type, given), inset = p.faceInset, two = p.tracks === 2;
  const lead = p.endStraight || 0, tracksB = type === 'transition' ? 2 : p.tracks, tracksA = type === 'transition' ? 1 : p.tracks;
  const edgeA = half(lanesFor(profile, tracksA)), wA = p.widthA || p.width || plateWidth(profile, tracksA), wB = p.widthB || p.width || plateWidth(profile, tracksB);
  const face = (id, f, l, turn, width, tracks, extra = {}) => ({ id, f, l, turn, z: 0, width, front: null, lanes: makeLanes(profile, id, tracks, extra), ...extra.more });
  const extras = { extraLeft: p.extraLeft || 0, extraRight: p.extraRight || 0 }, swapped = { extraLeft: extras.extraRight, extraRight: extras.extraLeft };
  if (profile.front) return frontShape(profile, type, p);

  const A = face('A', 0, 0, 180, wA, tracksA, extras);
  const ends = (segs, tracks = p.tracks, z = 0) => { const e = chainEnd(segs); return { ...face('B', e.f, e.l, e.turn, wB, tracks, swapped), z }; };
  /** The same path for every main lane, moved sideways: arcs get wider or tighter. */
  const lanes = (segs, b) => A.lanes.filter((a) => a.role === 'main').map((a) => {
    const t = -a.offset, to = b?.lanes.find((q) => q.role === 'main' && Math.abs(q.offset - t) < 1e-6);
    return { from: a.id, to: to?.id, segs: segs.map((g) => (g.t === 'arc' ? { ...g, r: g.r - Math.sign(g.a) * t } : g)) };
  });
  let segs, B, tracks, outline, C = null, error = null;
  if (type === 'corner') {
    const R = p.radius + (two ? edgeA : 0);
    segs = clean([line(lead), arc(R, p.angle), line(lead)]);
  } else if (type === 'offset') {
    const s = sCurve(p.shift, p.radius + edgeA, profile.minReverse), need = s && s.length + 2 * lead;
    if (!s) error = 'This radius is too small for the sideways shift.';
    else if (need > p.length + 1e-9) error = { need, text: 'too short for this shift and radius' };
    else { const rest = (p.length - s.length) / 2; segs = clean([line(rest), ...s.segs, line(rest)]); }
  } else if (type === 'transition') {
    const d = p.side === 'right' ? -half(lanesFor(profile, 2)) : half(lanesFor(profile, 2)), s = sCurve(d, p.radius, profile.minReverse), need = s && s.length + 2 * lead;
    segs = [line(p.length)];
    B = ends(segs, 2);
    if (!s || need > p.length + 1e-9) error = { need, text: 'too short for this radius' };
    else { const rest = (p.length - s.length) / 2; tracks = [{ from: 'A1', to: B.lanes.find((q) => q.role === 'main' && Math.abs(q.offset - d) < 1e-6).id, segs: clean([line(rest), ...s.segs, line(rest)]) }]; }
  } else segs = [line(p.length)];
  segs ||= [line(p.length)];
  if (type === 'terminal') { outline = band(segs, wA, wB, inset, 0); tracks = lanes(segs, null); } else B ||= ends(segs, p.tracks, type === 'grade' ? p.rise : 0);
  tracks ||= lanes(segs, B);
  outline ||= band(segs, wA, wB, inset, inset);
  if (type === 'junction') {
    const wC = p.widthC || p.width || plateWidth(profile, p.tracks), m = p.length / 2, w = Math.max(wA, wB) / 2, y = p.reach;
    C = face('C', m, y, 90, wC, p.tracks);
    outline = [[inset, w], [m - wC / 2, w], [m - wC / 2, y - inset], [m + wC / 2, y - inset], [m + wC / 2, w], [p.length - inset, w], [p.length - inset, -w], [inset, -w]];
    if (y - inset <= w + 1e-6) error = { need: w + inset + 1, text: 'too close: the third end must lie outside the main board' };
    if (wC > p.length - 2 * inset) error = { need: wC + 2 * inset, text: 'shorter than the end plate of the third end' };
  }
  return finish({ interfaces: [A, B, C].filter(Boolean), outline, tracks, error, centre: segs }, p, inset, profile);
}

/** T-TRAK: rectangles with the audience in front, `frontEdge` from the middle of the tracks. */
function frontShape(profile, type, p) {
  const inset = p.faceInset, F = profile.frontEdge, d = p.depth || profile.plate.width, off = lanesFor(profile, 2)[0], R = p.radius + off;
  const face = (id, f, l, turn, front, width) => ({ id, f, l, turn, z: 0, width, front, lanes: makeLanes(profile, id, 2) });
  const deep = R + F - inset, both = (fn) => [{ from: 'A1', to: 'B2', segs: fn(-off) }, { from: 'A2', to: 'B1', segs: fn(off) }];
  let interfaces, outline, tracks = [], centre;
  if (type === 'corner' || type === 'large') {
    interfaces = [face('A', 0, 0, 180, 'left', deep), face('B', R, R, 90, 'right', deep)];
    outline = box(inset, -F, R + F, R - inset);
    centre = [arc(R, 90)];
    tracks = both((t) => [arc(R - t, 90)]);
  } else if (type === 'endcap') {
    interfaces = [face('A', 0, 0, 180, 'left', deep), face('B', 0, 2 * R, 180, 'right', deep)];
    outline = box(inset, -F, R + F, 2 * R + F);
    centre = [arc(R, 180)];
    tracks = both((t) => [arc(R - t, 180)]);
  } else if (type === 'inside') {
    // Kato's list for this module: gentle curves at the ends of the outer track, tight ones inside the inner.
    const outer = [arc(348, 30), arc(315, 15), arc(315, 15), arc(348, 30)], inner = [arc(315, 15), arc(315, 15), arc(282, 15), arc(282, 15), arc(315, 15), arc(315, 15)];
    const e = chainEnd(inner), q = e.f + off, side = 559, wide = side - (q - F) + inset;
    interfaces = [face('A', 0, 0, 180, 'right', wide), face('B', q, q, 90, 'left', wide)];
    // The corner towards the audience has to go: the front edge of the neighbours starts there.
    const back = p.cut ? side / 4 : 0;
    outline = [[inset, F], [q - F, q - inset], [inset + side, q - inset], ...(back ? [[inset + side, q - inset - side + back], [inset + side - back, q - inset - side]] : [[inset + side, q - inset - side]]), [inset, q - inset - side]];
    centre = [arc(q, 90)];
    tracks = [{ from: 'A1', to: 'B2', segs: outer }, { from: 'A2', to: 'B1', segs: inner }];
  } else if (type === 'junction') {
    const L = 2 * R, r = p.radius;
    interfaces = [face('A', 0, 0, 180, 'left', deep), face('B', L, 0, 0, 'right', deep), face('C', R, R, 90, 'either', L - 2 * inset)];
    outline = box(inset, -F, L - inset, R - inset);
    centre = [line(L)];
    tracks = [{ from: 'A1', to: 'B2', segs: [line(L)] }, { from: 'A2', to: 'C1', segs: [arc(r, 90)] }, { from: 'B1', to: 'C2', segs: [arc(r, -90)] }];
  } else {
    interfaces = [face('A', 0, 0, 180, 'left', d), face('B', p.length, 0, 0, 'right', d)];
    outline = box(inset, -F, p.length - inset, d - F);
    centre = [line(p.length)];
    tracks = type === 'offset' ? [] : both(() => [line(p.length)]);
  }
  return finish({ interfaces, outline, tracks, error: null, centre }, { ...p, side: 'left' }, inset, profile);
}

const flipSeg = (g) => (g.t === 'arc' ? { ...g, a: -g.a } : g);
function finish(s, p, inset, profile) {
  const mirror = p.side === 'right' && s.centre.some((g) => g.t === 'arc');
  const out = {
    ...s,
    interfaces: s.interfaces.map((i) => ({ ...i, faceInset: inset, railInset: profile.railInset })),
  };
  if (!mirror) return out;
  // Right-hand versions: everything mirrored, and lanes counted from left to right again.
  const names = new Map();
  out.interfaces = out.interfaces.map((i) => {
    const lanes = i.lanes.map((l) => ({ ...l, offset: -l.offset })).sort((a, b) => b.offset - a.offset).map((l, n) => { names.set(l.id, `${i.id}${n + 1}`); return { ...l, id: `${i.id}${n + 1}` }; });
    return { ...i, l: -i.l + 0, turn: i.turn === 180 ? 180 : -i.turn + 0, lanes };
  });
  out.outline = s.outline.map(([f, l]) => [f, -l + 0]).reverse();
  out.tracks = s.tracks.map((t) => ({ from: names.get(t.from), to: t.to && names.get(t.to), segs: t.segs.map(flipSeg) }));
  out.centre = s.centre.map(flipSeg);
  return out;
}

/** Pose of an interface in the plan, for a module whose frame lies at `pose`. */
export const placeFace = (i, pose) => compose(pose, { f: i.f, l: i.l, turn: i.turn });
/** Pose of a lane, facing outward: offset to the left of the outward heading. */
export const lanePose = (face, offset) => compose({ x: face.at[0], y: face.at[1], h: face.heading }, { f: 0, l: offset, turn: 0 });
export const outward = (face) => ({ x: face.at[0], y: face.at[1], h: norm360(face.heading) });
