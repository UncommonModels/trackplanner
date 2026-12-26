import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../js/core/geom.js';
import * as P from '../js/core/path.js';
import * as D from '../js/core/doc.js';
import * as H from '../js/core/heights.js';
import * as F from '../js/core/flex.js';
import { crossings } from '../js/core/checks.js';
import { parsePlan, serialise } from '../js/core/file.js';
import { exportOmrif, buildOmrif, lossesOf } from '../js/export/omrif.js';
import { verifyOmrif, bezierLength } from '../js/export/omrif-check.js';
import { exportSvg } from '../js/export/svg.js';
import { exportDxf } from '../js/export/dxf.js';
import { layoutPages, pageSvg, contentBox, pageIsEmpty, FOOT } from '../js/export/print.js';
import { validate } from './lib/schema.js';
import { part, allLibs, testParts, chain, readJson, near } from './lib/helpers.js';

const close = (a, b, tol, msg = '') => assert.ok(near(a, b, tol), `${msg} ${a} vs ${b}`);
const schema = readJson('docs/omrif-schema.v1.0.json');

/** One of every kind, plus flex in every shape, a helix, styles, sections, labels and heights. */
function everything() {
  let d = D.newDoc({ now: new Date(0) }), y = 100;
  const seen = new Set();
  for (const p of [...allLibs().flatMap((l) => l.parts), ...testParts]) {
    const key = p.kind + (p.side || '');
    if (seen.has(key)) continue;
    seen.add(key);
    const r = D.addPiece(d, p, { x: 300, y: (y += 700), h: 270 + seen.size * 7 });
    d = r.doc;
    // Continue every usable end with a straight or flex of the same system.
    const next = [...allLibs().flatMap((l) => l.parts), ...testParts].find((q) => q.kind === 'straight' && q.family === p.family) || p;
    if (p.kind !== 'turntable') for (const e of D.usableEnds(d, r.piece)) if (!D.links(d).has(D.endKey(r.piece.id, e))) d = D.attachPart(d, next, 'A', { id: r.piece.id, end: e }).doc;
  }
  const flex = part('piko-a/55209');
  const shapes = [
    [P.bezierTo({ f: 400, l: 120, turn: 50 }, 150, 160)],
    F.easementShape({ radius: 600, length: 360, side: 'left', kind: 'both', angle: 90 }).segs,
    F.easementShape({ radius: 500, length: 200, side: 'right', kind: 'in' }).segs,
    [{ t: 'line', len: 100 }, { t: 'arc', r: 400, a: -80 }, { t: 'line', len: 50 }],
  ];
  let last = null;
  for (const segs of shapes) {
    const r = last ? D.attachPart(d, flex, 'A', { id: last, end: 'B' }, { shape: { segs } }) : D.addPiece(d, flex, { x: 3000, y: 500, h: 200 }, { shape: { segs } });
    d = r.doc;
    last = r.piece.id;
  }
  const hx = D.addPiece(d, flex, { x: 5000, y: 3000, h: 10 }, { shape: F.helixShape({ radius: 500, turns: 2.25, side: 'right' }), helix: { turns: 2.25 } });
  d = H.setHeight(hx.doc, hx.piece.id, 'A', 0);
  d = H.setHeight(d, hx.piece.id, 'B', 180);
  d = H.setHeight(d, last, 'B', 33.3);
  d = { ...d, sections: [{ id: 'S1', name: 'Main', color: '#cc8800' }, { id: 'S2', name: '', color: '#0088cc' }] };
  d = D.updatePieces(d, d.pieces.slice(0, 5).map((p) => p.id), (p) => ({ sections: Object.fromEntries(D.partOf(d, p).routes.map((r) => [r.id, 'S1'])) }));
  d = D.updatePieces(d, [d.pieces[2].id], { style: 'bridge', label: 'W "1" & é' });
  d = D.updatePieces(d, [d.pieces[3].id], { style: 'hidden' });
  return d;
}
const doc = everything(), helixExtra = 4, clones = doc.pieces.filter((p) => D.partOf(doc, p).separate).length;

test('O1: no schema errors for a plan with every kind of piece', () => {
  const { data, errors, text } = exportOmrif(doc);
  assert.deepEqual(errors, []);
  assert.deepEqual(validate(schema, data), []);
  assert.deepEqual(JSON.parse(text), data);
  assert.ok(!text.startsWith('\uFEFF'));
  const types = new Set(data.layout.parts.map((p) => p.attributes.type));
  for (const t of ['straight', 'curve', 'flex', 'turnout-left', 'turnout-right', 'turnout', 'threeway', 'crossing', 'slipswitch', 'crossover', 'buffer', 'turntable']) assert.ok(types.has(t), t);
  assert.ok(!types.has('unknown'));
});
test('the published example passes the same schema check', () => {
  const e = readJson('docs/omrif-example.omrif');
  assert.deepEqual(validate(schema, e), []);
  assert.deepEqual(verifyOmrif(e), []);
});
test('the checker notices damage', () => {
  const break_ = (f) => { const o = structuredClone(buildOmrif(doc)); f(o.layout); return verifyOmrif(o).map((e) => e.check); };
  assert.ok(break_((l) => { l.connections[0][1] = 99999; }).includes('O2'));
  assert.ok(break_((l) => { l.parts.flatMap((p) => p.routes).flatMap((r) => r.route).find((e) => e.type === 'arc').radius += 1; }).includes('O7'));
  assert.ok(break_((l) => { l.parts[0].routes[0].length += 1; }).includes('O9'));
  // An end that a route starts at: the idle ends of a turntable have nothing to compare with.
  assert.ok(break_((l) => { const from = l.parts.find((p) => p.attributes.type !== 'turntable')['endpoint-ids'][0], e = l.endpoints.find((q) => q.id === from); e.direction = (e.direction + 90) % 360; }).some((c) => c === 'O4' || c === 'O8'));
});

test('O2 to O9: references and geometry', () => {
  const { layout } = buildOmrif(doc), E = new Map(layout.endpoints.map((e) => [e.id, e]));
  for (const [a, b] of layout.connections) {
    assert.deepEqual(E.get(a).coord, E.get(b).coord);
    close(G.wrap180(E.get(a).direction + 180 - E.get(b).direction), 0, 0.002);
  }
  // O5: every real end of every piece is found at its exact place.
  const byGuid = new Map(layout.parts.map((p) => [p.attributes.guid, p])), z = H.heightsOf(doc);
  let min = [0, 0];
  for (const p of doc.pieces) { const b = D.geomOf(doc, p).box; min = [Math.min(min[0], b.x1), Math.min(min[1], b.y1)]; }
  const off = min.map((v) => (v < 0 ? -Math.floor(v) : 0));
  let n = 0;
  for (const p of doc.pieces) {
    if (p.helix || D.partOf(doc, p).separate) continue;
    const ends = Object.entries(D.geomOf(doc, p).ends), o = byGuid.get(p.id);
    assert.equal(o['endpoint-ids'].length, ends.length);
    ends.forEach(([k, e], i) => {
      const q = E.get(o['endpoint-ids'][i]);
      close(q.coord[0] - off[0], e.x, 0.001); close(q.coord[1] - off[1], e.y, 0.001); close(q.coord[2], z.z(p.id, k), 0.001);
      close(G.wrap180(q.direction - e.h), 0, 0.001);
      n++;
    });
    o.routes.forEach((r, i) => close(r.length, D.geomOf(doc, p).routes[i].len, 0.01));
  }
  assert.ok(n > 80);
  for (const p of layout.parts) for (const r of p.routes) for (const s of r.route) if (s.type === 'arc') assert.ok(s.angle > 0 && s.angle <= 360);
});

test('O10: connections and parts match joints and pieces', () => {
  const { layout } = buildOmrif(doc);
  // A 2.25-turn helix is five half turns at most, with four joints inside; double track is two parts.
  assert.equal(layout.connections.length, doc.joints.length + helixExtra);
  assert.equal(layout.parts.length, doc.pieces.length + helixExtra + clones);
});
test('O11: exports are repeatable, also after save and open', () => {
  const a = exportOmrif(doc).text;
  assert.equal(exportOmrif(doc).text, a);
  assert.equal(exportOmrif(parsePlan(serialise(doc)).doc).text, a);
  const shuffled = { ...doc, pieces: [...doc.pieces].reverse(), joints: [...doc.joints].reverse().map((j) => ({ ...j, a: j.b, b: j.a })) };
  assert.equal(exportOmrif(shuffled).text, a);
});
test('O12: stretches', () => {
  const c = chain(Array(12).fill('piko-a/55212')).doc, s = buildOmrif(c).layout.stretches;
  assert.equal(s.length, 1);
  assert.equal(s[0].length, 24);
  const oval = chain([...Array(6).fill('piko-a/55212'), 'piko-a/55220', ...Array(6).fill('piko-a/55212'), 'piko-a/55200']).doc;
  const t = buildOmrif(oval).layout.stretches;
  assert.deepEqual(t.map((x) => x.length), [26]);
});
test('switchpoints as docs/omrif.md section 4 asks', () => {
  const legs = (id) => {
    const p = typeof id === 'string' ? part(id) : id, r = D.addPiece(D.newDoc(), p, { x: 500, y: 500, h: 270 });
    const o = buildOmrif(r.doc).layout.parts[0], names = Object.keys(p.ends);
    return { legs: (o.switchpoints || []).map((s) => names[s.from] + names[s.to] + s.leg).sort(), cross: (o.crossingpoints || []).length };
  };
  assert.deepEqual(legs('piko-a/55220').legs, ['ABN', 'ACL']);
  assert.deepEqual(legs('piko-a/55221').legs, ['ABN', 'ACR']);
  assert.deepEqual(legs('piko-a/55226').legs, ['ABL', 'ACR']);
  assert.deepEqual(legs('piko-a/55223').legs, ['ABN', 'ACR']);
  assert.deepEqual(legs('piko-a/55225').legs, ['ABN', 'ACL', 'ADR']);
  assert.deepEqual(legs('piko-a/55240'), { legs: [], cross: 1 });
  assert.deepEqual(legs('piko-a/55224'), { legs: ['ABN', 'ADL', 'BAN', 'BCL', 'CBR', 'CDN', 'DAR', 'DCN'], cross: 1 });
  assert.deepEqual(legs(testParts[0]), { legs: ['ABN', 'ADL', 'DAR', 'DCN'], cross: 1 });
  assert.deepEqual(legs('kato-n-double/20-210'), { legs: ['ABN', 'ADL', 'BAN', 'BCR', 'CBR', 'CDN', 'DAL', 'DCN'], cross: 1 });
  assert.deepEqual(legs('kato-n-double/20-230'), { legs: ['ABN', 'ADL', 'DAL', 'DCN'], cross: 0 });
  assert.equal(legs('kato-unitram/40-301').cross, 4);
});
test('O13: the worked example rebuilt', () => {
  const want = readJson('docs/omrif-example.omrif').layout;
  let r = chain(['piko-a/55201', 'piko-a/55220'], { doc: D.newDoc({ workArea: [1200, 600] }), at: { x: 100, y: 300, h: 270 } });
  const c = D.attachPart(r.doc, part('piko-a/55219'), 'B', { id: r.ids[1], end: 'C' });
  let d = H.setHeight(c.doc, r.ids[1], 'C', 0);
  d = H.setHeight(d, c.piece.id, 'A', 4.754);
  const got = buildOmrif(d).layout, key = (e) => [...e.coord, e.direction];
  const sorted = (l) => l.endpoints.map(key).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[3] - b[3]);
  sorted(got).forEach((e, i) => e.forEach((v, k) => close(v, sorted(want)[i][k], 0.001)));
  assert.equal(got.connections.length, want.connections.length);
  assert.deepEqual(got.attributes, want.attributes);
});
test('O14: 1000 pieces export in under a second', () => {
  let d = D.newDoc();
  for (let k = 0; k < 20; k++) d = chain(Array(50).fill('piko-a/55200'), { doc: d, at: { x: 0, y: 100 * k, h: 270 } }).doc;
  assert.equal(d.pieces.length, 1000);
  const t = performance.now(), { errors } = exportOmrif(d);
  const ms = performance.now() - t;
  assert.deepEqual(errors, []);
  assert.ok(ms < 1000, `${ms} ms`);
});
test('clearance points, sections, negative coordinates and labels', () => {
  const a = D.addPiece(D.newDoc(), part('piko-a/55200'), { x: -100, y: 100, h: 270 });
  const b = D.addPiece(a.doc, part('piko-a/55200'), { x: 20, y: 200, h: 0 });
  let d = H.setPiecesHeight(b.doc, [b.piece.id], 70);
  d = { ...d, sections: [{ id: 'x', name: 'Yard', color: '#112233' }] };
  d = D.updatePieces(d, [a.piece.id], { sections: { main: 'x' } });
  const l = buildOmrif(d).layout;
  assert.equal(l.vclearancepoints.length, 1);
  assert.equal(l.vclearancepoints[0].clearance, 70);
  assert.deepEqual(l.vclearancepoints[0].pos, [120, 140]);
  assert.ok(l.endpoints.every((e) => e.coord[0] >= 0 && e.coord[1] >= 0));
  assert.deepEqual(l.sections, [{ id: 0, name: 'Yard', length: 239.07 }]);
  assert.equal(crossings(d).length, 1);
  assert.ok(l.parts.every((p) => p.attributes.label === undefined));
  assert.ok(buildOmrif(d, { partNumbers: true }).layout.parts.every((p) => p.attributes.label === '55200'));
  assert.ok(lossesOf(d).includes('part numbers and manufacturers'));
});
test('a clothoid is written as Béziers within 0.05 mm', () => {
  const seg = { t: 'clo', len: 400, k0: 0, k1: 1 / 300 };
  const r = D.addPiece(D.newDoc(), part('piko-a/55209'), { x: 500, y: 500, h: 270 }, { shape: { segs: [seg] } });
  const l = buildOmrif(r.doc).layout, route = l.parts[0].routes[0].route;
  assert.ok(route.every((s) => s.type === 'bezier'));
  const chainW = D.geomOf(r.doc, r.piece).routes[0].segs;
  for (const s of route) for (let i = 0; i <= 20; i++) {
    const q = P.bezPoint([s.cp1, s.cp2, s.cp3, s.cp4], i / 20);
    assert.ok(P.nearestOnChain(chainW, q[0], q[1]).d < 0.05);
  }
  close(route.reduce((n, s) => n + bezierLength([s.cp1, s.cp2, s.cp3, s.cp4]), 0), 400, 0.05);
});

test('M20: SVG', () => {
  const r = chain(['piko-a/55200'], { at: { x: 100, y: 100, h: 270 } });
  let d = D.addObject(r.doc, 'texts', { at: [10, 10], text: 'a < b & "c"', size: 10, color: '#000000' }).doc;
  const s = exportSvg(d, { scale: 0.1 }), m = s.match(/class="centre" d="M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)"/);
  close(m[3] - m[1], 239.07, 0.01);
  assert.match(s, /width="240mm" height="120mm" viewBox="0 0 2400 1200"/);
  wellFormed(s);
});
function wellFormed(xml) {
  const stack = [], re = /<(\/?)([A-Za-z:]+)((?:\s+[\w:-]+="[^"<]*")*)\s*(\/?)>|<\?[^>]*\?>|([^<]+)/gy;
  let at = 0;
  for (let m; (m = re.exec(xml)); at = re.lastIndex) {
    if (m[5]) { assert.ok(!/&(?!amp;|lt;|gt;|quot;|#39;)/.test(m[5]), m[5]); continue; }
    if (!m[2]) continue;
    if (m[1]) assert.equal(stack.pop(), m[2]); else if (!m[4]) stack.push(m[2]);
  }
  assert.equal(at, xml.length, xml.slice(at, at + 80));
  assert.deepEqual(stack, []);
}

test('M19: a 1000 mm straight over A4 pages at full size', () => {
  const p = { ...part('piko-a/55209') };
  const d = D.addPiece(D.newDoc(), p, { x: 0, y: 0, h: 270 }, { shape: { segs: [{ t: 'line', len: 1000 }] } }).doc;
  const box = { x1: 0, y1: -20, x2: 1000, y2: 20 }, L = layoutPages(box, { overlap: 10, margin: 10 });
  assert.equal(L.cols, Math.ceil((1000 - 10) / (190 - 10)));
  assert.equal(L.rows, 1);
  let covered = 0, last = 0;
  for (const g of L.pages) {
    const s = pageSvg(d, L, g, { title: 'T', date: '2026-12-25' });
    wellFormed(s);
    assert.match(s, /width="210mm" height="297mm" viewBox="0 0 210 297"/);
    const [, x, , w] = s.match(/class="plan" x="[\d.]+" y="[\d.]+" width="190" height="([\d.]+)" viewBox="([-\d.]+) ([-\d.]+) ([\d.]+)/).slice(1).map(Number);
    const x0 = Number(s.match(/class="plan"[^>]*viewBox="([-\d.]+)/)[1]);
    assert.equal(w, 190);
    assert.ok(Number.isFinite(x));
    const c = s.match(/class="centre" d="M([-\d.]+) [-\d.]+L([-\d.]+)/).slice(1).map(Number);
    const from = Math.max(last, c[0], x0), to = Math.min(c[1], x0 + w);
    covered += to - from;
    last = to;
    const bar = s.match(/class="calibration" d="M([\d.]+) [\d.]+H([\d.]+)"/).slice(1).map(Number);
    close(bar[1] - bar[0], 100, 1e-9);
  }
  close(covered, 1000, 0.01);
});
test('page layout rules', () => {
  const box = { x1: 0, y1: 0, x2: 1500, y2: 900 }, L = layoutPages(box, { paper: 'A3', landscape: true, margin: 8, overlap: 12, scale: 0.5 });
  const w = 420 - 16, h = 297 - 16 - FOOT;
  assert.equal(L.cols, Math.ceil((750 - 12) / (w - 12))); assert.equal(L.rows, Math.ceil((450 - 12) / (h - 12)));
  assert.equal(L.pages.at(-1).code, `${'ABCDEFG'[L.rows - 1]}${L.cols}`);
  assert.equal(layoutPages(box, { scale: 'fit' }).pages.length, 1);
  assert.ok(layoutPages(box, { margin: 100 }).error);
  const d = chain(['piko-a/55200'], { at: { x: 0, y: 10, h: 270 } }).doc;
  assert.equal(L.pages.filter((p) => !pageIsEmpty(d, p)).length, 1);
  assert.ok(contentBox(d).x2 > 239);
});

test('DXF', () => {
  const r = chain(['piko-a/55212', 'piko-a/55200']), d = D.addObject(r.doc, 'texts', { at: [0, 0], text: 'Köln', size: 10, color: '#000000' }).doc;
  const t = exportDxf(d).split('\r\n');
  assert.equal(t.at(-2), 'EOF');
  const pairs = [];
  for (let i = 0; i < t.length - 1; i += 2) { assert.match(t[i], /^\d+$/); pairs.push([+t[i], t[i + 1]]); }
  const n = (k) => pairs.filter(([c, v]) => c === 0 && v === k).length;
  assert.equal(n('ARC'), 3); assert.equal(n('LINE'), 3); assert.equal(n('TEXT'), 1); assert.equal(n('SECTION'), n('ENDSEC'));
  const i = pairs.findIndex(([c, v]) => c === 0 && v === 'ARC'), g = (c) => Number(pairs.slice(i + 1).find(([k]) => k === c)[1]);
  // Start and end angle, counterclockwise with y up, must give the ends of the curve.
  const e = D.geomOf(d, d.pieces[0]).ends, at = (a) => [g(10) + g(40) * Math.cos((a * Math.PI) / 180), -(g(20) + g(40) * Math.sin((a * Math.PI) / 180))];
  const [s, f] = [at(g(50)), at(g(51))];
  close(s[0], e.A.x, 1e-4); close(s[1], e.A.y, 1e-4); close(f[0], e.B.x, 1e-4); close(f[1], e.B.y, 1e-4);
  close(((g(51) - g(50)) + 360) % 360, 30, 1e-4);
});
