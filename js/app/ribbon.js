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
    this.arrows = [$('#ribbon-back'), $('#ribbon-on')];
    this.arrows.forEach((b, i) => {
      b.append(icon(i ? 'right' : 'left', 18));
      b.addEventListener('click', () => this.body.scrollBy({ left: (i ? 0.8 : -0.8) * this.body.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
    });
    this.body.addEventListener('scroll', () => this.edges());
    this.body.addEventListener('wheel', (e) => {
      if (this.arrows[0].hidden || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      this.body.scrollLeft += e.deltaY * [1, 18, this.body.clientWidth][e.deltaMode];
    }, { passive: false });
    new ResizeObserver(() => this.fit()).observe($('#ribbon-row'));
    document.fonts?.ready.then(() => this.fit());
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
    this.body.scrollLeft = 0;
    this.edges();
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
    this.libState = this.libraryState();
    this.refresh();
    this.fit();
  }
  /** Arrows appear only where the commands are wider than the window. */
  fit() {
    const { body, arrows } = this, open = [...body.querySelectorAll('.libchip')], rest = body.querySelector('.libmore');
    for (const a of arrows) a.hidden = true;
    if (rest) {
      // Open libraries that do not fit are one click away in the list of all.
      open.forEach((b) => { b.hidden = false; }); rest.hidden = true;
      const spare = open.filter((b) => !b.classList.contains('on'));
      let n = 0;
      while (body.scrollWidth > body.clientWidth && spare.length) { spare.pop().hidden = true; rest.hidden = false; rest.textContent = `+${++n}`; rest.setAttribute('aria-label', `${n} more`); }
    }
    if (body.scrollWidth > body.clientWidth + 1) for (const a of arrows) a.hidden = false;
    this.edges();
  }
  edges() {
    const { scrollLeft: x, scrollWidth, clientWidth } = this.body;
    this.arrows[0].disabled = x < 1;
    this.arrows[1].disabled = x + clientWidth > scrollWidth - 1;
  }
  libraryState() { const { app } = this; return this.active === 'libraries' ? JSON.stringify([(app.libraryIndex || []).length, app.openLibs]) : ''; }
  libraryGroups() {
    const { app } = this;
    if (!app.libraryIndex) return [];
    const open = app.openLibs.map((id) => ({ library: id, label: app.libs.get(id).name }));
    return [['Track', ['browseLibraries', 'genericTurnouts']], ...(open.length ? [['In the palette', [...open, { more: true }]]] : []), ['My parts', ['customTurnout', 'myParts', 'importParts', 'exportParts']]];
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
    if (it.more) return h('button', { type: 'button', class: 'libmore', hidden: true, onclick: () => this.commands.browseLibraries.run() });
    if (it.library) {
      const show = h('button', { type: 'button', 'data-lib': it.library, onclick: () => app.openLibrary(it.library) }, it.label), label = `Remove ${it.label}`;
      const el = h('div', { class: 'libchip' }, show, h('button', { type: 'button', class: 'x', title: label, 'aria-label': label, onclick: () => app.closeLibrary(it.library) }, icon('close', 12)));
      this.items.push(() => { const on = app.activeLib === it.library; el.classList.toggle('on', on); show.setAttribute('aria-pressed', String(on)); });
      return el;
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
  refresh() {
    if (this.libState !== this.libraryState()) {
      const had = this.body.contains(document.activeElement) ? document.activeElement.dataset : null;
      this.build();
      if (had) (this.body.querySelector(`[data-lib="${had.lib}"]`) || this.body.querySelector(`[data-cmd="${had.cmd || 'browseLibraries'}"]`))?.focus();
      return;
    }
    for (const f of this.items) f();
    if (this.active === 'libraries') this.fit();
  }
}
