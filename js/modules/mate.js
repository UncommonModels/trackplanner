// Which module ends may meet. Works on expanded module parts (see convert.js), whose ends are
// interfaces, or "face:lane" for an end that lines up on one track of a double plate.
import { profileOf, citation } from './profile.js';
import { Q7_SINGLE_MEETS_DOUBLE } from './questions.js';

export const faceName = (end) => end.split(':')[0];
export const isTrackEnd = (end) => end.includes(':');
const mains = (f) => f.lanes.filter((l) => l.role === 'main'), extras = (f) => f.lanes.filter((l) => l.role !== 'main');
const shiftOf = (face, end) => (isTrackEnd(end) ? face.lanes.find((l) => l.id === end.split(':')[1])?.offset ?? 0 : 0);
const nameOf = (part) => profileOf(part.standard)?.name || part.standard;
export const TRANSITION = 'Use a transition module between them';

/** Lanes that meet: pairs [laneA, laneB]. An offset o meets -o, measured from the point that is joined. */
export function lanePairs(partA, endA, partB, endB) {
  const fa = partA.faces[faceName(endA)], fb = partB.faces[faceName(endB)], sa = shiftOf(fa, endA), sb = shiftOf(fb, endB), out = [];
  for (const a of fa.lanes) for (const b of fb.lanes) if (Math.abs(a.offset - sa + (b.offset - sb)) <= 0.1) out.push([a, b]);
  return out;
}

/** Where the standard speaks about single-track ends on double-track ones. */
export const singleDouble = (standard) => { const p = profileOf(standard); return citation(p, p.mating.find((r) => r.check === 'singleDouble')); };

const cache = new WeakMap();
/** {ok, reason, warnings, infos} for two module ends. */
export function mate(partA, endA, partB, endB) {
  let m = cache.get(partA);
  if (!m) cache.set(partA, (m = new WeakMap()));
  let n = m.get(partB);
  if (!n) m.set(partB, (n = new Map()));
  const k = `${endA}|${endB}`;
  if (!n.has(k)) n.set(k, judge(partA, endA, partB, endB));
  return n.get(k);
}
function judge(partA, endA, partB, endB) {
  const no = (reason) => ({ ok: false, reason, warnings: [], infos: [] }), warnings = [], infos = [];
  if (partA.kind !== 'module' || partB.kind !== 'module') return no('Loose track does not join a module; open the module to change its track');
  const a = partA.faces[faceName(endA)], b = partB.faces[faceName(endB)], [na, nb] = [nameOf(partA), nameOf(partB)];
  const pair = [partA.standard, partB.standard].sort().join('+'), mixed = partA.standard !== partB.standard;
  if (mixed && pair !== 'free-trak+t-trak') return no(`${na} and ${nb} are different standards and do not join`);
  const [ma, mb] = [mains(a), mains(b)], met = lanePairs(partA, endA, partB, endB).filter(([p, q]) => p.role === 'main' && q.role === 'main');
  if (ma.length !== mb.length) {
    if (mixed || partA.standard !== 'free-trak' || !Q7_SINGLE_MEETS_DOUBLE) return no(`A ${word(ma)}-track end does not meet a ${word(mb)}-track end. ${TRANSITION}`);
    if (!met.length) return no('No track lines up: a single track must meet one of the two tracks of the double plate');
    warnings.push(`${singleDouble(partA.standard)}: a single-track end on a double-track end is allowed but not advised. A transition module is better.`);
  } else {
    if (isTrackEnd(endA) || isTrackEnd(endB)) return no('Double-track ends meet in the middle, not track by track');
    if (met.length !== ma.length) return no(`The tracks do not line up: ${offsets(ma)} mm against ${offsets(mb)} mm from the middle`);
  }
  if (mixed) {
    if (ma.length !== 2) return no(`Only double-track ${na} ends meet ${nb} ends`);
    warnings.push(`${na} with ${nb}: an electrical adapter is needed.`, `${na} with ${nb}: the fascias do not line up.`);
  } else if (a.front && b.front && a.front !== 'either' && b.front !== 'either' && a.front === b.front) return no('The fronts would face opposite sides. Attach the module by another end');
  const classes = [partA.class, partB.class];
  if (!mixed && classes[0] !== classes[1] && classes.includes('industrial')) warnings.push(`${na}: the Industrial proposal asks for an adapter module next to other classes.`);
  const all = lanePairs(partA, endA, partB, endB), left = extras(a).length + extras(b).length - all.reduce((n, [p, q]) => n + (p.role !== 'main') + (q.role !== 'main'), 0);
  if (left > 0) infos.push(`${left === 1 ? 'An extra track ends' : `${left} extra tracks end`} at this joint.`);
  if (Math.abs(a.width - b.width) > 0.5 && !mixed) infos.push('The end plates differ in width, so the edges do not line up.');
  return { ok: true, reason: null, warnings, infos };
}
const word = (l) => (l.length === 1 ? 'single' : l.length === 2 ? 'double' : `${l.length}`);
const offsets = (l) => l.map((q) => Math.round(q.offset * 10) / 10).join(' and ');
