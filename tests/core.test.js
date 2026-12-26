import { expandLibrary, describePart } from '../js/core/parts.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../js/core/geom.js';
import * as P from '../js/core/path.js';
import * as D from '../js/core/doc.js';
import * as H from '../js/core/heights.js';
import * as F from '../js/core/flex.js';
import * as J from '../js/core/join.js';
import * as U from '../js/core/units.js';
import * as C from '../js/core/checks.js';
import { findSnap, captureDistance } from '../js/core/snap.js';
import { History } from '../js/core/history.js';
import { partsList, toCsv } from '../js/core/partslist.js';
import { parsePlan, serialise, parseClip } from '../js/core/file.js';
import { part, chain, near, random, allLibs } from './lib/helpers.js';

const close = (a, b, tol, msg = '') => assert.ok(near(a, b, tol), `${msg} ${a} vs ${b}`);
const end = (doc, id, e) => ({ id, end: e, ...D.endPose(doc, id, e), part: D.partOf(doc, D.pieceOf(doc, id)) });

test('M5: capture and joining', () => {
  const a = D.addPiece(D.newDoc(), part('piko-a/55200'), { x: 100, y: 100, h: 270 });
  const place = (gap, turn) => {
    const r = D.addPiece(a.doc, part('piko-a/55201'), { x: 339.07 + gap, y: 100, h: 270 + turn });
    const fixed = D.openEnds(r.doc).filter((e) => e.id !== r.piece.id);
    return { r, s: findSnap(r.doc, [end(r.doc, r.piece.id, 'A'), end(r.doc, r.piece.id, 'B')], fixed, 1) };
  };
  const { r, s } = place(10, 20);
  assert.equal(s.f.end, 'B');
  const d = D.joinGroup(r.doc, [r.piece.id], s.m, s.f), q = D.residual(d, d.joints[0]);
  close(q.distance, 0, 1e-6); close(q.angle, 0, 1e-6);
  assert.equal(place(45, 0).s, null);
  assert.equal(place(10, 61).s, null);
  assert.equal(captureDistance(16.5, 1), 19.8);
  assert.equal(captureDistance(16.5, 10), 4);
  assert.equal(captureDistance(16.5, 0.1), 100);
});

test('M10: flex length and radius against a fine reference', () => {
  const rnd = random(5);
  for (let i = 0; i < 40; i++) {
    const g = { f: 200 + 400 * rnd(), l: -200 + 400 * rnd(), turn: -100 + 200 * rnd() };
    const seg = P.bezierTo(g, 100 + 200 * rnd(), 100 + 200 * rnd()), p = [[0, 0], ...seg.p];
    let len = 0, k = 0, last = p[0];
    const n = 10000;
    for (let j = 1; j <= n; j++) { const q = P.bezPoint(p, j / n); len += G.dist(...last, ...q); last = q; }
    for (let j = 0; j <= n; j++) {
      const t = j / n, [dx, dy] = P.bezDeriv(p, t), m = 6 * (1 - t), o = 6 * t;
      const ex = m * (p[2][0] - 2 * p[1][0] + p[0][0]) + o * (p[3][0] - 2 * p[2][0] + p[1][0]);
      const ey = m * (p[2][1] - 2 * p[1][1] + p[0][1]) + o * (p[3][1] - 2 * p[2][1] + p[1][1]);
      k = Math.max(k, Math.abs(dx * ey - dy * ex) / Math.hypot(dx, dy) ** 3);
    }
    close(P.segLength(seg), len, 0.05);
    const r = P.segMinRadius(seg);
    assert.ok(Math.abs(r * k - 1) < 0.005, `${r} ${1 / k}`);
  }
});

test('M10: a flex between two ends meets them exactly', () => {
  const a = { x: 100, y: 200, h: 270 }, b = { x: 612.3, y: 81.7, h: 312.4 };
  const s = F.flexBetween(a, b, 170, 160), e = G.compose(a, P.chainEnd(s.segs));
  close(e.x, b.x, 1e-9); close(e.y, b.y, 1e-9); close(G.wrap180(e.h - b.h), 0, 1e-9);
});

test('M10: length and radius warnings switch exactly at the limits', () => {
  const flex = part('piko-a/55209');
  const warn = (segs, type, level) => {
    const r = D.addPiece(D.newDoc(), flex, { x: 0, y: 0, h: 270 }, { shape: { segs } });
    return C.warningsOf(r.doc).some((w) => w.type === type && w.level === level);
  };
  assert.equal(warn([{ t: 'line', len: 940 }], 'length', 'warning'), false);
  assert.equal(warn([{ t: 'line', len: 940.001 }], 'length', 'warning'), true);
  assert.equal(warn([{ t: 'arc', r: 358, a: 30 }], 'radius', 'warning'), false);
  assert.equal(warn([{ t: 'arc', r: 357.99, a: 30 }], 'radius', 'warning'), true);
  assert.equal(warn([{ t: 'arc', r: 495, a: 30 }], 'radius', 'advice'), false);
  assert.equal(warn([{ t: 'arc', r: 494.9, a: 30 }], 'radius', 'advice'), true);
});

const meets = (e1, e2, p, tol = 1e-6) => {
  const q = G.compose(e1, P.chainEnd(p.segs));
  close(q.x, e2.x, tol); close(q.y, e2.y, tol); close(G.wrap180(q.h - e2.h - 180), 0, tol);
};
test('M11: joining two ends', () => {
  const e1 = { x: 0, y: 0, h: 270 };
  let e2 = { x: 400, y: -300, h: 180 };
  let [p] = J.joinEnds(e1, e2, { shape: 'arc' });
  meets(e1, e2, p);
  assert.deepEqual(p.segs.map((s) => s.t), ['line', 'arc']);
  close(p.segs[0].len, 100, 1e-9); close(p.segs[1].r, 300, 0.01);
  e2 = { x: 400, y: -100, h: 90 };
  [p] = J.joinEnds(e1, e2, { shape: 'scurve' });
  meets(e1, e2, p);
  assert.equal(p.segs.length, 2);
  for (const s of p.segs) close(s.r, 425, 0.01);
  [p] = J.joinEnds(e1, { x: 500, y: 0, h: 90 });
  assert.deepEqual(p.segs, [{ t: 'line', len: 500 }]);
});
test('joining works from random positions in every shape', () => {
  const rnd = random(9);
  let made = 0;
  for (let i = 0; i < 300; i++) {
    const e1 = { x: 0, y: 0, h: 360 * rnd() }, e2 = { x: 1000 * rnd() - 500, y: 1000 * rnd() - 500, h: 360 * rnd() };
    for (const shape of ['arc', 'scurve']) for (const radius of [undefined, 150]) for (const p of J.joinEnds(e1, e2, { shape, radius })) { meets(e1, e2, p, 1e-6); made++; }
    if (i < 10) for (const p of J.joinEnds(e1, e2, { shape: 'smooth' })) meets(e1, e2, p, 1e-6);
  }
  assert.ok(made > 700, String(made));
});
test('a smooth join of a quarter circle is nearly circular', () => {
  const [p] = J.joinEnds({ x: 0, y: 0, h: 270 }, { x: 400, y: -400, h: 180 }, { shape: 'smooth' });
  assert.ok(p.minR > 395, String(p.minR));
});

test('easements, parallels and helices', () => {
  close(F.easementLength(16.5, 600), 360, 0.01);
  const e = P.chainEnd(F.easementShape({ radius: 600, length: 360, side: 'left', kind: 'in' }).segs), t = 0.3;
  close(e.f, 360 * (1 - t ** 2 / 10 + t ** 4 / 216), 1e-3); close(e.l, 360 * (t / 3 - t ** 3 / 42 + t ** 5 / 1320), 1e-3); close(e.turn, 17.18873, 1e-4);
  const both = F.easementShape({ radius: 600, length: 360, side: 'right', kind: 'both', angle: 90 });
  close(P.chainEnd(both.segs).turn, -90, 1e-9);
  assert.ok(F.easementShape({ radius: 600, length: 360, side: 'left', kind: 'both', angle: 20 }).error);
  assert.deepEqual(F.parallelSegs([{ t: 'arc', r: 400, a: 30 }], 60), [{ t: 'arc', r: 340, a: 30 }]);
  assert.equal(F.parallelSegs([{ t: 'arc', r: 50, a: 30 }], 60), null);
  // The parallel of a Bézier and of a clothoid keeps its distance.
  for (const seg of [P.bezierTo({ f: 400, l: 150, turn: 60 }, 160, 150), { t: 'clo', len: 300, k0: 0, k1: 1 / 400 }]) {
    const base = P.placeChain([seg], { x: 0, y: 0, h: 270 }), off = P.placeChain(F.parallelSegs([seg], 50), G.compose({ x: 0, y: 0, h: 270 }, { f: 0, l: 50, turn: 0 }));
    for (let i = 0; i <= 50; i++) {
      const w = off[Math.min(off.length - 1, Math.floor((i / 50) * off.length))], q = P.poseOnChain([w], w.len * ((i * 7) % 11) / 11);
      close(P.nearestOnChain(base, q.x, q.y).d, 50, 0.06);
    }
  }
  const h = F.helixShape({ radius: 600, turns: 2.25, side: 'left' });
  close(P.chainLength(h.segs), 2 * Math.PI * 600 * 2.25, 1e-6);
  assert.ok(h.segs.every((s) => s.a <= 180));
});

test('M13: 200 random edits, undone and redone', () => {
  const rnd = random(3), start = chain(['piko-a/55200', 'piko-a/55220', 'piko-a/55212']).doc, h = new History(start);
  const before = structuredClone(start), pick = (l) => l[Math.floor(rnd() * l.length)];
  const parts = allLibs()[5].parts;
  while (h.past.length < 200) {
    const d = h.doc, p = d.pieces.length ? pick(d.pieces) : null;
    const next = [
      () => D.addPiece(d, pick(parts), { x: 2000 * rnd(), y: 1000 * rnd(), h: 360 * rnd() }).doc,
      () => { const e = pick(D.openEnds(d)); return e ? D.attachPart(d, pick(parts), 'A', e).doc : d; },
      () => (p ? D.movePieces(d, D.connected(d, [p.id]), G.makeMove(360 * rnd(), [0, 0], [100 * rnd(), 50 * rnd()])) : d),
      () => (p && rnd() < 0.3 ? D.deleteItems(d, [p.id]) : d),
      () => (p ? H.setHeight(d, p.id, 'A', 50 * rnd()) : d),
      () => (p ? D.flipPieces(d, D.connected(d, [p.id]), 500, part).doc || d : d),
      () => (p ? D.updatePieces(d, [p.id], { label: String(rnd()) }) : d),
      () => (d.joints.length ? D.disconnectJoint(d, pick(d.joints)) : d),
    ][Math.floor(rnd() * 8)]();
    h.commit('edit', next);
  }
  const final = structuredClone(h.doc);
  for (let i = 0; i < 200; i++) assert.ok(h.undo());
  assert.deepEqual(h.doc, before);
  assert.equal(h.undo(), null);
  for (let i = 0; i < 200; i++) h.redo();
  assert.deepEqual(h.doc, final);
});

test('M14: heights between fixed points', () => {
  const r = chain(Array(10).fill('kato-n/20-000').concat(['kato-n/20-020', 'kato-n/20-020']).slice(0, 12));
  const total = 2480 + 248;
  let d = H.setHeight(r.doc, r.ids[0], 'A', 0);
  d = H.setHeight(d, r.ids.at(-1), 'B', (60 / 2400) * total);
  let s = 0;
  for (const id of r.ids) {
    const p = D.pieceOf(d, id), g = D.geomOf(d, p);
    close(H.gradeOf(d, p, g.routes[0]), 2.5, 0.005);
    s += g.len;
    close(H.heightsOf(d).z(id, 'B'), 0.025 * s, 0.01);
  }
  // A branch without a fixed point is level; the junction is the weighted mean.
  const t = chain(['piko-a/55200', 'piko-a/55220', 'piko-a/55200']);
  const b = D.attachPart(t.doc, part('piko-a/55201'), 'A', { id: t.ids[1], end: 'C' });
  let q = H.setHeight(b.doc, t.ids[0], 'A', 0);
  q = H.setHeight(q, t.ids[2], 'B', 30);
  const z = H.heightsOf(q);
  close(z.z(t.ids[1], 'A'), 10, 1e-9); close(z.z(b.piece.id, 'B'), 10, 1e-9); close(z.z(t.ids[1], 'B'), 20, 1e-9);
  const lv = H.heightsOf({ ...q, settings: { ...q.settings, levelTurnouts: true } });
  close(lv.z(t.ids[1], 'A'), lv.z(t.ids[1], 'C'), 1e-9); close(lv.z(t.ids[1], 'A'), 15, 1e-9);
});
test('heights satisfy the balance condition on a mesh', () => {
  const c = Array(6).fill('piko-a/55212');
  const r = chain(['piko-a/55200', 'piko-a/55220', ...c, 'piko-a/55200', ['piko-a/55221', 'B'], ...c]);
  let d = H.setHeight(r.doc, r.ids[1], 'C', 40);
  d = H.setHeight(d, r.ids[9], 'C', -10);
  const z = H.heightsOf(d), flow = new Map(), L = D.links(d);
  for (const p of d.pieces) for (const q of D.geomOf(d, p).routes) {
    for (const [a, b] of [[q.from, q.to], [q.to, q.from]]) {
      const o = L.get(D.endKey(p.id, a)), key = o ? [D.endKey(p.id, a), D.endKey(o.id, o.end)].sort()[0] : D.endKey(p.id, a);
      if (!z.fixed(p.id, a)) flow.set(key, (flow.get(key) || 0) + (z.z(p.id, b) - z.z(p.id, a)) / q.len);
    }
  }
  for (const v of flow.values()) close(v, 0, 1e-9);
});
test('slopes', () => {
  const r = chain(['piko-a/55200', 'piko-a/55200', 'piko-a/55200', 'piko-a/55220']);
  const s = H.createSlope(r.doc, r.ids[0], 'A', { grade: 2 });
  close(H.heightsOf(s.doc).z(r.ids[2], 'B'), 0.02 * 3 * 239.07, 1e-9);
  const m = H.smoothSlope(H.setHeight(s.doc, r.ids[1], 'B', 50), r.ids.slice(0, 3));
  close(H.heightsOf(m.doc).z(r.ids[1], 'B'), 0.02 * 2 * 239.07, 1e-9);
  assert.ok(H.smoothSlope(s.doc, [r.ids[0], r.ids[2]]).error);
});

test('M15: clearance between crossing tracks', () => {
  const at = (z) => {
    const a = D.addPiece(D.newDoc(), part('piko-a/55200'), { x: 0, y: 100, h: 270 });
    const b = D.addPiece(a.doc, part('piko-a/55200'), { x: 120, y: 200, h: 0 });
    const d = H.setPiecesHeight(H.setPiecesHeight(b.doc, [a.piece.id], 0), [b.piece.id], z);
    return C.warningsOf(d).filter((w) => ['clearance', 'collision', 'overlap'].includes(w.type)).map((w) => w.type);
  };
  assert.deepEqual(at(50), ['clearance']);
  assert.deepEqual(at(80), []);
  assert.deepEqual(at(0), ['collision']);
});
test('no false alarms on ordinary plans', () => {
  const c = Array(6).fill('piko-a/55212');
  const r = chain([...c, 'piko-a/55220', 'piko-a/55201', 'piko-a/55200', 'piko-a/55200', ...c, 'piko-a/55200', 'piko-a/55200', 'piko-a/55201', 'piko-a/55200']);
  assert.equal(D.openEnds(r.doc).length, 1);
  const s = D.attachPart(r.doc, part('piko-a/55219'), 'B', { id: r.ids[6], end: 'C' });
  assert.deepEqual(C.warningsOf(s.doc).filter((w) => w.level !== 'advice'), []);
  const k = chain(['kato-n-double/20-210', ...Array(4).fill('kato-n-double/20-181'), 'kato-n-double/20-004', 'kato-n-double/20-042', ...Array(4).fill('kato-n-double/20-181')]);
  assert.equal(D.openEnds(k.doc).length, 0);
  assert.deepEqual(C.warningsOf(k.doc).filter((w) => w.type !== 'radius'), []);
});

test('M18: parts list', () => {
  const lib = allLibs()[5].parts.filter((p) => p.kind !== 'flex'), rnd = random(8), want = {};
  let d = D.newDoc();
  for (let i = 0; i < 100; i++) { const p = lib[Math.floor(rnd() * lib.length)]; want[p.number] = (want[p.number] || 0) + 1; d = D.addPiece(d, p, { x: i * 300, y: 0, h: 0 }).doc; }
  const l = partsList(d);
  assert.deepEqual(Object.fromEntries(l.rows.map((r) => [r.number, r.count])), Object.fromEntries(Object.entries(want)));
  assert.equal(l.rows.reduce((n, r) => n + r.count, 0), 100);
  assert.equal(toCsv(l).trim().split('\r\n').length, l.rows.length + 1);
  // M12: a cut piece still counts once; flex counts stock lengths.
  const c = chain(['piko-a/55200']), cut = D.cutPiece(c.doc, c.ids[0], 100).doc;
  assert.equal(partsList(cut).rows[0].count, 1);
  const f = D.addPiece(D.newDoc(), part('piko-a/55209'), { x: 0, y: 0, h: 0 }, { shape: { segs: [{ t: 'line', len: 2000 }] } }).doc;
  assert.equal(partsList(f).rows[0].count, 3);
  // Pieces that only come in a pack: 3 x S45 (2 per pack) and 9 x S29 (8 per pack) need two packs.
  const k = partsList(chain([...Array(3).fill('kato-n/20-091/S45'), ...Array(9).fill('kato-n/20-091/S29')]).doc);
  assert.deepEqual(k.packs.map((p) => [p.number, p.count]), [['20-091', 2]]);
});

test('M22: save and open give the same plan', () => {
  const r = chain(['piko-a/55200', 'piko-a/55220', 'piko-a/55224']);
  let d = H.setHeight(r.doc, r.ids[0], 'A', 12.345678901234);
  d = D.addPiece(d, part('piko-a/55209'), { x: 1 / 3, y: 2 / 7, h: 12.3 }, { shape: { segs: [P.bezierTo({ f: 300, l: 20, turn: 7 }, 99, 88)] } }).doc;
  d = D.addObject(d, 'texts', { at: [1, 2], text: '<b>"Hello" & grüße\n2</b>', size: 20, color: '#112233', angle: 0 }).doc;
  d = { ...d, extra: { kept: [1, 2] }, meta: { ...d.meta, title: 'T' } };
  const back = parsePlan(serialise(d));
  assert.deepEqual(back.errors, []);
  assert.deepEqual(back.doc, d);
  assert.equal(parsePlan(serialise({ ...d, formatVersion: 2 })).readOnly, true);
});
test('damaged files are refused with reasons', () => {
  const r = chain(['piko-a/55200', 'piko-a/55220']), ok = JSON.parse(serialise(r.doc));
  const bad = (f) => { const c = structuredClone(ok); f(c); const q = parsePlan(JSON.stringify(c)); assert.equal(q.doc, null); assert.ok(q.errors.length); };
  bad((c) => { c.format = 'x'; });
  bad((c) => { c.pieces[0].at = [NaN, 1]; });
  bad((c) => { c.pieces[0].part = 'nope'; });
  bad((c) => { c.pieces[0].part = '__proto__'; });
  bad((c) => { c.pieces[1].id = c.pieces[0].id; });
  bad((c) => { c.joints[0].a = ['zzz', 'A']; });
  bad((c) => { c.joints.push(structuredClone(c.joints[0])); });
  bad((c) => { c.layers[0].color = 'red;background:url(x)'; });
  bad((c) => { c.images = [{ id: 'i', layer: 'L1', at: [0, 0], width: 1, height: 1, data: 'https://example.com/x.png' }]; });
  bad((c) => { c.partDefs['piko-a/55200'].routes = []; });
  assert.ok(parsePlan('{').errors.length);
  assert.ok(parsePlan('null').errors.length);
});
test('clipboard keeps joints and heights and makes new ids', () => {
  const r = chain(['piko-a/55200', 'piko-a/55220', 'piko-a/55200']), d = H.setHeight(r.doc, r.ids[2], 'A', 20);
  const clip = parseClip(JSON.stringify(D.copyItems(d, r.ids.slice(0, 2))));
  const p = D.pasteItems(D.newDoc(), clip, G.makeMove(0, [0, 0], [20, 20]));
  assert.equal(p.doc.joints.length, 1);
  assert.equal(p.doc.heights.length, 1);
  assert.ok(p.doc.pieces.every((q) => !r.ids.includes(q.id) && q.layer === 'L1'));
  assert.equal(parseClip('hello'), null);
});

test('M24: reading and writing lengths', () => {
  const ok = (t, mm, u = 'mm') => { const r = U.parseLength(t, u); assert.ok(r.ok, t); close(r.mm, mm, 1e-9, t); };
  ok('4 7/8"', 123.825); ok('4 7/8', 123.825, 'inch'); ok('12,5', 12.5); ok('12.5', 12.5); ok(`2' 3"`, 685.8); ok('30 cm', 300); ok("2' 3 1/2", 698.5); ok('-5', -5); ok('1/2 in', 12.7); ok('1.5 m', 1500); ok("3'", 914.4); ok('.5', 0.5);
  for (const t of ['abc', '4/0', '3 mm 2 cm', '5 5 5', '1..2']) assert.deepEqual(U.parseLength(t).ok, false, t);
  for (const t of ['', '-', '4 7/', '4 ', '3.']) { const r = U.parseLength(t); assert.ok(r.ok || r.partial, t); }
  assert.equal(U.formatLength(123.825, 'frac'), '4 7/8"');
  assert.equal(U.formatLength(685.8, 'ft'), `2' 3"`);
  assert.equal(U.formatLength(609.5, 'ft'), `2' 0"`);
  assert.equal(U.formatLength(-0.01, 'mm', 1), '0.0 mm');
  const rnd = random(1);
  for (const u of Object.keys(U.UNITS)) for (let i = 0; i < 100; i++) { const v = 3000 * rnd() - 500, r = U.parseLength(U.editLength(v, u), u); assert.ok(r.ok, `${u} ${v}`); close(r.mm, v, 0.0014); }
});

test('units: first choice by region, round grids, catalogue sizes', () => {
  for (const [t, u] of [['en-US', 'inch'], ['es-US', 'inch'], ['en-GB', 'mm'], ['de', 'mm'], ['ja-JP', 'mm'], ['en-CA', 'mm'], ['', 'mm'], ['??', 'mm']]) assert.equal(U.unitForLocale(t), u, t);
  for (const [t, mm] of [['12"', 304.8], ['4 7/8"', 123.825], [`3' 6"`, 1066.8], ['30cm', 300], ['1.2m', 1200]]) for (const u of Object.keys(U.UNITS)) close(U.parseLength(t, u).mm, mm, 1e-9, `${t} in ${u}`);
  for (const u of Object.keys(U.UNITS)) {
    for (const mm of U.gridSizes(u)) {
      const t = U.formatExact(mm, u === 'inch' ? 'frac' : u);
      close(U.parseLength(t, u).mm, mm, 1e-9, `${t} is exact`);
      const g = U.gridStep(u, 1, mm);
      assert.ok(g.minor === mm && Number.isInteger(g.each) && g.each > 1, t);
      if (U.isImperial(u) && mm < 304.8) assert.ok(Math.abs(g.major - 25.4) < 1e-9 || Math.abs(g.major - 304.8) < 1e-9, `${t}: ${g.major}`);
    }
    for (const scale of [0.02, 0.1, 0.5, 2, 20]) { const g = U.gridStep(u, scale); close(g.major, g.minor * g.each, 1e-9); }
  }
  assert.equal(U.formatExact(230.93), '230.93 mm');
  assert.equal(U.formatFine(0.0321, 'inch'), '0.0013 in');
});
test('units reach warnings, parts list and messages, not the plan', () => {
  const r = chain(['piko-a/55200', 'piko-a/55200']), before = JSON.stringify(r.doc);
  assert.match(toCsv(partsList(r.doc), false, 'inch').split('\r\n')[0], /Length each \(in\)/);
  assert.match(toCsv(partsList(r.doc), false, 'cm'), /23\.0?/);
  assert.match(D.cutPiece(r.doc, r.ids[0], 1, 'inch').error, / in long/);
  const d = { ...r.doc, settings: { ...r.doc.settings, minRadii: [900, 950, 1000] } }, c = chain(['piko-a/55212'], { doc: d }).doc;
  const text = (u) => C.warningsOf(c, u).find((w) => w.type === 'radius').text;
  assert.match(text('mm'), /422 mm/);
  assert.match(text('inch'), /16\.6\d? in/);
  assert.equal(JSON.stringify(r.doc), before);
});
test('viaduct pieces start as bridges', () => {
  const r = chain(['kato-n-double/20-401', 'kato-n-double/20-401']);
  assert.ok(r.doc.pieces.every((p) => p.style === 'bridge'));
});
test('fields of later versions survive opening, editing and saving', () => {
  const r = chain(['piko-a/55200', 'piko-a/55200']), module = { version: 1, id: 'M1', board: 'T1', interfaces: [{ id: 'A', at: [0, 0], heading: 90, lanes: [{ id: 'A1', offset: 0 }] }], laneJoints: [{ lane: ['A', 'A1'], end: [r.ids[0], 'A'] }] }, setup = { version: 1, placements: [{ id: 'P1', at: [0, 0], heading: 90 }] };
  const d = parsePlan(serialise({ ...r.doc, module, setup })).doc;
  const e = D.updatePieces(d, [r.ids[0]], { label: 'x' }), back = parsePlan(serialise(e)).doc;
  assert.deepEqual([back.module, back.setup], [module, setup]);
  assert.equal(back.pieces[0].label, 'x');
});

test('three-rail libraries: own track type, own radius limits, size in the maker\'s words', () => {
  // Made-up numbers: only the behaviour is tested here.
  const lib = expandLibrary({ id: 't3', name: 'Test three-rail', scale: '0', gauge: 32, rails: 3, minRadii: [340, 400, 500], parts: [
    { number: 'S', name: 'Straight', kind: 'straight', length: 254 }, { number: 'C', name: 'Curve', kind: 'curve', radius: 457.2, angle: 45, nominal: 'O36' }] });
  const [s, c] = lib.parts, two = expandLibrary({ id: 't2', name: 'Two', scale: '0', gauge: 32, parts: [{ number: 'S', kind: 'straight', length: 254 }] }).parts[0];
  assert.equal(s.rails, 3);
  assert.match(describePart(c, 'inch'), /^O36, R 18\.00\d? in/);
  assert.match(describePart(c, 'mm'), /R 457\.2 mm/);
  const set = D.defaultSettings('0');
  assert.ok(D.partsFit(set, s, c));
  assert.ok(!D.partsFit({ ...set, mixedTrack: true }, s, two));
  assert.equal(C.radiusLevel(set, c, 457.2), 1);
  let d = D.newDoc({ scale: '0' });
  assert.ok(d.settings.workArea[0] >= 4000 && d.settings.minClearance > 100);
  const a = D.addPiece(d, s, { x: 0, y: 0, h: 270 }), e = D.endPose(a.doc, a.piece.id, 'B');
  d = D.addPiece(a.doc, c, { x: e.x, y: e.y, h: e.h }).doc;
  const back = parsePlan(serialise(d));
  assert.deepEqual(back.errors, []);
  assert.equal(back.doc.partDefs['t3/C'].nominal, 'O36');
});
