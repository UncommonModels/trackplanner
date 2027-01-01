// Heights along turnouts and crossings whose ends lie at different heights.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/core/doc.js';
import { heightsOf, heightAlong, riseBeside, setHeight } from '../js/core/heights.js';
import { nearestOnChain, poseOnChain } from '../js/core/path.js';
import { compose } from '../js/core/geom.js';
import { buildScene } from '../js/view3d/mesh.js';
import { rgb } from '../js/core/terrain-look.js';
import { chain } from './lib/helpers.js';

const made = (id, ends, scale = 'N') => {
  let d = chain([id], { doc: D.newDoc({ scale }) }).doc;
  const p = d.pieces[0].id;
  for (const [e, z] of Object.entries(ends)) d = setHeight(d, p, e, z);
  const H = heightsOf(d), g = D.geomOf(d, d.pieces[0]), part = D.partOf(d, d.pieces[0]);
  return { d, H, g, p, lines: g.routes.map((r) => { const f = heightAlong(H, p, part, g, r), side = riseBeside(H, p, part, g, r), at = (s) => { const q = poseOnChain(r.segs, s); return { ...q, z: f(q, s) }; }; return { r, at, side, beside: (s, l) => { const q = at(s), o = compose(q, { f: 0, l, turn: 0 }); return { ...o, z: q.z + side(q, s, o.x, o.y) }; } }; }) };
};
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} and ${b}`);

const CASES = [['kato-n/20-202', { A: 0, B: 0, C: 4 }], ['kato-n/20-202', { A: 10, B: 14, C: 7 }], ['kato-n/20-320', { A: 20, B: 26, C: 24, D: 20 }], ['kato-n/20-320', { A: 0, B: 0, C: 5, D: 5 }]];
for (const [id, ends] of CASES) {
  test(`${id} ${JSON.stringify(ends)}: ends keep their heights and lie level, routes agree where they share ground`, () => {
    const { lines, H, p } = made(id, ends);
    for (const { r, at } of lines) for (const [e, s] of [[r.from, 0], [r.to, r.len]]) { near(at(s).z, H.z(p, e), 1e-6, `end ${e}`); }
    for (const { r, beside } of lines) for (const s of [0, r.len]) for (const l of [-12, 12]) near(beside(s, l).z, beside(s, 0).z, 1e-6, 'level across');
    // Where two beds overlap, away from the joints, they are the same surface.
    for (const a of lines) for (const b of lines) if (a !== b) for (let i = 20; i <= 80; i += 4) for (const l of [-9, -4.5, 0, 4.5, 9]) {
      const q = a.beside((a.r.len * i) / 100, l), n = nearestOnChain(b.r.segs, q.x, q.y);
      if (n.s < b.r.len * 0.16 || n.s > b.r.len * 0.84 || n.d > 12) continue;
      const c = b.at(n.s);
      near(q.z, c.z + b.side(c, n.s, q.x, q.y), 0.02, `${a.r.id} over ${b.r.id} at ${i}%, ${l} mm aside`);
    }
    for (const a of lines) for (const b of lines) if (a !== b) for (let i = 1; i < 60; i++) {
      const q = a.at((a.r.len * i) / 60), n = nearestOnChain(b.r.segs, q.x, q.y);
      if (n.d < 1) near(q.z, b.at(n.s).z, 0.45, `${a.r.id} and ${b.r.id} at ${i}/60`);
    }
  });
}
test('the straight way through a turnout keeps its even grade', () => {
  const { lines } = made('kato-n/20-202', { A: 0, B: 6, C: 9 }), main = lines.find((l) => l.r.segs.every((s) => s.t === 'line'));
  for (const k of [0.1, 0.35, 0.5, 0.8]) near(main.at(main.r.len * k).z, 6 * k, 1e-6, `at ${k}`);
});
test('a track stays nearly level on the side away from the other one', () => {
  const { lines } = made('kato-n/20-202', { A: 0, B: 0, C: 4 }), main = lines.find((l) => l.r.segs.every((s) => s.t === 'line')), s = main.r.len * 0.75, z = [-4.5, 4.5].map((l) => Math.abs(main.beside(s, l).z)).sort((a, b) => a - b);
  assert.ok(z[0] < 0.35 && z[1] > z[0], z.join());
});
test('plain track and level turnouts are drawn as before', () => {
  for (const [id, ends] of [['kato-n/20-000', { A: 2, B: 8 }], ['kato-n/20-202', { A: 5, B: 5, C: 5 }]]) {
    const { lines, H, p, d } = made(id, ends);
    for (const { r, at } of lines) { near(at(r.len / 3).z, H.z(p, r.from) + (H.z(p, r.to) - H.z(p, r.from)) / 3, 1e-9, id); }
    assert.ok(lines.every((l) => l.side === null));
    assert.ok(buildScene(d).solid.every(Number.isFinite));
  }
});
test('bed and deck of a turnout with diverging grades stay below its sleepers', () => {
  for (const ends of [{ A: 0, B: 0, C: 8 }, { A: 20, B: 26, C: 14 }]) {
    const { lines, d } = made('kato-n/20-202', ends), v = buildScene(d).solid, tris = [], ground = ['#9b9385', '#b8955f'].map((c) => rgb(c).map(Math.fround).join());
    for (let i = 0; i < v.length; i += 27) if (ground.includes([v[i + 6], v[i + 7], v[i + 8]].join())) tris.push([0, 9, 18].map((k) => [v[i + k], v[i + k + 1], v[i + k + 2]]));
    assert.ok(tris.length > 100);
    for (const { r, beside } of lines) for (let i = 10; i <= 50; i++) for (const l of [-6, -3, 0, 3, 6]) {
      const q = beside((r.len * i) / 60, l), limit = q.z - 0.9 * 0.15 * 9;
      for (const [a, b, c] of tris) {
        const k = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        if (Math.abs(k) < 1e-9) continue;
        const u = ((q.x - a[0]) * (c[1] - a[1]) - (q.y - a[1]) * (c[0] - a[0])) / k, w = ((b[0] - a[0]) * (q.y - a[1]) - (b[1] - a[1]) * (q.x - a[0])) / k;
        if (u < 0 || w < 0 || u + w > 1) continue;
        const over = a[2] + u * (b[2] - a[2]) + w * (c[2] - a[2]) - limit;
        assert.ok(over < 0.4, `${r.id} at ${i}/60, ${l}: ${over.toFixed(2)} mm over the sleepers, ends ${JSON.stringify(ends)}`);
      }
    }
  }
});
