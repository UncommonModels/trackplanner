import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/core/doc.js';
import { parsePlan, serialise } from '../js/core/file.js';
import { warningsOf } from '../js/core/checks.js';
import { exportOmrif } from '../js/export/omrif.js';
import { maxGradeOf } from '../js/core/heights.js';
import { EXAMPLES } from './make-examples.mjs';
import { readJson, readText, part } from './lib/helpers.js';

for (const e of readJson('examples/index.json')) {
  test(`example ${e.id}`, () => {
    const { doc, errors } = parsePlan(readText(`examples/${e.file}`));
    assert.deepEqual(errors, []);
    assert.ok(readText(`examples/${e.image}`).startsWith('<svg'));
    for (const p of doc.pieces) assert.deepEqual(D.partOf(doc, p), JSON.parse(JSON.stringify(part(p.part))), 'uses the library as it is now');
    for (const j of doc.joints) assert.ok(D.residual(doc, j).distance < 0.05, 'closes geometrically');
    const serious = warningsOf(doc).filter((w) => w.level !== 'advice');
    assert.deepEqual(serious.map((w) => w.text), []);
    assert.deepEqual(exportOmrif(doc).errors, []);
    assert.equal(serialise(parsePlan(serialise(doc)).doc), serialise(doc));
    const made = EXAMPLES.find((x) => x.id === e.id).make();
    assert.equal(made.pieces.length, doc.pieces.length);
  });
}
test('examples: open ends and grades', () => {
  const open = Object.fromEntries(EXAMPLES.map((e) => { const d = e.make(); return [e.id, D.openEnds(d).length]; }));
  assert.deepEqual(open, { 'kato-n-passing-track': 0, 'kato-n-figure-eight': 0, 'piko-a-double-oval': 1 });
  const d = EXAMPLES[1].make(), g = d.pieces.map((p) => maxGradeOf(d, p));
  assert.ok(Math.max(...g) < 3.05 && Math.min(...g) > 2.3);
});
