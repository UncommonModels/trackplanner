import { readFileSync } from 'node:fs';
import { expandLibrary, expandPart } from '../../js/core/parts.js';
import * as D from '../../js/core/doc.js';

export const root = new URL('../../', import.meta.url);
export const readText = (p) => readFileSync(new URL(p, root), 'utf8');
export const readJson = (p) => JSON.parse(readText(p).replace(/^\uFEFF/, ''));
const libs = new Map();
export function lib(id) {
  if (!libs.has(id)) libs.set(id, expandLibrary(readJson(`libraries/${readJson('libraries/index.json').find((l) => l.id === id).file}`)));
  return libs.get(id);
}
export const part = (id) => lib(id.slice(0, id.indexOf('/'))).byId.get(id) || assertPart(id);
const assertPart = (id) => { throw new Error(`No part ${id}`); };
export const allLibs = () => readJson('libraries/index.json').map((l) => lib(l.id));
export const near = (a, b, tol) => Math.abs(a - b) <= tol;

/** Chain parts end to end from a start pose. Items: 'lib/number', a part, or [either, entered end]. */
export function chain(items, { doc = D.newDoc(), at = { x: 1000, y: 300, h: 270 }, from = null } = {}) {
  let d = doc, last = from;
  const ids = [];
  for (const it of items) {
    const [id, end = 'A', exit] = Array.isArray(it) ? it : [it], p = typeof id === 'string' ? part(id) : id;
    const r = last ? D.attachPart(d, p, end, last) : D.addPiece(d, p, D.poseAtEnd(p, end, at));
    d = r.doc;
    ids.push(r.piece.id);
    last = { id: r.piece.id, end: exit || D.mainExit(p, end) };
  }
  return { doc: d, ids, last };
}
/** Where a chain of parts ends, seen from its start: {f, l, turn}. */
export function reach(items) {
  const r = chain(items), s = { x: 1000, y: 300, h: 270 }, e = D.endPose(r.doc, r.last.id, r.last.end);
  return { f: e.x - s.x, l: s.y - e.y, turn: ((e.h - 270 + 540) % 360) - 180, ...r };
}
export function random(seed) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
/** Parts for kinds that no library offers yet, so that the code behind them is still tested. */
export const TEST_LIB = { id: 'test', name: 'Test', scale: 'H0', gauge: 16.5, family: 'piko-a' };
export const testParts = [
  { number: 'SS', kind: 'singleSlip', length: 200, radius: 600, angle: 15 },
  { number: 'TL', kind: 'turnout', side: 'left', length: 230, radius: 600, angle: 12, lead: 20, tail: 30 },
].map((r) => expandPart(r, TEST_LIB));

// ---- modules ----
import { register, profileOf } from '../../js/modules/profile.js';
import { createModule } from '../../js/modules/create.js';
import { modulePart } from '../../js/modules/convert.js';
for (const p of readJson('modules/index.json')) register(readJson(`modules/${p.file}`));
export const module = (standard, type, params, { cls, ...options } = {}) => {
  const r = createModule(profileOf(standard, cls), type, params, part, options);
  if (r.error) throw new Error(JSON.stringify(r.error));
  return r.doc;
};
/** Place modules one after another; items: plan, or [plan, entered end, exit end]. */
export function setup(items, { standard = 'free-trak', scale = 'N', tolerance = 1 } = {}) {
  let d = D.newDoc({ scale }), last = null;
  d.setup = { version: 1, standard, walkway: 914.4 };
  d.settings.fitTolerance = { distance: tolerance, angle: 1 };
  const ids = [];
  for (const it of items) {
    const [plan, end = 'A', exit] = Array.isArray(it) ? it : [it], p = modulePart(plan);
    const r = last ? D.attachPart(d, p, end, last) : D.addPiece(d, p, D.poseAtEnd(p, end, { x: 0, y: 0, h: 270 }));
    d = r.doc;
    ids.push(r.piece.id);
    last = { id: r.piece.id, end: exit || D.mainExit(p, end) };
  }
  return { doc: d, ids, last };
}
