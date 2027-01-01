// Reading and writing plan files. Anything read is untrusted: every field that the
// program relies on is checked, and text is only ever shown as text.
import { GROUNDS, PROFILES } from './terrain.js';
import { isInput } from './turnouts.js';
import { FORMAT, FORMAT_VERSION, COLLECTIONS, STYLES, defaultSettings, SCALES } from './doc.js';

export const EXTENSION = '.trackplan.json';
const COLOR = /^#[0-9a-fA-F]{6}$/;
const IMAGE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;
const num = (v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e7;
const pos = (v) => num(v) && v > 0;
const str = (v) => typeof v === 'string';
const pt = (v) => Array.isArray(v) && v.length >= 2 && num(v[0]) && num(v[1]);
const obj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export function serialise(doc) {
  const row = (v) => JSON.stringify(v);
  const parts = Object.entries(doc).map(([k, v]) => {
    if (Array.isArray(v)) return `  ${row(k)}: [${v.length ? `\n${v.map((x) => `    ${row(x)}`).join(',\n')}\n  ` : ''}]`;
    if (k === 'partDefs') {
      const e = Object.entries(v);
      return `  ${row(k)}: {${e.length ? `\n${e.map(([a, b]) => `    ${row(a)}: ${row(b)}`).join(',\n')}\n  ` : ''}}`;
    }
    return `  ${row(k)}: ${row(v)}`;
  });
  return `{\n${parts.join(',\n')}\n}\n`;
}

function checkSeg(g) {
  if (!obj(g)) return false;
  if (g.t === 'line') return num(g.len) && g.len > 0;
  if (g.t === 'arc') return pos(g.r) && num(g.a) && g.a !== 0 && Math.abs(g.a) <= 360;
  if (g.t === 'clo') return pos(g.len) && num(g.k0) && num(g.k1);
  return g.t === 'bez' && Array.isArray(g.p) && g.p.length === 3 && g.p.every(pt) && g.p[0][1] === 0;
}
const checkSegs = (s) => Array.isArray(s) && s.length > 0 && s.length < 500 && s.every(checkSeg);
function checkPart(p) {
  return obj(p) && str(p.id) && str(p.number) && str(p.name) && str(p.kind) && str(p.family) && str(p.system) && pos(p.gauge) && num(p.length)
    && obj(p.ends) && Object.values(p.ends).every((e) => Array.isArray(e) && e.length === 3 && e.every(num))
    && Array.isArray(p.routes) && p.routes.length > 0
    && p.routes.every((r) => obj(r) && str(r.id) && Object.hasOwn(p.ends, r.from) && Object.hasOwn(p.ends, r.to) && checkSegs(r.segs))
    && (p.kind !== 'flex' || pos(p.stockLength)) && (p.dead === undefined || Array.isArray(p.dead))
    && (p.roadbedWidth === undefined || pos(p.roadbedWidth)) && (p.nominal === undefined || str(p.nominal))
    && (p.checkRadius === undefined || p.checkRadius === null || pos(p.checkRadius)) && (p.code === undefined || pos(p.code)) && (p.uncertain === undefined || pos(p.uncertain)) && ['origin', 'maker', 'note', 'sure'].every((k) => p[k] === undefined || str(p[k])) && (p.input === undefined || isInput(p.input))
    && (p.minRadii === undefined || (Array.isArray(p.minRadii) && p.minRadii.length === 3 && p.minRadii.every(num)));
}
const OBJECTS = {
  tableTops: (o) => Array.isArray(o.points) && o.points.length >= 3 && o.points.every(pt) && num(o.z ?? 0) && (o.thickness == null || pos(o.thickness)),
  shapes: (o) => Array.isArray(o.points) && o.points.length >= 2 && o.points.every(pt)
    && ['stroke', 'fill', 'roof'].every((k) => o[k] == null || COLOR.test(o[k])) && ['width', 'opacity', 'z', 'height'].every((k) => o[k] == null || num(o[k])),
  terrain: (o) => ['hill', 'lake', 'river'].includes(o.kind) && Array.isArray(o.points) && o.points.length >= (o.kind === 'river' ? 2 : 3) && o.points.length <= 500 && o.points.every(pt)
    && ['bank', 'depth', 'flat'].every((k) => o[k] == null || (num(o[k]) && o[k] >= 0))
    && (o.kind === 'hill' ? num(o.z) && Object.hasOwn(PROFILES, o.profile) && Object.hasOwn(GROUNDS, o.ground) && (o.marks == null || (Array.isArray(o.marks) && o.marks.length <= 100 && o.marks.every((m) => pt(m) && num(m[2]))))
      : o.kind === 'lake' ? num(o.level) && num(o.depth) : num(o.depth) && o.points.every((p) => pos(p[2]) && num(p[3]))),
  texts: (o) => pt(o.at) && str(o.text) && pos(o.size) && COLOR.test(o.color) && num(o.angle ?? 0),
  dimensions: (o) => pt(o.a) && pt(o.b),
  images: (o) => pt(o.at) && pos(o.width) && pos(o.height) && IMAGE.test(o.data) && num(o.angle ?? 0) && num(o.opacity ?? 1),
};

/** {doc, errors, readOnly}. doc is null when the file cannot be used. */
export function parsePlan(text) {
  let d;
  try { d = JSON.parse(String(text).replace(/^\uFEFF/, '')); } catch { return { doc: null, errors: ['This is not a valid JSON file.'] }; }
  return checkPlan(d);
}
export function checkPlan(d) {
  const errors = [], bad = (m) => { if (errors.length < 20) errors.push(m); };
  if (!obj(d) || d.format !== FORMAT) return { doc: null, errors: ['This file is not a track plan made by this program.'] };
  if (!Number.isInteger(d.formatVersion) || d.formatVersion < 1) return { doc: null, errors: ['The file has no usable version number.'] };
  const readOnly = d.formatVersion > FORMAT_VERSION;
  const doc = { ...d };
  for (const k of ['layers', 'pieces', 'joints', 'heights', 'sections', ...COLLECTIONS]) {
    if (doc[k] === undefined) doc[k] = [];
    else if (!Array.isArray(doc[k])) { bad(`"${k}" is not a list.`); doc[k] = []; }
  }
  if (!obj(doc.meta)) doc.meta = { title: '', notes: '' };
  for (const k of ['title', 'notes']) if (!str(doc.meta[k])) doc.meta = { ...doc.meta, [k]: '' };
  if (doc.settings !== undefined && !obj(doc.settings)) bad('The settings are damaged.');
  const s = obj(doc.settings) ? doc.settings : {};
  const base = defaultSettings(Object.hasOwn(SCALES, s.scale) ? s.scale : 'H0');
  const set = { ...base, ...s, scale: base.scale };
  if (!(Array.isArray(set.workArea) && set.workArea.length === 2 && set.workArea.every(pos))) { bad('The work area size is damaged.'); set.workArea = base.workArea; }
  if (!(Array.isArray(set.minRadii) && set.minRadii.length === 3 && set.minRadii.every(num))) set.minRadii = base.minRadii;
  if (!(obj(set.fitTolerance) && num(set.fitTolerance.distance) && num(set.fitTolerance.angle))) set.fitTolerance = base.fitTolerance;
  for (const k of ['decimals', 'cautionGrade', 'maxGrade', 'minClearance', 'genericStock', 'gridStep']) if (!num(set[k]) || set[k] < 0) set[k] = base[k];
  if (set.sideSlope !== undefined && !(pos(set.sideSlope) && set.sideSlope <= 20)) delete set.sideSlope;
  if (!['mm', 'cm', 'inch', 'frac', 'ft'].includes(set.displayUnit)) set.displayUnit = 'mm';
  set.decimals = Math.min(4, Math.round(set.decimals));
  // Keep the original object when nothing had to be filled in, so a round trip is exact.
  doc.settings = set;

  const ids = new Set(), once = (id, what) => { if (!str(id) || !id || ids.has(id)) bad(`${what} has a missing or repeated id.`); ids.add(id); };
  const layers = new Set();
  for (const l of doc.layers) {
    if (!obj(l) || !str(l.id) || !str(l.name) || !COLOR.test(l.color) || layers.has(l.id)) { bad('A layer is damaged.'); continue; }
    layers.add(l.id);
  }
  if (!layers.size) bad('The file has no layers.');
  if (!layers.has(doc.activeLayer)) doc.activeLayer = doc.layers[0]?.id;
  if (!obj(doc.partDefs)) { bad('The list of parts is damaged.'); doc.partDefs = {}; }
  for (const [k, p] of Object.entries(doc.partDefs)) if (!checkPart(p) || p.id !== k) bad(`The definition of part "${k.slice(0, 60)}" is damaged.`);
  const ends = new Map();
  if (!errors.length) {
    doc.pieces.forEach((p, i) => {
      const n = `Piece ${i + 1}`;
      if (!obj(p)) return bad(`${n} is damaged.`);
      once(p.id, n);
      if (!Object.hasOwn(doc.partDefs, p.part)) return bad(`${n} uses an unknown part.`);
      if (!pt(p.at) || !num(p.heading)) bad(`${n} has no valid position.`);
      if (p.shape !== undefined && !(obj(p.shape) && checkSegs(p.shape.segs) && doc.partDefs[p.part].routes.length === 1)) bad(`${n} has a damaged shape.`);
      if (p.shape === undefined && doc.partDefs[p.part].kind === 'flex') bad(`${n} has no shape.`);
      if (!layers.has(p.layer)) bad(`${n} is on an unknown layer.`);
      if (!STYLES.includes(p.style ?? 'normal')) bad(`${n} has an unknown style.`);
      if (p.label !== undefined && !str(p.label)) bad(`${n} has a damaged label.`);
      if (p.sections !== undefined && !obj(p.sections)) bad(`${n} has damaged sections.`);
      ends.set(p.id, doc.partDefs[p.part].ends);
      return undefined;
    });
    const ref = (e) => Array.isArray(e) && ends.has(e[0]) && Object.hasOwn(ends.get(e[0]), e[1]);
    const used = new Set();
    doc.joints.forEach((j, i) => {
      if (!obj(j) || !ref(j.a) || !ref(j.b)) return bad(`Joint ${i + 1} refers to track that is not there.`);
      for (const e of [j.a, j.b]) { const k = e.join('|'); if (used.has(k)) bad(`Joint ${i + 1} uses an end twice.`); used.add(k); }
      return undefined;
    });
    doc.heights.forEach((h, i) => { if (!obj(h) || !ref(h.end) || !num(h.z)) bad(`Height ${i + 1} is damaged.`); });
    doc.sections.forEach((q, i) => { if (!obj(q) || !str(q.id) || !str(q.name) || (q.block !== undefined && !str(q.block)) || !COLOR.test(q.color)) bad(`Section ${i + 1} is damaged.`); });
    for (const c of COLLECTIONS) {
      doc[c].forEach((o, i) => {
        if (!obj(o) || !OBJECTS[c](o)) return bad(`Item ${i + 1} in "${c}" is damaged.`);
        once(o.id, `Item ${i + 1} in "${c}"`);
        if (!layers.has(o.layer)) bad(`Item ${i + 1} in "${c}" is on an unknown layer.`);
        return undefined;
      });
    }
  }
  return errors.length ? { doc: null, errors } : { doc, errors, readOnly };
}

/** Clipboard text produced by copyItems, checked the same way. */
export function parseClip(text) {
  let c;
  try { c = JSON.parse(text); } catch { return null; }
  if (!obj(c) || c.format !== `${FORMAT}-clip`) return null;
  const layers = [...new Set([...(c.pieces || []), ...COLLECTIONS.flatMap((k) => c[k] || [])].map((x) => x?.layer))]
    .filter(str).map((id) => ({ id, name: id, color: '#000000' }));
  if (!layers.length) return null;
  const { doc } = checkPlan({ ...c, format: FORMAT, layers });
  return doc;
}
export const fileName = (title) => (title || 'track plan').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').trim().slice(0, 80) || 'track plan';
