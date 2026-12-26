// Opening and saving files, and the versions kept in this browser.
import { serialise, parsePlan, fileName, EXTENSION } from '../core/file.js';
import { uuid } from '../core/doc.js';
import { toFile, fromFile, flatten } from '../modules/convert.js';
import { profileOf } from '../modules/profile.js';
import { alertBox, download, pickFile } from './dom.js';

const KEEP = 10, DELAY = 2000;
// Within this time a new autosave replaces the previous one instead of adding a version.
const MERGE = 5 * 60 * 1000;
const TYPES = [{ description: 'Track plan', accept: { 'application/json': ['.json'] } }];

const ask = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

export class Files {
  constructor(app, ui, view) {
    Object.assign(this, { app, ui, view });
    ui.files = this;
    app.on('doc', () => { clearTimeout(this.timer); if (app.history.dirty) this.timer = setTimeout(() => this.keep(), DELAY); });
    app.on('load', () => { clearTimeout(this.timer); this.current = null; });
    addEventListener('beforeunload', (e) => { if (app.history.dirty) { this.keep(); e.preventDefault(); } });
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && app.history.dirty) this.keep(); });
  }

  // ---- browser storage ----
  db() {
    this.opened ||= new Promise((ok, no) => {
      const r = indexedDB.open('track-planner', 1);
      r.onupgradeneeded = () => { const s = r.result.createObjectStore('versions', { keyPath: 'key', autoIncrement: true }); s.createIndex('plan', 'plan'); };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
    return this.opened;
  }
  async keep() {
    const { app } = this, doc = app.doc;
    if (this.stored === doc) return;
    this.stored = doc;
    try {
      const db = await this.db(), now = Date.now(), plan = doc.meta.id || 'plan', row = { plan, title: doc.meta.title, time: now, pieces: flatten(doc).pieces.length, kind: doc.setup ? 'setup' : doc.module ? 'module' : 'plan', text: serialise(toFile(doc)) };
      const merge = this.current && this.current.plan === plan && now - this.current.since < MERGE;
      if (merge) row.key = this.current.key;
      const s = db.transaction('versions', 'readwrite').objectStore('versions'), key = await ask(s.put(row));
      if (!merge) this.current = { key, plan, since: now };
      const keys = await ask(s.index('plan').getAllKeys(plan));
      for (const k of keys.sort((a, b) => a - b).slice(0, -KEEP)) s.delete(k);
      app.emit('kept', now);
    } catch (e) {
      if (!this.told) { this.told = true; app.say(`This browser does not keep a copy of your work (${e?.name || 'storage is blocked'}). Save the plan as a file.`, 'warn'); }
    }
  }
  async versions() {
    try { const db = await this.db(); return (await ask(db.transaction('versions').objectStore('versions').getAll())).sort((a, b) => b.time - a.time); } catch { return []; }
  }
  async forget(key) { const db = await this.db(); await ask(db.transaction('versions', 'readwrite').objectStore('versions').delete(key)); if (this.current?.key === key) this.current = null; }

  // ---- files ----
  /** Load plan text. The current plan stays when the text cannot be used. */
  async loadText(text, { handle = null, example = false, stored = false } = {}) {
    const { app } = this, p = parsePlan(text), q = p.doc && fromFile(p.doc), r = q ? { ...q, readOnly: p.readOnly || q.readOnly } : p;
    if (!r.doc) { await alertBox('This plan could not be opened', ['Your current plan is unchanged.', ...r.errors.slice(0, 8)]); return false; }
    let doc = r.doc;
    if (example || !doc.meta.id) doc = { ...doc, meta: { ...doc.meta, id: uuid() } };
    app.load(doc, { readOnly: r.readOnly, handle, saved: !stored });
    if (r.readOnly) await alertBox('Made by a newer version', 'This plan was made by a newer version of the program. You can look at it, but not change it.');
    const used = new Set(Object.keys(doc.partDefs).map((k) => k.split('/')[0]));
    if (doc.module) for (const id of profileOf(doc.module.standard)?.libraries || []) used.add(id);
    const known = doc.setup ? [] : app.libraryIndex.filter((l) => used.has(l.id));
    for (const [i, l] of known.entries()) await app.openLibrary(l.id, { show: i === 0 }).catch(() => {});
    this.view.fitPlan();
    if (r.notes?.length) app.say(`${r.notes[0]}${r.notes.length > 1 ? ` (and ${r.notes.length - 1} more)` : ''}`, 'warn');
    return true;
  }
  async openFile(file, handle) {
    if (file.size > 100e6) { await alertBox('This file is too large', 'Plans can be up to 100 MB.'); return; }
    await this.loadText(await file.text(), { handle });
  }
  async open() {
    if (!await this.ui.mayLeave()) return;
    if (window.showOpenFilePicker) {
      let handle;
      try { [handle] = await window.showOpenFilePicker({ types: TYPES }); } catch (e) { if (e.name === 'AbortError') return; }
      if (handle) { await this.openFile(await handle.getFile(), handle); return; }
    }
    const f = await pickFile('.json,application/json');
    if (f) await this.openFile(f, null);
  }
  async save(as = false) {
    const { app } = this, doc = app.doc, text = serialise(toFile(doc)), name = fileName(doc.meta.title) + EXTENSION;
    let handle = as ? null : app.fileHandle;
    if (window.showSaveFilePicker) {
      try {
        handle ||= await window.showSaveFilePicker({ suggestedName: name, types: TYPES });
        const w = await handle.createWritable();
        await w.write(text);
        await w.close();
        app.fileHandle = handle;
        this.saved(doc, handle.name);
        return;
      } catch (e) { if (e.name === 'AbortError') return; }
    }
    download(name, text, 'application/json');
    this.saved(doc, name);
  }
  saved(doc, name) {
    this.app.history.saved = doc;
    clearTimeout(this.timer);
    this.keep();
    this.app.emit('doc');
    this.app.say(`Saved as ${name}`);
  }
}
