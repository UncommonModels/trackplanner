// The libraries converted from XTrackCAD: licence, geometry and export.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/core/doc.js';
import { exportOmrif } from '../js/export/omrif.js';
import { parsePlan, serialise } from '../js/core/file.js';
import { lib, part, readJson, readText, chain, reach, near } from './lib/helpers.js';

const index = readJson('libraries/index.json').filter((l) => l.id.startsWith('x-'));
test('each names its source and keeps the licence of XTrackCAD', () => {
  assert.ok(index.length > 150);
  const all = readJson('libraries/index.json');
  assert.equal(new Set(all.map((l) => `${l.maker || l.manufacturer} ${l.line} ${l.scale}`)).size, all.length);
  assert.match(readText('libraries/xtrackcad/LICENSE.txt'), /GNU GENERAL PUBLIC LICENSE\s+Version 2/);
  for (const m of index) {
    const L = lib(m.id);
    assert.ok(m.file.startsWith('xtrackcad/') && L.license === 'GPL-2.0-or-later' && /XTrackCAD/.test(L.source), m.id);
    assert.ok(m.scale in D.SCALES, m.scale); assert.equal(L.gauge, D.SCALES[m.scale][1], m.id);
    assert.equal(new Set(L.parts.map((p) => p.id)).size, L.parts.length, m.id);
    for (const p of L.parts) { assert.equal(p.status, 'derived'); assert.equal(p.sure, 'Size from XTrackCAD'); assert.match(p.name, /^(Straight|Buffer stop|Curve|Turnout|Wye|Curved turnout|Three-way|Crossing|Single|Double)[a-z -]* (R )?[\d.]+ (mm|in)(, [\d.]+°)?$/, p.id); assert.ok(p.length > 0 && p.length < 20000, p.id); }
  }
});
test('every piece can be placed, saved, opened and exported', () => {
  for (const m of index) {
    let d = D.newDoc({ scale: m.scale }), y = 0;
    for (const p of lib(m.id).parts) d = D.addPiece(d, p, { x: 0, y: (y += 1000), h: 270 }).doc;
    const back = parsePlan(serialise(d));
    assert.deepEqual(back.errors, [], m.id); assert.equal(back.doc.pieces.length, d.pieces.length);
    assert.deepEqual(exportOmrif(d).errors, [], m.id);
  }
});
test('circles of several makers close', () => {
  let n = 0;
  for (const m of index) for (const p of lib(m.id).parts) {
    const k = 360 / p.angle;
    if (p.kind !== 'curve' || p.routes[0].segs.length > 1 || !near(k, Math.round(k), 1e-6)) continue;
    const r = reach(Array(Math.round(k)).fill(p)); assert.ok(Math.hypot(r.f, r.l) < 0.05, p.id); n++;
  }
  assert.ok(n > 300, String(n));
});
test('pieces merged into our own libraries are marked, and no library repeats another', () => {
  const own = readJson('libraries/index.json').filter((l) => !l.id.startsWith('x-')), merged = own.flatMap((m) => lib(m.id).parts).filter((p) => p.sure === 'Size from XTrackCAD');
  assert.equal(merged.length, 126); assert.ok(merged.every((p) => p.status === 'derived'));
  assert.ok(!index.some((l) => l.id.endsWith('-more')));
  for (const m of own) assert.equal(lib(m.id).parts.length, m.parts, m.id);
  // Atlas's own list decides where XTrackCAD disagrees.
  assert.equal(part('atlas-ho-83/0573').angle, 25); assert.equal(part('atlas-ho-83/0574').angle, 30); assert.equal(part('atlas-n-80/2720').side, 'right');
});
