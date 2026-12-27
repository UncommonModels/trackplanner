// Closing checks of docs/track-data-more.md. Inches where the source has inches.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/core/doc.js';
import { warningsOf } from '../js/core/checks.js';
import { mirrorFit } from '../js/core/parts.js';
import { chain, reach, part, lib, near, readText, readJson } from './lib/helpers.js';

const IN = 25.4, rep = (n, x) => Array(n).fill(x), close = (a, b, tol, what = '') => assert.ok(near(a, b, tol), `${what} ${a} is not ${b} ± ${tol}`);
const id = (l) => (n) => `${l}/${n}`, a55 = id('atlas-n-55'), a65 = id('atlas-n-65'), a80 = id('atlas-n-80'), ho = id('atlas-ho-83'), z = id('micro-trains-z'), me = id('micro-engineering-n-55');
const closed = (items, gap = 0.01, angle = 0.001) => { const r = reach(items); close(Math.hypot(r.f, r.l), 0, gap, items[0]); close(Math.abs(r.turn) % 360 < 180 ? r.turn : 360 - Math.abs(r.turn), 0, angle, items[0]); };
/** Two left-hand turnouts branch to branch: the second one leaves along a parallel track. */
const crossover = (p, q = p) => { const r = reach([[p, 'A', 'C'], [q, 'C', 'A']]); return { across: Math.abs(r.l), along: r.f, turn: r.turn }; };
const branchThen = (t, ...rest) => { const r = reach([[t, 'A', 'C'], ...rest]); return { across: Math.abs(r.l), along: r.f, turn: r.turn }; };

test('counts, full maker names, rail heights and marks', () => {
  const want = { 'atlas-n-55': [50, 55], 'atlas-n-65': [22, 65], 'atlas-n-80': [36, 80], 'atlas-ho-83': [45, 83], 'atlas-ho-100': [38, 100], 'atlas-ho-true': [15, 83], 'micro-trains-z': [12, 55], 'atlas-z-55': [4, 55], 'micro-engineering-n-55': [7, 55], 'micro-engineering-n-70': [5, 70] };
  for (const [k, [n, code]] of Object.entries(want)) { const l = lib(k); assert.equal(l.parts.length, n, k); assert.ok(l.parts.every((p) => p.code === code), k); assert.match(l.name, /^(Atlas|Micro-Trains|Micro Engineering) /); }
  for (const n of ['2050', '2011', '2031']) assert.equal(part(a55(n)).status, 'derived');
  for (const n of ['2010', '2002', '2030']) assert.equal(part(a55(n)).status, 'published');
  assert.match(part(a80('2520')).note, /disagree/);
  assert.deepEqual(part(z('990 40 902')).aliases, ['99040902']);
});
test('every number of the tables is loaded or listed as left out', () => {
  const text = readText('docs/track-data-more.md').split('## 7. Omitted')[0], sections = { 'atlas-n-55': ['## 1.', '## 2.'], 'atlas-n-65': ['## 2.', '## 3.'], 'atlas-n-80': ['## 3.', '## 4.'] };
  for (const [k, [from, to]] of Object.entries(sections)) {
    const L = lib(k), known = new Set(L.parts.flatMap((p) => [p.number, ...(p.aliases || [])])), out = new Set((L.omitted || []).flatMap((o) => o.numbers)), theirs = (n) => L.parts.some((p) => (p.number === n || p.aliases?.includes(n)) && p.sure === 'Size from XTrackCAD');
    for (const l of text.slice(text.indexOf(`\n${from}`), text.indexOf(`\n${to}`)).split('\n')) {
      const c = l.split('|').map((s) => s.trim());
      if (!/^\d{4}/.test(c[1] || '')) continue;
      for (const n of c[1].match(/\d{4}(\/[\d.]+)?/g)) assert.ok(l.includes('**omit**') ? out.has(n) !== theirs(n) && known.has(n) === theirs(n) : known.has(n), `${k} ${n}`);
    }
  }
});
test('A-1, A-2, E-1, H-1, Z-1: circles', () => {
  for (let n = 2010; n < 2030; n += 2) { closed(rep(16, a55(n))); closed(rep(32, a55(n + 1))); }
  closed(rep(32, a55('2030')));
  for (const n of ['2410', '2412', '2414', '2416', '2495']) closed(rep(16, a65(n)));
  for (const [k, n] of [[12, '2510'], [12, '2520'], [16, '2525'], [24, '2526']]) closed(rep(k, a80(n)));
  for (const [k, n] of [[12, '0530'], [12, '0532'], [16, '0535'], [16, '0536'], [36, '0534'], [48, '0537']]) closed(rep(k, ho(n)));
  for (const [k, n] of [[8, '990 40 904'], [12, '990 40 903'], [8, '990 40 913']]) closed(rep(k, z(n)));
});
test('A-3 to A-7: Atlas N code 55 turnouts', () => {
  for (const [n, len] of [['2050', 12], ['2052', 12], ['2054', 16]]) { const c = crossover(a55(n)); close(c.across, 1.25 * IN, 0.01, n); close(c.along, len * IN, 0.01, n); close(c.turn, 0, 1e-6); }
  // The return curves have no hand: entered at B they bend the other way.
  let r = branchThen(a55('2050'), [a55('2030'), 'B']);
  close(r.across, 1.231 * IN, 0.02); close(r.along, 11.97 * IN, 0.15); close(Math.abs(r.turn), 0.17, 0.001);
  r = branchThen(a55('2052'), [a55('2031'), 'B']);
  close(r.across, 1.346 * IN, 0.02); close(r.along, 16.09 * IN, 0.15); close(r.turn, 0, 1e-6);
  for (let n = 2010; n < 2028; n += 2) close(part(a55(n + 2)).radius - part(a55(n)).radius, 1.25 * IN, 1e-9);
});
test('T-2, T-3: True-Track turnout', () => {
  const r = branchThen(a65('2430'), [a65('2412'), 'B']);
  close(r.across, 48.33, 0.01); close(r.along, 268.4, 0.02); close(r.turn, 0, 1e-6);
  closed([[a65('2430'), 'A', 'C'], ...rep(7, a65('2412')), a65('2405'), ...rep(8, a65('2412'))]);
});
test('E-2 to E-4: Atlas N code 80 turnouts', () => {
  const r = branchThen(a80('2700'), [a80('2526'), 'B']);
  close(r.across, 1.228 * IN, 0.05); close(r.along, 9.93 * IN, 0.15); close(Math.abs(r.turn), 0.75, 0.001);
  for (const [n, w, l] of [['2700', 1.29, 10], ['2704', 1.33, 12.5]]) { const c = crossover(a80(n)); close(c.across, w * IN, 0.01); close(c.along, l * IN, 0.01); }
});
test('H-2 to H-5: Atlas HO turnouts, in all three lines', () => {
  closed([[ho('0540'), 'A', 'C'], ho('0534'), ...rep(5, ho('0532')), ho('0523'), ...rep(6, ho('0532'))], 0.0254);
  const c = crossover(ho('0540')), r = branchThen(ho('0540'), [ho('0534'), 'B'], [ho('0534'), 'B']), s = crossover(ho('0563'));
  close(c.across, 55.15, 0.01); close(c.along, 388.95, 0.02); close(r.across, 55.15, 0.01); close(r.along, 350.85, 0.02);
  close(s.across, 50.04, 0.01); close(s.along, 503.84, 0.02);
  for (const [a, b] of [['atlas-ho-100/0850', '0540'], ['atlas-ho-true/0480', '0540'], ['atlas-ho-100/0393', '0563']]) assert.deepEqual(part(a).ends, part(ho(b)).ends);
});
test('Z-2 to Z-4: Micro-Track', () => {
  assert.equal(part(z('990 40 913')).radius - part(z('990 40 904')).radius, 25);
  const r = branchThen(z('990 40 910'), [z('990 40 912'), 'B']), c = crossover(z('990 40 910'));
  for (const q of [r, c]) { close(q.across, 25.12, 0.01); close(q.along, 220.45, 0.01); close(q.turn, 0, 1e-6); }
});
test('M-1 to M-3: Micro Engineering, the same in both codes', () => {
  const c = crossover(me('15-505'));
  close(c.across, 1.42 * IN, 0.02); close(c.along, 11.88 * IN, 0.1);
  for (const [p, cut] of [[1.25, 1.03], [1.125, 1.78]]) close((c.across / IN - p) / Math.sin(9.527 * Math.PI / 180), cut, 0.012);
  assert.deepEqual(part('micro-engineering-n-70/15-405').ends, part(me('15-505')).ends);
});
test('a drawn curve never causes a radius warning; a published radius does', () => {
  const at = (p, min) => { const r = D.addPiece(D.newDoc({ scale: 'N' }), part(p), { x: 500, y: 500, h: 270 }), d = { ...r.doc, settings: { ...r.doc.settings, minRadii: [min, min, min] } }; return warningsOf(d).filter((w) => w.type === 'radius').map((w) => w.text); };
  for (const p of [a55('2050'), a55('2054'), a80('2700')]) assert.deepEqual(at(p, 5000), []);
  assert.deepEqual(at(me('15-505'), 600), []);
  assert.match(at(me('15-505'), 700)[0], /630 mm/);
  assert.match(at(a65('2430'), 400)[0], /31[78] mm/);
});
test('different rail heights join only as mixed track, and then with a note', () => {
  const S = D.newDoc({ scale: 'N' }).settings, a = part(a55('2002')), b = part(a80('2501'));
  assert.ok(!D.partsFit(S, a, b) && D.partsFit({ ...S, mixedTrack: true }, a, b));
  const d0 = D.newDoc({ scale: 'N' }), d = chain([a55('2002'), a80('2501')], { doc: { ...d0, settings: { ...d0.settings, mixedTrack: true } } }).doc;
  assert.match(warningsOf(d).find((w) => w.type === 'rail').text, /code 55 and code 80.*transition/);
  assert.equal(warningsOf(chain([a55('2002'), a55('2002')]).doc).filter((w) => w.type === 'rail').length, 0);
  assert.equal(D.railStep(a, part('generic/flex-N')), null);
});
test('mirror images and the index', () => {
  for (const m of readJson('libraries/index.json').filter((l) => /^(atlas|micro)/.test(l.id))) for (const p of lib(m.id).parts) assert.ok(mirrorFit(p, p.mirror ? part(p.mirror) : p), p.id);
});
