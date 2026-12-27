import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../js/core/geom.js';
import * as P from '../js/core/path.js';
import * as D from '../js/core/doc.js';
import { mirrorFit } from '../js/core/parts.js';
import { lib, part, allLibs, chain, near, readJson, testParts } from './lib/helpers.js';

const rad = Math.PI / 180;
const close = (a, b, tol, msg) => assert.ok(near(a, b, tol), `${msg || ''} ${a} vs ${b}`);

test('M2: every end of every library piece follows the formulas of section 4.3', () => {
  let n = 0;
  for (const meta of readJson('libraries/index.json')) {
    const raw = readJson(`libraries/${meta.file}`), L = lib(meta.id);
    assert.equal(meta.parts, raw.parts.length);
    for (const r of raw.parts) {
      const p = L.byId.get(`${meta.id}/${r.number}`), s = r.side === 'right' ? -1 : 1, th = (r.angle || 0) * rad;
      const arc = (R, sg = s, x = 0, a = 0, t = 0) => [x + a + R * Math.sin(th) + t * Math.cos(th), sg * (R * (1 - Math.cos(th)) + t * Math.sin(th)), sg * r.angle];
      const want = r.tracks || r.input ? null : {
        straight: () => ({ B: [r.length, 0, 0] }), expansion: () => ({ B: [r.length, 0, 0] }), buffer: () => ({ S: [r.length, 0, 0] }),
        curve: () => ({ B: arc(r.radius, 1) }), turnout: () => ({ B: [r.length, 0, 0], C: r.branch ? [r.branch[0], s * r.branch[1], s * r.angle] : arc(r.radius, s, 0, r.lead || 0, r.tail || 0) }),
        wye: () => ({ B: arc(r.radius, 1, 0, r.lead || 0, r.tail || 0), C: arc(r.radius, -1, 0, r.lead || 0, r.tail || 0) }),
        threeway: () => ({ B: [r.length, 0, 0], C: arc(r.radius, 1), D: arc(r.radius, -1) }),
        curvedTurnout: () => ({ B: arc(r.radius, s, r.offset), C: arc(r.radius) }),
        crossing: () => legs(r, s), doubleSlip: () => legs(r, 1),
        doubleStraight: () => ({ B: [r.length, 0, 0], C: [0, r.spacing || raw.spacing, 180], D: [r.length, r.spacing || raw.spacing, 0] }),
        doubleCurve: () => { const k = r.radius - r.innerRadius, [f, l, t] = arc(r.innerRadius, 1); return { B: arc(r.radius, 1), C: [0, k, 180], D: [f, l + k, t] }; },
        flex: () => ({}), turntable: () => { const k = 360 / r.angle; return { T1: [r.length, 0, 0], [`T${k / 2 + 1}`]: [0, 0, 180], [`T${k / 4 + 1}`]: [r.length / 2, r.length / 2, 90] }; },
      }[r.kind]();
      if (!want) continue;
      for (const [e, w] of Object.entries(want)) w.forEach((v, i) => {
        const got = p.ends[e][i];
        assert.ok(near(i === 2 ? G.wrap180(got - v) : got - v, 0, 0.001), `${p.id} ${e}[${i}] ${got} vs ${v}`);
      });
      n++;
    }
  }
  assert.ok(n > 300, String(n));
});
function legs(r, s) {
  const c = r.length / 2, h = (r.length2 || r.length) / 2, th = r.angle * rad;
  return { B: [r.length, 0, 0], C: [c - h * Math.cos(th), -s * h * Math.sin(th), 180 + s * r.angle], D: [c + h * Math.cos(th), s * h * Math.sin(th), s * r.angle] };
}

test('routes end exactly on the ends they name', () => {
  for (const p of [...allLibs().flatMap((l) => l.parts), ...testParts]) for (const r of p.routes) {
    const [f, l, t] = p.ends[r.from], start = G.compose({ x: 0, y: 0, h: 0 }, { f, l, turn: t + 180 });
    const w = P.placeChain(r.segs, start).at(-1), [a, b, c] = p.ends[r.to];
    close(-w.y2, a, 1e-9, p.id); close(-w.x2, b, 1e-9, p.id); close(G.wrap180(w.h2 - c), 0, 1e-9, p.id);
  }
});

test('M2: check rows of track-data.md', () => {
  const pair = (a, b) => {
    const s = chain([a]), right = part(a).side === 'right';
    const r = D.attachPart(s.doc, part(b), right ? 'A' : 'B', { id: s.ids[0], end: 'C' });
    const e = D.endPose(r.doc, r.piece.id, right ? 'B' : 'A'), o = D.endPose(r.doc, s.ids[0], 'A');
    close(G.wrap180(e.h - o.h - 180), 0, 1e-6);
    return [Math.abs(e.x - o.x), Math.abs(e.y - o.y)];
  };
  close(part('piko-a/55212').radius - part('piko-a/55211').radius, 61.88, 0.02);
  close(part('piko-a/55214').radius - part('piko-a/55213').radius, 61.88, 0.02);
  let [x, y] = pair('piko-a/55220', 'piko-a/55219');
  close(x, 470, 0.02); close(y, 61.88, 0.02);
  close(part('piko-a/55200').length + part('piko-a/55201').length, 470, 0.02);
  close(239.07 * Math.cos(15 * rad), 230.93, 0.02);
  close(2 * 907.97 * Math.tan(7.5 * rad), 239.07, 0.02);
  close(part('maerklin-c/24224').angle + part('maerklin-c/24206').angle, 30, 1e-9);
  [x, y] = pair('maerklin-c/24611', 'maerklin-c/24224');
  close(x, 360, 0.1); close(y, 77.5, 0.1);
  [x, y] = pair('maerklin-c/24711', 'maerklin-c/24912');
  close(x + 70.8 * Math.cos(12.1 * rad), 536.2, 0.4); close(y + 70.8 * Math.sin(12.1 * rad), 64.3, 0.1);
  [x, y] = pair('peco-setrack-00/ST-240', 'peco-setrack-00/ST-225');
  close(x, 335, 0.3); close(y, 67, 0.4);
  [x, y] = pair('peco-setrack-n/ST-5', 'peco-setrack-n/ST-3');
  close(x, 174, 0.6); close(y, 35.5, 0.9);
});

test('M3: full circles close exactly and connect by themselves', () => {
  const sets = allLibs().flatMap((L) => L.parts).filter((p) => p.kind === 'curve' && Number.isInteger(360 / p.angle));
  assert.ok(sets.length > 80);
  for (const p of sets) {
    const n = 360 / p.angle, r = chain(Array(n).fill(p));
    assert.equal(r.doc.joints.length, n, p.id);
    assert.equal(D.openEnds(r.doc).length, 0);
    const a = D.endPose(r.doc, r.ids[0], 'A'), b = D.endPose(r.doc, r.ids.at(-1), 'B');
    close(G.dist(a.x, a.y, b.x, b.y), 0, 0.01); close(G.wrap180(a.h + 180 - b.h), 0, 0.001);
  }
});

test('M6: gauge and system decide what can join', () => {
  const d = D.addPiece(D.newDoc(), part('piko-a/55200'), { x: 0, y: 0, h: 270 });
  for (const [id, mixed, want] of [['kato-n/20-000', false, 0], ['kato-n/20-000', true, 0], ['maerklin-c/24188', false, 0], ['maerklin-c/24188', true, 1], ['piko-a/55201', false, 1]]) {
    const r = D.addPiece({ ...d.doc, settings: { ...d.doc.settings, mixedTrack: mixed } }, part(id), { x: 239.07, y: 0, h: 270 });
    assert.equal(D.autoConnect(r.doc, [r.piece.id]).joints.length, want, `${id} ${mixed}`);
  }
});

test('M7: moving and turning a 50-piece group keeps its shape', () => {
  const r = chain(Array.from({ length: 50 }, (_, i) => (i % 3 ? 'piko-a/55200' : i % 2 ? 'piko-a/55219' : ['piko-a/55219', 'B'])));
  const all = D.connected(r.doc, [r.ids[25]]);
  assert.equal(all.size, 50);
  const rel = (d) => r.ids.map((id) => { const a = D.endPose(d, r.ids[0], 'A'), e = D.endPose(d, id, 'B'); return G.toLocal(a, e.x, e.y); });
  const before = rel(r.doc);
  let d = D.movePieces(r.doc, all, G.makeMove(37.3, [10, 20], [512.7, -81.9]));
  rel(d).forEach((p, i) => { close(p[0], before[i][0], 1e-6); close(p[1], before[i][1], 1e-6); });
  d = r.doc;
  for (let i = 0; i < 4; i++) d = D.movePieces(d, all, G.makeMove(90, [333.3, 444.4]));
  for (const id of r.ids) for (const e of ['A', 'B']) {
    const p = D.endPose(r.doc, id, e), q = D.endPose(d, id, e);
    close(G.dist(p.x, p.y, q.x, q.y), 0, 1e-6);
  }
});

test('M8: flipping', () => {
  const r = chain(['piko-a/55200', 'piko-a/55220', 'piko-a/55212', 'piko-a/55224', 'piko-a/55225', 'piko-a/55226']);
  const f = D.flipPieces(r.doc, r.ids, 800, part).doc;
  assert.equal(D.pieceOf(f, r.ids[1]).part, 'piko-a/55221');
  for (const j of f.joints) { const q = D.residual(f, j); close(q.distance, 0, 1e-9); close(q.angle, 0, 1e-9); }
  const world = (d, sx = (x) => x, sh = (h) => h) => r.ids.flatMap((id) => Object.values(D.geomOf(d, D.pieceOf(d, id)).ends)
    .map((e) => `${sx(e.x).toFixed(5)},${e.y.toFixed(5)},${G.norm360(sh(e.h) + 1e-7).toFixed(4)}`)).sort();
  assert.deepEqual(world(f), world(r.doc, (x) => 1600 - x, (h) => -h));
  const b = D.flipPieces(f, r.ids, 800, part).doc;
  assert.deepEqual(world(b), world(r.doc));
  assert.equal(D.pieceOf(b, r.ids[1]).part, 'piko-a/55220');
  // A handed part without its counterpart changes nothing.
  const odd = { ...part('piko-a/55220'), id: 'piko-a/X1', number: 'X1', mirror: undefined };
  const s = chain(['piko-a/55200', odd]);
  assert.deepEqual(D.flipPieces(s.doc, s.ids, 0, part), { problems: ['X1'] });
});

test('every library piece has a mirror image in its library', () => {
  for (const p of allLibs().flatMap((l) => l.parts)) if ((!p.id.startsWith('x-') && !['kato-ho/3-113', 'kato-ho/3-114'].includes(p.id)) || p.mirror) assert.ok(mirrorFit(p, p.mirror ? part(p.mirror) : p), p.id);
});

test('M12: cutting and merging', () => {
  const p230 = { ...part('maerklin-c/24360'), id: 'maerklin-c/230', number: '230', length: 230, ends: { A: [0, 0, 180], B: [230, 0, 0] }, routes: [{ id: 'main', from: 'A', to: 'B', leg: 'through', segs: [{ t: 'line', len: 230 }] }] };
  const q = chain(['maerklin-c/24188', p230, 'maerklin-c/24188']);
  const c = D.cutPiece(q.doc, q.ids[1], 100);
  assert.deepEqual(c.ids.map((id) => D.geomOf(c.doc, D.pieceOf(c.doc, id)).len), [100, 130]);
  assert.equal(c.doc.joints.length, 3);
  assert.equal(D.connected(c.doc, [q.ids[0]]).size, 4);
  const m = D.mergePieces(c.doc, ...c.ids);
  assert.equal(m.doc.joints.length, 2);
  assert.equal(D.pieceOf(m.doc, c.ids[0]).cut, undefined);
  assert.deepEqual(D.endPose(m.doc, q.ids[2], 'A'), D.endPose(q.doc, q.ids[2], 'A'));
  assert.ok(D.cutPiece(q.doc, q.ids[0], 3).error);
  const t = chain(['piko-a/55220']);
  assert.ok(D.cutPiece(t.doc, t.ids[0], 100).error);
  const k = chain(['piko-a/55212']), kc = D.cutPiece(k.doc, k.ids[0], 60);
  close(D.geomOf(kc.doc, D.pieceOf(kc.doc, kc.ids[1])).len, 421.88 * 30 * rad - 60, 1e-9);
});

test('selection: logical run, everything connected and shortest route', () => {
  const c = Array(6).fill('piko-a/55212');
  const r = chain([...c, 'piko-a/55200', 'piko-a/55220', ...c, ['piko-a/55221', 'B'], 'piko-a/55200']);
  assert.equal(D.openEnds(r.doc).length, 2);
  const spur = D.attachPart(r.doc, part('piko-a/55200'), 'A', { id: r.ids[7], end: 'C' });
  assert.deepEqual(new Set(D.logicalRun(spur.doc, r.ids[2])), new Set([...r.ids.slice(0, 7), r.ids[15]]));
  assert.equal(D.connected(spur.doc, [r.ids[0]]).size, 17);
  assert.deepEqual(D.shortestRoute(spur.doc, r.ids[5], r.ids[8]), r.ids.slice(5, 9));
  assert.equal(D.asPath(spur.doc, r.ids.slice(3, 8)).length, 5);
  assert.equal(D.asPath(spur.doc, [r.ids[0], r.ids[5]]), null);
});

test('double track: both routes join, and a run follows the line', () => {
  const s = 'kato-n-double/20-004', c = 'kato-n-double/20-181';
  const r = chain([s, ...Array(4).fill(c), s, ...Array(4).fill(c)]);
  assert.equal(r.doc.joints.length, 20);
  assert.equal(D.openEnds(r.doc).length, 0);
  assert.equal(D.logicalRun(r.doc, r.ids[0]).length, 10);
  assert.equal(D.asPath(r.doc, r.ids.slice(0, 5)) !== null, true);
});
