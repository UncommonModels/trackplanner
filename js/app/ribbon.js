// The command tabs. The ribbon is rebuilt when tabs change and refreshed when state does.
import { h, $, keyText, selectBox } from './dom.js';
import { icon } from './icons.js';
import { gridSizes, formatExact } from '../core/units.js';
import { TABS, CONTEXT_TABS } from './commands.js';

export class Ribbon {
  constructor(app, commands) {
    Object.assign(this, { app, commands, active: 'home', folded: false });
    this.tabs = $('#tabs');
    this.body = $('#ribbon');
    try { this.folded = localStorage.getItem('track-planner-fold') === '1'; } catch { /* storage may be blocked */ }
    app.on('selection', () => this.onSelection());
    app.on('doc show libs mode load tool', () => this.refresh());
    // The grid sizes on offer depend on the unit.
    app.on('unit', () => this.build());
    this.context = '';
    this.build();
  }
  contextTabs() { return this.app.mode === 'edit' ? CONTEXT_TABS.filter((t) => t.when(this.app)) : []; }
  onSelection() {
    const now = this.contextTabs().map((t) => t.id).join();
    if (now === this.context) { this.refresh(); return; }
    this.context = now;
    // Leave a tab that has gone; never pull the user away from the one in use.
    if (![...TABS, ...this.contextTabs()].some((t) => t.id === this.active)) this.active = this.contextTabs()[0]?.id || this.home || 'home';
    this.build();
  }
  choose(id) {
    if (this.active === id && this.folded) this.fold(false);
    if (TABS.some((t) => t.id === id)) this.home = id;
    this.active = id;
    this.build();
  }
  fold(on) {
    this.folded = on;
    try { localStorage.setItem('track-planner-fold', on ? '1' : ''); } catch { /* storage may be blocked */ }
    document.body.classList.toggle('ribbon-folded', on);
  }
  build() {
    document.body.classList.toggle('ribbon-folded', this.folded);
    const tab = (t, extra) => h('button', {
      type: 'button', role: 'tab', id: `tab-${t.id}`, class: `tab ${extra}`, 'aria-selected': String(t.id === this.active), tabindex: t.id === this.active ? '0' : '-1', 'aria-controls': 'ribbon',
      onclick: () => this.choose(t.id), ondblclick: () => this.fold(!this.folded),
    }, t.label);
    this.tabs.replaceChildren(...TABS.map((t) => tab(t, '')), ...this.contextTabs().map((t) => tab(t, 'context')));
    this.tabs.onkeydown = (e) => {
      const list = [...this.tabs.children], i = list.indexOf(document.activeElement), n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -9;
      if (n === -9 || i < 0) return;
      const id = list[(n + list.length) % list.length].id;
      list[(n + list.length) % list.length].click();
      $(`#${id}`).focus();
      e.preventDefault();
    };
    const t = [...TABS, ...this.contextTabs()].find((q) => q.id === this.active) || TABS[1];
    this.items = [];
    const groups = t.groups === 'libraries' ? this.libraryGroups() : t.groups;
    this.body.replaceChildren(...groups.map(([name, list]) => h('div', { class: `rgroup ${typeof list[0] === 'string' ? '' : 'options'}`, role: 'group', 'aria-label': name }, h('div', { class: 'ritems' }, list.map((it) => this.item(it))), h('div', { class: 'rname', 'aria-hidden': 'true' }, name))));
    this.body.setAttribute('aria-labelledby', `tab-${t.id}`);
    this.body.classList.toggle('context', CONTEXT_TABS.includes(t));
    this.refresh();
  }
  libraryGroups() {
    const by = new Map();
    for (const l of this.app.libraryIndex || []) { const k = l.scale === '00' ? '00 / H0' : l.scale; (by.get(k) || by.set(k, []).get(k)).push({ library: l.id, label: l.name, tip: `${l.parts} pieces` }); }
    return [...by].map(([k, v]) => [/\d|^[NZ]/.test(k) ? `Scale ${k}` : k, v]);
  }
  item(it) {
    const { app } = this;
    if (typeof it === 'string') {
      const c = this.commands[it];
      const b = h('button', { type: 'button', class: 'rbtn', 'data-cmd': it, onclick: (e) => { if (b.getAttribute('aria-disabled') !== 'true') c.run(it === 'toLayer' ? e : undefined); else app.hint(b.dataset.why); } }, icon(c.icon, 22), h('span', null, c.label));
      this.items.push(() => {
        const ok = c.can();
        b.setAttribute('aria-disabled', String(ok !== true));
        b.dataset.why = ok === true ? '' : String(ok);
        b.title = `${c.tip}${c.key ? ` (${keyText(c.key)})` : ''}${ok === true ? '' : `\n${ok}`}`;
        if (c.on) { b.classList.toggle('on', c.on()); b.setAttribute('aria-pressed', String(c.on())); }
      });
      return b;
    }
    if (it.library) {
      const b = h('button', { type: 'button', class: 'libbtn', title: it.tip, onclick: () => { if (app.openLibs.includes(it.library) && app.activeLib === it.library) app.closeLibrary(it.library); else app.openLibrary(it.library).catch((e) => app.say(e.message, 'warn')); } }, h('span', { class: 'tick' }, '✓'), h('span', null, it.label));
      this.items.push(() => { const on = app.openLibs.includes(it.library); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      return b;
    }
    if (it.unit || it.grid) {
      const s = it.unit ? selectBox(it.options, app.unit, (v) => app.setUnit(v))
        : selectBox([['0', 'Automatic'], ...gridSizes(app.unit).map((v) => [String(v), formatExact(v, app.unit === 'inch' ? 'frac' : app.unit)])], '0', (v) => { app.setGrid(+v); app.setShow('grid', true); });
      this.items.push(() => { s.value = it.unit ? app.unit : String(app.grid); });
      return h('label', { class: 'rselect' }, h('span', null, it.label), s);
    }
    if (it.options) {
      const s = selectBox(it.options, '', (v) => app.setShow(it.select, v));
      this.items.push(() => { s.value = app.show[it.select]; });
      return h('label', { class: 'rselect' }, h('span', null, it.label), s);
    }
    const box = h('input', { type: 'checkbox', onchange: () => { if (it.toggle) app.setShow(it.toggle, box.checked); else app.commit(it.label, { ...app.doc, settings: { ...app.doc.settings, [it.settingToggle]: box.checked } }); } });
    this.items.push(() => { box.checked = !!(it.toggle ? app.show[it.toggle] : app.doc.settings[it.settingToggle]); });
    return h('label', { class: 'rcheck', title: it.tip || '' }, box, h('span', null, it.label));
  }
  refresh() { if (this.active === 'libraries' && this.libCount !== (this.app.libraryIndex || []).length) { this.libCount = (this.app.libraryIndex || []).length; this.build(); return; } for (const f of this.items) f(); }
}
