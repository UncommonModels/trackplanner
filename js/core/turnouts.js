// Turnouts, crossings and crossovers made from a few numbers instead of a maker's data.
// docs/spec-turnouts.md has the formulas. Every value remembers where it comes from:
// 'nmra' published, 'derived' computed from the others, 'ours' a default of this planner,
// 'near' estimated between two published frog numbers, 'user' typed.
import { NMRA } from './nmra.js';
import { sind, cosd, tand, RAD } from './geom.js';

const IN = 25.4;
export const TYPES = {
  left: 'Left turnout', right: 'Right turnout', wye: 'Wye turnout', curved: 'Curved turnout', threeway: 'Three-way turnout', crossing: 'Crossing',
  singleSlip: 'Single slip', doubleSlip: 'Double slip', singleCrossover: 'Single crossover', doubleCrossover: 'Double crossover',
};
export const KINDS = { left: 'turnout', right: 'turnout', curved: 'curvedTurnout' };
/** Types whose far ends can be given one by one. */
export const MEASURABLE = ['left', 'right', 'wye', 'curved', 'threeway'];
const CROSSINGS = ['crossing', 'singleSlip', 'doubleSlip'];
export const frogAngle = (n) => 2 * Math.atan(1 / (2 * n)) / RAD;
export const frogNumber = (angle) => 1 / (2 * tand(angle / 2));
/** British OO runs on 16.5 mm track; NMRA's own OO rows are for 19 mm and never fit it. */
export const tableScale = (scale) => (scale === '00' ? 'H0' : scale);
export const hasTable = (scale) => Object.hasOwn(NMRA, tableScale(scale));

/** Values for a frog number in mm: {lead, rail, toe, heel, point, from, near}; null outside the tables. */
export function nmraRow(scale, n, sw = 'curved') {
  const t = hasTable(scale) && NMRA[tableScale(scale)];
  if (!t) return null;
  const read = (rows) => {
    const hit = rows.find((r) => Math.abs(frogAngle(r[0]) - frogAngle(n)) <= 0.05);
    if (hit) return { row: hit, near: false };
    const i = rows.findIndex((r) => r[0] > n);
    if (i < 1) return null;
    const a = rows[i - 1], b = rows[i], k = (n - a[0]) / (b[0] - a[0]);
    return { row: a.map((v, j) => v + (b[j] - v) * k), near: true };
  };
  const c = read(t.curved.rows), s = sw === 'straight' && t.straight ? read(t.straight.rows) : c;
  if (!c || !s) return null;
  const [, lead, rail] = s.row, [, , , toe, heel, point] = c.row, mm = (v) => v * IN;
  return { lead: mm(lead), rail: mm(rail), toe: mm(toe), heel: mm(heel), point: mm(point), near: s.near, from: sw === 'straight' && t.straight ? t.straight.from : t.curved.from };
}

/** Is this, read from a file, an input that can safely be edited? */
export function isInput(q) {
  if (!q || typeof q !== 'object' || !Object.hasOwn(TYPES, q.type) || typeof q.scale !== 'string') return false;
  const nums = (o) => Object.entries(o).every(([k, v]) => v === null || typeof v === 'number' || ['type', 'scale', 'mode', 'switch', 'side', 'first', 'ends'].includes(k));
  return nums(q) && (q.ends === undefined || (q.ends !== null && typeof q.ends === 'object' && Object.values(q.ends).every((e) => Array.isArray(e) && e.every((v) => v === null || typeof v === 'number'))));
}

const line = (v) => (v > 1e-9 ? [['line', v]] : []);
const arc = (r, a) => [['arc', r, a]];
/**
 * Path from a joint to an end at (x, y) turned by the angle: straight, one arc, straight.
 * `most` limits the tangent length, so that the frog stays straight.
 */
export function bendTo(x, y, angle, most = Infinity) {
  const sg = Math.sign(angle), a = Math.abs(angle), yy = y * sg, icl = x - yy / tand(a), b = yy / sind(a), T = Math.max(1e-6, Math.min(icl, b, most)), R = T / tand(a / 2);
  return { path: [...line(icl - T), ...arc(R, angle), ...line(b - T)], icl, b, T, R, start: icl - T };
}
const mirrored = (path) => path.map((s) => (s[0] === 'arc' ? ['arc', s[1], -s[2]] : s));

/** Frog of a curved turnout from where two circles of gauge lines cross. s: straight before the outer curve. */
export function curvedFrog(inner, outer, gauge, s = 0) {
  const g = gauge / 2, u = inner + g, v = outer - g, D = Math.hypot(outer - inner, s), cos = (u * u + v * v - D * D) / (2 * u * v);
  if (!(inner < outer) || !(Math.abs(cos) < 1) || !(inner > g)) return null;
  const angle = Math.acos(cos) / RAD;
  // Angles at both circle centres, counted from where each curve begins.
  const lean = Math.atan2(s, outer - inner) / RAD, alpha = Math.acos(Math.max(-1, Math.min(1, (v * v + D * D - u * u) / (2 * v * D)))) / RAD - lean;
  return { angle, n: frogNumber(angle), outerArc: alpha, innerArc: alpha + angle };
}

const FIELDS = ['frontTail', 'lead', 'closureRadius', 'toe', 'heel', 'branch', 'length', 'spacing', 'leg1', 'leg2', 'innerArc', 'outerArc', 'offset', 'stagger'];
const ok = (v) => typeof v === 'number' && Number.isFinite(v);

/**
 * Work out a piece from its input. Fields left out take their default.
 * Returns {input, values, from, frog, derived, checks, row}; row is null while an error stands.
 * checks: [{id, level: 'error' | 'warning' | 'info', field, text}]
 * `min` is the smallest radius the plan allows, `say` writes a length in the plan's unit.
 */
export function design(given, { min = 0, say = (v) => `${v.toFixed(1)} mm` } = {}) {
  const input = { type: 'left', mode: 'frog', scale: 'N', switch: 'curved', ...given }, { type, scale } = input;
  const checks = [], add = (id, level, field, text) => checks.push({ id, level, field, text });
  const table = hasTable(scale) && NMRA[tableScale(scale)], from = {}, v = {}, derived = {};
  const G = input.workingGauge ?? (table ? table.gauge * IN : input.gauge);
  const error = () => checks.some((c) => c.level === 'error');
  const done = (row) => ({ input, values: v, from, derived, checks, row: error() ? null : row, workingGauge: G });
  if (!TYPES[type]) { add('V-1', 'error', 'type', 'Unknown type'); return done(null); }
  if (!(G > 0)) { add('V-1', 'error', 'scale', 'The gauge is missing'); return done(null); }
  for (const k of [...FIELDS, 'angle', 'angle2', 'frogNumber', 'innerRadius', 'outerRadius']) {
    if (input[k] === undefined || input[k] === null) continue;
    const zero = ['frontTail', 'offset', 'stagger', 'toe', 'heel', 'lead'].includes(k);
    if (!ok(input[k]) || input[k] < 0 || (!zero && input[k] === 0)) add('V-1', 'error', k, zero ? 'Must not be negative' : 'Must be more than 0');
  }
  if (error()) return done(null);
  const set = (k, value, why) => { const own = ok(input[k]); v[k] = own ? input[k] : value; from[k] = own ? 'user' : value === null || value === undefined ? 'missing' : why; return v[k]; };
  const set0 = (k) => set(k, 0, 'ours');

  if (input.mode === 'ends' && MEASURABLE.includes(type)) return measured(input, { G, v, from, derived, add, done, error, min, say });
  if (type === 'curved') return curved(input, { G, v, from, derived, add, done, error, min, say, set, set0 });

  // ---- frog ----
  const theta = ok(input.angle) ? input.angle : frogAngle(input.frogNumber ?? 6), n = ok(input.angle) ? frogNumber(theta) : input.frogNumber ?? 6, cross = CROSSINGS.includes(type), [lo, hi] = cross ? [5, 90] : [1, 45];
  v.angle = theta; v.frogNumber = n;
  from.angle = from.frogNumber = ok(input.angle) || ok(input.frogNumber) ? 'user' : 'ours';
  if (theta < lo - 1e-9 || theta > hi + 1e-9) { add('V-2', 'error', 'angle', `The angle must be between ${lo}° and ${hi}°`); return done(null); }
  const known = nmraRow(scale, n, input.switch), why = known?.near ? 'near' : 'nmra', GN = G * n;
  derived.frogToCross = GN;
  if (!ok(input.angle)) from.angle = known && !known.near ? 'nmra' : 'derived';
  if (known) derived.table = known.from;
  // Outside the tables: proportions like those of the published rows.
  set('toe', known?.toe ?? 0.2 * GN, known ? why : 'ours');
  set('heel', known?.heel ?? 0.25 * GN, known ? why : 'ours');

  if (cross) {
    const leg = 2 * G * (n + 2), a = set('leg1', leg, 'ours'), b = set('leg2', type === 'crossing' ? a : a, from.leg1 === 'user' ? 'derived' : 'ours'), small = Math.min(a, b) / 2;
    if (type !== 'crossing' && Math.abs(a - b) > 1e-9) { v.leg2 = a; from.leg2 = 'derived'; }
    if (small < GN) add('V-5', 'error', a <= b ? 'leg1' : 'leg2', `Half a track must be at least ${say(GN)}, or the piece ends before its frogs`);
    else if (small < GN + v.heel - 1e-9) add('V-6', 'warning', a <= b ? 'leg1' : 'leg2', 'Little room behind the end frogs to cut the rails');
    const sg = input.side === 'right' ? -1 : 1, m = a / 2, h = b / 2, tracks = [
      { id: 'main', from: 'A', to: 'B', start: [0, 0, 0], path: [['line', a]] },
      { id: 'cross', from: 'C', to: 'D', start: [m - h * cosd(theta), -sg * h * sind(theta), sg * theta], path: [['line', b]] }];
    const row = { kind: type, angle: +theta.toFixed(4), side: input.side === 'right' ? 'right' : undefined, crossings: [['main', 'cross']], tracks };
    if (type !== 'crossing') {
      const T = GN - v.toe, R = T / tand(theta / 2), rest = m - T;
      derived.slipTangent = T; derived.drawRadius = R;
      if (!(T > 0)) add('V-12', 'error', 'toe', 'The frog toe leaves no room for the slip');
      else if (T >= m) add('V-12', 'error', 'leg1', `The slip track needs half tracks longer than ${say(T)}`);
      if (R < min) add('V-8', 'warning', 'angle', `The slip has a radius of ${say(R)}, below the smallest one allowed in this plan`);
      const bend = (q) => [...line(rest), ...arc(R, q * theta), ...line(rest)];
      tracks.push({ id: 'slip1', from: 'A', to: 'D', leg: sg > 0 ? 'left' : 'right', path: bend(sg) });
      if (type === 'doubleSlip') tracks.push({ id: 'slip2', from: 'C', to: 'B', leg: sg > 0 ? 'right' : 'left', path: bend(-sg) });
    }
    return done(row);
  }

  // ---- everything that starts with points ----
  const f = set('frontTail', 2 * G, 'ours'), lead = set('lead', known?.lead ?? 1.9 * GN, known ? why : 'ours'), p = set('spacing', table ? table.spacing * IN : 3.5 * G, 'ours');
  if (!known && from.lead === 'ours') add('V-0', 'info', 'lead', `NMRA has no table for ${hasTable(scale) ? `#${+n.toFixed(2)}` : 'this scale'}. The lead is a rough default of this planner`);
  set('closureRadius', known ? known.rail - G / 2 : null, why);
  // The tables say nothing about curves that share the turn between two branches.
  const Rc = ['wye'].includes(type) && from.closureRadius !== 'user' ? null : v.closureRadius;
  const icl = f + lead - GN;
  derived.icl = icl;
  if (!(icl > 0)) { add('V-4', 'error', 'lead', 'The branch would leave the track outside the piece: lengthen the lead or the front tail'); return done(null); }
  if (from.closureRadius === 'user' && Rc / (2 * n) > GN) add('V-9', 'warning', 'closureRadius', 'This curve would run into the frog: radius and angle do not fit together');
  if (Rc !== null && Rc < min) add('V-8', 'warning', 'closureRadius', `The closure radius of ${say(Rc)} is below the smallest one allowed in this plan`);
  const T = Math.max(1e-6, Math.min(icl, GN - v.toe));
  if (!(GN - v.toe > 0)) { add('V-1', 'error', 'toe', 'The frog toe is longer than the frog leaves room for'); return done(null); }
  derived.drawStart = icl - T;
  const least = GN + v.heel, level = (p / 2) / sind(theta), common = { kind: KINDS[type] || type, angle: +theta.toFixed(4) };
  const checkBranch = (b, q = theta) => {
    if (b < GN - 1e-9) add('V-5', 'error', 'branch', `The branch must be at least ${say(GN)}, or the piece ends before its frog`);
    else if (b < least - 1e-9) add('V-6', 'warning', 'branch', 'Little room behind the frog to cut the rails');
    if (b * sind(q) < G) add('V-10', 'warning', 'branch', 'The ends lie closer together than one gauge, so ties and roadbed overlap');
  };

  if (type === 'singleCrossover' || type === 'doubleCrossover') {
    const slant = p / sind(theta), L = 2 * icl + p / tand(theta), b = set('branch', Math.max(level, least), 'derived'), fill = slant - 2 * b, mid = slant - 2 * T, R = T / tand(theta / 2), sg = input.side === 'right' && type === 'singleCrossover' ? -1 : 1;
    Object.assign(derived, { length: L, filler: fill, drawRadius: R });
    if (mid < 0) add('V-13', 'error', 'spacing', 'The two curves would overlap: widen the track spacing or raise the frog number');
    else if (type === 'singleCrossover' && fill < -1e-6) add('V-13', 'warning', 'spacing', `The two branches must be trimmed by ${say(-fill)} in all. This piece is drawn trimmed`);
    if (type === 'doubleCrossover' && slant / 2 < GN + G / 2 / tand(theta)) add('V-13', 'warning', 'spacing', `The frogs overlap: from the turnouts to the middle there are ${say(slant / 2)}, and ${say(GN + G / 2 / tand(theta))} are needed`);
    const diag = (q) => [...line(icl - T), ...arc(R, q * theta), ...line(mid), ...arc(R, -q * theta), ...line(icl - T)];
    const tracks = [{ id: 'main', from: 'A', to: 'B', start: [0, 0, 0], path: [['line', L]] }, { id: 'second', from: 'C', to: 'D', start: [0, sg * p, 0], path: [['line', L]] },
      { id: 'diagonal1', from: 'A', to: 'D', leg: sg > 0 ? 'left' : 'right', path: diag(sg) }];
    if (type === 'doubleCrossover') tracks.push({ id: 'diagonal2', from: 'C', to: 'B', leg: 'right', path: diag(-1) });
    return done({ ...common, spacing: p, side: type === 'singleCrossover' ? (sg > 0 ? 'left' : 'right') : undefined, checkRadius: Rc ?? undefined, tracks, crossings: type === 'doubleCrossover' ? [['diagonal1', 'diagonal2']] : undefined });
  }

  const b = set('branch', Math.max(level, least), 'derived');
  if (type === 'wye') {
    const other = ok(input.angle2) ? input.angle2 : 0, a1 = other ? theta - other : theta / 2, a2 = other || theta / 2;
    if (a1 <= 0) { add('V-2', 'error', 'angle2', 'Must be smaller than the angle between the branches'); return done(null); }
    checkBranch(b);
    const [one, two] = [bendTo(icl + b * cosd(a1), b * sind(a1), a1, T), bendTo(icl + b * cosd(a2), -b * sind(a2), -a2, T)];
    Object.assign(derived, { drawRadius: Math.min(one.R, two.R), ends: [[icl + b * cosd(a1), b * sind(a1), a1], [icl + b * cosd(a2), -b * sind(a2), -a2]] });
    return done({ ...common, checkRadius: Rc ?? undefined, tracks: [{ id: 'left', from: 'A', to: 'B', start: [0, 0, 0], leg: 'left', path: one.path }, { id: 'right', from: 'A', to: 'C', leg: 'right', path: two.path }] });
  }
  if (type === 'threeway') {
    const stagger = set0('stagger'), first = input.first === 'right' ? -1 : 1, x2 = icl + stagger, L = set('length', x2 + b * cosd(theta), 'derived');
    checkBranch(b);
    if (L <= x2) add('V-4', 'error', 'length', 'The straight track must reach past both branches');
    else if (L < x2 + GN) add('V-5', 'error', 'length', `The straight track must be at least ${say(x2 + GN)}, or it ends before its frogs`);
    const bend = (at, q) => bendTo(at + b * cosd(theta), q * b * sind(theta), q * theta, T), one = bend(icl, first), two = bend(x2, -first);
    // The third frog is where the inner rails of the two branches cross.
    const g = G / 2, mid = (icl + x2) / 2 + g / sind(theta), space = Math.min(Math.abs(icl + GN - mid), Math.abs(x2 + GN - mid));
    if (space < v.toe + v.heel) add('3.1', 'warning', 'stagger', `The three frogs overlap. Set the second branch back${known?.point ? `, usually by ${say(known.point)}, one point rail` : ''}`);
    Object.assign(derived, { drawRadius: one.R, second: x2, length: L });
    const names = first > 0 ? [['left', 'C'], ['right', 'D']] : [['right', 'D'], ['left', 'C']];
    return done({ ...common, side: undefined, checkRadius: Rc ?? undefined, tracks: [{ id: 'main', from: 'A', to: 'B', start: [0, 0, 0], path: [['line', L]] },
      { id: names[0][0], from: 'A', to: names[0][1], leg: names[0][0], path: one.path }, { id: names[1][0], from: 'A', to: names[1][1], leg: names[1][0], path: two.path }] });
  }
  // Left and right.
  checkBranch(b);
  const L = set('length', icl + b * cosd(theta), 'derived');
  if (L <= icl) add('V-4', 'error', 'length', 'The branch would leave the track outside the piece');
  else if (L < icl + GN - 1e-9) add('V-5', 'error', 'length', `The straight track must be at least ${say(icl + GN)}, or it ends before its frog`);
  const sg = type === 'right' ? -1 : 1, bend = bendTo(icl + b * cosd(theta), sg * b * sind(theta), sg * theta, T);
  Object.assign(derived, { length: L, branchEnd: [icl + b * cosd(theta), sg * b * sind(theta), sg * theta], drawRadius: bend.R });
  return done({ ...common, side: type, checkRadius: Rc ?? undefined, tracks: [{ id: 'main', from: 'A', to: 'B', start: [0, 0, 0], path: [['line', L]] }, { id: type, from: 'A', to: 'C', leg: type, path: bend.path }] });
}

function curved(input, { G, v, from, derived, add, done, min, say, set, set0 }) {
  const R1 = (v.innerRadius = input.innerRadius), R2 = (v.outerRadius = input.outerRadius), s = set0('offset');
  from.innerRadius = from.outerRadius = 'user';
  if (!ok(R1)) add('V-1', 'error', 'innerRadius', 'Type the inner radius');
  if (!ok(R2)) add('V-1', 'error', 'outerRadius', 'Type the outer radius');
  if (!ok(R1) || !ok(R2)) return done(null);
  if (R1 >= R2) { add('V-11', 'error', 'innerRadius', 'The inner radius must be smaller than the outer one'); return done(null); }
  const frog = curvedFrog(R1, R2, G, s);
  if (!frog || frog.outerArc <= 0) { add('V-11', 'error', 'outerRadius', 'These two curves have no frog in reach'); return done(null); }
  Object.assign(derived, { angle: frog.angle, frogNumber: frog.n, frogAlongOuter: frog.outerArc, frogAlongInner: frog.innerArc });
  const row = nmraRow(input.scale, frog.n);
  if (row) derived.table = row.from;
  const heel = set('heel', row?.heel ?? 0, row ? (row.near ? 'near' : 'nmra') : 'ours'), up = (a) => Math.ceil(a * 2 - 1e-9) / 2;
  const a2 = set('outerArc', up(frog.outerArc + heel / R2 / RAD), 'ours'), a1 = set('innerArc', up(frog.innerArc + heel / R1 / RAD), 'ours');
  for (const [k, a, least, R] of [['outerArc', a2, frog.outerArc, R2], ['innerArc', a1, frog.innerArc, R1]]) {
    if (a > 180) add('V-1', 'error', k, 'Must be 180° or less');
    else if (a <= least) add('V-11', 'error', k, `Must be more than ${least.toFixed(2)}°, where the frog is`);
    else if ((a - least) * RAD * R < heel - 1e-6) add('V-6', 'warning', k, 'Little room behind the frog to cut the rails');
  }
  if (R1 < min) add('V-8', 'warning', 'innerRadius', `The inner radius is below the smallest one allowed in this plan, ${say(min)}`);
  const left = input.side !== 'right', side = left ? 'left' : 'right', turn = (p) => (left ? p : mirrored(p));
  return done({ kind: 'curvedTurnout', side, angle: +frog.angle.toFixed(4), innerRadius: R1, radius: R2, tracks: [
    { id: 'main', from: 'A', to: 'B', start: [0, 0, 0], path: turn([...line(s), ...arc(R2, a2)]) }, { id: side, from: 'A', to: 'C', leg: side, path: turn(arc(R1, a1)) }] });
}

/** Ends measured on the table: ends.B, .C, .D = [x, y, angle], y and angle positive toward the branch side. */
function measured(input, { G, v, from, derived, add, done, error, min, say }) {
  const { type, scale } = input, E = input.ends || {}, sg = type === 'right' || (type === 'curved' && input.side === 'right') ? -1 : 1, bent = { left: ['C'], right: ['C'], wye: ['B', 'C'], threeway: ['C', 'D'], curved: ['B', 'C'] }[type];
  derived.looks = {}; derived.icls = {};
  const paths = {}, side = { D: -1, ...(type === 'wye' ? { B: 1, C: -1 } : {}) };
  for (const k of bent) {
    const [x, y, a] = E[k] || [];
    [['x', x], ['y', y], ['a', a]].forEach(([q, val]) => { if (!ok(val) || val <= 0) add('V-1', 'error', `${k}.${q}`, 'Must be more than 0'); });
    if (![x, y, a].every((q) => ok(q) && q > 0)) continue;
    if (type === 'curved' ? a > 180 : a < 1 || a > 45) { add('V-2', 'error', `${k}.a`, type === 'curved' ? 'Must be 180° or less' : 'The angle must be between 1° and 45°'); continue; }
    const n = frogNumber(a), t = nmraRow(scale, n), known = Math.max(0, G * n - (t?.toe ?? 0)), icl = x - y / tand(a), b = y / sind(a);
    derived.looks[k] = n; derived.icls[k] = icl;
    if (icl <= 0) { add('V-4', 'error', `${k}.y`, 'With this offset and angle the branch would leave the track before the piece begins'); continue; }
    if (type !== 'curved' && type !== 'wye' && b < G * n) add('V-5', 'error', `${k}.y`, `The piece would end before its frog: at this angle the offset must be at least ${say(G * n * sind(a))}`);
    if (type !== 'curved' && y < G) add('V-10', 'warning', `${k}.y`, 'The ends lie closer together than one gauge, so ties and roadbed overlap');
    const q = (side[k] || 1) * sg, r = bendTo(x, q * y, q * a, type === 'curved' || type === 'wye' ? Infinity : known || Infinity);
    paths[k] = r.path; derived.drawRadius = Math.min(derived.drawRadius ?? Infinity, r.R);
    if (type !== 'curved') add('V-14', 'info', `${k}.a`, `This looks like a #${(type === 'wye' ? n / 2 : n).toFixed(1)}; the tracks part ${say(icl)} from the joint`);
  }
  if (bent.includes('C') && type !== 'wye' && type !== 'curved') {
    const L = E.B?.[0], last = Math.max(...Object.values(derived.icls), 0);
    if (!ok(L) || L <= 0) add('V-1', 'error', 'B.x', 'Must be more than 0');
    else if (L <= last) add('V-4', 'error', 'B.x', 'The branch would leave the track outside the piece');
    v.length = L; derived.icl = derived.icls.C;
  }
  if (type === 'curved' && !error()) {
    const [o, i] = ['B', 'C'].map((k) => (paths[k].find((q) => q[0] === 'arc') || [0, Infinity])[1]);
    if (!(i < o)) add('V-11', 'error', 'C.a', 'The inner track must curve more sharply than the outer one');
    else { const f = curvedFrog(i, o, G); if (f) Object.assign(derived, { angle: f.angle, frogNumber: f.n }); }
    if (i < min) add('V-8', 'warning', 'C.a', `The inner curve comes out at a radius of ${say(i)}, below the smallest one allowed in this plan`);
  }
  if (type === 'wye' && !error()) { const a = E.B[2] + E.C[2]; derived.angle = a; derived.frogNumber = frogNumber(a); }
  if (error()) return done(null);
  // Only typed closure radii count for warnings; the drawn curve is ours.
  const R = ok(input.closureRadius) ? input.closureRadius : type === 'curved' ? undefined : null, start = [0, 0, 0];
  if (ok(input.closureRadius)) { from.closureRadius = 'user'; if (R < min) add('V-8', 'warning', 'closureRadius', 'The closure radius is below the smallest one allowed in this plan'); }
  const tr = (id, to, leg, path, first) => ({ id, from: 'A', to, leg, ...(first ? { start } : {}), path }), common = { kind: KINDS[type] || type, checkRadius: R };
  const angle = +(derived.angle ?? E.C[2]).toFixed(4);
  if (type === 'wye') return done({ ...common, angle, tracks: [tr('left', 'B', 'left', paths.B, true), tr('right', 'C', 'right', paths.C)] });
  if (type === 'curved') { const s = sg > 0 ? 'left' : 'right'; return done({ ...common, side: s, angle, tracks: [tr('main', 'B', 'through', paths.B, true), tr(s, 'C', s, paths.C)] }); }
  const main = tr('main', 'B', 'through', [['line', E.B[0]]], true);
  if (type === 'threeway') return done({ ...common, angle, tracks: [main, tr('left', 'C', 'left', paths.C), tr('right', 'D', 'right', paths.D)] });
  return done({ ...common, side: type, angle, tracks: [main, tr(type, 'C', type, paths.C)] });
}

/** The other hand of an input. */
export function mirrorInput(input) {
  const t = input.type;
  if (t === 'left' || t === 'right') return { ...input, type: t === 'left' ? 'right' : 'left' };
  if (t === 'threeway') return { ...input, first: input.first === 'right' ? 'left' : 'right', ...(input.ends ? { ends: { ...input.ends, C: input.ends.D, D: input.ends.C } } : {}) };
  if (t === 'wye') return { ...input, ...(input.ends ? { ends: { B: input.ends.C, C: input.ends.B } } : {}) };
  return { ...input, side: input.side === 'right' ? 'left' : 'right' };
}

/** Short name, such as "N #6 left". */
export function autoName(input, r = design(input)) {
  const sc = { H0: 'HO', '00': 'OO', 'OO (US)': 'American OO' }[input.scale] || input.scale, n = r.values.frogNumber ?? r.derived.frogNumber ?? r.derived.looks?.C, t = input.type, no = n ? `#${+n.toFixed(1)}` : '';
  const side = input.side === 'right' ? 'right' : 'left';
  if (CROSSINGS.includes(t)) return `${sc} ${+(r.values.angle ?? 0).toFixed(2)}° ${TYPES[t].toLowerCase()}`;
  return `${sc} ${no} ${{ left: 'turnout left', right: 'turnout right', curved: `curved turnout ${side}`, singleCrossover: `single crossover ${side}` }[t] || TYPES[t].toLowerCase()}`;
}
const LABELS = { angle: 'frog angle', lead: 'lead', closureRadius: 'closure radius', toe: 'frog toe', heel: 'frog heel', frontTail: 'front tail', spacing: 'track spacing', leg1: 'leg length', stagger: null, offset: null, leg2: null, frogNumber: null, innerRadius: 'inner radius', outerRadius: 'outer radius', innerArc: 'inner arc', outerArc: 'outer arc', length: 'overall length', branch: 'branch length' };
/** Which values are published, which are ours, and which were typed: [[title, [names]]]. */
export function origins(r) {
  const by = (w) => Object.keys(r.from).filter((k) => r.from[k] === w && LABELS[k]).map((k) => LABELS[k]), table = r.derived.table;
  if (r.input.mode === 'ends') return [['Measured', ['ends of the tracks']], ['Drawn by this planner', ['the curve between them']]];
  return [[`NMRA ${table}`, by('nmra')], [`Estimated between NMRA ${table} rows`, by('near')], ['Defaults of this planner', by('ours')], ['Computed', by('derived')], ['Typed', by('user')]].filter(([, l]) => l.length);
}
export const originText = (r) => origins(r).map(([t, l]) => `${t}: ${l.join(', ')}`).join('. ');

/** Library row for an input: the shape plus all that is needed to edit it again. Throws while it has errors. */
export function turnoutRow(row) {
  const r = design(row.input);
  if (!r.row) throw new Error(r.checks.find((c) => c.level === 'error').text);
  const name = row.name || autoName(row.input, r);
  return { status: row.input.mode === 'ends' ? 'user' : 'derived', ...r.row, ...row, number: row.number || name, name, scale: row.input.scale, origin: originText(r), generic: true };
}
