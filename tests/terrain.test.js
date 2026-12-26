// Hills and water: heights, contours, earthworks along the track, warnings and files.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/core/doc.js';
import * as T from '../js/core/terrain.js';
import { setHeight, heightsOf } from '../js/core/heights.js';
import { poseOnChain } from '../js/core/path.js';
import { makeMove } from '../js/core/geom.js';
import { rectangle, circle } from '../js/core/shapes.js';
import { parsePlan, serialise, parseClip } from '../js/core/file.js';
import { warningsOf } from '../js/core/checks.js';
import { lossesOf, exportOmrif } from '../js/export/omrif.js';
import { planSvg } from '../js/export/svg.js';
import { flatten, fromFile, toFile, modulePart } from '../js/modules/convert.js';
import { mirrorModule } from '../js/modules/edit.js';
import { checkModule } from '../js/modules/rules.js';
import { chain, module, setup, part, near, random } from './lib/helpers.js';

const close = (a, b, tol, what = '') => assert.ok(near(a, b, tol), `${what} ${a} is not ${b} ± ${tol}`);
export const hill = (points, o = {}) => ({ kind: 'hill', points, z: 60, flat: 0, profile: 'gentle', ground: 'grass', smooth: false, ...o });
export const lake = (points, o = {}) => ({ kind: 'lake', points, level: -2, depth: 8, bank: 20, smooth: false, ...o });
export const river = (points, o = {}) => ({ kind: 'river', points, depth: 6, bank: 15, smooth: true, ...o });
const plan = (...list) => { let d = D.newDoc({ scale: 'N', workArea: [2000, 1200] }); d = D.addObject(d, 'tableTops', { points: rectangle(0, 0, 2000, 1200), z: 0 }).doc; for (const o of list) d = D.addObject(d, 'terrain', o).doc; return d; };
const at = (d, x, y) => T.groundAt(d, x, y).z;
const box = rectangle(200, 200, 400, 400);
const kinds = (d) => warningsOf(d).map((w) => w.type).filter((t) => ['tunnel', 'water', 'river', 'depth'].includes(t));

test('height of every slope profile: centre, edge of the flat top, half way, outside', () => {
  // A square of 400: 200 from the edge to the middle, a flat top of 200, so 100 of slope.
  for (const [profile, half] of [['gentle', 0.5], ['even', 0.5], ['steep', 0.875], ['cliff', 1]]) {
    const d = plan(hill(box, { flat: 200, profile }));
    close(at(d, 400, 400), 60, 1e-6, 'centre');
    close(at(d, 300, 400), 60, 1e-3, 'edge of the flat top');
    close(at(d, 250, 400), 60 * half, 1e-3, `${profile} half way`);
    close(at(d, 200.001, 400), 0, 0.01, 'foot');
    assert.equal(at(d, 150, 400), 0);
  }
  close(at(plan(hill(box, { z: -12, flat: 100 })), 400, 400), -12, 1e-6);
});
test('height points are met exactly and leave the foot alone', () => {
  const marks = [[320, 330, 90], [480, 450, 20], [400, 400, 75]], d = plan(hill(box, { marks }));
  for (const [x, y, z] of marks) close(at(d, x, y), z, 1e-6);
  close(at(d, 200.01, 300), 0, 0.02);
});
test('overlap: the highest hill, the deepest valley, and a valley cut into a hill', () => {
  const o = { flat: 380, profile: 'even' }, a = hill(box, { ...o, z: 60 }), b = hill(rectangle(300, 200, 400, 400), { ...o, z: 40 }), v = hill(rectangle(300, 300, 200, 200), { z: -10, flat: 180 }), w = hill(rectangle(300, 300, 200, 200), { z: -14, flat: 180 });
  for (const d of [plan(a, b), plan(b, a)]) { close(at(d, 450, 450), 60, 1e-9); close(at(d, 660, 400), 40, 1e-9); }
  for (const d of [plan(v, w), plan(w, v)]) close(at(d, 400, 400), -14, 1e-9);
  close(at(plan(a, v), 400, 400), 50, 1e-9);
});
test('contours lie within 0.5 mm of their true position and are closed', () => {
  const R = 200, d = plan(hill(circle(600, 600, R, 180), { profile: 'even' })), art = T.terrainArt(d, 'mm')[0];
  assert.equal(art.step, 10);
  assert.deepEqual([...new Set(art.lines.map((l) => l.level))], [10, 20, 30, 40, 50]);
  for (const l of art.lines) { assert.ok(l.closed); for (const p of l.points) close(Math.hypot(p[0] - 600, p[1] - 600), R * (1 - l.level / 60), 0.5, `level ${l.level}`); }
  const curved = T.terrainArt(plan(hill(circle(600, 600, R, 180), { profile: 'gentle' })), 'mm')[0];
  for (const l of curved.lines) { let t = 0.5; for (let i = 0; i < 40; i++) t -= (t * t * (3 - 2 * t) - l.level / 60) / (6 * t * (1 - t)); for (const p of l.points) close(Math.hypot(p[0] - 600, p[1] - 600), R * (1 - t), 0.5, `gentle ${l.level}`); }
  assert.equal(T.terrainArt(d, 'inch')[0].step, 6.35);
  assert.deepEqual([T.contourStep('mm', 60), T.contourStep('mm', 180), T.contourStep('inch', 60) / 25.4], [10, 20, 0.25]);
});
test('a lake has its bed at level minus depth and its shore at the level', () => {
  const d = plan(hill(rectangle(50, 50, 900, 900), { flat: 880, z: 30 }), lake(circle(500, 500, 100, 90), { level: 25, depth: 9, bank: 30 }));
  close(at(d, 500, 500), 16, 1e-6);
  close(at(d, 500, 399.9), 25, 0.1);
  close(at(d, 500, 360), 30, 1e-6, 'beyond the bank');
  const r = plan(river([[200, 600, 40, -1], [600, 600, 40, -3], [1000, 600, 80, -5]], { smooth: false, depth: 7 }));
  close(at(r, 400, 600), -9, 1e-6);
  close(at(r, 1000, 600), -12, 1e-6);
  assert.equal(at(r, 600, 700), 0);
});
test('a river that rises downstream and a bed below the table top are told', () => {
  const r = (levels, o) => plan(river(levels.map((z, i) => [200 + i * 300, 600, 40, z]), o));
  assert.deepEqual(kinds(r([-1, -2, -2])), []);
  assert.deepEqual(kinds(r([-1, -3, -2])), ['river']);
  assert.match(warningsOf(r([-1, -3, -2])).find((w) => w.type === 'river').text, /uphill to point 3/);
  assert.deepEqual(kinds(r([-1, -2, -3], { depth: 20 })), ['depth']);
  assert.deepEqual(kinds(plan(lake(circle(500, 500, 100), { level: -2, depth: 14 }))), []);
  assert.deepEqual(kinds(plan(lake(circle(500, 500, 100), { level: -2, depth: 14.1 }))), ['depth']);
  const d = plan(lake(circle(500, 500, 100), { level: -2, depth: 14.1 }));
  assert.deepEqual(kinds(D.updateObject(d, d.tableTops[0].id, { thickness: 30 })), []);
  assert.deepEqual(kinds(plan(hill(box, { z: -17 }))), ['depth']);
});
/** A straight line of S248 from the left through y = 600, all at height z. */
const line = (d, n, z, at0 = { x: 100, y: 600, h: 270 }) => { const r = chain(Array(n).fill('kato-n/20-000'), { doc: d, at: at0 }); return { ...r, doc: z ? setHeight(r.doc, r.ids[0], 'A', z) : r.doc }; };

test('ground under plain track is at its roadbed; cuttings and banks have the side slope', () => {
  const big = hill(rectangle(150, 300, 1400, 600), { flat: 560, profile: 'even', z: 40 }), { doc, ids } = line(plan(big), 6, 20), E = T.earthworks(doc), H = heightsOf(doc);
  for (const id of ids) {
    const p = D.pieceOf(doc, id), r = D.geomOf(doc, p).routes[0];
    for (let s = 0; s <= r.len; s += 7) { const q = poseOnChain(r.segs, s); if (q.x < 160 || q.x > 1540) continue; for (const side of [-12, 0, 12]) close(E.height('', 0, q.x, q.y + side), H.z(id, r.from), 0.5, `at ${q.x}`); }
  }
  // 60 beside the track the cutting has risen by the distance beyond the ditch over the slope.
  const hw = 12.5 + 6 * 1.1;
  close(E.height('', 0, 800, 630), 20 + (30 - hw) / 1.5, 0.3);
  close(E.height('', 0, 800, 700), 40, 1e-6);
  const low = line(plan(hill(rectangle(150, 300, 1400, 600), { flat: 560, profile: 'even', z: 5 })), 6, 30), B = T.earthworks(low.doc);
  close(B.height('', 0, 800, 600), 30, 0.5);
  close(B.height('', 0, 800, 630), 30 - (30 - hw) / 1.5, 0.3);
  // Steeper sides when asked for.
  const steep = T.earthworks({ ...doc, settings: { ...doc.settings, sideSlope: 0.5 } });
  close(steep.height('', 0, 800, 624), 20 + (24 - hw) / 0.5, 0.4);
});
test('a bridge leaves the ground alone, a tunnel gets two portals', () => {
  const water = plan(river([[800, 100, 60, -2], [800, 1100, 60, -4]])), { doc, ids } = line(water, 6, 15), mid = ids[2], x = 800;
  assert.ok(Math.abs(T.earthworks(doc).height('', 0, x, 600) - 15) < 0.5, 'plain track gets a causeway');
  const b = D.updatePieces(doc, ids.slice(1, 5), { style: 'bridge' });
  assert.ok(T.earthworks(b).height('', 0, x, 600) < -5);
  assert.ok(mid);
  const h = line(plan(hill(circle(850, 600, 300, 90), { z: 90, flat: 200 })), 7), t = D.updatePieces(h.doc, h.ids.slice(1, 6), { style: 'hidden' }), E = T.earthworks(t);
  assert.equal(E.portals.length, 2);
  const [p, q] = E.portals.toSorted((m, n) => m.x - n.x);
  close(p.h, 90, 1e-6); close(q.h, 270, 1e-6);
  close(850 - p.x, q.x - 850, 9, 'symmetric');
  assert.ok(E.height('', 0, 850, 600) > 85, 'the hill stays whole above the tunnel');
  close(E.height('', 0, p.x - 12, 600), 0, 0.5, 'open in front of the portal');
});
test('tunnel and bridge suggestions appear exactly when they should', () => {
  const clear = D.newDoc({ scale: 'N' }).settings.minClearance, over = (z) => plan(hill(rectangle(400, 300, 600, 600), { z, flat: 500 }));
  assert.deepEqual(kinds(line(over(clear - 0.1), 5).doc), []);
  assert.deepEqual(kinds(line(over(clear + 0.1), 5).doc), ['tunnel']);
  assert.deepEqual(kinds(line(over(clear + 10), 5, 11).doc), []);
  const d = line(over(clear + 30), 6).doc, w = warningsOf(d).find((q) => q.type === 'tunnel');
  assert.equal(w.fix.style, 'hidden');
  assert.ok(w.pieces.length > 1 && w.pieces.length < 6);
  assert.deepEqual(kinds(D.updatePieces(d, w.pieces, { style: w.fix.style })), []);
  const l = line(plan(lake(circle(700, 600, 120))), 5).doc, q = warningsOf(l).find((o) => o.type === 'water');
  assert.deepEqual(kinds(l), ['water']);
  assert.deepEqual(kinds(D.updatePieces(l, q.pieces, { style: q.fix.style })), []);
  assert.deepEqual(kinds(line(plan(lake(circle(700, 600, 120))), 5, 0, { x: 100, y: 760, h: 270 }).doc), []);
  assert.deepEqual(kinds(line(plan(), 5).doc), []);
});
test('files, clipboard, moving: terrain is kept whole; damaged and old files', () => {
  const d = plan(hill(box, { marks: [[300, 300, 50]], name: 'Hill' }), lake(circle(900, 500, 100, 20)), river([[100, 900, 30, -1], [700, 950, 50, -3]]));
  const again = parsePlan(serialise(d));
  assert.deepEqual(again.errors, []);
  assert.deepEqual(again.doc, JSON.parse(JSON.stringify(d)));
  const { terrain, ...old } = JSON.parse(serialise(d));
  const opened = parsePlan(JSON.stringify(old));
  assert.deepEqual(opened.errors, []);
  assert.deepEqual(opened.doc.terrain, []);
  for (const bad of [{ ...terrain[0], z: 'x' }, { ...terrain[0], profile: 'toString' }, { ...terrain[2], points: [[1, 2], [3, 4]] }, { ...terrain[1], points: [[1, 2]] }, { ...terrain[1], kind: 'sea' }]) assert.ok(parsePlan(JSON.stringify({ ...old, terrain: [bad] })).errors.length, JSON.stringify(bad));
  const mv = makeMove(90, [300, 300], [500, 700]), m = D.moveObjects(d, new Set(d.terrain.map((o) => o.id)), mv);
  close(at(m, ...m.terrain[0].marks[0]), at(d, 300, 300), 1e-6);
  const clip = parseClip(JSON.stringify(D.copyItems(d, [terrain[0].id])));
  assert.equal(D.pasteItems(d, clip, mv).doc.terrain.length, 4);
  assert.equal(D.deleteItems(d, [terrain[0].id]).terrain.length, 2);
});
test('modules: level at the ends, inside the board, also in a set-up and mirrored', () => {
  let m = module('free-trak', 'straight', { length: 620, tracks: 2 });
  const [a, b] = m.module.interfaces, mid = [(a.at[0] + b.at[0]) / 2, a.at[1]];
  m = D.addObject(m, 'terrain', hill([[a.at[0] - 50, mid[1] - 76], [b.at[0] + 50, mid[1] - 76], [b.at[0] + 50, mid[1] - 20], [a.at[0] - 50, mid[1] - 20]], { z: 30, flat: 40, profile: 'steep' })).doc;
  m = D.addObject(m, 'terrain', river([[mid[0], mid[1] - 76, 20, -1], [mid[0] + 60, mid[1] + 50, 20, -3], [b.at[0], mid[1] + 50, 20, -4]], { depth: 4, bank: 5 })).doc;
  const flat = flatten(m), y = mid[1] - 48;
  for (const x of [a.at[0] + 1.5, a.at[0] + 13, b.at[0] - 13]) close(at(flat, x, y), 0, 0.02, `end at ${x}`);
  assert.ok(at(flat, mid[0] - 100, y) > 25);
  assert.equal(T.groundAt(flat, mid[0], mid[1] - 200), null);
  assert.equal(checkModule(m).rows.find((r) => r.rule.id === 'water')?.state, 'info');
  assert.equal(checkModule(m).counts.error, 0);
  const s = setup([m, m], {}), f = flatten(s.doc);
  assert.equal(f.terrain.length, 4);
  assert.equal(f.plates.length, 4);
  const box2 = D.unionBox(s.doc, [s.ids[1]]), one = T.terrainArt(f, 'mm');
  assert.equal(one.length, 2);
  assert.ok(box2);
  const back = fromFile(parsePlan(serialise(toFile(s.doc))).doc);
  assert.deepEqual(back.errors, []);
  assert.equal(Object.values(back.doc.partDefs).find((p) => p.kind === 'module').plan.terrain.length, 2);
  const mir = mirrorModule(m, part);
  assert.equal(mir.doc.terrain.length, 2);
  assert.ok(modulePart(m));
});
test('exports: drawn in the SVG, left out on request, told as lost in OMRIF', () => {
  const { doc } = line(plan(hill(box), river([[800, 100, 60, -2], [800, 1100, 60, -4]])), 5, 30), svg = planSvg(doc, {}).body;
  assert.ok(/class="terrain"/.test(svg) && /class="water"/.test(svg) && /class="contour/.test(svg));
  assert.ok(!/NaN|undefined/.test(svg));
  assert.ok(!/class="terrain"/.test(planSvg(doc, { terrain: false }).body));
  assert.ok(lossesOf(doc).includes('hills and valleys') && lossesOf(doc).includes('lakes and rivers'));
  assert.deepEqual(exportOmrif(doc).errors, []);
});
test('speed: 1000 pieces and 20 terrain objects', () => {
  const rnd = random(3), list = Array.from({ length: 20 }, (_, i) => { const x = 200 + rnd() * 1600, y = 200 + rnd() * 800, pts = Array.from({ length: 9 }, (_, k) => { const a = (k * 2 * Math.PI) / 9, r = 80 + rnd() * 90; return [x + r * Math.cos(a), y + r * Math.sin(a)]; }); return i % 4 === 3 ? river(pts.slice(0, 5).map((p, k) => [...p, 30, -k])) : i % 4 === 2 ? lake(pts, { smooth: true }) : hill(pts, { smooth: true, z: 30 + 40 * rnd() }); });
  let d = plan(...list);
  const s = part('kato-n/20-040'), pieces = [];
  d = D.withPart(d, s);
  for (let i = 0; i < 1000; i++) pieces.push(D.makePiece(d, s, { x: 60 + (i % 28) * 68, y: 60 + Math.floor(i / 28) * 30, h: 270 }));
  d = { ...d, pieces };
  const t0 = performance.now();
  assert.ok(T.terrainArt(d, 'mm')[0].lines.length > 5);
  const t1 = performance.now();
  T.terrainArt({ ...d, pieces: [...pieces] }, 'mm');
  const t2 = performance.now();
  warningsOf(d);
  const t3 = performance.now();
  console.log(`# drawing ${(t1 - t0).toFixed(0)} ms, again ${(t2 - t1).toFixed(2)} ms, warnings ${(t3 - t2).toFixed(0)} ms`);
  assert.ok(t1 - t0 < 1500 && t2 - t1 < 5);
});

test('print: scenery beyond the board edge needs no paper', async () => {
  const { contentBox, layoutPages, pageIsEmpty } = await import('../js/export/print.js');
  const d = D.newDoc({ scale: 'N', workArea: [1000, 600] });
  const wide = D.addObject(d, 'terrain', { kind: 'hill', points: [[-300, -300], [1300, -300], [1300, 900], [-300, 900]], smooth: false, z: 40, flat: 50, profile: 'even', ground: 'grass' }).doc;
  const b = contentBox(wide);
  assert.deepEqual([b.x1, b.y1, b.x2, b.y2], [0, 0, 1000, 600]);
  assert.ok(layoutPages(b).pages.every((p) => !pageIsEmpty(wide, p)));
  const off = D.addObject(d, 'terrain', { kind: 'hill', points: [[1200, 0], [1500, 0], [1500, 300]], smooth: false, z: 40, flat: 5, profile: 'even', ground: 'grass' }).doc;
  assert.ok(pageIsEmpty(off, { x: 1100, y: 0, w: 400, h: 400 }));
});

test('modules: a river ending at an end plate is noted, not an error', async () => {
  const { checkModule } = await import('../js/modules/rules.js');
  const m = JSON.parse((await import('node:fs')).readFileSync(new URL('../examples/free-trak-loop.trackplan.json', import.meta.url), 'utf8'));
  const { fromFile } = await import('../js/modules/convert.js');
  const d = fromFile(parsePlan(JSON.stringify(m)).doc).doc, plan = d.partDefs[d.pieces[0].part].plan, f = plan.module.interfaces[0];
  const before = checkModule(plan, 'mm'), row = (r) => r.rows.find((q) => q.rule.id === 'water');
  assert.equal(row(before), undefined);
  const away = [f.at[0] + 200 * Math.sin((f.heading * Math.PI) / 180), f.at[1] + 200 * Math.cos((f.heading * Math.PI) / 180)];
  const wet = D.addObject(plan, 'terrain', { kind: 'river', closed: false, smooth: false, depth: 4, bank: 5, points: [[...away, 15, -1], [f.at[0], f.at[1], 15, -2]] }).doc, r = checkModule(wet, 'mm');
  assert.equal(row(r)?.state, 'info');
  assert.equal(r.counts.error, before.counts.error);
});
