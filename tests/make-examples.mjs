// Builds the example layouts from library pieces and writes examples/. Run it again after
// changing a library that they use:  node tests/make-examples.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import * as D from '../js/core/doc.js';
import * as H from '../js/core/heights.js';
import { serialise } from '../js/core/file.js';
import { rectangle, circle } from '../js/core/shapes.js';
import { planSvg, n4 } from '../js/export/svg.js';
import { chain, root } from './lib/helpers.js';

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
  return text(d, [960, 640], 'Piko A-Track, H0', 60);
}

export const EXAMPLES = [
  { id: 'kato-n-passing-track', make: katoStation, title: 'Kato N oval with a passing track', text: '1650 × 850 mm. Two trains can pass; a goods siding inside the oval. Shows sections and isolated joints.' },
  { id: 'kato-n-figure-eight', make: katoEight, title: 'Kato N figure eight with a bridge', text: '1500 × 780 mm. One line crossing over itself on calculated grades. Good for the 3D view and the height profile.' },
  { id: 'piko-a-double-oval', make: pikoDouble, title: 'Piko A double-track oval', text: '2300 × 1250 mm in H0. Two ovals joined by crossovers in both directions, with a siding at the front.' },
];
function thumbnail(doc) {
  const [w, h] = doc.settings.workArea, k = 220 / w, unit = 1 / k;
  const { body } = planSvg(doc, { unit: unit * 2.6, rails: false, roadbed: false, labels: false, colour: '#1d4a6b' });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="440" height="${n4((440 * h) / w)}" viewBox="0 0 ${w} ${h}"><g fill="none">${body}</g></svg>\n`;
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  mkdirSync(new URL('examples/', root), { recursive: true });
  for (const e of EXAMPLES) {
    const d = e.make();
    writeFileSync(new URL(`examples/${e.id}.trackplan.json`, root), serialise(d));
    writeFileSync(new URL(`examples/${e.id}.svg`, root), thumbnail(d));
    console.log(e.id, d.pieces.length, 'pieces', d.joints.length, 'joints', D.openEnds(d).length, 'open', 'max misfit', Math.max(...d.joints.map((j) => D.residual(d, j).distance)).toFixed(3), JSON.stringify(D.unionBox(d, d.pieces.map((p) => p.id))));
  }
  writeFileSync(new URL('examples/index.json', root), `${JSON.stringify(EXAMPLES.map(({ id, title, text: t }) => ({ id, file: `${id}.trackplan.json`, image: `${id}.svg`, title, text: t })), null, 1)}\n`);
}
