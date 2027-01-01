// Electrical blocks: IDs, areas between insulated joints, labels, borders and exports.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../js/core/doc.js';
import * as B from '../js/core/blocks.js';
import { warningsOf } from '../js/core/checks.js';
import { parsePlan, serialise } from '../js/core/file.js';
import { buildOmrif } from '../js/export/omrif.js';
import { exportSvg } from '../js/export/svg.js';
import { flatten, fromFile, toFile } from '../js/modules/convert.js';
import { chain, module, setup, part } from './lib/helpers.js';

const gap = (d, ...at) => ({ ...d, joints: d.joints.map((j, i) => (at.includes(i) ? { ...j, isolated: true } : j)) });
const row = (n) => chain(Array(n).fill('kato-n/20-000'), { doc: D.newDoc({ scale: 'N' }) }).doc;

test('block IDs count on and skip those in use', () => {
  for (const [a, b] of [['B1', 'B2'], ['B9', 'B10'], ['IB009', 'IB010'], ['Yard', 'Yard2'], ['7', '8'], ['99999999999999999999', '100000000000000000000']]) assert.equal(B.after(a), b);
  const d = { ...row(1), sections: [{ id: 'a', block: 'B1', name: '', color: '#112233' }, { id: 'b', block: 'b3', name: '', color: '#112233' }] };
  assert.deepEqual(B.freeIds(d, 3), ['b4', 'b5', 'b6']); assert.deepEqual(B.freeIds(d, 3, 'B1'), ['B2', 'B4', 'B5']); assert.deepEqual(B.freeIds(row(1)), ['B1']);
  assert.equal(B.blockWith(d, ' B3 ').id, 'b'); assert.equal(B.blockWith(d, 'B3', 'b'), null);
});
test('blocks from insulated joints: every stretch once, from left to right, existing ones stay', () => {
  const d = gap(row(6), 1, 3), r = B.blocksFromGaps(d), at = (q) => q.pieces.map((p) => q.sections.find((s) => s.id === p.sections?.main)?.block);
  assert.deepEqual(at(r.doc), ['B1', 'B1', 'B2', 'B2', 'B3', 'B3']);
  assert.deepEqual(B.blocksFromGaps(r.doc).made, []);
  const one = { ...d, sections: [{ id: 'x', block: 'M5', name: '', color: '#cc8800' }] }, mid = B.assignRoutes(one, 'x', B.areasOf(one)[1].routes);
  assert.deepEqual(at(B.blocksFromGaps(mid).doc), ['M6', 'M6', 'M5', 'M5', 'M7', 'M7']);
});
test('a crossing carries two blocks, a turnout one', () => {
  const x = chain(['kato-n/20-320'], { doc: D.newDoc({ scale: 'N' }) }).doc, t = chain(['kato-n/20-202'], { doc: D.newDoc({ scale: 'N' }) }).doc;
  assert.equal(B.areasOf(x).length, 2); assert.equal(B.areasOf(t).length, 1);
  assert.equal(new Set(Object.values(B.blocksFromGaps(x).doc.pieces[0].sections)).size, 2);
});
test('blocks that meet without an insulated joint give advice and a way out', () => {
  const d = B.blocksFromGaps(gap(row(4), 1)).doc, open = { ...d, joints: d.joints.map((j) => ({ ...j, isolated: false })) }, say = (q) => warningsOf(q).filter((w) => w.type === 'block');
  assert.equal(say(d).length, 0);
  assert.deepEqual(say(open).map((w) => [w.level, w.fix.joints.length]), [['advice', 1]]); assert.match(say(open)[0].text, /B1 and B2/);
  // Sections of older plans have no ID and stay quiet.
  assert.equal(say({ ...open, sections: open.sections.map(({ block, ...s }) => ({ ...s, name: block })) }).length, 0);
});
test('IDs go through files, OMRIF and SVG; older plans show the name', () => {
  const d = B.blocksFromGaps(gap(row(4), 1)).doc, named = { ...d, sections: d.sections.map((s, i) => (i ? s : { ...s, name: 'Main' })) };
  assert.deepEqual(parsePlan(serialise(named)).doc.sections, named.sections);
  const bad = JSON.parse(serialise(named)); bad.sections[0].block = 5; assert.ok(parsePlan(JSON.stringify(bad)).errors.length);
  assert.deepEqual(buildOmrif(named).layout.sections.map((s) => s.name), ['B1 Main', 'B2']);
  assert.equal(exportSvg(named, { labels: true }).match(/class="block"/g).length, 2); assert.ok(!exportSvg(named).includes('class="block"'));
  assert.equal(B.blockLabel({ name: 'Old' }), 'Old');
  assert.deepEqual(B.labelSpots(named).map((q) => q.s.block), ['B1', 'B2']);
  assert.equal(B.inkOn('#ffffff'), '#1c2733'); assert.equal(B.inkOn('#000000'), '#ffffff');
});
test('modules keep their blocks in a set-up, by name of the module where asked', () => {
  const m = module('free-trak', 'balloon', { tracks: 1 }), r = B.blocksFromGaps(m, '', flatten(m)), doc = r.doc;
  assert.equal(r.made.length, 2, 'the loop and the lead');
  assert.deepEqual(fromFile(parsePlan(serialise(toFile(doc))).doc).doc.sections, doc.sections);
  const s = setup([[doc, 'A', 'A'], doc]).doc, flat = flatten(s);
  assert.deepEqual(flat.sections.map((q) => q.block), ['B1', 'B2', 'B1', 'B2']); assert.equal(new Set(flat.sections.map((q) => q.id)).size, 4);
  assert.equal(B.openBorders(flat).length, 0); assert.match(buildOmrif(flatten(s, { prefix: true })).layout.sections[0].name, /: B1$/);
  assert.ok(part('kato-n/20-000'));
});
