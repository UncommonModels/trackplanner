// Closing checks of docs/track-data-ez.md. Inches where the source has inches.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/core/doc.js';
import { warningsOf } from '../js/core/checks.js';
import { nearMisses } from '../js/core/near.js';
import { parsePlan, serialise } from '../js/core/file.js';
import { exportOmrif } from '../js/export/omrif.js';
import { chain, reach, part, lib, near, readText } from './lib/helpers.js';

const IN = 25.4, rep = (n, x) => Array(n).fill(x), ho = (n) => `bachmann-ez-ho/${n}`, nn = (n) => `bachmann-ez-n/${n}`;
const close = (a, b, tol, what = '') => assert.ok(near(a, b, tol), `${what} ${a} is not ${b} ± ${tol}`);
const closed = (items) => { const r = reach(items); close(Math.hypot(r.f, r.l), 0, 0.01, items[0]); close(Math.abs(r.turn) % 360, 0, 1e-6, items[0]); return r; };
const branch = (t, ...rest) => { const r = reach([[t, 'A', 'C'], ...rest]); return { across: Math.abs(r.l) / IN, along: r.f / IN, turn: r.turn }; };
const pair = (t) => branch(t, [t, 'C', 'A']);
const size = (r) => { const b = D.unionBox(r.doc, r.ids); return [b.x2 - b.x1, b.y2 - b.y1]; };
/** One loop of a figure eight: out at B, round to the right, back in at C. */
const loop = (x, legs, curves) => {
  const right = curves.map((c) => (part(c).kind === 'curve' ? [c, 'B'] : c)), scale = x.startsWith('bachmann-ez-n') ? 'N' : 'H0';
  let d = D.newDoc({ scale });
  d.settings.fitTolerance = { distance: lib(x.split('/')[0]).fitTolerance, angle: 1 };
  const X = D.addPiece(d, part(x), { x: 1000, y: 1000, h: 270 }), r = chain([...legs, ...right, ...[...legs].reverse()], { doc: X.doc, from: { id: X.piece.id, end: 'B' } });
  const a = D.endPose(r.doc, r.last.id, r.last.end), b = D.endPose(r.doc, X.piece.id, 'C');
  return { doc: r.doc, miss: Math.hypot(a.x - b.x, a.y - b.y), turn: Math.abs(((a.h + 180 - b.h + 540) % 360) - 180) };
};

test('every number of the tables is loaded or listed as left out, and marked as the document says', () => {
  const md = readText('docs/track-data-ez.md'), cut = (a, b) => md.slice(md.indexOf(`\n${a}`), md.indexOf(`\n${b}`));
  for (const [id, text] of [['bachmann-ez-ho', cut('## 1.', '### 1.6')], ['bachmann-ez-n', cut('## 2.', '### 2.6')]]) {
    const L = lib(id), out = new Set(L.omitted.flatMap((o) => o.numbers));
    for (const l of text.split('\n').filter((q) => /^\|\s*(\d{5}|\|)/.test(q))) {
      for (const n of l.split(/\| [^|]*(?:straight|curve|turnout|crossover|crossing|stop|wye|turntable|pier set) \|/)[0].match(/\d{5}(\/[\d.]+)?/g) || []) {
        if (n === '44588' || /bulk/.test(l) && L.parts.some((p) => p.aliases?.includes(n))) continue;
        const p = L.byId.get(`${id}/${n}`);
        if (/\*\*omit\*\*|pier set/.test(l)) { if (p?.sure === 'Size from XTrackCAD') continue; assert.ok(!p && (out.has(n) || !/^\| *\d/.test(l)), n); continue; }
        // A number in the name of a row points to the assortment.
        if (!p && l.includes(`assortment ${n}`)) continue;
        assert.ok(p, n);
        assert.equal(p.status, /`(der|ret)`/.test(l) ? 'derived' : 'published', n);
        assert.equal(!!p.sure, p.status === 'derived', n);
      }
    }
    for (const p of L.parts) if (p.mirror) assert.equal(L.byId.get(p.mirror).mirror, p.id);
  }
  // Versions of one shape are lines of their own with the same geometry.
  for (const n of ['44411', '44711', '44528', '44601']) assert.deepEqual(part(ho(n)).ends, part(ho('44511')).ends);
  assert.equal(lib('bachmann-ez-ho').fitTolerance, 1.5); assert.equal(lib('bachmann-ez-n').fitTolerance, 1);
  assert.equal(part(ho('44371')).system, 'Bachmann'); assert.equal(part(ho('44371')).roadbedWidth, undefined);
  assert.equal(D.partsFit(D.newDoc({ scale: 'H0' }).settings, part(ho('44371')), part(ho('44511'))), false, 'the flex is not E-Z Track');
});
test('branch ends of the turnouts', () => {
  for (const [n, L, x, y, a] of [['44561', 228.6, 266.7, 61.25, 30], ['44557', 254, 248.44, 40.49, 14.25], ['44565', 292.1, 288.04, 41.15, 11.42], ['44559', 393.7, 393.19, 51.31, 9.53], ['44575', 539.75, 539.75, 60.33, 0]].map((r) => [ho(r[0]), ...r.slice(1)])
    .concat([['44861', 154.94, 151.77, 38.28, 30], ['44863', 158.75, 155.96, 22.1, 14.25], ['44859', 225.3, 223.27, 26.67, 9.53], ['44875', 322.58, 322.58, 31.75, 0]].map((r) => [nn(r[0]), ...r.slice(1)]))) {
    const p = part(n), e = p.ends[p.kind === 'singleCrossover' ? 'D' : 'C'];
    close(p.ends.B[0], L, 0.01, n); close(e[0], x, 0.01, n); close(e[1], y, 0.01, n); close(e[2], a, 0.005, n);
  }
  const w = part(ho('44569')).ends; close(w.B[0], 288.93, 0.01); close(w.B[1], 20.57, 0.01); close(w.C[1], -20.57, 0.01);
});
test('H-1 to H-4, N-1 to N-3: circles and ovals', () => {
  for (const [n, c] of [[12, '44505'], [12, '44501'], [16, '44503'], [20, '44519'], [20, '44506'], [20, '44504'], [20, '44507']]) closed(rep(n, ho(c)));
  for (const [n, c] of [[12, '44801'], [12, '44852'], [12, '44853'], [12, '44854'], [24, '44855'], [24, '44804']]) closed(rep(n, nn(c)));
  const oval = (c, s, k, m, bed, want) => { const half = [...rep(m, s), ...rep(k, c)], b = size(closed([...half, ...half])).sort((p, q) => q - p); close(b[0] / IN + bed, want[0], 0.06); close(b[1] / IN + bed, want[1], 0.06); };
  oval(ho('44501'), ho('44511'), 6, 1, 1.9, [46.9, 37.9]); oval(ho('44501'), ho('44511'), 6, 2, 1.9, [55.9, 37.9]);
  oval(ho('44503'), ho('44511'), 8, 2, 1.9, [63.9, 45.9]); oval(ho('44503'), ho('44511'), 8, 4, 1.9, [81.9, 45.9]);
  oval(nn('44801'), nn('44811'), 6, 2, 1.04, [33.5, 23.5]); oval(nn('44801'), nn('44811'), 6, 4, 1.04, [43.5, 23.5]);
});
test('H-5 to H-9: the standard HO turnout', () => {
  const t = ho('44561'), c = ho('44501'), s = ho('44511');
  closed([t, ...rep(6, c), s, ...rep(6, c)]);
  let r = reach([[t, 'A', 'C'], ...rep(5, c), s, ...rep(6, c), s]); close(Math.hypot(r.f, r.l) / IN, 1.5, 1e-6);
  closed([[t, 'A', 'C'], ...rep(5, c), s, ho('44592/1.5'), ...rep(6, c), s]);
  // Points to points, so that both leads lie in one line.
  closed([[ho('44562'), 'C', 'A'], [t, 'A', 'C'], ...rep(5, c), ho('44512'), ...rep(5, c)]);
  r = branch(t, [c, 'B']); close(r.across, 4.823, 0.001); close(r.along, 19.5, 0.001); close(r.turn, 0, 1e-6);
  r = pair(t); close(r.across, 4.823, 0.001); close(r.along, 21, 0.001); close(r.turn, 0, 1e-6);
});
test('H-10 to H-12, N-4 to N-8: turnouts with curves the other way', () => {
  for (const [t, c, a, left, p] of [[ho('44557'), ho('44531'), 2.15, 0.75, 3.19], [ho('44565'), ho('44532'), 2.06, 0.17, 3.24], [ho('44559'), ho('44530'), 2.27, 0.47, 4.04], [nn('44863'), nn('44804'), 1.45, 0.75, 1.74]]) {
    const r = branch(t, [c, 'B']); close(r.across, a, 0.011, t); close(Math.abs(r.turn), left, 0.006, t); close(pair(t).across, p, 0.011, t);
  }
  let r = branch(nn('44859'), [nn('44825'), 'B']); close(Math.abs(r.turn), 2.03, 0.006); close(pair(nn('44859')).across, 2.1, 0.011);
  r = branch(nn('44861'), [nn('44801'), 'B']); close(r.across, 3.014, 0.002); close(r.along, 11.6, 0.01); close(r.turn, 0, 1e-6);
  const c = nn('44801'), s = nn('44815'), t = nn('44861');
  r = reach([[t, 'A', 'C'], ...rep(5, c), s, ...rep(6, c), s]); close(Math.hypot(r.f, r.l) / IN, 0.35, 1e-6);
  closed([[t, 'A', 'C'], ...rep(5, c), s, [t, 'A', 'C'], ...rep(5, c), s]);
  close(part(t).length, part(nn('44811')).length + part(nn('44829/1.125')).length, 0.025 * IN + 0.1);
});
test('H-13 to H-17, N-9 to N-12: figure eights miss as the document says', () => {
  const c = ho('44501'), k = nn('44801');
  const eight = (x, legs, curves, miss, turn = 0, tol = 0.15) => { const r = loop(x, legs, curves); if (miss !== null) close(r.miss, miss, tol, x); close(r.turn, turn, 0.001, x); return r; };
  eight(ho('44540'), [], [...rep(14, ho('44503')), ho('44532')], null, 3.75);
  const h14 = eight(ho('44540'), [], rep(11, c), 8.7);
  const h15 = eight(ho('44543'), [ho('44512'), ho('44512')], [...rep(10, c), ho('44531')], 2.1);
  eight(ho('44542'), [ho('44511')], rep(10, c), 4.7);
  eight(ho('44541'), [ho('44592/2'), ho('44511'), ho('44514'), ho('44592/1.5')], rep(9, c), 0, 0, 0.001);
  eight(nn('44840'), [nn('44829/2.25')], rep(11, k), 26.9);
  const n9 = eight(nn('44840'), [], [k, nn('44829/2.25'), ...rep(9, k), nn('44829/2.25'), k], 2.7);
  const n10 = eight(nn('44842'), [nn('44829/1.125'), nn('44811')], rep(10, k), 16.7); eight(nn('44842'), [nn('44811')], rep(10, k), 32.8);
  eight(nn('44841'), [nn('44829/1.125'), nn('44815')], rep(9, k), 16.8); eight(nn('44841'), [nn('44815')], rep(9, k), 23.6);
  eight(nn('44843'), [nn('44829/2.25'), nn('44899/1.5')], [...rep(10, k), nn('44821')], 2.8);

  // Within the uncertainty the gap is offered, never closed by itself; beyond it nothing is said.
  assert.deepEqual(nearMisses(n10.doc), []);
  for (const [r, number] of [[h14, '44540'], [h15, '44543'], [n9, '44840']]) {
    const [m, ...more] = nearMisses(r.doc);
    assert.deepEqual(more, []); assert.equal(m.part.number, number); close(m.distance, r.miss, 1e-9);
    const before = r.doc.joints.length;
    assert.equal(D.autoConnect(r.doc, r.doc.pieces.map((p) => p.id)).joints.length, before, 'not joined silently');
    assert.ok(warningsOf(r.doc).some((w) => w.type === 'near' && w.level === 'advice'));
    const d = D.connect(r.doc, m.a, m.b);
    assert.deepEqual(nearMisses(d), []);
    assert.ok(warningsOf(d).some((w) => w.type === 'misfit'), 'the gap stays visible');
    const back = parsePlan(serialise(d)); assert.deepEqual(back.errors, []); assert.equal(back.doc.joints.length, before + 1);
    assert.equal(back.doc.partDefs[m.part.id].uncertain, m.part.uncertain);
    assert.deepEqual(exportOmrif(d).errors, []);
  }
  // The same gap without such a piece in the loop is an ordinary gap.
  const r = chain([...rep(6, c), ho('44511'), ...rep(6, c), ho('44511')]), last = r.ids.at(-1);
  const d = D.newDoc({ scale: 'H0' }), q = chain([...rep(6, c), ho('44511'), ...rep(6, c), ho('44514'), ho('44514')], { doc: d }), moved = { ...q.doc, pieces: q.doc.pieces.map((p) => (p.id === q.ids.at(-1) ? { ...p, x: p.x + 2.5 } : p)) };
  assert.ok(last); assert.deepEqual(nearMisses(moved), []);
});
