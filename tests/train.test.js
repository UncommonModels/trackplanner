import { flatten } from '../js/modules/convert.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/core/doc.js';
import { Train, modelSpeed } from '../js/core/train.js';
import { heightsOf } from '../js/core/heights.js';
import { buildScene, triangulate, buildTrain } from '../js/view3d/mesh.js';
import { template, rectangle } from '../js/core/shapes.js';
import { polygonArea } from '../js/core/geom.js';
import { EXAMPLES } from './make-examples.mjs';
import { chain, near } from './lib/helpers.js';

test('model speed', () => {
  assert.ok(near(modelSpeed(100, 87), 319.3, 0.1));
  assert.ok(near(modelSpeed(100, 160), 173.6, 0.1));
});
test('a train runs a whole lap and returns to where it started', () => {
  const d = EXAMPLES[1].make(), t = new Train(d, { id: d.pieces[7].id, route: 'main', s: 40, cars: 3 }), lap = d.pieces.reduce((n, p) => n + D.geomOf(d, p).len, 0), a = t.at(0);
  t.speed = 100;
  for (let i = 0; i < 1000; i++) t.step(lap / 1000 / 100);
  const b = t.at(0);
  assert.ok(near(t.odometer, lap, 1e-6) && Math.hypot(a.x - b.x, a.y - b.y) < 1e-3);
  assert.ok(t.path.length < 12, 'track far behind is forgotten');
  for (const v of t.bodies(heightsOf(d))) assert.ok(v.z >= -1e-9 && v.z <= 50 + 1e-9);
});
test('bogies stay at their distance behind the head, also after reversing', () => {
  const { doc, ids } = chain(Array.from({ length: 12 }, () => 'piko-a/55212')), d = D.autoConnect(doc, ids), t = new Train(d, { id: ids[3], route: 'main', s: 50, cars: 2 });
  const gap = () => { const [p, q] = [t.at(0), t.at(t.length)], c = 2 * 421.88 * Math.sin(t.length / 2 / 421.88); return Math.abs(Math.hypot(p.x - q.x, p.y - q.y) - c); };
  assert.ok(gap() < 1e-6);
  const tail = t.at(t.length);
  t.reverse();
  const head = t.at(0);
  assert.ok(Math.hypot(tail.x - head.x, tail.y - head.y) < 1e-6 && gap() < 1e-6);
  t.advance(1000);
  assert.ok(gap() < 1e-6);
});
test('turnouts: the setting decides, a wrong one is switched or stops the train, ends stop it', () => {
  const { doc, ids } = chain(['piko-a/55200', 'piko-a/55200', 'piko-a/55200', 'piko-a/55220', 'piko-a/55200']), r = chain(['piko-a/55219', 'piko-a/55200', 'piko-a/55200', 'piko-a/55200'], { doc, from: { id: ids[3], end: 'C' } }), d = r.doc;
  const legs = D.partOf(d, D.pieceOf(d, ids[3])).routes, set = new Map([[ids[3], legs.find((q) => q.to === 'C').id]]);
  const t = new Train(d, { id: ids[2], route: 'main', s: 200, cars: 1, settings: set });
  assert.ok(t.advance(400));
  assert.equal(t.path.at(-1).id, r.ids[0]);
  const back = new Train(d, { id: ids[4], route: 'main', s: 20, back: true, cars: 0, settings: set });
  back.stopAtWrong = true;
  back.speed = 100;
  back.step(3);
  assert.equal(back.speed, 0);
  assert.match(back.message, /turnout/);
  back.stopAtWrong = false;
  back.speed = 100;
  back.step(3);
  assert.equal(set.get(ids[3]), legs.find((q) => q.to === 'B').id);
  back.speed = 100;
  for (let i = 0; i < 20 && back.speed; i++) back.step(1);
  assert.match(back.message, /end of the track/);
  back.autoReverse = true;
  back.speed = 100;
  back.step(1); back.step(1);
  assert.equal(back.speed, 100);
});
test('3D: polygons keep their area, scenes contain sane numbers', () => {
  for (const p of [template('L', 0, 0, { w: 900, h: 600, arm: 200 }), template('U', 0, 0, { w: 900, h: 600, arm: 200 }), rectangle(5, 5, 10, 20).reverse()]) {
    assert.ok(near(triangulate(p).reduce((n, t) => n + polygonArea(t), 0), polygonArea(p), 1e-6));
  }
  for (const e of EXAMPLES) {
    const d = flatten(e.make()), s = buildScene(d);
    assert.ok(s.solid.length > 10000 && s.solid.length % 27 === 0 && s.solid.every(Number.isFinite), e.id);
    const hidden = buildScene(D.updatePieces(d, d.pieces.map((p) => p.id), { style: 'hidden' }));
    assert.ok(hidden.glass.length > 1000);
    // Only track that lies inside the ground is hidden there; elsewhere all of it is.
    if (!d.terrain.length) assert.ok(hidden.solid.length < s.solid.length);
  }
  const d = EXAMPLES[0].make(), t = new Train(d, { id: d.pieces[9].id, route: 'main', s: 10 });
  assert.ok(buildTrain(t.bodies(), 9).every(Number.isFinite));
});
