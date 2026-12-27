// Builds the example layouts from library pieces and writes examples/. Run it again after
// changing a library that they use:  node tests/make-examples.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import * as D from '../js/core/doc.js';
import * as H from '../js/core/heights.js';
import { serialise } from '../js/core/file.js';
import { rectangle, circle } from '../js/core/shapes.js';
import { planSvg, n4 } from '../js/export/svg.js';
import { chain, module, setup, random, root } from './lib/helpers.js';
import { flatten, toFile } from '../js/modules/convert.js';
import { contentBox } from '../js/export/print.js';

const times = (n, x) => Array.from({ length: n }, () => x);
const start = (title, scale, workArea, notes, tolerance = 1) => {
  const d = D.newDoc({ title, scale, workArea, app: 'Track Planner', now: new Date('2026-12-25T00:00:00Z') });
  d.meta.notes = notes;
  d.settings.fitTolerance = { distance: tolerance, angle: 1 };
  return D.addObject(d, 'tableTops', { points: rectangle(0, 0, ...workArea), z: 0, name: 'Table', fill: '#eee6d3' }).doc;
};
const add = (d, c, o) => D.addObject(d, c, { z: 0, ...(c === 'shapes' ? { closed: true, opacity: 1, width: 1 } : {}), ...o }).doc;
const trees = (d, list, r) => list.reduce((q, [x, y]) => add(q, 'shapes', { points: circle(x, y, r, 14), fill: '#7fa866', stroke: '#4c6b3a', opacity: 0.9, height: r * 3, symbol: 'tree', name: 'Tree' }), d);
const text = (d, at, t, size) => add(d, 'texts', { at, text: t, size, color: '#33404a', angle: 0 });
const house = (d, x, y, w, h, t, name) => add(d, 'shapes', { points: rectangle(x, y, w, h), fill: '#d9a58b', stroke: '#6d4534', height: t, symbol: 'gable', name });
const section = (d, name, color, ids) => { const id = D.uuid(); return D.updatePieces({ ...d, sections: [...d.sections, { id, name, purpose: '', color }] }, ids, (p) => ({ sections: Object.fromEntries(D.partOf(d, p).routes.map((r) => [r.id, id])) })); };
const label = (d, id, t) => D.updatePieces(d, [id], { label: t });
/** Join two ends that must already fit. */
const close = (d, ids) => D.autoConnect(d, ids);

/** Oval with a passing track and a goods siding, all Kato N. */
export function katoStation() {
  const K = 'kato-n/', c45 = K + '20-120', ease = [K + '20-160', 'B'];
  let d = start('Kato N oval with a passing track', 'N', [1650, 850], 'A continuous run for two trains. The passing track uses #4 turnouts with R481-15 curves, which put it 33 mm from the main line. The S64 in the main line and the S62 in the passing track make both the same length.');
  const r = chain([K + '20-220', K + '20-220/S60R', K + '20-040', K + '20-000', K + '20-030', K + '20-040', K + '20-221/S60L', [K + '20-221', 'B', 'A'], ...times(4, c45), K + '20-000', K + '20-000', K + '20-040', K + '20-030', K + '20-221/S60L', [K + '20-221', 'B', 'A'], ...times(4, c45)], { doc: d, at: { x: 1229, y: 100, h: 90 } });
  d = close(r.doc, r.ids);
  const [w1, , , , , , , w2] = r.ids, w3 = r.ids[17];
  const pass = chain([ease, K + '20-000', K + '20-040', ease], { doc: d, from: { id: w1, end: 'C' } });
  d = close(pass.doc, pass.ids);
  const spur = chain([[K + '20-160', 'A'], K + '20-000', K + '20-010', K + '20-046'], { doc: d, from: { id: w3, end: 'C' } });
  d = spur.doc;
  d = section(section(section(d, 'Main line', '#2f7ed8', r.ids), 'Passing track', '#cc8800', pass.ids), 'Goods siding', '#3a9d4a', spur.ids);
  const cut = new Set([...pass.ids, ...spur.ids]);
  d = { ...d, joints: d.joints.map((j) => (cut.has(j.a[0]) !== cut.has(j.b[0]) ? { ...j, isolated: true } : j)) };
  d = label(label(label(d, w1, 'W1'), w2, 'W2'), w3, 'W3');
  d = add(d, 'shapes', { points: rectangle(650, 158, 340, 34), fill: '#d5d2ca', stroke: '#77736a', height: 6, name: 'Platform' });
  d = house(d, 760, 200, 130, 60, 40, 'Station');
  d = house(d, 760, 580, 170, 60, 50, 'Goods shed');
  d = trees(d, [[420, 400], [455, 440], [410, 460], [1190, 380], [1235, 420], [1180, 450], [600, 420]], 20);
  return text(d, [700, 370], 'Kato Unitrack N', 34);
}

/** Over-and-under figure eight, all Kato N. */
export function katoEight() {
  const K = 'kato-n/', s = K + '20-010', t = K + '20-030';
  let d = start('Kato N figure eight with a bridge', 'N', [1500, 780], 'One line that crosses over itself. The heights are fixed at 0 mm under the bridge and 50 mm on it; everything else is calculated, which gives about 2.4 % on the wide side and 3.0 % on the tight side.');
  // Both legs are 564 mm: the sum of the two radii, so that the legs meet at a right angle.
  const r = chain([s, t, t, s, t, ...times(6, K + '20-120'), t, s, t, t, s, ...times(6, [K + '20-100', 'B'])], { doc: d, at: { x: 416, y: 566, h: 225 } });
  d = close(r.doc, r.ids);
  const low = r.ids[1], high = r.ids[13], over = r.ids.slice(11, 16);
  d = H.setHeight(H.setHeight(d, low, 'B', 0), high, 'B', 50);
  d = D.updatePieces(d, over, { style: 'bridge' });
  const b = D.unionBox(d, r.ids), w = [(1500 - b.x2 - b.x1) / 2, (780 - b.y2 - b.y1) / 2];
  d = D.movePieces(d, r.ids, { rot: 0, px: 0, py: 0, qx: w[0], qy: w[1], s: 0, c: 1 });
  d = trees(d, [[300, 360], [335, 410], [290, 430], [1080, 350], [1130, 400], [1060, 430], [1110, 460], [700, 120], [745, 150], [690, 650]], 20);
  return text(d, [560, 20], 'Kato Unitrack N, figure eight', 30);
}

/** Double-track oval with a crossover each way and a spur, Atlas N code 55. */
export function atlasDouble() {
  const A = 'atlas-n-55/', s6 = A + '2002', L = A + '2050', R = A + '2051', out = times(8, A + '2020'), inn = times(8, A + '2018');
  let d = start('Atlas N code 55 double-track oval', 'N', [1524, 914.4], 'Two ovals, 1 1/4 in apart, of 16 1/4 in and 15 in curves. Two #5 turnouts joined by their branches make a crossover of exactly that spacing. Where the branches of these turnouts end is derived, not published by the maker, so lay the crossovers out before you fix anything.', 1.5);
  d.settings.displayUnit = 'inch';
  const at = { x: 457.2, y: 870, h: 270 };
  const outer = chain([s6, L, s6, s6, ...out, s6, s6, [R, 'B', 'A'], s6, ...out], { doc: d, at });
  d = close(outer.doc, outer.ids);
  const inner = chain([s6, L, [L, 'B', 'A'], s6, ...inn, s6, R, s6, s6, ...inn], { doc: d, at: { ...at, y: at.y - 31.75 } });
  d = close(inner.doc, inner.ids);
  const spur = chain([[A + '2030', 'B'], s6, A + '2016', A + '2016', A + '2003'], { doc: d, from: { id: inner.ids[1], end: 'C' } });
  d = section(section(section(spur.doc, 'Outer track', '#2f7ed8', outer.ids), 'Inner track', '#cc8800', inner.ids), 'Spur', '#3a9d4a', spur.ids);
  d = house(d, 790, 620, 150, 60, 45, 'Freight house');
  d = add(d, 'shapes', { points: rectangle(640, 96, 240, 26), fill: '#d5d2ca', stroke: '#77736a', height: 6, name: 'Platform' });
  d = house(d, 710, 130, 100, 50, 38, 'Station');
  d = trees(d, [[400, 420], [440, 465], [395, 480], [1090, 330], [1130, 370], [1080, 390]], 20);
  return text(d, [560, 400], 'Atlas N code 55', 34);
}

/** Oval with a passing track and a spur, Bachmann E-Z Track in HO. Published pieces only. */
export function bachmannOval() {
  const B = 'bachmann-ez-ho/', s9 = B + '44511', s3 = B + '44512', c18 = B + '44501', L = B + '44561', R = B + '44562';
  let d = start('Bachmann E-Z Track oval with a passing track', 'H0', [2438.4, 1219.2], 'Only the standard turnout and 18 in curves, because Bachmann publishes their sizes. A turnout takes the place of a 9 in straight. An 18 in curve after each branch makes the passing track parallel, 4.8 in from the main line.', 1.5);
  d.settings.displayUnit = 'inch';
  const r = chain([L, s9, s9, s9, s3, [R, 'B', 'A'], ...times(6, c18), s9, s9, L, s9, s9, s3, ...times(6, c18)], { doc: d, at: { x: 609.6, y: 1100, h: 270 } });
  d = close(r.doc, r.ids);
  const pass = chain([[c18, 'B'], s9, [c18, 'B']], { doc: d, from: { id: r.ids[0], end: 'C' } });
  d = close(pass.doc, pass.ids);
  const spur = chain([[c18, 'B'], s9, s9], { doc: d, from: { id: r.ids[14], end: 'C' } });
  d = section(section(section(spur.doc, 'Main line', '#2f7ed8', r.ids), 'Passing track', '#cc8800', pass.ids), 'Spur', '#3a9d4a', spur.ids);
  d = add(d, 'shapes', { points: rectangle(900, 850, 480, 60), fill: '#d5d2ca', stroke: '#77736a', height: 12, name: 'Platform' });
  d = house(d, 1040, 740, 200, 90, 70, 'Station');
  d = trees(d, [[560, 560], [620, 620], [540, 660], [1720, 520], [1790, 580]], 34);
  return text(d, [900, 560], 'Bachmann E-Z Track, HO', 60);
}

/** Double-track oval with two crossovers and a siding, Piko A in H0. */
export function pikoDouble() {
  const P = 'piko-a/', g239 = P + '55200', g231 = P + '55201', L = P + '55220', R = P + '55221', r2 = P + '55212', r3 = P + '55213';
  let d = start('Piko A double-track oval', 'H0', [2300, 1250], 'Two ovals, 61.88 mm apart, linked by a crossover in each direction. The straight beside every turnout is a G231, which is what brings the two tracks back in step.');
  const outer = chain([L, g231, g231, [R, 'B', 'A'], ...times(6, r3), g239, R, g231, g231, ...times(6, r3)], { doc: d, at: { x: 1620, y: 130, h: 90 } });
  d = close(outer.doc, outer.ids);
  const inner = chain([[L, 'C', 'A'], R, g231, ...times(6, r2), g239, g239, g231, g231, ...times(6, r2), g231], { doc: d, from: { id: outer.ids[0], end: 'C' } });
  d = close(inner.doc, inner.ids);
  const spur = chain([P + '55219', g239, g231, P + '55202'], { doc: d, from: { id: outer.ids[11], end: 'C' } });
  d = spur.doc;
  d = section(section(section(d, 'Outer track', '#2f7ed8', outer.ids), 'Inner track', '#cc8800', inner.ids), 'Siding', '#3a9d4a', spur.ids);
  const of = new Map([...outer.ids.map((i) => [i, 1]), ...inner.ids.map((i) => [i, 2]), ...spur.ids.map((i) => [i, 3])]);
  d = { ...d, joints: d.joints.map((j) => (of.get(j.a[0]) !== of.get(j.b[0]) ? { ...j, isolated: true } : j)) };
  ['W1', 'W4', 'W5'].forEach((n, i) => { d = label(d, [outer.ids[0], outer.ids[3], outer.ids[11]][i], n); });
  d = label(label(d, inner.ids[0], 'W2'), inner.ids[1], 'W3');
  d = add(d, 'shapes', { points: rectangle(860, 235, 620, 70), fill: '#d5d2ca', stroke: '#77736a', height: 10, name: 'Platform' });
  d = house(d, 1040, 320, 260, 110, 75, 'Station');
  d = add(d, 'shapes', { points: [[120, 1215], [640, 1215]], closed: false, stroke: '#8d9196', width: 62, symbol: 'road', name: 'Road' });
  d = trees(d, [[640, 600], [710, 660], [630, 700], [1600, 560], [1690, 620], [1610, 690], [1700, 720]], 37);
  return text(d, [960, 640], 'Piko A-Track, HO', 60);
}

/** Oval with a passing siding, Lionel FasTrack O. Sizes in inches, as the maker gives them. */
export function lionelOval() {
  const o = (n) => `lionel-fastrack/6-${n}`, back = (n) => [o(n), 'B', 'A'], bend = times(4, o('12015')), counter = [back('12022'), back('12023')];
  let d = start('Lionel FasTrack O36 oval with a passing siding', 'O', [2743.2, 1219.2], 'Three-rail O gauge track. O36 curves with the matching remote switches; the siding runs inside the oval, 6.07 inches from the main line, so that one train can wait while another passes.', 1.5);
  d.settings.displayUnit = 'inch';
  const r = chain([o('81947'), o('12042'), o('12014'), [o('81946'), 'B', 'A'], ...bend, o('12042'), o('12042'), ...bend], { doc: d, at: { x: 609.6, y: 1066.8, h: 270 } });
  d = close(r.doc, r.ids);
  const w1 = r.ids[0], w2 = r.ids[3], pass = chain([...counter, o('12014'), o('12014'), ...counter], { doc: d, from: { id: w1, end: 'C' } });
  d = close(pass.doc, pass.ids);
  d = section(section(d, 'Main line', '#2f7ed8', r.ids), 'Passing siding', '#cc8800', pass.ids);
  const cut = new Set(pass.ids);
  d = { ...d, joints: d.joints.map((j) => (cut.has(j.a[0]) !== cut.has(j.b[0]) ? { ...j, isolated: true } : j)) };
  d = label(label(d, w1, 'W1'), w2, 'W2');
  d = house(d, 1150, 620, 420, 200, 150, 'Station');
  d = add(d, 'shapes', { points: rectangle(1000, 830, 760, 45), fill: '#d5d2ca', stroke: '#77736a', height: 12, name: 'Platform' });
  d = trees(d, [[640, 480], [760, 560], [680, 660], [1960, 480], [2080, 580], [1980, 680]], 55);
  return text(d, [1000, 430], 'Lionel FasTrack, O gauge', 60);
}

/** A valley line: a hill with a tunnel, a river and a bridge. All Kato N. */
export function katoValley() {
  const K = 'kato-n/', s = K + '20-000', c = K + '20-120', times4 = times(4, c);
  let d = start('Kato N valley line', 'N', [1650, 900], 'An oval on two levels of scenery: the back runs through a hill, the front crosses a river on a bridge. The track stays level; the ground is cut away and filled up along it.');
  // Straight 3 x 248 on both sides.
  const r = chain([s, s, s, ...times4, s, s, s, ...times4], { doc: d, at: { x: 453, y: 790, h: 270 } });
  d = close(r.doc, r.ids);
  const b = D.unionBox(d, r.ids);
  d = D.movePieces(d, r.ids, { rot: 0, px: 0, py: 0, qx: (1650 - b.x2 - b.x1) / 2, qy: (900 - b.y2 - b.y1) / 2, s: 0, c: 1 });
  d = H.setHeight(d, r.ids[0], 'A', 20);
  d = D.updatePieces(d, r.ids.slice(7, 11), { style: 'hidden' });
  d = D.updatePieces(d, [r.ids[1]], { style: 'bridge' });
  const land = (o) => { d = D.addObject(d, 'terrain', o).doc; };
  land({ kind: 'hill', name: 'Ground', points: rectangle(0, 0, 1650, 900), smooth: false, z: 0, flat: 0, profile: 'gentle', ground: 'grass' });
  land({ kind: 'hill', name: 'Plateau', points: [[-60, -60], [1710, -60], [1710, 960], [1010, 960], [980, 800], [940, 640], [860, 520], [700, 470], [610, 560], [640, 700], [650, 830], [640, 960], [-60, 960]], smooth: true, z: 18, flat: 200, profile: 'steep', ground: 'grass' });
  land({ kind: 'hill', name: 'Tunnel hill', points: [[330, -90], [700, -110], [1080, -80], [1270, 40], [1240, 190], [1090, 300], [900, 350], [690, 330], [520, 300], [360, 190], [280, 50]], smooth: true, z: 118, flat: 60, profile: 'gentle', ground: 'grass', marks: [[600, 90, 112], [820, 120, 138], [1040, 110, 98]] });
  land({ kind: 'river', name: 'River', closed: false, smooth: true, depth: 7, bank: 26, points: [[770, 420, 26, 3], [790, 500, 34, 1], [830, 590, 42, -1], [800, 690, 48, -2], [815, 790, 58, -3], [835, 910, 66, -4]] });
  land({ kind: 'lake', name: 'Pond', smooth: true, level: 3, depth: 8, bank: 22, points: [[690, 360], [790, 345], [860, 385], [840, 435], [760, 450], [690, 425]] });
  d = label(d, r.ids[1], 'River bridge');
  d = house(d, 1120, 560, 110, 56, 36, 'Farm');
  d = house(d, 1255, 610, 60, 44, 28, 'Barn');
  d = house(d, 330, 520, 80, 50, 34, 'Mill');
  d = add(d, 'shapes', { points: [[205, 480], [330, 610], [520, 590], [560, 480], [640, 400]], closed: false, stroke: '#8d9196', width: 26, symbol: 'road', name: 'Lane' });
  const rnd = random(11), spots = [];
  while (spots.length < 34) { const x = 60 + rnd() * 1530, y = 40 + rnd() * 800, near = (a, q, m) => Math.hypot(a - x, q - y) < m; if (spots.some((p) => near(...p, 34)) || d.pieces.some((p) => D.distanceAlong(d, p.id, x, y).d < (p.style === 'hidden' && x > 480 && x < 1110 ? 0 : 34)) || [[453, 135], [1138, 135]].some((p) => near(...p, 55)) || d.shapes.some((o) => { const q = o.points[0]; return near(q[0], q[1], 130); }) || (x > 560 && x < 1010 && y > 320)) continue; spots.push([x, y]); }
  d = trees(d, spots, 17);
  return d;
}

/** A closed set-up. order: [plan, times used in a row, names of the copies]. */
function meeting(standard, title, notes, order, { scale = 'N', area = [4500, 3000], unit = 'mm', face = ['A', 'B'] } = {}) {
  const r = setup(order.map(([plan]) => [plan, ...face]), { standard, scale }), now = '2026-12-25T00:00:00.000Z';
  let d = D.autoConnect(r.doc, r.ids);
  d = { ...d, meta: { ...d.meta, title, notes, app: 'Track Planner', created: now, modified: now }, settings: { ...d.settings, displayUnit: unit, workArea: area } };
  const b = D.unionBox(d, r.ids);
  d = D.movePieces(d, r.ids, { rot: 0, px: 0, py: 0, qx: (area[0] - b.x2 - b.x1) / 2, qy: (area[1] - b.y2 - b.y1) / 2, s: 0, c: 1 });
  order.forEach(([, name], i) => { d = label(d, r.ids[i], name); });
  return d;
}
const plain = (standard, type, params, title, options = {}) => module(standard, type, params, { title, app: 'Track Planner', now: new Date('2026-12-25T00:00:00Z'), ...options });

export function freeTrakSetup() {
  const long = plain('free-trak', 'straight', { length: 620, tracks: 2 }, 'Straight 620'), short = plain('free-trak', 'straight', { length: 310, tracks: 2 }, 'Straight 310'), corner = plain('free-trak', 'corner', { angle: 90, tracks: 2 }, 'Corner 90');
  return meeting('free-trak', 'Free-Trak double-track loop', 'Eight double-track modules with 6 in end plates. The corners have a straight 186 mm piece at both ends, so that the track is straight for more than the recommended 6 in from every end plate.', [[long, 'Front'], [corner, 'Corner 1'], [short, 'Right side'], [corner, 'Corner 2'], [long, 'Back'], [corner, 'Corner 3'], [short, 'Left side'], [corner, 'Corner 4']]);
}
export function tTrakSetup() {
  const double = plain('t-trak', 'straight', { length: 620 }, 'Double'), corner = plain('t-trak', 'corner', {}, 'Outside corner');
  return meeting('t-trak', 'T-TRAK loop on one table', 'Two double modules and four outside corners. It is 731 mm deep over the front edges and fits a folding table 30 in deep.', [[double, 'Front'], [corner, 'Corner 1'], [corner, 'Corner 2'], [double, 'Back'], [corner, 'Corner 3'], [corner, 'Corner 4']], { area: [2400, 1500] });
}
export function freeMoSetup() {
  const mo = { cls: 'mainline' }, long = plain('free-mo', 'straight', { length: 2438.4, tracks: 1 }, 'Straight 8 ft', mo), corner = plain('free-mo', 'corner', { angle: 90, radius: 1066.8, endStraight: 152.4, tracks: 1 }, 'Corner 42 in', mo);
  return meeting('free-mo', 'Free-mo loop, single track', 'Two 8 ft straights and four corners of 42 in radius. Free-mo set-ups are usually long branches; a loop is easy to check.', [[long, 'Front'], [corner, 'Corner 1'], [corner, 'Corner 2'], [long, 'Back'], [corner, 'Corner 3'], [corner, 'Corner 4']], { scale: 'H0', area: [7500, 5000], unit: 'inch' });
}
export function freeMonSetup() {
  const long = plain('free-mon', 'straight', { length: 1219.2, tracks: 1 }, 'Straight 4 ft'), corner = plain('free-mon', 'corner', { angle: 90, radius: 558.8, endStraight: 101.6, tracks: 1 }, 'Corner 22 in');
  return meeting('free-mon', 'Free-moN loop, single track', 'Two 4 ft straights and four corners of 22 in radius, with 12 in end plates.', [[long, 'Front'], [corner, 'Corner 1'], [corner, 'Corner 2'], [long, 'Back'], [corner, 'Corner 3'], [corner, 'Corner 4']], { unit: 'inch' });
}

export const EXAMPLES = [
  { id: 'kato-n-passing-track', make: katoStation, title: 'Kato N oval with a passing track', text: '1650 × 850 mm. Two trains can pass; a goods siding inside the oval. Shows sections and isolated joints.' },
  { id: 'kato-n-figure-eight', make: katoEight, title: 'Kato N figure eight with a bridge', text: '1500 × 780 mm. One line crossing over itself on calculated grades. Good for the 3D view and the height profile.' },
  { id: 'kato-n-valley', make: katoValley, title: 'Kato N valley line', text: '1650 × 900 mm. A hill with a tunnel, a river and a bridge. Look at it in the 3D view.' },
  { id: 'atlas-n-55-double-oval', make: atlasDouble, title: 'Atlas N code 55 double-track oval', text: '60 × 36 inches. Two ovals 1 1/4 in apart, a #5 crossover in each direction and a spur.' },
  { id: 'bachmann-ez-ho-oval', make: bachmannOval, title: 'Bachmann E-Z Track oval with a passing track', text: '8 × 4 feet in HO. The standard turnout and 18 in curves, with a spur.' },
  { id: 'piko-a-double-oval', make: pikoDouble, title: 'Piko A double-track oval', text: '2300 × 1250 mm in HO. Two ovals joined by crossovers in both directions, with a siding at the front.' },
  { id: 'lionel-o36-siding', make: lionelOval, title: 'Lionel FasTrack oval with a passing siding', text: '9 × 4 feet in O gauge. O36 curves and switches on three-rail track.' },
  { id: 'free-trak-loop', make: freeTrakSetup, title: 'Free-Trak double-track loop', text: 'A set-up of eight N scale modules. Double-click one to open it.' },
  { id: 't-trak-table', make: tTrakSetup, title: 'T-TRAK loop on one table', text: 'Six N scale modules with four outside corners, 1351 × 731 mm.' },
  { id: 'free-mo-loop', make: freeMoSetup, title: 'Free-mo loop', text: '18 × 10 feet in HO: six modules with 24 in end plates and bridge rails.' },
  { id: 'free-mon-loop', make: freeMonSetup, title: 'Free-moN loop', text: '112 × 64 in in N: six modules with 12 in end plates.' },
];
function setupPicture(doc) {
  const flat = flatten(doc), b = contentBox(flat), m = (b.x2 - b.x1) / 40, w = b.x2 - b.x1 + 2 * m, h = b.y2 - b.y1 + 2 * m;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="440" height="${n4((440 * h) / w)}" viewBox="${n4(b.x1 - m)} ${n4(b.y1 - m)} ${n4(w)} ${n4(h)}"><g fill="none">${planSvg(flat, { unit: (w / 220) * 2.6, rails: false, roadbed: false, labels: false, joints: false, colour: '#1d4a6b' }).body}</g></svg>\n`;
}
function thumbnail(doc) {
  if (doc.setup) return setupPicture(doc);
  const [w, h] = doc.settings.workArea, k = 220 / w, unit = 1 / k;
  const { body } = planSvg(doc, { unit: unit * 2.6, rails: false, roadbed: false, labels: false, colour: '#1d4a6b' });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="440" height="${n4((440 * h) / w)}" viewBox="0 0 ${w} ${h}"><g fill="none">${body}</g></svg>\n`;
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  mkdirSync(new URL('examples/', root), { recursive: true });
  let next = random(1);
  // The same ids on every run, so that only examples that really change show up as changed.
  crypto.randomUUID = () => { const x = Array.from({ length: 32 }, () => Math.floor(next() * 16).toString(16)).join(''); return `${x.slice(0, 8)}-${x.slice(8, 12)}-4${x.slice(13, 16)}-a${x.slice(17, 20)}-${x.slice(20)}`; };
  for (const e of EXAMPLES) {
    next = random([...e.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7));
    const d = e.make();
    writeFileSync(new URL(`examples/${e.id}.trackplan.json`, root), serialise(toFile(d)));
    writeFileSync(new URL(`examples/${e.id}.svg`, root), thumbnail(d));
    console.log(e.id, d.pieces.length, 'pieces', d.joints.length, 'joints', D.openEnds(d).length, 'open', 'max misfit', Math.max(...d.joints.map((j) => D.residual(d, j).distance)).toFixed(3), JSON.stringify(D.unionBox(d, d.pieces.map((p) => p.id))));
  }
  writeFileSync(new URL('examples/index.json', root), `${JSON.stringify(EXAMPLES.map(({ id, title, text: t }) => ({ id, file: `${id}.trackplan.json`, image: `${id}.svg`, title, text: t })), null, 1)}\n`);
}
