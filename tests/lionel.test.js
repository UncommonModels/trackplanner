// Closing checks of docs/track-data-lionel.md, sections 3 to 5. Inches where the source has inches.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/core/doc.js';
import { warningsOf } from '../js/core/checks.js';
import { partsList } from '../js/core/partslist.js';
import { buildOmrif } from '../js/export/omrif.js';
import { verifyOmrif } from '../js/export/omrif-check.js';
import { chain, reach, part, lib, near } from './lib/helpers.js';

const o = (n) => `lionel-fastrack/${/^\d{5}$/.test(n) ? `6-${n}` : n}`, s = (n) => `lionel-flyer/6-${n}`, rep = (n, x) => Array(n).fill(x), IN = 25.4;
const close = (a, b, tol, what = '') => assert.ok(near(a, b, tol), `${what} ${a} is not ${b} ± ${tol}`);
const closed = (items, gap = 0.001, open = 0) => {
  const r = reach(items);
  close(Math.hypot(r.f, r.l), 0, gap, items[0]);
  const d = D.autoConnect({ ...r.doc, settings: { ...r.doc.settings, fitTolerance: { distance: 3, angle: 1 } } }, r.ids);
  assert.equal(D.openEnds(d).length, open);
  return d;
};

test('counts and marks', () => {
  assert.equal(lib('lionel-fastrack').parts.length, 60 + 12);
  assert.equal(lib('lionel-flyer').parts.length, 25);
  assert.ok(lib('lionel-fastrack').parts.every((p) => p.rails === 3 && p.gauge === 31.75) && lib('lionel-flyer').parts.every((p) => !p.rails));
  for (const id of [o('81951'), o('81949'), o('81954'), s('49864'), s('49863')]) { assert.equal(part(id).status, 'derived'); assert.match(part(id).note, /^Approximate/); }
  assert.ok(!D.partsFit({ mixedTrack: true }, part(o('12014')), part(s('49852'))));
});
test('L-1, S-1: full circles', () => {
  for (const [n, id] of [[8, '37103'], [8, '12015'], [16, '12022'], [32, '12023'], [12, '12043'], [16, '12056'], [16, '12041'], [32, '12061'], [32, '81250']]) closed(rep(n, o(id)));
  for (const id of ['49853', '49859']) closed(rep(12, s(id)));
});
test('L-2: oval of the 40 by 60 pack', () => {
  const d = closed([...rep(4, o('12015')), ...rep(2, o('12014')), ...rep(4, o('12015')), ...rep(2, o('12014'))]), b = D.unionBox(d, d.pieces.map((p) => p.id)), size = [b.x2 - b.x1, b.y2 - b.y1].sort((x, y) => x - y);
  close(size[0], 36 * IN, 0.01); close(size[1], 56 * IN, 0.01);
  assert.deepEqual(warningsOf(d).filter((w) => w.level !== 'advice'), []);
});
test('L-3 to L-5: the other ovals', () => {
  const oval = (end, side) => { const half = [...rep(2, o('12015')), ...end, ...rep(2, o('12015')), ...side], d = closed([...half, ...half]), b = D.unionBox(d, d.pieces.map((p) => p.id)); return [b.x2 - b.x1, b.y2 - b.y1].map((v) => v / IN + 3.5).sort((x, y) => x - y); };
  for (const [end, side, w, l] of [[[], ['12014'], 39.5, 49.5], [[], ['12042'], 39.5, 69.5], [['12014'], ['12042'], 49.5, 69.5]]) {
    const [a, b] = oval(end.map(o), side.map(o));
    close(a, w, 0.001); close(b, l, 0.001);
  }
});
test('L-6: a switch in place of a straight', () => {
  for (const n of ['81947', '81946', '12017', '12018']) { const a = reach([o(n)]), b = reach([o('12014')]); for (const k of ['f', 'l', 'turn']) close(a[k], b[k], 1e-9, n); }
});
test('L-17: both lines of sheet 14 are 40 inches', () => {
  for (const row of [['12024', '12073', '12026', '12014', '81953', '12026', '12025'], ['12024', '81953', '12014', '12073', '12026', '12026', '12025']]) close(reach(row.map(o)).f, 40 * IN, 1e-6);
});
test('branch ends of the switches', () => {
  for (const [n, f, l, a] of [['81254', 218.73, 66.35, 33.75], ['81947', 254.01, 77.05, 33.75], ['81949', 304.8, 81.67, 30], ['81951', 323.87, 71.37, 22.5], ['81953', 382.19, 82.97, 22.5], ['6-81951/B', 291.6, 58, 22.5], ['6-81953/0', 349.93, 69.6, 22.5]]) {
    const p = part(o(n)), m = part(p.mirror);
    close(p.ends.C[0], f, 0.01, n); close(p.ends.C[1], l, 0.01, n); close(p.ends.C[2], a, 1e-9, n);
    close(m.ends.C[1], -l, 0.01, n);
  }
  close(part(o('6-81951/S')).length, 333.375, 1e-3); close(part(o('6-81953/0')).length, 361.95, 1e-3);
  const w = part(o('81954')).ends;
  close(w.B[0], 304.8, 0.01); close(w.B[1], 24.38, 0.01); close(w.C[1], -24.38, 0.01);
  for (const [n, f, l] of [['49868', 254, 68.06], ['49883', 342.9, 91.88]]) { close(part(s(n)).ends.C[0], f, 0.01); close(part(s(n)).ends.C[1], l, 0.01); }
});
test('L-7: switch plus quarter curve equals a full curve', () => {
  const a = reach([[o('81947'), 'A', 'C'], o('12023')]), b = reach([o('12015')]);
  for (const k of ['f', 'l', 'turn']) close(a[k], b[k], 1e-3);
});
test('sidings', () => {
  const back = (n) => [n, 'B', 'A'];
  for (const [items, gap, along] of [[[[o('81947'), 'A', 'C'], back(o('12022')), back(o('12023'))], 6.067, 20.0005], [[[o('6-81953/B'), 'A', 'C'], o('12074'), back(o('12041'))], 6.007, 28.823], [[[o('81953'), 'A', 'C'], back(o('12041'))], 6.007, 28.823], [[[o('81953'), 'A', 'C'], o('12074'), back(o('12041'))], 6.533], [[[o('81949'), 'A', 'C'], back(o('12043'))], 6.431, 24], [[[o('81951'), 'A', 'C'], back(o('12056'))], 5.093], [[[s('49868'), 'A', 'C'], back(s('49853'))], 5.359, 20], [[[s('49883'), 'A', 'C'], back(s('49859'))], 7.235, 27]]) {
    const r = reach(items);
    close(r.l / IN, gap, 0.001, items[0][0]); close(r.turn, 0, 1e-9);
    if (along) close(r.f / IN, along, 0.001);
  }
});
test('L-13 to L-15: figures of eight', () => {
  const X = (id) => part(o(id));
  // Leaves the crossing at B, loops round and comes back into the other route.
  const loop = (cross, leg, bend) => { const r = chain([[o(cross), 'A', 'B'], ...leg, ...bend, ...[...leg].reverse()]), e = D.endPose(r.doc, r.last.id, r.last.end); return Math.min(...['C', 'D'].map((k) => { const q = D.endPose(r.doc, r.ids[0], k); return Math.hypot(q.x - e.x, q.y - e.y); })); };
  assert.equal(X('12019').routes.length, 2);
  close(loop('12019', [o('12014'), o('12024')], rep(6, o('12015'))), 0, 0.01);
  close(loop('12051', [o('12042'), o('12024'), o('12026'), o('12026')], rep(5, o('12015'))), 0.86, 0.02);
  close(loop('12050', [o('12042'), o('12042'), o('12014'), o('12025'), o('12025'), o('2325030')], [...rep(4, o('12015')), o('12022')]), 0.08, 0.02);
  close(loop('12050', [o('12042'), o('12042'), o('12014'), o('12014'), o('12026')], [...rep(4, o('12015')), o('12022')]), 2.4, 0.05, 'L-16');
  // S-5: both legs are longer than the 20 inches that the loop needs, so the ends miss along the diagonal.
  const flyer = (leg) => { const r = chain([[s('49864'), 'A', 'B'], ...leg, ...rep(9, s('49853')), ...[...leg].reverse()]), e = D.endPose(r.doc, r.last.id, r.last.end); return Math.min(...['C', 'D'].map((k) => { const q = D.endPose(r.doc, r.ids[0], k); return Math.hypot(q.x - e.x, q.y - e.y); })) / IN / Math.SQRT2; };
  close(flyer(['49852', '49867', '47988', '47988'].map(s)), 0.25, 0.001);
  close(flyer(['49852', '47987', '47987', '47988', '47988', '47988'].map(s)), 0.125, 0.001);
});
test('transition ends the run, packs count, OMRIF export passes its checks', () => {
  const r = chain([o('12014'), o('12040')]);
  assert.equal(D.openEnds(r.doc).length, 1);
  assert.ok(!D.canCut(r.doc, r.doc.pieces[1]) && D.canCut(r.doc, r.doc.pieces[0]));
  const c = chain([o('12035')]), l = partsList(chain([o('12035')], { doc: c.doc, at: { x: 0, y: 900, h: 270 } }).doc);
  assert.deepEqual(l.packs.map((p) => [p.number, p.count]), [['6-12035', 1]]);
  const d = closed([...rep(3, o('12015')), [o('81947'), 'A', 'C'], o('12023'), o('12014'), ...rep(4, o('12015')), o('12014')], 0.001, 1);
  assert.deepEqual(verifyOmrif(buildOmrif(d)), []);
});
