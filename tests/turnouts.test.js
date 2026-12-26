// Acceptance tests of docs/spec-turnouts.md, section 6, and the validity checks of 4.4.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/core/doc.js';
import { design, frogAngle, frogNumber, nmraRow, curvedFrog, mirrorInput, turnoutRow, origins, isInput, TYPES } from '../js/core/turnouts.js';
import { expandPart, mirrorFit } from '../js/core/parts.js';
import { planInsert, insertTurnout, swapPart, branchRadius } from '../js/core/insert.js';
import { warningsOf } from '../js/core/checks.js';
import { serialise, parsePlan } from '../js/core/file.js';
import { partsList } from '../js/core/partslist.js';
import { buildOmrif } from '../js/export/omrif.js';
import { verifyOmrif } from '../js/export/omrif-check.js';
import { planSvg } from '../js/export/svg.js';
import { buildScene } from '../js/view3d/mesh.js';
import { chain, reach, part, lib, near, readText } from './lib/helpers.js';

const close = (a, b, tol, what = '') => assert.ok(near(a, b, tol), `${what} ${a} is not ${b} ± ${tol}`);
const GAUGE = { N: 9, H0: 16.5, Z: 6.5, O: 31.75 };
let serial = 0;
const make = (input) => expandPart({ number: `t${serial++}`, input: { scale: 'N', ...input }, gauge: GAUGE[input.scale || 'N'] || 16.5 }, { id: 'my', name: 'My parts', gauge: 9, family: '*' });
const bad = (input, min) => design({ scale: 'N', ...input }, { min }).checks, ids = (list, level) => list.filter((c) => c.level === level).map((c) => c.id);

test('table 2.1: all 49 ready-made turnouts', () => {
  let n = 0;
  for (const l of readText('docs/spec-turnouts.md').split('### 2.1')[1].split('## 3.')[0].split('\n')) {
    const c = l.split('|').map((s) => s.trim()).slice(1, -1);
    if (c.length !== 10 || !/^\d/.test(c[1])) continue;
    const name = { OO: 'American OO' }[c[0]] || c[0], p = part(`generic-nmra/${name} #${c[1]} L`), r = design(p.input), d = r.derived, [x, y] = c[5].split(',').map(Number);
    [[d.icl, c[3]], [p.length, c[4]], [p.ends.C[0], x], [p.ends.C[1], y], [r.values.branch, c[6]], [d.drawStart, c[7]]].forEach(([a, b]) => close(a, +b, 0.0101, p.id));
    close(d.drawRadius, +c[8], 0.0501, p.id); close(p.checkRadius, +c[9], 0.0501, p.id); close(p.angle, +c[2], 0.0006);
    assert.equal(p.status, 'derived'); assert.ok(mirrorFit(p, part(p.mirror)));
    n++;
  }
  assert.equal(n, 49);
  assert.equal(lib('generic-nmra').parts.length, 98);
});
test('T-1 to T-8, T-10: ends of the generic turnouts', () => {
  for (const [scale, n, a, L, y, icl, R] of [['N', 4, 14.25, 112.83, 15.875, 50.32, 223.52], ['N', 6, 9.5273, 144.52, 15.875, 49.94, 531.88], ['N', 8, 7.1527, 202.32, 15.875, 75.82, 943.25], ['N', 10, 5.7248, 233.51, 15.875, 75.16, 1471.68],
    ['H0', 4, 14.25, 192.44, 25.4, 92.43, 415.34], ['H0', 6, 9.5273, 243.04, 25.4, 91.69, 987.55], ['H0', 8, 7.1527, 341.65, 25.4, 139.24, 1751.18], ['H0', 10, 5.7248, 391.36, 25.4, 138, 2732.02]]) {
    const p = make({ type: 'left', scale, frogNumber: n }), r = design(p.input), what = `${scale} #${n}`;
    close(p.ends.C[2], a, 0.001, what); close(p.ends.B[0], L, 0.01, what); close(p.ends.C[0], L, 0.01, what); close(p.ends.C[1], y, 0.01, what); close(r.derived.icl, icl, 0.01, what); close(r.derived.drawRadius, R, 0.01, what);
  }
  const q = make({ type: 'right', frogNumber: 6 });
  close(q.ends.C[0], 144.52, 0.01); close(q.ends.C[1], -15.875, 0.01); close(q.ends.C[2], -9.5273, 0.001);
});
test('T-9: walking the segments ends where the formula says', () => {
  for (const type of ['left', 'right']) { const p = make({ type, frogNumber: 6 }), e = design(p.input).derived.branchEnd; p.ends.C.forEach((v, i) => close(v, e[i], 0.001)); assert.deepEqual(p.routes[1].segs.map((s) => s.t), ['line', 'arc', 'line']); }
});
test('T-11, T-12: crossovers of two turnouts', () => {
  for (const [scale, p, L] of [['N', 31.75, 289.05], ['H0', 50.8, 486.07]]) {
    const t = make({ type: 'left', scale, frogNumber: 6 }), r = reach([[t, 'A', 'C'], [t, 'C', 'A']]);
    close(Math.abs(r.l), p, 0.01); close(r.f, L, 0.01); close(r.turn, 0, 1e-6);
    // The one-piece crossover of the same size lies on the same ends.
    const x = make({ type: 'singleCrossover', scale, frogNumber: 6 });
    close(x.length, L, 0.01); assert.deepEqual([x.ends.D[0], x.ends.D[1]].map((v) => +v.toFixed(2)), [L, p]);
  }
});
test('T-13, T-14: frog to frog distances printed by NMRA', () => {
  for (const [G, p, a, b, tol] of [[0.649, 1.791, 2.885, 3.035, 0.003], [0.353, 0.975, 1.573, 1.655, 0.004]]) { const t = frogAngle(6) * Math.PI / 180; close(p / Math.tan(t) - 12 * G, a, tol); close(p / Math.sin(t) - 12 * G, b, tol); }
});
test('T-15: wye', () => {
  const p = make({ type: 'wye', frogNumber: 6 }), d = design(p.input).derived;
  close(p.ends.B[0], 145.52, 0.01); close(p.ends.B[1], 7.97, 0.01); close(p.ends.C[1], -7.97, 0.01); close(p.ends.B[2], 4.7636, 0.001); close(p.ends.C[2], -4.7636, 0.001);
  close(d.drawRadius, 1065.6, 0.1);
  const u = make({ type: 'wye', angle: 15, angle2: 5 });
  close(u.ends.B[2], 10, 1e-9); close(u.ends.C[2], -5, 1e-9);
});
test('T-16 to T-18: crossings and slips', () => {
  const c = make({ type: 'crossing', scale: 'H0', frogNumber: 8 }), s = make({ type: 'doubleSlip', scale: 'H0', frogNumber: 8 }), d = design(s.input).derived;
  close(c.length, 329.69, 0.02); close(c.ends.D[0], 328.41, 0.02); close(c.ends.D[1], 20.53, 0.01);
  close(d.slipTangent, 109.45, 0.02); close(d.drawRadius, 1751.2, 0.1);
  assert.equal(s.routes.length, 4); assert.ok(mirrorFit(s, s), 'the arcs mirror each other');
  for (const e of [c, s]) for (const r of e.routes) assert.ok(r.segs.every((g) => g.t !== 'line' || g.len > 0));
  for (const [a, n, h] of [[90, 44.83, 82.42], [60, 51.39, 94.49], [30, 69.33, 127.46], [11.25, 126.9, 233.31]]) { close(make({ type: 'crossing', angle: a }).length, n, 0.01, a); close(make({ type: 'crossing', angle: a, scale: 'H0' }).length, h, 0.02, a); }
  assert.equal(make({ type: 'singleSlip', frogNumber: 6 }).routes.length, 3);
});
test('T-19: curved turnouts', () => {
  for (const [scale, a, b, th, n, al] of [['N', 381, 539.75, 6.64, 8.62, 16.3], ['H0', 558.8, 762, 7.03, 8.14, 19.97]]) {
    const p = make({ type: 'curved', scale, innerRadius: a, outerRadius: b }), d = design(p.input).derived;
    close(d.angle, th, 0.01); close(d.frogNumber, n, 0.01); close(d.frogAlongOuter, al, 0.01);
    assert.equal(p.kind, 'curvedTurnout'); assert.equal(p.ends.B[2] < p.ends.C[2], true);
  }
  // With an offset the frog still lies on both gauge lines.
  const [R1, R2, G, s] = [381, 539.75, 8.966, 20], f = curvedFrog(R1, R2, G, s), at = (R, t, x) => [x + R * Math.sin(t * Math.PI / 180), t], v = R2 - G / 2, u = R1 + G / 2, rad = Math.PI / 180;
  close(s + v * Math.sin(f.outerArc * rad), u * Math.sin(f.innerArc * rad), 1e-6); close(R2 - v * Math.cos(f.outerArc * rad), R1 - u * Math.cos(f.innerArc * rad), 1e-6);
  assert.ok(at);
});
test('T-20, V-14: by measured ends', () => {
  const r = design({ type: 'left', mode: 'ends', scale: 'N', ends: { B: [152.4, 0, 0], C: [152.4, 15.875, 11.42] } });
  close(r.derived.icl, 73.81, 0.01); close(r.derived.looks.C, 5, 0.005); assert.match(r.checks.find((c) => c.id === 'V-14').text, /#5\.0/);
  const p = make(r.input), q = part('atlas-n-55/2050');
  for (const e of 'BC') p.ends[e].forEach((v, i) => close(v, q.ends[e][i], 0.001));
  assert.equal(p.status, 'user'); assert.equal(p.checkRadius, null);
  for (const [type, ends, kind] of [['right', { B: [152, 0, 0], C: [150, 18, 9.5] }, 'turnout'], ['wye', { B: [120, 12, 11.25], C: [121, 13, 11.25] }, 'wye'], ['threeway', { B: [160, 0, 0], C: [150, 24, 14], D: [155, 20, 14] }, 'threeway'], ['curved', { B: [205, 41, 22.5], C: [146, 29, 22.5] }, 'curvedTurnout']]) {
    const t = make({ type, mode: 'ends', ends }), sg = type === 'right' ? -1 : 1;
    assert.equal(t.kind, kind);
    for (const [k, [x, y, a]] of Object.entries(ends)) { const s = k === 'D' || (type === 'wye' && k === 'C') ? -1 : y ? sg : 1; close(t.ends[k][0], x, 1e-6, type); close(t.ends[k][1], s * y, 1e-6, type); close(t.ends[k][2], s * a, 1e-6, type); }
  }
});
test('T-21, V-1 to V-13: what is refused and what is warned about', () => {
  for (const [q, id, field] of [[{ type: 'left', angle: 0 }, 'V-1', 'angle'], [{ type: 'left', frogNumber: 6, length: 40 }, 'V-4', 'length'], [{ type: 'left', length: 0 }, 'V-1', 'length'], [{ type: 'left', spacing: NaN }, 'V-1', 'spacing'], [{ type: 'left', angle: 0.5 }, 'V-2', 'angle'], [{ type: 'crossing', angle: 4 }, 'V-2', 'angle'], [{ type: 'left', angle: 46 }, 'V-2', 'angle'],
    [{ type: 'curved', innerRadius: 500, outerRadius: 400 }, 'V-11', 'innerRadius'], [{ type: 'curved', innerRadius: 381, outerRadius: 539.75, outerArc: 10 }, 'V-11', 'outerArc'], [{ type: 'left', branch: 30 }, 'V-5', 'branch'], [{ type: 'left', lead: 1 }, 'V-4', 'lead'], [{ type: 'crossing', angle: 20, leg1: 40 }, 'V-5', 'leg1'],
    [{ type: 'left', mode: 'ends', ends: { B: [50, 0, 0], C: [152.4, 15.875, 11.42] } }, 'V-4', 'B.x']]) {
    const c = bad(q).find((e) => e.level === 'error'); assert.ok(c, JSON.stringify(q)); assert.deepEqual([c.id, c.field], [id, field], JSON.stringify(q)); assert.equal(design({ scale: 'N', ...q }).row, null);
    assert.throws(() => turnoutRow({ input: { scale: 'N', ...q } }));
  }
  assert.ok(ids(bad({ type: 'left', branch: 60, frogNumber: 6 }), 'warning').includes('V-6'));
  assert.ok(ids(bad({ type: 'left', closureRadius: 900 }), 'warning').includes('V-9'));
  assert.ok(ids(bad({ type: 'left', frogNumber: 4 }, 300), 'warning').includes('V-8'));
  assert.ok(ids(bad({ type: 'left', frogNumber: 6, branch: 54 }), 'warning').includes('V-10'));
  assert.ok(ids(bad({ type: 'singleCrossover', branch: 110 }), 'warning').includes('V-13'));
  for (const [scale, p, warn] of [['N', 31.75, false], ['N', 0.975 * 25.4, true], ['H0', 50.8, false], ['H0', 1.791 * 25.4, true]]) assert.equal(ids(bad({ type: 'doubleCrossover', scale, spacing: p }), 'warning').includes('V-13'), warn, `${scale} ${p}`);
  for (const type of Object.keys(TYPES)) assert.deepEqual(ids(bad({ type, ...(type === 'curved' ? { innerRadius: 381, outerRadius: 539.75 } : {}) }), 'error'), [], type);
});
test('T-22: frog number and angle', () => { close(frogAngle(6), 9.527, 0.0005); assert.equal(frogNumber(9.5).toFixed(2), '6.02'); });
test('values say where they come from; nothing is called NMRA that is not', () => {
  const all = Object.fromEntries(origins(design({ type: 'left', scale: 'N', frogNumber: 6 })));
  assert.deepEqual(all['NMRA RP-12.36'], ['frog angle', 'frog toe', 'frog heel', 'lead', 'closure radius']);
  assert.deepEqual(all['Defaults of this planner'], ['front tail', 'track spacing']);
  assert.match(part('generic-nmra/N #6 L').origin, /RP-12\.36.*Defaults of this planner: front tail/);
  assert.ok(Object.keys(Object.fromEntries(origins(design({ type: 'left', scale: 'N', frogNumber: 5.5 })))).some((k) => /^Estimated/.test(k)));
  assert.match(bad({ type: 'left', scale: 'N', frogNumber: 20 })[0].text, /no table for #20\. The lead is a rough default/);
  assert.ok(!origins(design({ type: 'wye', scale: 'N', angle: 22.5 })).some(([t]) => /NMRA/.test(t)));
  assert.match(bad({ type: 'left', scale: 'H0m', gauge: 12 })[0].text, /no table for this scale/);
  assert.equal(nmraRow('N', 6, 'straight').from, 'RP-12.35');
  // British OO gets the HO rows, American OO its own, on its own gauge.
  assert.deepEqual(nmraRow('00', 6), nmraRow('H0', 6));
  assert.ok(!D.partsFit({ mixedTrack: true }, part('generic-nmra/American OO #6 L'), part('peco-setrack-00/ST-200')));
  assert.ok(D.partsFit({}, part('generic-nmra/N #6 L'), part('atlas-n-55/2002')));
});
/** One part of every type, each continued with flex at every end. */
function everyType() {
  let d = D.newDoc({ scale: 'N' }), y = 200;
  const parts = Object.keys(TYPES).map((type) => make({ type, frogNumber: type === 'curved' ? undefined : 6, ...(type === 'curved' ? { innerRadius: 381, outerRadius: 539.75 } : {}) }));
  for (const p of parts) { const r = D.addPiece(d, p, { x: 600, y: (y += 200), h: 270 }); d = r.doc; for (const e of Object.keys(p.ends)) d = D.attachPart(d, part('atlas-n-55/2002'), 'A', { id: r.piece.id, end: e }).doc; }
  return { d, parts };
}
test('T-23 and more: every type survives saving, joins, counts, draws and exports', () => {
  const { d, parts } = everyType(), back = parsePlan(serialise(d));
  assert.deepEqual(back.errors, []);
  assert.equal(back.doc.joints.length, d.joints.length);
  for (const p of parts) { const q = back.doc.partDefs[p.id]; assert.deepEqual(q, JSON.parse(JSON.stringify(p))); assert.ok(isInput(q.input)); assert.deepEqual(design(q.input).row.tracks, design(p.input).row.tracks); }
  assert.equal(partsList(d).rows.filter((r) => r.system === 'My parts').length, parts.length);
  assert.deepEqual(verifyOmrif(buildOmrif(d)), []);
  const svg = planSvg(d, {}).body;
  assert.ok(svg.length > 1000 && !/NaN|undefined/.test(svg));
  const mesh = buildScene(d).solid;
  assert.ok(mesh && JSON.stringify(Object.values(mesh).filter((v) => Array.isArray(v) || ArrayBuffer.isView(v)).map((v) => [...v].every(Number.isFinite))).indexOf('false') < 0);
});
test('damaged inputs are refused', () => { for (const q of [null, 5, {}, { type: 'left' }, { type: 'constructor', scale: 'N' }, { type: 'left', scale: 'N', lead: 'x' }, { type: 'left', scale: 'N', ends: { B: 3 } }]) assert.ok(!isInput(q), JSON.stringify(q)); });
test('mirrored inputs give the mirror image', () => {
  for (const q of [{ type: 'left' }, { type: 'curved', innerRadius: 381, outerRadius: 539.75 }, { type: 'threeway', stagger: 30 }, { type: 'singleCrossover' }, { type: 'crossing', angle: 20, leg1: 120, leg2: 90 }, { type: 'wye', mode: 'ends', ends: { B: [120, 12, 11.25], C: [121, 13, 11.25] } }]) assert.ok(mirrorFit(make(q), make(mirrorInput({ scale: 'N', ...q }))), JSON.stringify(q));
});

// ---- insert into track, change placed parts ----
const flexDoc = (segs, extra = {}) => { const r = D.addPiece(D.newDoc({ scale: 'N' }), part('atlas-n-55/2000'), { x: 200, y: 500, h: 270 }, { shape: { segs }, ...extra }); return { doc: r.doc, id: r.piece.id }; };
test('T-24: a turnout goes into straight track, or is refused with the reason', () => {
  const s = D.addPiece(D.newDoc({ scale: 'N' }), part('atlas-n-55/2004'), { x: 200, y: 500, h: 270 });
  assert.match(planInsert(s.doc, s.piece.id, 40, { frogNumber: 6 }).error, /needs 144\.52 mm; there are 76\.20/);
  for (const [side, dir, type] of [[1, 1, 'left'], [-1, 1, 'right'], [1, -1, 'right'], [-1, -1, 'left']]) {
    const { doc, id } = flexDoc([{ t: 'line', len: 600 }]), plan = planInsert(doc, id, 300, { frogNumber: 6, side, dir });
    assert.equal(plan.input.type, type);
    const r = insertTurnout(doc, id, plan, make(plan.input)), d = r.doc, p = D.pieceOf(d, r.id), c = D.endPose(d, r.id, 'C'), a = D.endPose(d, r.id, 'A');
    assert.equal(d.pieces.length, 3); assert.equal(d.joints.length, 2);
    for (const j of d.joints) assert.ok(!D.isMisfit(D.residual(d, j)));
    assert.equal(Math.sign(500 - c.y), side); assert.equal(Math.sign(c.x - a.x), dir);
    const frog = a.x + dir * (design(plan.input).values.frontTail + design(plan.input).values.lead);
    close(frog, 500, 0.01); assert.equal(D.openEnds(d).length, 3); assert.ok(p.shape === undefined);
    close(d.pieces.filter((q) => q.id !== r.id).reduce((n, q) => n + D.geomOf(d, q).len, 0), 600 - plan.length, 1e-6);
  }
  // Near an end it slides up to the joint; a neighbour stays joined.
  const c = chain(['atlas-n-55/2002', 'atlas-n-55/2002'], { doc: D.newDoc({ scale: 'N' }) }), plan = planInsert(c.doc, c.ids[0], 2, { frogNumber: 6 }), r = insertTurnout(c.doc, c.ids[0], plan, make(plan.input));
  assert.equal(plan.start, 0); assert.equal(r.doc.pieces.length, 3); assert.equal(r.doc.joints.length, 2); assert.equal(D.openEnds(r.doc).length, 3);
});
test('a turnout in a curve becomes a curved one, inside or outside', () => {
  const R = 500;
  for (const a of [90, -90]) for (const side of [1, -1]) for (const dir of [1, -1]) {
    const { doc, id } = flexDoc([{ t: 'arc', r: R, a }]), plan = planInsert(doc, id, 400, { frogNumber: side === Math.sign(a) ? 6 : 14, side, dir });
    assert.ok(!plan.error, plan.error);
    const r = insertTurnout(doc, id, plan, make(plan.input)), d = r.doc;
    assert.equal(d.joints.length, 2);
    for (const j of d.joints) { const e = D.residual(d, j); assert.ok(e.distance < 1e-3 && e.angle < 1e-3, JSON.stringify([a, side, dir, e])); }
    close(design(plan.input).derived.frogNumber, side === Math.sign(a) ? 6 : 14, 0.02);
    assert.equal(D.openEnds(d).length, 3);
    const o = D.openEnds(d).find((e) => e.id === r.id), centre = [200, 500 - Math.sign(a) * R], off = Math.hypot(o.x - centre[0], o.y - centre[1]) - R;
    assert.equal(Math.sign(off), side === Math.sign(a) ? -1 : 1, 'on the side that was asked for');
  }
  const { doc, id } = flexDoc([{ t: 'arc', r: R, a: 90 }]);
  assert.match(planInsert(doc, id, 400, { frogNumber: 4, side: -1 }).error, /Outside this curve the frog is at least/);
  assert.ok(branchRadius(500, 6, 8.966, true).radius < 500);
});
test('turnouts, crossings and helixes refuse a turnout', () => {
  const t = D.addPiece(D.newDoc(), part('atlas-n-55/2050'), { x: 0, y: 0, h: 0 });
  assert.match(planInsert(t.doc, t.piece.id, 40).error, /turnout already/);
  const c = D.addPiece(D.newDoc(), part('atlas-z-55/2813'), { x: 0, y: 0, h: 0 });
  assert.match(planInsert(c.doc, c.piece.id, 40).error, /crossing/);
  const { doc, id } = flexDoc([{ t: 'arc', r: 300, a: 720 }], { helix: { turns: 2 } });
  assert.match(planInsert(doc, id, 40).error, /helix/);
});
test('changing a placed part keeps what still fits and reports the rest', () => {
  const a = make({ type: 'left', frogNumber: 6 }), b = make({ type: 'left', frogNumber: 8 }), s = 'atlas-n-55/2002';
  let r = chain([s, a, s]);
  const same = swapPart(r.doc, a.id, make({ type: 'left', frogNumber: 6, name: 'x' }));
  assert.equal(same.loose, 0);
  const d = swapPart(r.doc, a.id, b);
  assert.equal(d.loose, 1); assert.equal(d.doc.joints.length, 2); assert.ok(!d.doc.partDefs[a.id] && d.doc.partDefs[b.id]);
  assert.equal(warningsOf(d.doc).filter((w) => w.type === 'misfit').length, 1, 'the joint that no longer fits is marked');
  r = swapPart(r.doc, a.id, make({ type: 'crossing', angle: 90 }));
  assert.ok(r.doc.joints.every((j) => !D.isMisfit(D.residual(r.doc, j)) || r.loose));
  assert.deepEqual(parsePlan(serialise(r.doc)).errors, []);
});
