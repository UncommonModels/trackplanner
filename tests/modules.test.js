// Module modes: the acceptance criteria of docs/spec-modules.md, section 5, and the worked
// examples of its section 4.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/core/doc.js';
import * as G from '../js/core/geom.js';
import { serialise, parsePlan } from '../js/core/file.js';
import { partsList } from '../js/core/partslist.js';
import { findSnap } from '../js/core/snap.js';
import { buildOmrif, exportOmrif } from '../js/export/omrif.js';
import { verifyOmrif } from '../js/export/omrif-check.js';
import { validate } from './lib/schema.js';
import { allProfiles, profileOf } from '../js/modules/profile.js';
import { moduleShape } from '../js/modules/shape.js';
import { gradeLength } from '../js/modules/create.js';
import { flatten, fromFile, toFile, modulePart, isLane, laneId, syncLanes } from '../js/modules/convert.js';
import { checkModule, summary, frogNumber } from '../js/modules/rules.js';
import { mate } from '../js/modules/mate.js';
import { results, setupIssues, closureGaps, fillerFor, attachments, smallestRectangle, inventoryCsv } from '../js/modules/setup.js';
import { plateDrawing, plateSet, drawingSvg, drawingDxf, cutBackDrawing, topDrawing } from '../js/modules/template.js';
import { changeFace, addFace, removeFace, mirrorModule, reverseModule, replaceModule, compareModules, readyMade } from '../js/modules/edit.js';
import { createModule } from '../js/modules/create.js';
import { module, setup, part, near, readText, readJson } from './lib/helpers.js';

const close = (a, b, tol, what = '') => assert.ok(near(a, b, tol), `${what} ${a} is not ${b} ± ${tol}`);
const row = (doc, id) => checkModule(doc).rows.find((r) => r.rule.id === id);
const state = (doc, id) => row(doc, id)?.state;
const reload = (doc) => { const r = parsePlan(serialise(toFile(doc))); assert.deepEqual(r.errors, []); return fromFile(r.doc); };
const face = (doc, id, change) => syncLanes({ ...doc, module: { ...doc.module, interfaces: doc.module.interfaces.map((f) => (id === '*' || f.id === id ? { ...f, ...change } : f)) } }).doc;
/** A module with the track taken out and other pieces laid from a lane. */
function relay(doc, lane, items) {
  let d = D.deleteItems(doc, doc.pieces.filter((p) => !isLane(p.id)).map((p) => p.id)), at = { id: laneId(lane), end: 'A' };
  for (const it of items) {
    const [p, end = 'A', extra = {}, exit] = Array.isArray(it) ? it : [it], q = typeof p === 'string' ? part(p) : p, r = D.attachPart(d, q, end, at, extra);
    d = r.doc;
    at = { id: r.piece.id, end: exit || D.mainExit(q, end) };
  }
  return d;
}
const flex = (scale, segs) => [`generic/flex-${scale}`, 'A', { shape: { segs } }], line = (len) => ({ t: 'line', len }), arc = (r, a) => ({ t: 'arc', r, a });

test('MD1 every numbered rule is in its profile with number, clause and link', () => {
  const spec = readText('docs/spec-modules.md').split('## 2. Behaviour')[0], files = { FT: 'free-trak', TT: 't-trak', FM: 'free-mo', FN: 'free-mon' };
  let n = 0;
  for (const l of spec.split('\n')) {
    const m = /^\| ((FT|TT|FM|FN)-[A-Z]\d+) \|/.exec(l);
    if (!m) continue;
    const [id, , , mm, kind, clause] = l.replace(/\*\*/g, '').slice(1, -1).split('|').map((x) => x.trim()), profile = readJson(`modules/${files[m[2]]}.json`), rule = profile.rules.find((r) => r.id === id);
    assert.ok(rule, id);
    n++;
    assert.equal(rule.level, /^(Rec|warning)/.test(kind) ? 'recommended' : 'required', id);
    for (const word of clause.replace(/\[\w+\]/g, '').split(/[,;]/).map((x) => x.trim()).filter((x) => x && x !== 'note')) assert.ok(rule.clause.includes(word), `${id} ${word}`);
    assert.match(rule.url || profile.url, /^https?:\/\//);
    // The numbers used by the check itself, not only those in the text.
    const { original, limit, title, clause: c, url, ...used } = rule, have = JSON.stringify(used).match(/-?\d+(\.\d+)?/g)?.map(Number) || [];
    for (const v of (mm.match(/\d+(\.\d+)?/g) || []).map(Number)) assert.ok(have.some((h) => Math.abs(h - v) < 0.05) || limit.includes(String(v)), `${id}: ${v} in ${JSON.stringify(used)}`);
  }
  assert.equal(n, 84);
  assert.deepEqual(allProfiles().map((p) => p.version), ['2026.12.25', '3.0.001', '1.8', '2026-08-02', '20230206']);
});
test('MD2 exits follow the formulas, starter track joins, defaults have no errors', () => {
  const exit = (std, type, params) => { const b = moduleShape(profileOf(std), type, params).interfaces[1]; return [b.f, b.l, b.turn]; };
  const same = (a, b) => a.forEach((v, i) => close(v, b[i], 0.01));
  same(exit('free-mo', 'corner', { angle: 45, radius: 1066.8 }), [1014.505, 420.222, 45]);
  same(exit('free-mon', 'corner', { angle: 45 }), [568.573, 235.511, 45]);
  same(exit('free-trak', 'corner', { angle: 45, endStraight: 0 }), [211.071, 87.429, 45]);
  same(exit('free-mo', 'corner', {}), [1219.2, 1219.2, 90]);
  same(exit('free-mon', 'corner', {}), [660.4, 660.4, 90]);
  same(exit('t-trak', 'endcap', {}), [0, 597, 180]);
  same(exit('t-trak', 'corner', {}), [298.5, 298.5, 90]);
  same(exit('t-trak', 'inside', {}), [319.42, 319.42, 90]);
  for (const p of allProfiles()) for (const cls of p.classes ? p.classes.map((c) => c.id) : [null]) for (const t of p.types) for (const side of ['left', 'right']) {
    const d = module(p.id, t.id, { side }, { cls }), c = checkModule(d).counts, name = `${p.id} ${cls || ''} ${t.id} ${side}`;
    assert.equal(c.error, 0, `${name}: ${JSON.stringify(checkModule(d).rows.filter((r) => r.state === 'error').map((r) => [r.rule.id, r.value]))}`);
    for (const j of d.joints) assert.ok(D.residual(d, j).distance < 0.01, name);
    if (!t.custom && !['offset', 'terminal'].includes(t.id)) assert.equal(D.openEnds(d).length, 0, name);
  }
  // Each curve of the inside corner from its own start.
  const [outer, inner] = moduleShape(profileOf('t-trak'), 'inside').tracks.map((t) => { const e = D.endPose; void e; return t.segs.reduce((q, g) => G.compose(q, { f: g.r * G.sind(g.a), l: g.r * (1 - G.cosd(g.a)), turn: g.a }), { x: 0, y: 0, h: 0 }); });
  close(-outer.y, 335.92, 0.01); close(-outer.x, 335.92, 0.01); close(-inner.y, 302.92, 0.01); close(outer.y - inner.y, -33, 0.01);
  close(gradeLength(19.05, 2, 152.4), 1257.3, 1e-9); close(gradeLength(19.05, 2, 101.6), 1155.7, 1e-9);
  const steep = module('free-mo', 'grade', { length: 1257.3, rise: 19.05 });
  assert.equal(state(steep, 'FM-T13'), 'pass'); assert.equal(state(steep, 'FM-T4'), 'pass'); assert.equal(state(steep, 'FM-H3'), 'pass');
  assert.equal(state(module('free-mo', 'grade', { length: 1200, rise: 19.05 }), 'FM-T13'), 'error');
});
test('starter track is what T-TRAK lists', () => {
  const list = (type, params) => Object.fromEntries(partsList(flatten(module('t-trak', type, params))).rows.map((r) => [r.number, r.count]));
  assert.deepEqual(list('straight', { length: 310 }), { '20-010': 2, '20-020': 2 });
  assert.deepEqual(list('straight', { length: 620 }), { '20-000': 4, '20-020': 2 });
  assert.deepEqual(list('straight', { length: 930 }), { '20-000': 6, '20-010': 2 });
  assert.deepEqual(list('straight', { length: 1240 }), { '20-000': 10 });
  assert.deepEqual(list('corner'), { '20-110': 2, '20-120': 2 });
  assert.deepEqual(list('endcap'), { '20-110': 4, '20-120': 4 });
  assert.deepEqual(list('inside'), { '20-111': 2, '20-121': 6, '20-130': 2 });
  assert.deepEqual(list('junction'), { '20-000': 2, '20-050': 1, '20-110': 4 });
});
test('MD3 lanes are snap targets and stay where they are', () => {
  const d = module('free-trak', 'straight', { length: 620 }, { starter: false }), lane = D.endPose(d, laneId('A1'), 'A'), s = part('kato-n/20-000');
  const r = D.addPiece(d, s, D.poseAtEnd(s, 'A', { x: lane.x + 5, y: lane.y + 6.245, h: lane.h + 15 })), e = (k) => ({ id: r.piece.id, end: k, part: s, ...D.endPose(r.doc, r.piece.id, k) });
  const fixed = D.openEnds(r.doc).filter((q) => q.id !== r.piece.id), snap = findSnap(r.doc, [e('A'), e('B')], fixed, 1);
  assert.equal(snap.f.id, laneId('A1'));
  const j = D.joinGroup(r.doc, [r.piece.id], snap.m, snap.f);
  assert.equal(j.joints.length, 1);
  assert.ok(D.residual(j, j.joints[0]).distance < 1e-6 && D.residual(j, j.joints[0]).angle < 1e-6);
  assert.match(D.blockedBy(j, D.connected(j, [r.piece.id])), /module end/);
  assert.ok(d.pieces.filter((p) => isLane(p.id)).every((p) => !D.isEditable(j, p)));
  // Deleting the track leaves the ends as they were.
  assert.deepEqual(D.openEnds(D.deleteItems(j, [r.piece.id])), D.openEnds(d));
});
test('MD4 limits of the checks', () => {
  const R = (r) => module('free-trak', 'corner', { radius: r });
  assert.equal(state(R(282), 'FT-T6'), 'pass'); assert.equal(state(R(281.9), 'FT-T6'), 'error');
  for (const [v, s] of [[0.05, 'error'], [0.1, 'pass'], [1, 'pass'], [1.05, 'error']]) assert.equal(state(face(module('free-trak', 'straight'), '*', { faceInset: v }), 'FT-T4'), s, `overhang ${v}`);
  const M = (r) => module('free-mo', 'corner', { radius: r });
  assert.deepEqual([state(M(1066.8), 'FM-T11'), state(M(1066.8), 'FM-T12'), state(M(1066), 'FM-T11'), state(M(1219.2), 'FM-T12')], ['pass', 'warning', 'error', 'pass']);
  const board = module('free-trak', 'straight', { length: 620 }), turnout = (n) => relay(board, 'A1', ['kato-n/20-000', [n], 'kato-n/20-010']);
  assert.equal(frogNumber(part('kato-n/20-202')).n, 6);
  const six = turnout('kato-n/20-202'), four = relay(board, 'A1', ['kato-n/20-000', 'kato-n/20-220', 'kato-n/20-030', 'kato-n/20-030', 'kato-n/20-030', 'kato-n/20-020']);
  assert.equal(D.links(six).has(D.endKey(laneId('B2'), 'A')), true);
  assert.equal(state(six, 'FT-T5'), 'pass'); assert.equal(state(relay(board, 'A1', [['kato-n/20-000'], 'kato-n/20-220', 'kato-n/20-010', 'kato-n/20-060']), 'FT-T5'), 'pass', 'not on a through route yet');
  void four;
  const both = relay(board, 'A1', ['kato-n/20-000', ['kato-n/20-220'], flex('N', [line(246)])]);
  assert.equal(state(both, 'FT-T5'), 'error');
  const far = (s) => { const base = module('free-mo', 'corner', { endStraight: s }); return state(base, 'FM-T4'); };
  assert.equal(far(150), 'error'); assert.equal(far(152.4), 'pass');
});
test('other checks: reverse curves, distance to the side, widths, waivers, hand checks', () => {
  const S = (gap) => relay(module('free-mo', 'straight', { length: 3000 }, { starter: false }), 'A1', [flex('H0', [line(200), arc(1100, 10), line(gap), arc(1100, -10), line(100)])]);
  const through = (d) => ({ ...d, module: { ...d.module, interfaces: d.module.interfaces.slice(0, 1) } });
  assert.equal(state(through(S(304.8)), 'FM-T9'), 'pass'); assert.equal(state(through(S(300)), 'FM-T9'), 'error');
  assert.equal(state(module('free-mo', 'straight', { width: 200 }), 'FM-T1'), 'error');
  assert.equal(state(module('free-mo', 'straight', { width: 200 }), 'FM-E1'), 'error');
  const thin = module('free-trak', 'straight', { width: 151 });
  assert.equal(state(thin, 'FT-E1'), 'error'); assert.equal(state(thin, 'FT-M2'), 'error');
  for (const w of [152, 152.4, 304.8, 305]) assert.equal(state(module('free-trak', 'straight', { width: w }), 'FT-E1'), 'pass', `${w}`);
  const waived = { ...thin, module: { ...thin.module, waivers: [{ rule: 'FT-E1', reason: 'old board' }] } };
  assert.equal(state(waived, 'FT-E1'), 'waived'); assert.equal(state(waived, 'FT-D1'), 'hand');
  const by = checkModule(module('free-trak', 'straight')).rows.find((r) => r.state === 'hand').rule.id, m = module('free-trak', 'straight');
  assert.equal(state({ ...m, module: { ...m.module, manualChecks: { [by]: true } } }, by), 'pass');
  assert.match(row(thin, 'FT-E1').cite, /^Free-Trak 2026\.12\.25, Endplates 1$/);
  assert.doesNotMatch(JSON.stringify(summary(checkModule(m).counts)), /certif/i);
  assert.equal(state(module('free-mo', 'corner', { radius: 914.4 }, { cls: 'branchline' }), 'FM-T11'), 'pass');
  assert.match(row(module('free-mo', 'corner', {}, { cls: 'branchline' }), 'FM-T11').cite, /Branchline/);
  assert.equal(state(module('free-mo', 'straight', { width: 304.8 }, { cls: 'mini-mo' }), 'FM-E1'), 'pass'); assert.equal(state(module('free-mo', 'straight', { width: 203.2 }, { cls: 'mini-mo' }), 'FM-E1'), 'warning');
  assert.equal(state(module('t-trak', 'straight', { depth: 340 }), 'TT-M2'), 'info'); assert.equal(state(module('t-trak', 'straight', { depth: 340 }), 'TT-M3'), 'pass'); assert.equal(state(module('t-trak', 'straight', { depth: 370 }), 'TT-M3'), 'warning');
});
test("Free-Trak clarifications of 2026.12.25: overhang, straight track at the plate, height", () => {
  const m = module('free-trak', 'straight');
  assert.ok(m.module.interfaces.every((f) => f.faceInset === 1));
  assert.equal(state(m, 'FT-T8'), 'pass'); assert.equal(state(face(m, '*', { faceInset: 0.5 }), 'FT-T8'), 'advice'); assert.equal(state(face(m, '*', { faceInset: 0.5 }), 'FT-T4'), 'pass');
  assert.match(row(face(m, '*', { faceInset: 0.5 }), 'FT-T8').value, /T-TRAK/);
  const C = (s) => module('free-trak', 'corner', { endStraight: s });
  assert.equal(state(C(152), 'FT-R7'), 'pass');
  assert.equal(state(C(151.9), 'FT-R7'), 'advice');
  assert.equal(checkModule(C(151.9)).counts.error, 0); assert.equal(summary(checkModule(C(151.9)).counts).text, 'Pass');
  assert.equal(state(relay(module('free-trak', 'straight', { length: 620 }), 'A1', ['kato-n/20-020', 'kato-n/20-202']), 'FT-R7'), 'advice', 'a turnout 124 mm from the plate');
  assert.equal(state(module('free-trak', 'corner'), 'FT-R7'), 'pass', 'a new corner meets it');
  for (const [id, clause] of [['FT-T8', 'Track 2.1'], ['FT-R7', 'RP 7'], ['FT-E9', 'Endplates 2.2']]) assert.equal(row(m, id).cite, `Free-Trak 2026.12.25, ${clause}`);
  assert.match(row(m, 'FT-E9').rule.title, /underside of the Unitrack/);
});
test('Free-Trak clarifications of 2026.12.25: a single-track end on a double-track end', () => {
  const one = module('free-trak', 'straight', { tracks: 1 }), two = module('free-trak', 'straight'), P = [modulePart(one), modulePart(two)];
  const base = setup([two]), at = attachments(base.doc, P[0], { id: base.ids[0], end: 'B' }).filter((w) => w.end === 'A');
  assert.deepEqual(at.map((w) => w.target.end), ['B:B1', 'B:B2']);
  const off = [];
  for (const w of at) {
    const r = D.attachPart(base.doc, P[0], w.end, w.target), a = D.endPose(r.doc, r.piece.id, 'A'), b = D.endPose(r.doc, base.ids[0], 'B'), s = results(r.doc);
    off.push(b.y - a.y); close(a.x, b.x, 1e-9);
    assert.equal(r.doc.joints.length, 1); assert.equal(flatten(r.doc).joints.length, flatten(base.doc).joints.length + modulePart(one).plan.joints.filter((j) => !isLane(j.a[0]) && !isLane(j.b[0])).length + 1, 'one track connects');
    assert.deepEqual(s.issues.filter((i) => i.level !== 'info').map((i) => [i.level, /^Free-Trak 2026\.12\.25, Track 1\.4: .*allowed but not advised.*transition module/.test(i.text)]), [['warning', true]]);
    assert.equal(s.open.filter((o) => o.joined).length, 1, 'the other track is listed as open');
    assert.deepEqual(reload(r.doc).doc.joints, r.doc.joints);
  }
  off.sort((a, b) => a - b); close(off[0], -16.5, 1e-9); close(off[1], 16.5, 1e-9);
  // Pushed together in the middle: the plates meet, but no rail does.
  assert.equal(mate(P[1], 'B', P[0], 'A').ok, false);
  const e = D.endPose(base.doc, base.ids[0], 'B'), loose = D.addPiece(base.doc, P[0], D.poseAtEnd(P[0], 'A', e)).doc;
  assert.equal(D.autoConnect(loose, [loose.pieces[1].id]).joints.length, 0);
  assert.deepEqual(setupIssues(loose).filter((i) => i.level === 'error').map((i) => /^Free-Trak 2026\.12\.25, Track 1\.4: .*no track connects/.test(i.text)), [true]);
});
test('MD5 worked set-ups 4.1 to 4.5 close with the right positions and sizes', () => {
  const ft = (l) => module('free-trak', 'straight', { length: l }), fc = module('free-trak', 'corner', { endStraight: 0 }), tt = (l) => module('t-trak', 'straight', { length: l }), tc = module('t-trak', 'corner');
  const mo = [module('free-mo', 'straight', { length: 2438.4 }), module('free-mo', 'corner')], mon = [module('free-mon', 'straight'), module('free-mon', 'corner')], z = [module('t-trak-z', 'straight'), module('t-trak-z', 'corner')];
  const six = ([s, c]) => [s, c, c, s, c, c], cases = [
    [[ft(620), fc, ft(310), fc, ft(620), fc, ft(310), fc], {}, [1369.4, 1059.4], [[620, 0], [918.5, -298.5], [918.5, -608.5], [620, -907], [0, -907], [-298.5, -608.5], [-298.5, -298.5], [0, 0]], [3631.86, 3839.2]],
    [six([tt(620), tc]), { standard: 't-trak' }, [1351, 731], [[620, 0], [918.5, -298.5], [620, -597], [0, -597], [-298.5, -298.5], [0, 0]], null],
    [six(mo), { standard: 'free-mo', scale: 'H0' }, [5486.4, 3048], [[2438.4, 0], [3657.6, -1219.2], [2438.4, -2438.4], [0, -2438.4], [-1219.2, -1219.2], [0, 0]], null],
    [six(mon), { standard: 'free-mon' }, [2844.8, 1625.6], [[1219.2, 0], [1879.6, -660.4], [1219.2, -1320.8], [0, -1320.8], [-660.4, -660.4], [0, 0]], null],
    [six(z), { standard: 't-trak-z', scale: 'Z' }, [812, 592], null, null],
  ];
  for (const [list, opt, size, at, lengths] of cases) {
    const s = setup(list, opt), r = results(s.doc);
    if (at) s.ids.forEach((id, i) => { const e = D.endPose(s.doc, id, 'B'); close(e.x, at[i][0], 0.01); close(e.y, at[i][1], 0.01); });
    assert.equal(s.doc.joints.length, list.length); assert.equal(D.openEnds(s.doc).length, 0);
    for (const j of s.doc.joints) assert.ok(D.residual(s.doc, j).distance < 1e-6);
    r.size.size.forEach((v, i) => close(v, size[i], 0.1));
    assert.ok(r.tracks.every((t) => t.loop) && r.open.length === 0 && r.gaps.length === 0);
    if (lengths) r.tracks.map((t) => t.len).sort((a, b) => a - b).forEach((v, i) => close(v, lengths[i], 0.01));
    assert.deepEqual(r.issues.filter((i) => i.level !== 'info'), []);
  }
  close(flatten(mo[1]).pieces.reduce((n, p) => n + D.geomOf(mo[1], p).len, 0), 1980.53, 0.01); close(flatten(mon[1]).pieces.reduce((n, p) => n + D.geomOf(mon[1], p).len, 0), 1080.96, 0.01);
  assert.equal(results(setup(six(mo), { standard: 'free-mo', scale: 'H0' }).doc).bridgeRails, 12);
});
test('MD5 T-TRAK closure gaps and filler advice', () => {
  const t = (l) => module('t-trak', 'straight', { length: l }), c = module('t-trak', 'corner'), L = module('t-trak', 'large'), S = { standard: 't-trak' }, one = t(310);
  const even = setup([one, c, one, L, one, c, one, L], S);
  assert.equal(D.openEnds(even.doc).length, 0); results(even.doc).size.size.forEach((v) => close(v, 1107, 0.1));
  const open = setup([one, c, { ...one }, c, one, L, one, L], S), g = closureGaps(open.doc);
  assert.equal(g.length, 1); close(g[0].distance, 132, 0.01); close(Math.abs(g[0].across), 132, 0.01); close(g[0].along, 0, 0.01); close(g[0].angle, 0, 1e-6);
  close(D.endPose(open.doc, open.ids.at(-1), 'B').y, 132, 0.01);
  const fill = fillerFor(open.doc, g[0]);
  assert.deepEqual([fill.count, fill.total, fill.beside.length], [4, 132, 1]);
  const shut = setup([one, c, t(442), c, one, L, one, L], S);
  assert.equal(D.openEnds(shut.doc).length, 0); [1107, 1173].forEach((v, i) => close(results(shut.doc).size.size[i], v, 0.1));
  const short = setup([t(620), c, c, t(618), c, c], S), gap = closureGaps(short.doc)[0];
  close(gap.distance, 2, 0.01); close(Math.abs(gap.along), 2, 0.01); close(gap.across, 0, 0.01);
  const loose = setup([t(620), c, c, t(618), c, c], { ...S, tolerance: 3 });
  assert.equal(D.openEnds(loose.doc).length, 0); assert.ok(setupIssues(loose.doc).some((i) => /closes with 2/.test(i.text)));
});
test('MD6 what may join what', () => {
  const p = (std, type = 'straight', params, o) => modulePart(module(std, type, params, o)), no = (a, ea, b, eb, re) => { const m = mate(a, ea, b, eb); assert.equal(m.ok, false); assert.match(m.reason, re); };
  no(p('free-mo'), 'B', p('free-mo', 'straight', { tracks: 2 }), 'A', /single-track.*double-track.*transition/);
  no(p('free-mon'), 'B', p('free-mon', 'straight', { tracks: 2 }), 'A', /transition/);
  no(p('t-trak'), 'A', p('t-trak'), 'A', /fronts/); no(p('t-trak'), 'B', p('t-trak'), 'B', /fronts/);
  no(p('free-mo'), 'B', p('free-mon'), 'A', /different standards/); no(p('free-trak'), 'B', p('free-mon'), 'A', /different standards/);
  assert.ok(mate(p('t-trak', 'junction'), 'C', p('t-trak'), 'A').ok && mate(p('t-trak', 'junction'), 'C', p('t-trak'), 'B').ok);
  const m = mate(p('free-trak'), 'B', p('t-trak'), 'A');
  assert.ok(m.ok); assert.equal(m.warnings.length, 2);
  no(p('free-trak', 'straight', { tracks: 1 }), 'B', p('t-trak'), 'A', /single/);
  assert.equal(mate(p('free-mo', 'straight', {}, { cls: 'industrial' }), 'A', p('free-mo'), 'B').warnings.length, 1);
  assert.equal(mate(p('free-mo', 'straight', {}, { cls: 'branchline' }), 'A', p('free-mo'), 'B').warnings.length, 0);
  assert.equal(mate(p('free-trak', 'straight', { extraLeft: 1 }), 'B', p('free-trak'), 'A').infos.length, 1);
});
test('heights step through a set-up and are limited', () => {
  const up = module('free-mo', 'grade', { length: 2438.4, rise: 38.1 }), s = setup([up, module('free-mo', 'straight'), [up, 'B']], { standard: 'free-mo', scale: 'H0' }), r = results(s.doc);
  assert.deepEqual(r.heights.map((v) => +v.toFixed(3)), [1270, 1308.1]);
  assert.deepEqual(r.issues.filter((i) => i.level === 'error'), []);
  const flat = flatten(s.doc);
  assert.ok(flat.heights.length > 3);
  const many = setup(Array(9).fill(up), { standard: 'free-mo', scale: 'H0' });
  assert.ok(setupIssues(many.doc).some((i) => i.level === 'error' && /S2\.7/.test(i.text)));
});
test('MD7 files: a module, two copies in a set-up, plain plans', () => {
  for (const p of allProfiles()) for (const t of p.types) { const d = module(p.id, t.id), r = reload(d); assert.deepEqual(r.notes, []); assert.deepEqual(toFile(r.doc), toFile(d)); assert.deepEqual(r.doc.pieces.length, d.pieces.length); assert.equal(r.doc.joints.length, d.joints.length); }
  const m = reload(module('free-trak', 'straight')).doc, s = setup([m, m]), text = serialise(toFile(s.doc)), r = reload(s.doc);
  assert.equal(Object.keys(JSON.parse(text).setup.modules).length, 1); assert.equal(JSON.parse(text).setup.placements.length, 2);
  assert.equal(serialise(toFile(r.doc)), text);
  assert.deepEqual(toFile(r.doc), JSON.parse(text));
  const saved = JSON.parse(serialise(toFile(m)));
  assert.ok(!saved.pieces.some((p) => isLane(p.id)) && !Object.keys(saved.partDefs).some((k) => k.startsWith('module/')) && saved.module.laneJoints.length === 4);
  const plain = JSON.parse(serialise(toFile(D.newDoc())));
  assert.ok(!('module' in plain) && !('setup' in plain));
});
test('MD7 damaged files are refused or repaired with a note', () => {
  const base = JSON.parse(serialise(toFile(setup([module('free-trak', 'straight'), module('free-trak', 'straight', { tracks: 1 })]).doc))), open = (change) => { const c = structuredClone(base); change(c); const r = parsePlan(JSON.stringify(c)); return r.doc ? fromFile(r.doc) : r; };
  assert.equal(open((c) => { c.setup.moduleJoints = [{ a: [c.setup.placements[0].id, 'B'], b: [c.setup.placements[1].id, 'A'] }]; }).notes.length, 1, 'single on double in the middle');
  assert.equal(open((c) => { c.setup.moduleJoints = [{ a: ['x', 'B'], b: null }]; }).notes.length, 1);
  for (const f of [(c) => { c.setup.placements[0].module = 'x'; }, (c) => { c.setup.placements[1].id = c.setup.placements[0].id; }, (c) => { c.setup.placements[0].at = null; }, (c) => { Object.values(c.setup.modules)[0].module.interfaces[0].lanes[0].offset = 'x'; }, (c) => { Object.values(c.setup.modules)[0].setup = {}; }, (c) => { c.module = {}; }, (c) => { delete Object.values(c.setup.modules)[0].module; }]) assert.ok(open(f).errors.length, String(f));
  assert.equal(open((c) => { c.setup.version = 9; }).readOnly, true);
});
test('MD8 piece totals and inventory', () => {
  const c = module('free-trak', 'corner', { endStraight: 0 }), s = [module('free-trak', 'straight'), module('free-trak', 'straight', { length: 310 })], doc = setup([s[0], c, s[1], c, s[0], c, s[1], c]).doc, list = partsList(flatten(doc));
  assert.equal(list.pieces, 36);
  assert.deepEqual(Object.fromEntries(list.rows.map((r) => [r.number, r.count])), { '20-000': 8, '20-010': 4, '20-020': 8, '20-110': 8, '20-120': 8 });
  const t = module('t-trak', 'straight'), k = module('t-trak', 'corner'), tt = partsList(flatten(setup([t, k, k, t, k, k], { standard: 't-trak' }).doc));
  assert.equal(tt.pieces, 28);
  assert.deepEqual(results(doc).inventory.map((r) => r.count).sort(), [2, 2, 4]);
  assert.equal(inventoryCsv(doc, 'mm').trim().split('\r\n').length, 4);
});
test('MD9 end-plate template', () => {
  const m = module('free-trak', 'straight'), d = plateDrawing(m, 'A'), slot = d.shapes.find((q) => q.t === 'slot'), svg = drawingSvg(d, 'End A');
  assert.deepEqual([d.width, d.height], [152.4, 69.85]);
  for (const [a, b] of [[slot.x1, 50.8], [slot.x2, 101.6], [slot.y1, 6.35], [slot.y2, 19.05]]) close(a, b, 0.01);
  const centre = d.shapes.filter((q) => q.layer === 'TRACK' && q.pts[1][1] === d.height - 12).map((q) => q.pts[0][0]).sort((a, b) => a - b);
  close(centre[0], 59.7, 0.01); close(centre[1], 92.7, 0.01);
  assert.match(svg, /width="[\d.]+mm" height="[\d.]+mm"/);
  assert.match(svg, /class="calibration" d="M10 [\d.]+H110/);
  assert.match(svg, /M57\.15 63\.5H95\.25A6\.35 6\.35 0 0 0 95\.25 50\.8H57\.15/);
  assert.equal(plateSet(m).length, 1);
  for (const f of ['A', 'B']) { const t = plateDrawing(module('t-trak', 'straight'), f), x = t.shapes.filter((q) => q.layer === 'TRACK' && q.pts[1][1] === t.height - 12).map((q) => q.pts[0][0]).sort((a, b) => a - b), front = f === 'A' ? [210 - 83.5, 210 - 50.5] : [50.5, 83.5]; x.forEach((v, i) => close(v, front[i], 1e-9)); }
  const mo = module('free-mo', 'straight');
  close(cutBackDrawing(mo, 'A').shapes.find((q) => q.layer === 'TRACK').pts[0][1], 25.4, 1e-9);
  assert.equal(cutBackDrawing(m, 'A'), null);
  const dxf = drawingDxf(d); assert.equal(dxf.match(/\r\nARC\r\n/g).length, 2); assert.match(dxf, /\r\n50\.8\r\n|\r\n57\.15\r\n/);
  close(topDrawing(m).width, 618, 1e-6);
});
test('MD10 OMRIF of a set-up: rails run through, ids are unique and stable', () => {
  const t = module('t-trak', 'straight'), k = module('t-trak', 'corner'), doc = setup([t, k, k, t, k, k], { standard: 't-trak' }).doc, flat = flatten(doc), schema = readJson('docs/omrif-schema.v1.0.json');
  const data = buildOmrif(flat);
  assert.deepEqual(verifyOmrif(data), []); assert.deepEqual(validate(schema, data), []); assert.deepEqual(exportOmrif(flat).errors, []);
  const guid = data.layout.parts.map((p) => p.attributes.guid);
  assert.equal(new Set(guid).size, 28); assert.ok(guid.every((g) => /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(g)));
  assert.equal(data.layout.connections.length, 28, 'every end is connected, 12 of them across module joints');
  const of = new Map(flat.pieces.map((p) => [p.id, p.of]));
  assert.equal(flat.joints.filter((j) => of.get(j.a[0]) !== of.get(j.b[0])).length, 12);
  assert.deepEqual(buildOmrif(flatten(reload(doc).doc)), data);
  assert.equal(buildOmrif(flatten(t)).layout.parts.length, 6);
});
test('a double-track piece in a module gets two stable ids', () => {
  const p = part('kato-n-double/20-004'), base = module('free-trak', 'straight', { length: 620 }, { starter: false }), r = D.addPiece(base, p, { x: 200, y: 150, h: 270 }), doc = setup([r.doc, r.doc]).doc, guid = buildOmrif(flatten(doc)).layout.parts.map((q) => q.attributes.guid);
  assert.equal(new Set(guid).size, 4); assert.ok(guid.every((g) => g[14] === '5'));
});
test('MD11 the check of a large module takes less than 100 ms', () => {
  const m = module('free-trak', 'straight', { length: 2480, width: 304.8, tracks: 2 });
  let d = m;
  for (let i = 0; i < 120; i++) d = D.addPiece(d, part('kato-n/20-030'), { x: 200 + 66 * (i % 30), y: 120 + 8 * Math.floor(i / 30), h: 270 }).doc;
  checkModule(d);
  const t = performance.now(); checkModule({ ...d }); assert.ok(performance.now() - t < 100, `${performance.now() - t} ms`);
  assert.equal(results(setup(Array(40).fill(m)).doc).count, 40);
});
test('smallest rectangle at any angle', () => {
  const pts = [[0, 0], [100, 0], [100, 40], [0, 40]].map(([x, y]) => [x * G.cosd(30) - y * G.sind(30), x * G.sind(30) + y * G.cosd(30)]);
  smallestRectangle(pts).size.forEach((v, i) => close(v, [100, 40][i], 1e-9));
});

const sameFaces = (a, b, tol = 1e-6) => a.module.interfaces.forEach((f, i) => { const g = b.module.interfaces[i]; assert.equal(f.id, g.id); close(f.at[0], g.at[0], tol, f.id); close(f.at[1], g.at[1], tol, f.id); close(G.wrap180(f.heading - g.heading), 0, tol, f.id); });
const laid = (d) => d.joints.filter((j) => isLane(j.a[0]) || isLane(j.b[0])).length;

test('mirror and reverse keep the track joined, and twice gives the module back', () => {
  for (const [std, type] of [['free-trak', 'corner'], ['free-trak', 'straight'], ['t-trak', 'corner'], ['t-trak', 'straight'], ['free-mo', 'corner'], ['free-mon', 'transition']]) {
    const d = module(std, type, {}, { cls: std === 'free-mo' ? 'mainline' : undefined }), n = laid(d), m = mirrorModule(d, part), r = reverseModule(d);
    for (const [what, q] of [['mirror', m], ['reverse', r]]) {
      assert.ok(!q.problems, `${std} ${type} ${q.problems}`);
      assert.deepEqual(q.lost, [], `${std} ${type} ${what}`);
      assert.equal(laid(q.doc), n);
      assert.equal(checkModule(q.doc).counts.error, 0, `${std} ${type} ${what}`);
      assert.deepEqual(reload(q.doc).errors, []);
    }
    sameFaces(d, mirrorModule(m.doc, part).doc);
    sameFaces(d, reverseModule(r.doc).doc);
  }
  const t = module('t-trak', 'straight', {}), fronts = (d) => d.module.interfaces.map((f) => f.front);
  assert.deepEqual(fronts(mirrorModule(t, part).doc), fronts(t).map((f) => (f === 'left' ? 'right' : 'left')));
  assert.deepEqual(fronts(reverseModule(t).doc).toSorted(), fronts(t).toSorted());
});
test('changing an end: board follows, loose track is named, ends come and go', () => {
  const d = module('free-trak', 'straight', { length: 620, tracks: 2 });
  const wide = changeFace(d, 'B', { width: 203.2 });
  assert.deepEqual(wide.lost, []);
  assert.equal(state(wide.doc, 'FT-E1') === 'error', false);
  const y = wide.doc.tableTops[0].points.map((p) => p[1]), h = Math.max(...y) - Math.min(...y), x = wide.doc.tableTops[0].points.map((p) => p[0]), w = Math.max(...x) - Math.min(...x);
  close(Math.max(h, w), 618, 0.01); close(Math.min(h, w), 203.2, 0.01);
  const f = d.module.interfaces[1], moved = changeFace(d, 'B', { at: [f.at[0] + 5, f.at[1] + 5] });
  assert.deepEqual(moved.lost.toSorted(), ['B1', 'B2']);
  const more = addFace(d, { ...f, at: [f.at[0], f.at[1] + 300] });
  assert.equal(more.id, 'C');
  assert.equal(more.doc.pieces.filter((p) => isLane(p.id)).length, 6);
  const back = removeFace(more.doc, 'C');
  assert.equal(back.doc.pieces.length, d.pieces.length);
  assert.deepEqual(back.lost, []);
});
test('a new version of a module takes the place of the old one', () => {
  const a = module('t-trak', 'straight', { length: 620 }), corner = module('t-trak', 'corner'), s = setup([a, corner, corner, a, corner, corner], { standard: 't-trak' });
  const doc = D.autoConnect(s.doc, s.ids), old = D.partOf(doc, doc.pieces[0]);
  const next = modulePart({ ...a, meta: { ...a.meta, title: 'Station' }, module: { ...a.module, revision: a.module.revision + 1 } }), r = replaceModule(doc, [s.ids[0], s.ids[3]], next);
  assert.equal(r.lost, 0);
  assert.equal(r.doc.joints.length, 6);
  assert.equal(Object.keys(r.doc.partDefs).length, 2);
  assert.ok(compareModules(old, next, 'mm').some((t) => t.includes('Station')));
  const long = replaceModule(doc, [s.ids[0]], modulePart(module('t-trak', 'straight', { length: 310 })));
  assert.equal(long.lost, 1, 'one end no longer reaches');
  assert.equal(doc.joints.length, 6, 'the old set-up is untouched');
});
test('ready-made modules of every standard can be made, have no errors and have ids of their own', () => {
  const ids = new Set();
  for (const p of allProfiles()) for (const unit of ['mm', 'inch']) {
    const full = p.classes ? profileOf(p.id, p.classes[0].id) : p, list = readyMade(full, unit);
    assert.ok(list.length > 1, p.id);
    for (const r of list) {
      const m = createModule(full, r.type, r.params, part, { title: r.title, id: r.id });
      assert.ok(m.doc, `${p.id} ${r.title} ${JSON.stringify(m.error)}`);
      assert.equal(checkModule(m.doc).counts.error, 0, `${p.id} ${r.title}`);
      if (unit === 'mm') { assert.ok(!ids.has(r.id), r.title); ids.add(r.id); }
      assert.ok(!/\.0+(\D|$)/.test(r.title), r.title);
    }
  }
});

test('Free-Trak modules with one, three and four ends: every track closes, both hands, no errors', () => {
  const cases = { branch: [{ angle: 30 }, { angle: 45 }, { angle: 60 }, { angle: 90 }, { angle: 90, radius: 282 }, { angle: 90, radius: 348 }, { angle: 20 }, { angle: 45, length: 1240, from: 310 }], wye: [{ radius: 282 }, { radius: 315 }, { radius: 348 }], split: [{ angle: 30 }, { angle: 45 }, { angle: 90 }], cross: [{}, { length: 930, across: 620 }], balloon: [{ radius: 282 }, { radius: 315 }, { radius: 348 }, { radius: 381 }], siding: [{}, { length: 1500 }], spur: [{}], transition: [{}, { extraLeft: 1, extraRight: 1 }] }, count = { branch: 3, wye: 3, split: 3, cross: 4, balloon: 1, siding: 2, spur: 2, transition: 2 };
  for (const [type, list] of Object.entries(cases)) for (const params of list) for (const tracks of [1, 2]) for (const side of ['left', 'right']) for (const width of [undefined, 304.8]) {
    const d = module('free-trak', type, { ...(width && type === 'branch' ? { length: 1240 } : {}), ...params, tracks, side, width }), c = checkModule(d), name = `${type} ${JSON.stringify(params)} ${tracks} ${side} ${width}`;
    assert.deepEqual(D.openEnds(d), [], name);
    for (const j of d.joints) assert.ok(D.residual(d, j).distance < 1e-6 && D.residual(d, j).angle < 1e-6, name);
    assert.deepEqual(c.rows.filter((r) => ['error', 'warning', 'advice'].includes(r.state)).map((r) => [r.rule.id, r.value]), [], name);
    assert.equal(d.module.interfaces.length, count[type], name);
    // Every end plate is an edge of the board and nothing of the board lies beyond it.
    const pts = d.tableTops[0].points;
    for (const f of d.module.interfaces) {
      const q = pts.map((p) => G.toLocal({ x: f.at[0], y: f.at[1], h: f.heading }, ...p)), on = q.filter(([a, l]) => Math.abs(a + 1) < 1e-6 && Math.abs(Math.abs(l) - f.width / 2) < 1e-6);
      assert.equal(on.length, 2, `${name}, end ${f.id}`);
      if (type !== 'split' && type !== 'branch') assert.ok(q.every(([a]) => a < 1e-6), `${name}, end ${f.id} is in the way`);
    }
    // Neighbours need the room outside each plate: no two plates' outer strips may meet.
    for (const f of d.module.interfaces) for (const g of d.module.interfaces) if (f !== g) for (const l of [-0.5, 0, 0.5]) { const p = G.compose({ x: f.at[0], y: f.at[1], h: f.heading }, { f: 5, l: l * f.width, turn: 0 }), [a, b] = G.toLocal({ x: g.at[0], y: g.at[1], h: g.heading }, p.x, p.y); assert.ok(!(a > 0 && Math.abs(b) < g.width / 2 && a < 200), `${name}: ${f.id} opens into ${g.id}`); }
  }
});
test('Free-Trak branches and loops come in sectional track', () => {
  for (const [type, params] of [['branch', {}], ['branch', { angle: 45 }], ['wye', {}], ['wye', { tracks: 1 }], ['split', {}], ['cross', {}], ['cross', { tracks: 1 }], ['balloon', {}], ['balloon', { tracks: 1 }], ['siding', {}], ['spur', {}]]) {
    const d = flatten(module('free-trak', type, params));
    assert.deepEqual(d.pieces.filter((p) => !p.part.startsWith('kato-n/')).map((p) => p.part), [], type);
  }
  const list = (type, params) => Object.fromEntries(partsList(flatten(module('free-trak', type, params))).rows.map((r) => [r.number, r.count]));
  assert.deepEqual(list('cross', { tracks: 1 }), { '20-000': 4, '20-091/S45': 4, '20-320/X90': 1 });
  assert.deepEqual(list('balloon', { tracks: 2 }), { '20-010': 2, '20-110': 2, '20-111': 2, '20-120': 6, '20-121': 2 });
  assert.equal(profileOf('free-trak').turnout.radius, part('kato-n/20-202').routes[1].segs[0].r);
});
test('Free-Trak: sizes that cannot work say what they need', () => {
  const err = (type, params) => { const r = createModule(profileOf('free-trak'), type, params, part); return r.error; };
  for (const [type, params, key] of [['branch', { length: 500 }, 'length'], ['cross', { length: 150 }, 'length'], ['siding', { length: 800 }, 'length'], ['spur', { length: 500 }, 'length']]) {
    const e = err(type, params);
    assert.ok(e?.need > params[key], type);
    assert.equal(err(type, { ...params, [key]: Math.ceil(e.need) + 1 }), undefined, `${type} with what it asked for`);
  }
  assert.match(err('branch', { angle: 10 }), /15°/);
});
test('Free-Trak end plates: the width suits the tracks, every end can differ', () => {
  const widths = (d) => d.module.interfaces.map((f) => f.width), S = (p) => module('free-trak', 'straight', p);
  assert.deepEqual(widths(S({})), [152.4, 152.4]);
  assert.deepEqual(widths(S({ extraLeft: 1, extraRight: 1 })), [152.4, 152.4]);
  assert.deepEqual(widths(S({ extraLeft: 2 })), [203.2, 203.2], 'the main line stays in the middle');
  assert.deepEqual(widths(S({ extraLeft: 3 })), [304.8, 304.8], '256 mm are needed');
  assert.deepEqual(widths(S({ widthA: 203.2 })), [203.2, 152.4]);
  assert.deepEqual(widths(S({ width: 254, widthB: 304.8 })), [254, 304.8]);
  assert.deepEqual(widths(module('free-trak', 'cross', { widthC: 203.2 })), [152.4, 152.4, 203.2, 152.4]);
  assert.equal(state(S({ extraLeft: 2, width: 152.4 }), 'plate'), 'warning'); assert.equal(state(S({ extraLeft: 2 }), 'plate'), undefined);
  // Extra tracks run through, and only where both ends have them.
  const d = S({ extraLeft: 1, extraRight: 2 });
  assert.equal(D.openEnds(d).length, 0); assert.equal(d.module.interfaces[0].lanes.length, 5);
  assert.equal(S({ extraLeft: 1, layExtra: false }).pieces.length, S({}).pieces.length + 2);
  const uneven = S({ extraLeft: 1, extraRightB: 0 });
  assert.deepEqual(uneven.module.interfaces.map((f) => f.lanes.length), [3, 2]); assert.equal(D.openEnds(uneven).length, 1);
  assert.ok(D.openEnds(module('free-trak', 'corner', { extraLeft: 1, extraRight: 1 })).length === 0);
});
test('Free-Trak set-ups with balloon loops, wyes and crossings', () => {
  const one = (t, p = {}) => module('free-trak', t, { tracks: 1, ...p }), dog = results(setup([[one('balloon'), 'A', 'A'], one('straight'), one('balloon')]).doc);
  assert.equal(dog.tracks.length, 1); assert.deepEqual([dog.tracks[0].turns, dog.tracks[0].modules, dog.open.length], [2, 3, 0]);
  assert.deepEqual(dog.issues.filter((i) => i.level !== 'info'), []);
  const half = results(setup([one('straight'), one('balloon')]).doc);
  assert.deepEqual(half.tracks.map((t) => [t.turns, t.loop, t.modules]), [[1, false, 2]]);
  const two = results(setup([[module('free-trak', 'balloon'), 'A', 'A'], module('free-trak', 'straight'), module('free-trak', 'balloon')]).doc);
  assert.equal(two.tracks.length, 1); assert.equal(two.tracks[0].loop, true); assert.equal(two.open.length, 0);
  // Three balloon loops on a wye, and a train of modules on every end of a crossing.
  for (const [type, ends] of [['wye', 'ABC'], ['cross', 'ABCD'], ['branch', 'ABC']]) {
    const p = modulePart(one(type)), b = modulePart(one('balloon'));
    let d = D.newDoc({ scale: 'N' });
    d.setup = { version: 1, standard: 'free-trak', walkway: 914.4 };
    const hub = D.addPiece(d, p, { x: 0, y: 0, h: 0 });
    d = hub.doc;
    for (const e of ends) d = D.attachPart(d, b, 'A', { id: hub.piece.id, end: e }).doc;
    assert.equal(d.joints.length, ends.length); assert.equal(D.openEnds(d).length, 0);
    assert.deepEqual(setupIssues(d).filter((i) => i.level !== 'info').map((i) => i.text), [], type);
    assert.deepEqual(reload(d).notes, []);
  }
});
test('new Free-Trak types mirror, reverse and survive a file', () => {
  for (const type of ['branch', 'wye', 'split', 'cross', 'balloon', 'siding', 'spur']) for (const tracks of [1, 2]) {
    const d = module('free-trak', type, { tracks }), n = laid(d), gaps = (q) => q.joints.filter((j) => j.isolated).length;
    for (const [what, q] of [['mirror', mirrorModule(d, part)], ['reverse', reverseModule(d)]]) { assert.ok(!q.problems, `${type} ${q.problems}`); assert.deepEqual(q.lost, [], `${type} ${what}`); assert.equal(laid(q.doc), n); assert.equal(gaps(q.doc), gaps(d), `${type} ${what}`); assert.equal(checkModule(q.doc).counts.error, 0, `${type} ${what}`); }
    assert.deepEqual(toFile(reload(d).doc), toFile(d));
  }
});
