import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/core/doc.js';
import { parsePlan, serialise } from '../js/core/file.js';
import { warningsOf } from '../js/core/checks.js';
import { exportOmrif } from '../js/export/omrif.js';
import { maxGradeOf } from '../js/core/heights.js';
import { EXAMPLES } from './make-examples.mjs';
import { flatten, fromFile, toFile } from '../js/modules/convert.js';
import { checkModule } from '../js/modules/rules.js';
import { results, modulesOf } from '../js/modules/setup.js';
import { readJson, readText, part } from './lib/helpers.js';

for (const e of readJson('examples/index.json')) {
  test(`example ${e.id}`, () => {
    const parsed = parsePlan(readText(`examples/${e.file}`)), opened = fromFile(parsed.doc), whole = opened.doc, doc = flatten(whole);
    assert.deepEqual([...parsed.errors, ...opened.errors], []);
    assert.ok(readText(`examples/${e.image}`).startsWith('<svg'));
    for (const p of doc.pieces) assert.deepEqual(D.partOf(doc, p), JSON.parse(JSON.stringify(part(p.part))), 'uses the library as it is now');
    for (const j of doc.joints) assert.ok(D.residual(doc, j).distance < 0.05, 'closes geometrically');
    const serious = warningsOf(doc).filter((w) => w.level !== 'advice');
    assert.deepEqual(serious.map((w) => w.text), []);
    assert.deepEqual(exportOmrif(doc).errors, []);
    assert.equal(serialise(toFile(fromFile(parsePlan(serialise(toFile(whole))).doc).doc)), serialise(toFile(whole)));
    const made = EXAMPLES.find((x) => x.id === e.id).make();
    assert.equal(made.pieces.length, whole.pieces.length);
  });
}
test('examples: open ends and grades', () => {
  const open = Object.fromEntries(EXAMPLES.map((e) => { const d = e.make(); return [e.id, D.openEnds(d).length]; }));
  assert.deepEqual(open, { 'kato-n-passing-track': 0, 'kato-n-figure-eight': 0, 'atlas-n-55-double-oval': 1, 'bachmann-ez-ho-oval': 1, 'piko-a-double-oval': 1, 'lionel-o36-siding': 0, 'kato-n-valley': 0, 'free-trak-loop': 0, 't-trak-table': 0, 'free-mo-loop': 0, 'free-mon-loop': 0 });
  const d = EXAMPLES[1].make(), g = d.pieces.map((p) => maxGradeOf(d, p));
  assert.ok(Math.max(...g) < 3.05 && Math.min(...g) > 2.3);
});
test('example set-ups: rules met, closed, sizes', () => {
  const size = { 'free-trak-loop': [1741.4, 1431.4], 't-trak-table': [1351, 731], 'free-mo-loop': [5486.4, 3048], 'free-mon-loop': [2844.8, 1625.6] };
  for (const e of EXAMPLES.filter((x) => size[x.id])) {
    const d = e.make(), r = results(d, 'mm');
    // Free-mo allows a radius of 42 in and prefers 48 in.
    for (const p of modulesOf(d)) { const { counts } = checkModule(D.partOf(d, p).plan, 'mm'); assert.equal(counts.error, 0, e.id); assert.ok(counts.warning + counts.advice <= (e.id === 'free-mo-loop' ? 1 : 0), e.id); }
    assert.deepEqual(r.gaps, [], e.id);
    assert.deepEqual(r.issues.filter((i) => i.level !== 'info'), [], e.id);
    assert.ok(r.tracks.every((t) => t.loop), e.id);
    size[e.id].forEach((v, i) => assert.ok(Math.abs(r.size.size[i] - v) < 3, `${e.id} ${r.size.size}`));
  }
});
