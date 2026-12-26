// Parts the user has made: kept in this browser, and inside every plan that uses them.
import { SCALES } from '../core/doc.js';
import { expandPart, mirrorFit } from '../core/parts.js';
import { isInput, mirrorInput, autoName, turnoutRow } from '../core/turnouts.js';

const STORE = 'track-planner-parts', FORMAT = 'track-planner-parts';
const LIB = { id: 'my', name: 'My parts', manufacturer: '', scale: 'Any scale', gauge: 16.5, family: '*', source: 'your own entries, NMRA RP-12 and defaults of this planner, as each part says' };
const hash = (t) => { let a = 0x811c9dc5, b = 5381; for (const c of t) { const k = c.codePointAt(0); a = Math.imul(a ^ k, 16777619) >>> 0; b = (Math.imul(b, 33) + k) >>> 0; } return (a.toString(36) + b.toString(36)).slice(0, 12); };
const text = (v, n) => String(v ?? '').trim().slice(0, n);

/** What is stored of a part. The key follows from the contents, so a changed part is a new part. */
export function makeRow({ name, number, maker, input }) {
  const clean = Object.fromEntries(Object.entries({ ...input, gauge: input.gauge || SCALES[input.scale]?.[1] }).filter(([, v]) => v !== undefined && v !== null));
  const r = { name: text(name, 80) || autoName(clean), number: text(number, 40), maker: text(maker, 60), input: clean };
  return { ...r, key: `${r.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30)}-${hash(JSON.stringify(r))}` };
}
export function rowToPart(row) {
  const p = expandPart({ number: row.number || row.name, name: row.name, maker: row.maker || undefined, gauge: row.input.gauge, input: row.input }, { ...LIB, name: row.maker || LIB.name });
  return { ...p, id: `my/${row.key}`, ...(row.pair ? { mirror: `my/${row.pair}` } : {}) };
}
export const partToRow = (p) => ({ key: p.id.slice(3), name: p.name, number: p.number === p.name ? '' : p.number, maker: p.maker || '', input: p.input, ...(p.mirror ? { pair: p.mirror.slice(3) } : {}) });
/** The same part for the other side, or null when it is its own mirror image. */
export function otherHand(row) {
  const p = rowToPart(row);
  if (mirrorFit(p, p)) return null;
  const input = mirrorInput(row.input), other = { left: 'right', right: 'left', Left: 'Right', Right: 'Left', L: 'R', R: 'L' };
  // A lone L or R counts only at the end: elsewhere it is more likely a radius or a length.
  const swap = (t) => t.replace(/\b(left|right|Left|Right)\b|\b[LR]$/g, (w) => other[w]);
  const name = swap(row.name) === row.name ? `${row.name}, other hand` : swap(row.name);
  return makeRow({ name, number: row.number && swap(row.number), maker: row.maker, input });
}

export class OwnParts {
  constructor(app) {
    Object.assign(this, { app, rows: [] });
    try { this.rows = this.check(JSON.parse(localStorage.getItem(STORE) || '[]')); } catch { /* nothing stored yet, or storage is blocked */ }
    this.refresh();
    app.on('load', () => this.refresh());
    app.on('doc', () => { if (app.doc.partDefs !== this.defs) this.refresh(); });
  }
  /** Only entries that still make a part are taken over; everything read is untrusted. */
  check(list) {
    return (Array.isArray(list) ? list : []).slice(0, 2000).flatMap((r) => {
      try { if (!isInput(r?.input)) return []; const row = { ...makeRow(r), pair: typeof r.pair === 'string' ? r.pair : undefined }; turnoutRow(row); if (typeof r.key === 'string' && /^[a-z0-9-]{1,60}$/.test(r.key)) row.key = r.key; return [row]; } catch { return []; }
    });
  }
  refresh() {
    const { app } = this, kept = new Set(this.rows.map((r) => `my/${r.key}`)), parts = this.rows.map(rowToPart);
    this.defs = app.doc.partDefs;
    const extra = Object.values(this.defs).filter((p) => p.id.startsWith('my/') && !kept.has(p.id) && p.input);
    parts.push(...extra.map((p) => ({ ...p, group: 'Only in this plan' })));
    const byId = new Map(parts.map((p) => [p.id, p]));
    // A plan holds only the hands it uses; the other one can be worked out for flipping.
    for (const p of extra) if (p.mirror && !byId.has(p.mirror)) { try { byId.set(p.mirror, rowToPart({ ...partToRow(p), input: mirrorInput(p.input), key: p.mirror.slice(3), pair: p.id.slice(3), name: otherHand(partToRow(p))?.name || p.name })); } catch { /* flipping then reports it */ } }
    const was = this.list;
    this.list = parts.map((p) => p.id + (p.group || '')).join();
    app.libs.set('my', { ...LIB, parts, byId });
    if (was !== undefined && was !== this.list && app.openLibs.includes('my')) app.emit('libs');
  }
  store() {
    try { localStorage.setItem(STORE, JSON.stringify(this.rows)); } catch { this.app.say('This browser does not keep your parts. Export them to a file, or save the plan that uses them.', 'warn'); }
    this.refresh();
    if (this.app.openLibs.includes('my')) this.app.emit('libs');
  }
  isKept(id) { return this.rows.some((r) => `my/${r.key}` === id); }
  /** Keep parts; `old` names the ones they replace. */
  keep(rows, old = []) {
    const keys = new Set([...rows.map((r) => r.key), ...old.map((id) => id.slice(3))]);
    this.rows = [...this.rows.filter((r) => !keys.has(r.key)), ...rows];
    this.store();
  }
  remove(id) { this.rows = this.rows.filter((r) => `my/${r.key}` !== id); this.store(); }
  toText() { return `${JSON.stringify({ format: FORMAT, formatVersion: 1, parts: this.rows }, null, 1)}\n`; }
  /** Number of parts taken from a file, or null when it is not a parts file. */
  read(t) {
    let d;
    try { d = JSON.parse(t.replace(/^\uFEFF/, '')); } catch { return null; }
    if (d?.format !== FORMAT || !Array.isArray(d.parts)) return null;
    const rows = this.check(d.parts);
    this.keep(rows);
    return { taken: rows.length, left: d.parts.length - rows.length };
  }
}
