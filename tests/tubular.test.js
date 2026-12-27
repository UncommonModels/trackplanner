// Closing checks of docs/track-data-tubular.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/core/doc.js';
import { reach, part, lib, near } from './lib/helpers.js';

const IN = 25.4, rep = (n, x) => Array(n).fill(x), a = (n) => `lionel-o27/${n}`, o = (n) => `lionel-o-tubular/${n}`;
const gap = (items) => { const r = reach(items); return Math.hypot(r.f, r.l); };
test('circles and ovals', () => {
  for (const [n, c] of [[8, a('6-65033')], [16, a('6-65014')], [12, a('6-65049')], [16, a('6-65113')], [8, o('6-65501')], [12, o('6-12925')], [16, o('6-65554')], [16, o('6-65572')]]) assert.ok(gap(rep(n, c)) < 0.01, c);
  const half = [...rep(2, a('6-65038')), ...rep(4, a('6-65033'))], r = reach([...half, ...half]), b = D.unionBox(r.doc, r.ids);
  assert.ok(Math.hypot(r.f, r.l) < 0.01);
  const size = [b.x2 - b.x1, b.y2 - b.y1].map((v) => v / IN + 2).sort((p, q) => q - p);
  assert.ok(near(size[0], 44.5, 0.05) && near(size[1], 27, 0.05), String(size));
});
test('switches take the place of a straight or a curve', () => {
  for (const [s, c, t] of [[a('6-65038'), a('6-65033'), a('6-65122')], [o('6-65500'), o('6-65501'), o('6-14063')]]) {
    assert.ok(gap([t, ...rep(4, c), s, ...rep(4, c)]) < 0.01, t);
    assert.ok(gap([[t, 'A', 'C'], ...rep(7, c)].map((x) => (x === c ? [c, 'B'] : x))) < 0.01, t);
  }
});
test('figure eight of Lionel O closes within a millimetre', () => {
  // From the middle of the crossing to the curve: half the crossing and one straight.
  const R = part(o('6-65501')).radius, leg = part(o('6-65540')).length / 2 + part(o('6-65500')).length;
  assert.ok(near(R, leg, 0.5));
});
test('two systems that do not join, on three rails', () => {
  const s = D.newDoc({ scale: 'O' }).settings;
  assert.equal(D.partsFit(s, part(a('6-65038')), part(o('6-65500'))), false);
  assert.equal(D.partsFit({ ...s, mixedTrack: true }, part(a('6-65038')), part(o('6-65500'))), true);
  assert.equal(D.partsFit(s, part('x-marx/' + lib('x-marx').parts[0].number), part(a('6-65038'))), false);
  for (const id of ['lionel-o27', 'lionel-o-tubular']) for (const p of lib(id).parts) { assert.equal(p.rails, 3); assert.equal(!!p.sure, p.status === 'derived', p.id); }
});
