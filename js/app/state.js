// The application state: document history, selection, view options and events.
import * as D from '../core/doc.js';
import { History } from '../core/history.js';
import { expandLibrary } from '../core/parts.js';
import { flatten, isLane, laneId } from '../modules/convert.js';
import { UNITS, formatLength, isImperial, unitForLocale } from '../core/units.js';

export const SHOW_DEFAULTS = {
  trackStyle: 'detailed', roadbed: true, ends: true, joints: true, labels: 'none', heights: false, grades: false, clearance: true, sections: true,
  rulers: true, grid: true, warnings: true, advice: false, misfits: false, hidden: true, tables: true, objects: true, terrain: true, contours: true, wheelZoom: false,
};
const UNIT = 'track-planner-unit';
const TOLD = 'track-planner-told';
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
  /** The plan as ordinary track, with placed modules opened up: for lists, drawings and exports. */
  get flat() { return flatten(this.doc); }
  /** 'module', 'setup' or 'plan'. */
  get planKind() { return this.doc.setup ? 'setup' : this.doc.module?.interfaces ? 'module' : 'plan'; }
  /** Selected track in the flat plan. */
  get flatPieces() { const ids = new Set(this.pieceIds); return this.flat.pieces.filter((p) => ids.has(p.id) || ids.has(p.of)); }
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
    // Every state of a module gets a number of its own, also after an undo.
    if (doc.module?.interfaces && doc !== this.doc) { this.revision = Math.max(this.revision || 0, doc.module.revision) + 1; doc = { ...doc, module: { ...doc.module, revision: this.revision } }; }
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
    if (!!doc.setup !== !!this.doc.setup || doc.setup) this.recent = [];
    this.revision = 0;
    this.lastPiece = null;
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

  /** Leave the current history untouched, so that resume() can bring it back. */
  swapHistory() { this.history = new History(this.history.doc); }
  resume(history, handle = null) {
    this.history = history;
    this.readOnly = false;
    this.fileHandle = handle;
    this.recent = [];
    this.lastPiece = this.lastAdd = this.previewDoc = null;
    this.sel.clear();
    for (const e of ['load', 'doc', 'selection']) this.emit(e);
  }

  // ---- selection ----
  static key(s) { return s.kind === 'end' || s.kind === 'joint' ? `${s.kind}|${s.id}|${s.end}` : `${s.kind}|${s.id}`; }
  isSelected(s) { return this.sel.has(App.key(s)); }
  /** items: [{kind: 'piece' | 'object' | 'end' | 'joint', id, end}] */
  select(items, { add = false, toggle = false, quiet = false } = {}) {
    if (!add && !toggle) this.sel.clear();
    for (const s of [].concat(items)) {
      if (s.kind === 'piece' && isLane(s.id)) continue;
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
        && (s.kind === 'end' ? D.isOpen(d, D.pieceOf(d, s.id), s.end) : s.kind === 'joint' ? L.has(D.endKey(s.id, s.end)) : true);
      if (!ok) this.sel.delete(k);
    }
  }
  /** Open end that the next attached piece should use. */
  targetEnd() {
    const open = (id, e) => { const p = D.pieceOf(this.doc, id); return !!p && D.isOpen(this.doc, p, e); };
    const s = this.ofKind('end').at(-1);
    if (s && open(s.id, s.end)) return { id: s.id, end: s.end };
    const id = this.lastPiece, p = id && D.pieceOf(this.doc, id);
    if (!p) {
      // In an empty module the first piece goes to its first main track.
      const l = this.planKind === 'module' && this.doc.module.interfaces.flatMap((f) => f.lanes).find((q) => q.role === 'main' && open(laneId(q.id), 'A'));
      return l ? { id: laneId(l.id), end: 'A' } : null;
    }
    const part = D.partOf(this.doc, p), ends = D.usableEnds(this.doc, p).filter((e) => !e.includes(':') && open(id, e));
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
    this.keepLibraries();
    this.emit('libs');
    return lib;
  }
  keepLibraries() { try { localStorage.setItem('track-planner-libs', JSON.stringify({ open: this.openLibs, active: this.activeLib })); } catch { /* storage may be blocked */ } }
  libraryOf(part) { for (const l of this.libs.values()) if (l.byId.get(part.id)) return l; return null; }
  /** Offer a larger fit tolerance for a library that needs one: once per plan, also after a reload. */
  suggestTolerance(lib) {
    const { doc } = this, need = lib?.fitTolerance || 0;
    if (need <= doc.settings.fitTolerance.distance || !doc.pieces.length || this.readOnly) return;
    let told = this.toldPlans || [];
    try { told = JSON.parse(localStorage.getItem(TOLD)) || told; } catch { /* storage may be blocked */ }
    if (told.includes(doc.meta.id)) return;
    this.toldPlans = [...told, doc.meta.id].slice(-40);
    try { localStorage.setItem(TOLD, JSON.stringify(this.toldPlans)); } catch { /* storage may be blocked */ }
    this.say(`${lib.name} plans close best with a fit tolerance of ${this.len(need)}. This plan uses ${this.len(doc.settings.fitTolerance.distance)}.`, 'info', {
      label: 'Raise tolerance',
      run: () => { const s = this.doc.settings; if (this.doc.meta.id === doc.meta.id) this.commit('Raise fit tolerance', { ...this.doc, settings: { ...s, fitTolerance: { ...s.fitTolerance, distance: Math.max(need, s.fitTolerance.distance) } } }); },
    });
  }
  closeLibrary(id) {
    this.openLibs = this.openLibs.filter((x) => x !== id);
    if (this.activeLib === id) this.activeLib = this.openLibs[0] || null;
    this.keepLibraries();
    this.emit('libs');
  }
  findPart(id) {
    for (const l of this.libs.values()) { const p = l.byId.get(id); if (p) return p; }
    return this.doc.partDefs[id] || null;
  }

  // ---- messages ----
  hint(text) { this.emit('hint', text); }
  say(text, kind = 'info', action = null) { this.emit('say', { text, kind, action }); }
}
