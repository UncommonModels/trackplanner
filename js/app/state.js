// The application state: document history, selection, view options and events.
import * as D from '../core/doc.js';
import { History } from '../core/history.js';
import { expandLibrary } from '../core/parts.js';
import { UNITS, formatLength, isImperial, unitForLocale } from '../core/units.js';

export const SHOW_DEFAULTS = {
  trackStyle: 'detailed', roadbed: true, ends: true, joints: true, labels: 'none', heights: false, grades: false, clearance: true, sections: true,
  rulers: true, grid: true, warnings: true, advice: false, misfits: false, hidden: true, tables: true, objects: true, wheelZoom: false,
};
const UNIT = 'track-planner-unit';
const PREFS = 'track-planner-view';

export class App extends EventTarget {
  constructor(config) {
    super();
    this.config = config;
    this.history = new History(D.newDoc({ app: config.name }));
    this.sel = new Map();
    this.show = { ...SHOW_DEFAULTS };
    try { Object.assign(this.show, JSON.parse(localStorage.getItem(PREFS) || '{}')); } catch { /* storage may be blocked */ }
    this.unit = unitForLocale(navigator.language);
    this.inches = 'inch';
    try { const [u, i] = JSON.parse(localStorage.getItem(UNIT)); if (UNITS[u]) { this.unit = u; this.unitChosen = true; } if (i === 'frac') this.inches = i; } catch { /* first visit, or storage is blocked */ }
    this.libs = new Map();
    this.openLibs = [];
    this.recent = [];
    this.lastAdd = null;
    this.readOnly = false;
    this.mode = 'edit';
    this.touch = { box: false, add: false };
  }
  get doc() { return this.history.doc; }
  /** What should be drawn: the document, or a preview of an unfinished change. */
  get shownDoc() { return this.previewDoc || this.history.doc; }
  /** Shown units belong to the visitor, not to the plan: switching never touches a document. */
  setUnit(unit, { chosen = true } = {}) {
    if (!UNITS[unit]) return;
    this.unit = unit;
    if (unit === 'inch' || unit === 'frac') this.inches = unit;
    if (chosen) this.unitChosen = true;
    if (chosen) try { localStorage.setItem(UNIT, JSON.stringify([unit, this.inches])); } catch { /* storage may be blocked */ }
    this.emit('unit', unit);
  }
  len(v, withUnit = true) { return formatLength(v, this.unit, this.doc.settings.decimals, withUnit); }
  size(a, b) { const d = this.unit === 'mm' ? 0 : this.doc.settings.decimals; return `${formatLength(a, this.unit, d, this.unit === 'ft')} × ${formatLength(b, this.unit, d)}`; }
  /** Chosen grid size, kept apart for metric and imperial units. */
  get grid() { return this.show[isImperial(this.unit) ? 'gridInch' : 'gridMetric'] || 0; }
  setGrid(mm) { this.setShow(isImperial(this.unit) ? 'gridInch' : 'gridMetric', mm); }
  emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }
  on(types, fn) { for (const t of types.split(' ')) this.addEventListener(t, (e) => fn(e.detail)); }

  setShow(key, value) {
    this.show[key] = value;
    try { localStorage.setItem(PREFS, JSON.stringify(this.show)); } catch { /* storage may be blocked */ }
    this.emit('show', key);
  }

  // ---- document changes ----
  commit(label, doc, { select, amend = false } = {}) {
    if (this.readOnly) { this.say('This plan was made by a newer version and is open for viewing only.', 'warn'); return false; }
    this.previewDoc = null;
    const changed = amend ? this.history.amend(label, doc) : this.history.commit(label, doc);
    if (!amend) this.lastAdd = null;
    if (select) this.select(select, { quiet: true });
    this.prune();
    this.emit('doc');
    this.emit('selection');
    return changed;
  }
  preview(doc) { this.previewDoc = doc; this.emit('preview'); }
  undo() { const l = this.history.undo(); if (l) this.afterJump(`Undone: ${l}`); }
  redo() { const l = this.history.redo(); if (l) this.afterJump(`Redone: ${l}`); }
  afterJump(text) {
    this.previewDoc = null;
    this.lastAdd = null;
    this.prune();
    this.emit('doc');
    this.emit('selection');
    this.hint(text);
  }
  load(doc, { readOnly = false, saved = true, handle = null } = {}) {
    this.history.reset(doc);
    if (!saved) this.history.saved = null;
    this.readOnly = readOnly;
    this.fileHandle = handle;
    this.previewDoc = null;
    this.lastAdd = null;
    this.sel.clear();
    this.emit('load');
    this.emit('doc');
    this.emit('selection');
  }

  // ---- selection ----
  static key(s) { return s.kind === 'end' || s.kind === 'joint' ? `${s.kind}|${s.id}|${s.end}` : `${s.kind}|${s.id}`; }
  isSelected(s) { return this.sel.has(App.key(s)); }
  /** items: [{kind: 'piece' | 'object' | 'end' | 'joint', id, end}] */
  select(items, { add = false, toggle = false, quiet = false } = {}) {
    if (!add && !toggle) this.sel.clear();
    for (const s of [].concat(items)) {
      const k = App.key(s);
      if (toggle && this.sel.has(k)) this.sel.delete(k); else this.sel.set(k, s);
    }
    if (!quiet) this.emit('selection');
  }
  clearSelection() { if (this.sel.size) this.select([]); }
  ofKind(kind) { return [...this.sel.values()].filter((s) => s.kind === kind); }
  get pieceIds() { return this.ofKind('piece').map((s) => s.id); }
  get objectIds() { return this.ofKind('object').map((s) => s.id); }
  get pieces() { return this.pieceIds.map((id) => D.pieceOf(this.doc, id)); }
  get objects() { return this.objectIds.map((id) => D.findObject(this.doc, id)).filter(Boolean); }
  prune() {
    const d = this.doc, L = D.links(d);
    for (const [k, s] of this.sel) {
      const ok = s.kind === 'object' ? D.findObject(d, s.id) : D.pieceOf(d, s.id)
        && (s.kind === 'end' ? !L.has(D.endKey(s.id, s.end)) : s.kind === 'joint' ? L.has(D.endKey(s.id, s.end)) : true);
      if (!ok) this.sel.delete(k);
    }
  }
  /** Open end that the next attached piece should use. */
  targetEnd() {
    const L = D.links(this.doc), open = (id, e) => D.pieceOf(this.doc, id) && !L.has(D.endKey(id, e));
    const s = this.ofKind('end').at(-1);
    if (s && open(s.id, s.end)) return { id: s.id, end: s.end };
    const id = this.lastPiece, p = id && D.pieceOf(this.doc, id);
    if (!p) return null;
    const part = D.partOf(this.doc, p), ends = D.usableEnds(this.doc, p).filter((e) => open(id, e));
    const main = D.mainExit(part, 'A');
    return ends.length ? { id, end: ends.includes(main) ? main : ends[0] } : null;
  }

  // ---- libraries ----
  async loadLibrary(id) {
    if (this.libs.has(id)) return this.libs.get(id);
    const meta = this.libraryIndex.find((l) => l.id === id);
    const res = await fetch(new URL(meta.file, this.config.libraries));
    if (!res.ok) throw new Error(`The track library ${meta.name} could not be loaded (${res.status}).`);
    const lib = expandLibrary(await res.json());
    this.libs.set(id, lib);
    return lib;
  }
  async openLibrary(id, { show = true } = {}) {
    const lib = await this.loadLibrary(id);
    if (!this.openLibs.includes(id)) this.openLibs.push(id);
    if (show) this.activeLib = id;
    try { localStorage.setItem('track-planner-libs', JSON.stringify({ open: this.openLibs, active: this.activeLib })); } catch { /* storage may be blocked */ }
    if (lib.fitTolerance > this.doc.settings.fitTolerance.distance) this.say(`${lib.name} needs a fit tolerance of at least ${this.len(lib.fitTolerance)}. Change it under Settings.`, 'warn');
    this.emit('libs');
    return lib;
  }
  closeLibrary(id) {
    this.openLibs = this.openLibs.filter((x) => x !== id);
    if (this.activeLib === id) this.activeLib = this.openLibs[0] || null;
    this.emit('libs');
  }
  findPart(id) {
    for (const l of this.libs.values()) { const p = l.byId.get(id); if (p) return p; }
    return this.doc.partDefs[id] || null;
  }

  // ---- messages ----
  hint(text) { this.emit('hint', text); }
  say(text, kind = 'info') { this.emit('say', { text, kind }); }
}
