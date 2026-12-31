// Reversing loops: found on two-rail track, quiet on ovals, on three-rail track and on toys.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import * as D from '../js/core/doc.js';
import { reversing, isTwoRail } from '../js/core/polarity.js';
import { warningsOf } from '../js/core/checks.js';
import { parsePlan } from '../js/core/file.js';
import { flatten, fromFile } from '../js/modules/convert.js';
import { chain, part, module, setup, readText, root } from './lib/helpers.js';

/** Join two ends by hand: only what is joined counts, not where it lies. */
const tie = (d, a, b, extra) => D.connect(d, a, b, extra);
/** A turnout whose branch and straight way are joined by plain track. */
function loop(turnout, straight, n = 3) {
  const t = chain([turnout]), p = part(turnout), run = chain(Array(n).fill(straight), { doc: t.doc, from: { id: t.ids[0], end: 'B' } });
  assert.ok(p.ends.C);
  return { doc: tie(run.doc, [run.last.id, run.last.end], [t.ids[0], 'C']), t: t.ids[0], run: run.ids };
}
const insulate = (d, joints) => ({ ...d, joints: d.joints.map((j) => (joints.some(([a, b]) => String(a) === String(j.a) && String(b) === String(j.b)) ? { ...j, isolated: true } : j)) });
const found = (d) => { const r = reversing(d); return [r.loops.length, r.sections.length]; };

test('a turnout that runs back into itself is a reversing loop, with a way out that works', () => {
  const { doc, run } = loop('kato-n/20-202', 'kato-n/20-000'), r = reversing(doc);
  assert.deepEqual(found(doc), [1, 0]);
  assert.deepEqual(r.loops[0].ids.toSorted(), run.toSorted());
  assert.equal(r.loops[0].half, false); assert.equal(r.loops[0].joints.length, 2); assert.ok(Math.abs(r.loops[0].len - 744) < 1e-6);
  const w = warningsOf(doc).filter((q) => q.type === 'polarity');
  assert.deepEqual(w.map((q) => [q.level, q.fix.joints.length]), [['warning', 2]]); assert.match(w[0].text, /short out.*both ends.*auto-reverser/);
  const one = insulate(doc, r.loops[0].joints.slice(0, 1)), both = insulate(doc, r.loops[0].joints);
  assert.deepEqual(found(one), [1, 0]); assert.equal(reversing(one).loops[0].half, true);
  assert.deepEqual(found(insulate(one, reversing(one).loops[0].joints)), [0, 1], 'the offered gaps complete the first one');
  assert.deepEqual(found(both), [0, 1]); assert.deepEqual(reversing(both).sections[0].ids.toSorted(), run.toSorted());
  assert.deepEqual(warningsOf(both).filter((q) => q.type === 'polarity').map((q) => q.level), ['advice']);
});
test('an oval, a siding and a double crossover are no reversing loops', () => {
  const oval = chain(Array(8).fill('kato-n/20-110'));
  assert.equal(D.openEnds(oval.doc).length, 0); assert.deepEqual(found(oval.doc), [0, 0]);
  // Crossover between two closed tracks that run side by side: both ways round stay in step.
  const x = chain(['kato-n-double/20-210']), a = chain(['kato-n/20-000', 'kato-n/20-000'], { doc: x.doc, from: { id: x.ids[0], end: 'B' } }), b = chain(['kato-n/20-000'], { doc: tie(a.doc, [a.last.id, a.last.end], [x.ids[0], 'A']), from: { id: x.ids[0], end: 'D' } });
  assert.deepEqual(found(tie(b.doc, [b.last.id, b.last.end], [x.ids[0], 'C'])), [0, 0]);
  // The same tracks joined end to end on one side turn trains round.
  const u = chain(['kato-n/20-000', 'kato-n/20-000'], { doc: x.doc, from: { id: x.ids[0], end: 'B' } });
  assert.deepEqual(found(tie(u.doc, [u.last.id, u.last.end], [x.ids[0], 'D'])), [1, 0]);
});
test('two loops are told one by one, and a loop without plain track gives no false way out', () => {
  const a = loop('kato-n/20-202', 'kato-n/20-000'), b = chain(['kato-n/20-000', 'kato-n/20-202'], { doc: a.doc, from: { id: a.t, end: 'A' } }), c = chain(['kato-n/20-000', 'kato-n/20-000'], { doc: b.doc, from: { id: b.ids[1], end: 'B' } });
  assert.deepEqual(found(tie(c.doc, [c.last.id, c.last.end], [b.ids[1], 'C'])), [2, 0]);
  const t = chain(['kato-n/20-202']), bare = tie(t.doc, [t.ids[0], 'B'], [t.ids[0], 'C']), r = reversing(bare);
  assert.equal(r.loops.length, 1); assert.deepEqual(r.loops[0].joints, []);
  assert.equal(warningsOf(bare).find((q) => q.type === 'polarity').fix, undefined);
});
test('three-rail O, centre studs and wooden track have none; two-rail track of any scale does', () => {
  const of = (lib) => { const ps = [...libParts(lib)], t = ps.find((p) => p.kind === 'turnout'), s = ps.find((p) => p.kind === 'straight'); return loop(t.id, s.id).doc; };
  for (const id of ['lionel-fastrack', 'lionel-o27', 'lionel-o-tubular', 'maerklin-c', 'x-atlas-o3', 'x-maerklin-k', 'x-brio']) assert.deepEqual(found(of(id)), [0, 0], id);
  for (const id of ['piko-a', 'lionel-flyer', 'atlas-n-55', 'peco-setrack-00', 'bachmann-ez-ho']) assert.deepEqual(found(of(id)), [1, 0], id);
  assert.equal(isTwoRail(part('lionel-flyer/' + libParts('lionel-flyer')[0].number)), true);
});
test('no example has a reversing loop', () => {
  for (const f of readdirSync(new URL('examples/', root)).filter((q) => q.endsWith('.trackplan.json'))) {
    const d = flatten(fromFile(parsePlan(readText(`examples/${f}`)).doc).doc);
    assert.deepEqual(found(d), [0, 0], f);
  }
});
test('Free-Trak: both main tracks hang on one bus, so a loop from one to the other turns polarity round', () => {
  const m = module('free-trak', 'balloon', { tracks: 2 }), bare = { ...m, joints: m.joints.map((j) => ({ ...j, isolated: false })) };
  assert.deepEqual(found(flatten(m)), [0, 1]);
  const r = reversing(flatten(bare));
  assert.equal(r.loops.length, 1); assert.equal(r.loops[0].bus, true); assert.equal(r.loops[0].joints.length, 2);
  // T-TRAK wires its two tracks the opposite way, and the same end module is quiet there.
  assert.deepEqual(found(flatten(module('t-trak', 'endcap'))), [0, 0]);
  // In a set-up the bus counts as well.
  assert.deepEqual(found(flatten(setup([[bare, 'A', 'A'], module('free-trak', 'straight'), bare]).doc)), [2, 0]);
  assert.deepEqual(found(flatten(setup([[m, 'A', 'A'], module('free-trak', 'straight'), m]).doc)), [0, 2]);
});
import { lib } from './lib/helpers.js';
function libParts(id) { return lib(id).parts; }
