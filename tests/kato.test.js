// The closing checks of docs/track-data-kato.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/core/doc.js';
import { lib, part, chain, reach, near } from './lib/helpers.js';

const n = (x) => `kato-n/20-${x}`, w = (x) => `kato-n-double/20-${x}`, h = (x) => `kato-ho/2-${x}`, u = (x) => `kato-unitram/40-${x}`;
const close = (a, b, tol, msg = '') => assert.ok(near(a, b, tol), `${msg} ${a} vs ${b}`);
const rep = (k, x) => Array(k).fill(x);
/** Run through the branch of a turnout. */
const br = (x) => [x, 'A', 'C'];
/** Curve bending right: entered at its far end. */
const rt = (x) => [x, 'B'];

test('Kato pieces loaded per group', () => {
  const count = (id, f = () => true) => lib(id).parts.filter(f).length;
  assert.deepEqual([count('kato-n'), count('kato-n-double'), count('kato-unitram'), count('kato-ho'), count('kato-narrow')], [110, 41, 13, 53, 7]);
  assert.equal(count('kato-n', (p) => p.group === 'Viaducts and bridges'), 40);
  for (const omit of ['20-099', '20-421']) assert.ok(!lib('kato-n').byId.has(`kato-n/${omit}`));
  for (const omit of ['40-212', '40-213', '40-212-E', '40-213-E']) assert.ok(!lib('kato-unitram').byId.has(`kato-unitram/${omit}`));
});

test('N: turnout combinations', () => {
  const across = (items, l, f) => { const r = reach(items); close(Math.abs(r.l), l, 0.01, items.join()); close(r.turn, 0, 1e-9); if (f) close(r.f, f, 0.01); };
  across([br(n('202')), rt(n('150'))], 48.93);
  across([br(n('202')), n('030'), rt(n('150'))], 65.49);
  across([br(n('220')), rt(n('160'))], 32.78, 248.98);
  across([br(n('220')), n('030'), rt(n('160'))], 49.34);
  across([br(n('220')), n('030'), n('030'), rt(n('160'))], 65.91, 372.62);
  across([br(n('203')), n('150')], 48.93);
  // Two #6 turnouts with a 15 degree crossing between them, one track passed.
  across([br(n('202')), [n('300'), 'C', 'D'], [n('202'), 'C', 'A']], 98.77, 557.66);
});

test('N: wye 20-222 spreads to about two track spacings', () => {
  for (const [c, want] of [['160', 65.56], ['101', 49.75]]) {
    let r = chain([n('222')]);
    const y = [['B', 'B', 'A'], ['C', 'A', 'B']].map(([exit, enter, out]) => {
      const q = D.attachPart(r.doc, part(n(c)), enter, { id: r.ids[0], end: exit });
      const e = D.endPose(q.doc, q.piece.id, out);
      close(e.h, 270, 1e-9);
      return e.y;
    });
    close(Math.abs(y[0] - y[1]), want, 0.01);
  }
  const p = part(n('222'));
  close(p.ends.B[0], 124.49, 0.005); close(p.ends.B[1], 16.39, 0.005);
});

test('N: ovals have the outline sizes Kato prints', () => {
  const size = (items, bed) => {
    const r = chain(items);
    assert.equal(D.openEnds(r.doc).length, 0);
    const b = D.unionBox(r.doc, r.ids);
    return [b.x2 - b.x1 + bed, b.y2 - b.y1 + bed];
  };
  const oval = (side, curve, k = 4) => [...side, ...rep(k, curve), ...side, ...rep(k, curve)];
  const long = [n('000'), n('000'), n('020'), n('040')];
  for (const [items, L, W] of [
    [oval(long, n('120')), 1337, 655], [oval(long, n('110')), 1271, 589], [oval(long, n('132')), 1403, 721],
    [oval([n('000')], n('174')), 573, 325], [oval([n('000')], n('172')), 639, 391], [oval([n('000')], n('176')), 507, 259],
    [oval([w('006'), w('006'), w('025')], w('187')), 1473, 853],
  ]) { const [a, b] = size(items, 25); close(a, L, 0.01, items[0]); close(b, W, 0.01); }
  for (const [items, L, W] of [
    [oval(rep(4, h('150')), h('240'), 8), 2486, 1502], [oval(rep(4, h('150')), h('210'), 8), 2126, 1142], [oval(rep(4, h('150')), h('230'), 8), 2366, 1382],
  ]) { const [a, b] = size(items, 42); close(a, L, 0.01); close(b, W, 0.01); }
});

test('N: crossings, crossovers and widening pieces', () => {
  close(part(n('300')).routes[1].segs[0].len, 192.56, 0.005);
  for (const s of ['300', '301']) { const e = part(n(s)).ends; close(e.C[0], 0, 1e-9); close(e.D[0], 186, 1e-9); }
  close(part(n('320/X90')).length + 2 * 45.5, 124, 1e-9);
  close(2 * 33 + 2 * 29, 124, 1e-9);
  const ends = (id, want) => { for (const [k, v] of Object.entries(want)) v.forEach((x, i) => close(part(id).ends[k][i], x, 1e-6, `${id} ${k}`)); };
  ends(w('051'), { B: [310, 0, 0], C: [0, 33, 180], D: [310, 66, 0] });
  ends(w('052'), { B: [310, 0, 0], C: [0, -33, 180], D: [310, -66, 0] });
  ends(w('210'), { B: [310, 0, 0], C: [0, 33, 180], D: [310, 33, 0] });
  ends(w('230'), { B: [248, 0, 0], C: [0, 33, 180], D: [248, 33, 0] });
  const [a, m] = part(w('210')).routes[2].segs;
  close(a.r, 718, 1e-9); close(a.a, 10.5, 0.001); close(m.len, 49.12, 0.005);
  close(part(w('230')).routes[2].segs[0].r, 474.19, 0.005); close(part(w('230')).routes[2].segs[0].a, 15.16, 0.005);
});

test('HO: closing checks of section 4', () => {
  const at = (items, f, l) => { const r = reach(items); close(r.turn, 0, 1e-9); close(r.f, f, 0.01, items.join()); close(Math.abs(r.l), l, 0.01, items.join()); };
  at([h('290'), h('192'), h('192'), rt(h('290'))], 492.16, 60.03);
  at([br(h('860')), [h('860'), 'C', 'A']], 492.16, 60.03);
  at([br(h('860')), h('192'), h('130'), h('130'), rt(h('290'))], 834.87, 120.46);
  at([br(h('852')), [h('852'), 'C', 'A']], 360.0, 59.93);
  at([br(h('852')), rt(h('852/R550-3.5')), rt(h('852/R550-15.5'))], 359.06, 59.93);
  at([br(h('840')), [h('840'), 'C', 'A']], 381.03, 74.60);
  at([br(h('840')), rt(h('270')), h('120')], 492.03, 74.60);
  at([br(h('840')), h('140'), rt(h('270'))], 491.67, 121.67);
  at([h('321'), rt(h('331'))], 614.92, 60.56);
  const C = (id) => part(h(id)).ends.C;
  close(C('860')[0], 246.08, 0.005); close(C('860')[1], 30.02, 0.005); close(C('862')[0], 341.61, 0.005); close(C('862')[1], 46.86, 0.005);
});

test('Unitram: corners and spacing changes', () => {
  const p = part(u('103')).ends, gap = Math.hypot(p.B[0] - p.D[0], p.B[1] - p.D[1]);
  close(gap, 33, 0.01); close(p.B[0], 175.94, 0.01); close(p.B[1], 53.56, 0.01);
  // Both ends lie on one line across the track.
  close((p.D[0] - p.B[0]) + (p.D[1] - p.B[1]), 0, 0.01);
  const r = chain([u('103'), [u('104'), 'D']]);
  assert.equal(r.doc.joints.length, 2);
  const g = D.geomOf(r.doc, D.pieceOf(r.doc, r.ids[1])).ends;
  close(Math.hypot(g.A.x - g.C.x, g.A.y - g.C.y), 25, 1e-6);
  close(Math.abs(((g.A.h - 270 + 540) % 360) - 180), 90, 1e-9);
  const t = part(u('025')).ends;
  close(t.D[1] - t.B[1], 33, 1e-9); close(t.B[1], -4, 1e-9); close(t.B[0], 124, 1e-9);
  const plate = chain([u('014'), u('033'), u('014'), [u('025'), 'A'], w('004')]);
  assert.equal(plate.doc.joints.length, 8);
  close(part(u('014')).length * 2 + part(u('033')).length, 434, 0);
  const x = chain([u('014'), u('301'), u('014')]);
  assert.equal(x.doc.joints.length, 4);
});

test('narrow gauge closes and stays apart from N', () => {
  const r = chain(rep(8, 'kato-narrow/52-220'));
  assert.equal(D.openEnds(r.doc).length, 0);
  assert.equal(D.partsFit({ mixedTrack: false }, part('kato-narrow/52-120'), part(n('020'))), false);
  assert.equal(D.partsFit({ mixedTrack: true }, part('kato-narrow/52-120'), part(n('020'))), true);
  assert.equal(D.partsFit({ mixedTrack: true }, part(h('150')), part(n('020'))), false);
});
