// Turns a compact library row (kind, length, radius, angle ...) into a full part:
// ends with positions, and routes made of line and arc segments between them.
import { formatExact } from './units.js';
import { sind, cosd, tand, compose, solveFrame, wrap180, RAD } from './geom.js';
import { bendTo, turnoutRow } from './turnouts.js';
import { mirrorSeg, chainEnd, chainLength, chainMinRadius, placeChain } from './path.js';

export const KIND_GROUPS = [
  ['straight', 'Straight', ['straight', 'expansion', 'buffer']],
  ['curve', 'Curves', ['curve']],
  ['double', 'Double track', ['doubleStraight', 'doubleCurve', 'widening']],
  ['turnout', 'Turnouts', ['turnout', 'wye', 'threeway', 'curvedTurnout']],
  ['crossing', 'Crossings and crossovers', ['crossing', 'doubleSlip', 'singleSlip', 'singleCrossover', 'doubleCrossover', 'doubleCrossing']],
  ['flex', 'Flex track', ['flex']],
  ['other', 'Other', ['turntable']],
];
export const KIND_NAMES = {
  straight: 'Straight', expansion: 'Adjustable straight', buffer: 'Buffer stop', curve: 'Curve',
  turnout: 'Turnout', wye: 'Wye turnout', threeway: 'Three-way turnout', curvedTurnout: 'Curved turnout',
  crossing: 'Crossing', doubleSlip: 'Double slip', singleSlip: 'Single slip',
  doubleCrossover: 'Double crossover', flex: 'Flex track', turntable: 'Turntable',
  doubleStraight: 'Double straight', doubleCurve: 'Double curve', widening: 'Widening track',
  singleCrossover: 'Single crossover', doubleCrossing: 'Double-track crossing',
};

const line = (len) => ({ t: 'line', len });
const arc = (r, a) => ({ t: 'arc', r, a });
const asSegs = (path) => path.map(([k, a, b]) => (k === 'arc' ? arc(a, b) : line(a)));
const drawTangent = (r) => (r.drawRadius ? r.drawRadius * tand(r.angle / 2) : r.branch[1] / sind(r.angle));
const tidy = (segs) => segs.filter((g) => g.t !== 'line' || g.len > 1e-9);
const START = [0, 0, 180];
const endOf = (segs, from = START) => {
  const e = compose({ x: -from[1], y: -from[0], h: from[2] + 180 }, chainEnd(segs));
  // Adding 0 turns -0 into 0, which JSON cannot tell apart.
  return [-e.y + 0, -e.x + 0, wrap180(e.h)];
};

const SHAPES = {
  straight: (r) => single([line(r.length)]),
  expansion: (r) => single([line(r.length)]),
  curve: (r) => single([arc(r.radius, r.angle)]),
  flex: (r) => single([line(Math.min(r.stockLength, r.defaultLength || r.stockLength))]),
  buffer(r) {
    const segs = [line(r.length)];
    return { ends: { A: START, S: endOf(segs) }, dead: ['S'], routes: [route('main', 'A', 'S', 'through', segs)] };
  },
  turnout(r) {
    const sg = r.side === 'right' ? -1 : 1;
    // Where only the end of the branch is known, the curve is drawn to meet it.
    const branch = r.branch ? asSegs(bendTo(r.branch[0], sg * r.branch[1], sg * r.angle, drawTangent(r)).path) : tidy([line(r.lead || 0), arc(r.radius, sg * r.angle), line(r.tail || 0)]);
    return fan([['B', 'through', [line(r.length)]], ['C', r.side, branch]]);
  },
  wye: (r) => fan([
    ['B', 'left', tidy([line(r.lead || 0), arc(r.radius, r.angle), line(r.tail || 0)])],
    ['C', 'right', tidy([line(r.lead || 0), arc(r.radius, -r.angle), line(r.tail || 0)])],
  ]),
  threeway: (r) => fan([
    ['B', 'through', [line(r.length)]],
    ['C', 'left', tidy([line(r.lead || 0), arc(r.radius, r.angle)])],
    ['D', 'right', tidy([line(r.leadRight || r.lead || 0), arc(r.radius, -r.angle)])],
  ]),
  curvedTurnout(r) {
    const sg = r.side === 'right' ? -1 : 1;
    return fan([
      ['B', 'through', [line(r.offset), arc(r.outerRadius || r.radius, sg * r.angle)]],
      ['C', r.side, [arc(r.radius, sg * r.angle)]],
    ]);
  },
  crossing(r) {
    const x = crossEnds(r.length, r.length2 || r.length, r.side === 'right' ? -r.angle : r.angle);
    return {
      ends: x, crossings: [['main', 'cross']],
      routes: [route('main', 'A', 'B', 'through', [line(r.length)]), route('cross', 'C', 'D', 'through', [line(r.length2 || r.length)])],
    };
  },
  doubleSlip: (r) => slip(r, true),
  singleSlip: (r) => slip(r, false),
  // Two independent tracks in one piece: A-B, and C-D to its left.
  doubleStraight: (r) => ({
    ends: { A: START, B: [r.length, 0, 0], C: [0, r.spacing, 180], D: [r.length, r.spacing, 0] },
    separate: true,
    routes: [route('main', 'A', 'B', 'through', [line(r.length)]), route('second', 'C', 'D', 'through', [line(r.length)])],
  }),
  doubleCurve(r) {
    const a = [arc(r.radius, r.angle)], b = [arc(r.innerRadius, r.angle)], from = [0, r.radius - r.innerRadius, 180];
    return {
      ends: { A: START, B: endOf(a), C: from, D: endOf(b, from) },
      separate: true,
      routes: [route('main', 'A', 'B', 'through', a), route('second', 'C', 'D', 'through', b)],
    };
  },
  // Track ends all round; the bridge can link any two opposite ones. length: end to end.
  turntable(r) {
    const ends = {}, routes = [], R = r.length / 2, n = Math.round(360 / r.angle);
    for (let i = 0; i < n; i++) ends[`T${i + 1}`] = [R + R * cosd(i * r.angle), R * sind(i * r.angle), wrap180(i * r.angle)];
    for (let i = 0; i < n / 2; i++) routes.push(route(i ? `b${i + 1}` : 'main', `T${n / 2 + i + 1}`, `T${i + 1}`, 'through', [line(r.length)]));
    return { ends, routes };
  },
};

/**
 * Pieces that fit none of the kinds above are spelled out in the library itself:
 * tracks: [{id, from, to, start: [f, l, heading], leg, path: [["line", len], ["arc", r, angle], ...]}]
 * `start` may be left out when an earlier track already begins at that end.
 */
function spelledOut(tracks) {
  const ends = {};
  const routes = tracks.map((t) => {
    const segs = asSegs(t.path);
    if (t.start) ends[t.from] = [t.start[0], t.start[1], wrap180(t.start[2] + 180)];
    ends[t.to] ||= endOf(segs, ends[t.from]);
    return route(t.id, t.from, t.to, t.leg || 'through', segs);
  });
  return { ends, routes };
}

const route = (id, from, to, leg, segs) => ({ id, from, to, leg, segs });
function single(segs) {
  return { ends: { A: START, B: endOf(segs) }, routes: [route('main', 'A', 'B', 'through', segs)] };
}
function fan(list) {
  const ends = { A: START };
  const routes = list.map(([end, leg, segs]) => {
    ends[end] = endOf(segs);
    return route(leg === 'through' ? 'main' : leg, 'A', end, leg, segs);
  });
  return { ends, routes };
}
function crossEnds(L1, L2, th) {
  const m = L1 / 2, h = L2 / 2;
  return {
    A: START, B: [L1, 0, 0],
    C: [m - h * cosd(th), -h * sind(th) + 0, wrap180(th + 180)], D: [m + h * cosd(th), h * sind(th), th],
  };
}
function slip(r, both) {
  const T = Math.min(r.length / 2, r.radius ? r.radius * tand(r.angle / 2) : Infinity);
  // Radius from the tangent length, so the slip meets the legs exactly.
  const R = T / tand(r.angle / 2), rest = r.length / 2 - T;
  const bend = (sg) => tidy([line(rest), arc(R, sg * r.angle), line(rest)]);
  const routes = [
    route('main', 'A', 'B', 'through', [line(r.length)]),
    route('cross', 'C', 'D', 'through', [line(r.length)]),
    route('slip1', 'A', 'D', 'left', bend(1)),
  ];
  if (both) routes.push(route('slip2', 'C', 'B', 'right', bend(-1)));
  return { ends: crossEnds(r.length, r.length, r.angle), routes, crossings: [['main', 'cross']] };
}

/** Full part definition from a library row. */
export function expandPart(data, lib) {
  const full = data.input ? turnoutRow(data) : data, row = lib.spacing && !full.spacing ? { ...full, spacing: lib.spacing } : full;
  if (!KIND_NAMES[row.kind] || !(row.tracks || SHAPES[row.kind])) throw new Error(`Unknown track kind: ${row.kind}`);
  const shape = row.tracks ? spelledOut(row.tracks) : SHAPES[row.kind](row);
  const part = {
    id: `${lib.id}/${row.number}`, number: row.number, name: row.name || KIND_NAMES[row.kind],
    kind: row.kind, library: lib.id, system: row.system || lib.name, scale: row.scale || lib.scale, gauge: row.gauge || lib.gauge,
    family: row.family || lib.family || lib.id, status: row.status || lib.status || 'published',
    ends: shape.ends, routes: shape.routes,
  };
  // A dead end is one that nothing here can join: a buffer, or the foreign side of a transition.
  if (shape.dead || row.dead) part.dead = shape.dead || row.dead;
  if (shape.separate || row.separate) part.separate = true;
  if (shape.crossings || row.crossings) part.crossings = row.crossings || shape.crossings;
  if (row.side) part.side = row.side;
  if (row.mirror) part.mirror = `${lib.id}/${row.mirror}`;
  for (const k of ['stockLength', 'minRadius', 'minLength', 'maxLength', 'radius', 'innerRadius', 'angle', 'note', 'generic', 'group', 'pack', 'style', 'superseded', 'bridge', 'housing', 'nominal', 'aliases', 'checkRadius', 'code', 'input', 'origin', 'maker', 'sure', 'uncertain']) {
    if (row[k] !== undefined) part[k] = row[k];
  }
  if (lib.sure && !part.sure) part.sure = lib.sure;
  if (lib.code && !part.code) part.code = lib.code;
  // 0 in a row: a piece without the roadbed of its library.
  const bed = row.roadbedWidth ?? lib.roadbedWidth;
  if (bed) part.roadbedWidth = bed;
  if (row.spacing) part.spacing = row.spacing;
  // Third rail in the middle, and radius limits of a system that is built for tighter curves.
  if ((row.rails || lib.rails) === 3) part.rails = 3;
  if (row.minRadii || lib.minRadii) part.minRadii = row.minRadii || lib.minRadii;
  part.length = chainLength(shape.routes[0].segs);
  return part;
}

export function expandLibrary(lib) {
  const parts = lib.parts.map((r) => expandPart(r, lib));
  return { ...lib, parts, byId: new Map(parts.map((p) => [p.id, p])) };
}

/** Number and name; parts without a number are listed by their name alone. */
export const fullName = (part) => (part.number === part.name ? part.name : `${part.number} ${part.name}`);

export const CUTTABLE = new Set(['straight', 'curve', 'flex']);
export const isPlain = (part) => part.routes.length === 1 && !part.dead;

/**
 * How part `p`, seen in a mirror, is made from part `q`: the pose of q in the mirrored
 * frame of p and which end of q takes the place of each end of p. Null if q does not fit.
 */
export function mirrorFit(p, q) {
  const want = Object.entries(p.ends).map(([k, [f, l, t]]) => [k, { x: l, y: -f, h: -t }]);
  const names = Object.keys(q.ends);
  if (names.length !== want.length || q.gauge !== p.gauge) return null;
  const first = want[0][1];
  for (const e of names) {
    const [f, l, turn] = q.ends[e];
    const pose = solveFrame({ f, l, turn }, first);
    const map = {};
    for (const [k, w] of want) {
      const hit = names.find((n) => {
        const [a, b, c] = q.ends[n];
        const o = compose(pose, { f: a, l: b, turn: c });
        return Math.hypot(o.x - w.x, o.y - w.y) < 1e-4 && Math.abs(wrap180(o.h - w.h)) < 1e-4;
      });
      if (!hit || Object.values(map).includes(hit)) break;
      map[k] = hit;
    }
    if (Object.keys(map).length === want.length && sameRoutes(p, q, map)) return { pose, map };
  }
  return null;
}
const sameRoutes = (p, q, map) => p.routes.length === q.routes.length && p.routes.every((r) => findRoute(q, map[r.from], map[r.to]));
export const findRoute = (part, a, b) =>
  part.routes.find((r) => (r.from === a && r.to === b) || (r.from === b && r.to === a));

/** Library outline for the palette: placed routes at the origin, heading right. */
export function outline(part) {
  return part.routes.map((r) => {
    const [f, l, t] = part.ends[r.from];
    return placeChain(r.segs, compose({ x: 0, y: 0, h: 270 }, { f, l, turn: t + 180 }));
  });
}

export function describePart(part, unit = 'mm') {
  const bits = [], L = (v) => formatExact(v, unit);
  // The maker's own size, such as a diameter in inches, when the name does not say it already.
  if (part.nominal && !part.name.includes(part.nominal)) bits.push(part.nominal);
  if (part.kind === 'flex') bits.push(`up to ${L(part.stockLength)}`);
  else if (part.kind === 'expansion') bits.push(`${L(part.minLength)} to ${L(part.maxLength)}`);
  else if (part.kind !== 'curve' && part.kind !== 'wye' && part.kind !== 'curvedTurnout') bits.push(L(part.length));
  if (part.radius) bits.push(`R ${part.innerRadius ? `${L(part.radius)} / ` : ''}${L(part.innerRadius || part.radius)}`);
  if (part.angle) bits.push(`${+part.angle.toFixed(4)}°`);
  if (part.kind === 'curve') bits.push(`arc ${L(part.radius * part.angle * RAD)}`);
  if (part.minRadius) bits.push(`advised minimum R ${L(part.minRadius)}`);
  return bits.join(', ');
}
export { mirrorSeg, chainMinRadius };
