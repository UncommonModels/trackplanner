// The track palette: tabs for open libraries, search, groups and to-scale outlines.
import { h, $, button, showMenu } from './dom.js';
import { icon } from './icons.js';
import { KIND_GROUPS, KIND_NAMES, outline, describePart, fullName } from '../core/parts.js';
import { TYPES, KINDS } from '../core/turnouts.js';
import { SCALES, geomOf, scaleName } from '../core/doc.js';
import { sureness } from './panels.js';
import { packNote } from '../core/partslist.js';
import { chainBox } from '../core/path.js';
import { emptyBox } from '../core/geom.js';
import { chainPath, n4 } from '../export/svg.js';
import { browseLibraries } from './library-browser.js';
import { isLane } from '../modules/convert.js';

const NS = 'http://www.w3.org/2000/svg';
const W = 92, H = 34;
/** Outline drawn from the same routes as the plan. k: pixels per mm, common to a library. */
export function partSvg(part, k) {
  const svg = document.createElementNS(NS, 'svg'), routes = outline(part), b = emptyBox();
  routes.forEach((r) => chainBox(r, b));
  const w = b.x2 - b.x1, t = b.y2 - b.y1, s = Math.min(k, (W - 10) / Math.max(w, 1), (H - 10) / Math.max(t, 1));
  svg.setAttribute('width', W);
  svg.setAttribute('height', H);
  svg.setAttribute('viewBox', `${-W / 2} ${-H / 2} ${W} ${H}`);
  svg.setAttribute('aria-hidden', 'true');
  const g = document.createElementNS(NS, 'g');
  g.setAttribute('transform', `scale(${n4(s)}) translate(${n4(-(b.x1 + b.x2) / 2)} ${n4(-(b.y1 + b.y2) / 2)})`);
  for (const [width, cls] of [[5.5, 'bed'], [2, 'rail']]) {
    for (const r of routes) {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', chainPath(r));
      p.setAttribute('class', cls);
      p.setAttribute('stroke-width', n4(width / s));
      if (part.kind === 'flex' && cls === 'rail') p.setAttribute('stroke-dasharray', `${n4(5 / s)} ${n4(2 / s)}`);
      g.append(p);
    }
  }
  svg.append(g);
  return svg;
}
/** Board and track of a module, to the scale of the list. */
function moduleSvg(part, k) {
  const svg = document.createElementNS(NS, 'svg'), xs = part.outline.map(([, l]) => -l), ys = part.outline.map(([f]) => -f), x = (Math.min(...xs) + Math.max(...xs)) / 2, y = (Math.min(...ys) + Math.max(...ys)) / 2, s = Math.min(k, (W - 6) / part.size[0], (44 - 4) / part.size[1]);
  for (const [a, v] of Object.entries({ width: W, height: 44, viewBox: `${-W / 2} -22 ${W} 44`, 'aria-hidden': 'true' })) svg.setAttribute(a, v);
  const g = document.createElementNS(NS, 'g'), add = (d, cls, w) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('class', cls); p.setAttribute('stroke-width', n4(w / s)); g.append(p); };
  g.setAttribute('transform', `scale(${n4(s)}) translate(${n4(-x)} ${n4(-y)})`);
  add(`M${part.outline.map(([f, l]) => `${n4(-l)} ${n4(-f)}`).join('L')}Z`, 'board', 1);
  for (const q of part.plan.pieces) if (!isLane(q.id)) for (const r of geomOf(part.plan, q).routes) add(chainPath(r.segs), 'rail', 1.4);
  svg.append(g);
  return svg;
}
const partInfo = (p, unit) => `${fullName(p)}: ${KIND_NAMES[p.kind].toLowerCase()}, ${describePart(p, unit)}${packNote(p) ? `, ${packNote(p)}` : ''}${p.note ? `. ${p.note}` : ''}${sureness(p)}${p.origin ? `. ${p.origin}` : ''}`;
/** Track kinds a maker may not offer, with the words people look for them by. */
const WANTED = [[/^doubles?\s*slip/, 'doubleSlip'], [/slip/, 'singleSlip'], [/^double.*cross/, 'doubleCrossover'], [/crossover/, 'singleCrossover'], [/cross|diamond/, 'crossing'], [/^wye|^y$|^y[- ]/, 'wye'], [/three|3[- ]?way/, 'threeway'], [/curved/, 'curved'], [/turnout|switch|points/, 'left']];
const shapeKey = (p) => JSON.stringify([p.kind, p.side, p.group, p.ends, p.minLength, p.maxLength, p.stockLength, p.routes.map((r) => r.segs)]);

export class Palette {
  constructor(app, input, actions, modules, turnouts) {
    Object.assign(this, { app, input, actions, modules, turnouts, folded: new Set(), expanded: new Set() });
    this.tabs = $('#lib-tabs');
    this.list = $('#lib-list');
    this.add = $('#lib-add');
    this.add.append(icon('plus', 16));
    this.add.addEventListener('click', () => browseLibraries(app, '#lib-add'));
    this.search = $('#lib-search');
    this.search.addEventListener('input', () => this.build());
    this.search.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.search.value) { this.search.value = ''; this.build(); e.stopPropagation(); } });
    app.on('libs load unit palette', () => this.build());
    app.on('doc', () => { if (this.scale !== app.doc.settings.scale && this.perScale) this.build(); else this.count(); });
    this.list.addEventListener('keydown', (e) => this.keys(e));
  }
  get lib() { return this.app.libs.get(this.app.activeLib); }
  build() {
    const { app } = this;
    this.add.hidden = !!app.doc.setup;
    if (app.doc.setup) { this.buildModules(); return; }
    this.tabs.replaceChildren(...app.openLibs.map((id) => {
      const l = app.libs.get(id), on = id === app.activeLib;
      return h('div', { class: `lib-tab ${on ? 'on' : ''}` },
        h('button', { type: 'button', role: 'tab', 'aria-selected': String(on), onclick: () => { app.activeLib = id; app.openLibrary(id); } }, l.name),
        h('button', { type: 'button', class: 'x', title: `Remove ${l.name}`, 'aria-label': `Remove ${l.name}`, onclick: () => app.closeLibrary(id) }, icon('close', 12)));
    }));
    // With many open libraries the strip scrolls; keep the one in front in sight.
    const front = this.tabs.querySelector('.on');
    if (front) this.tabs.scrollTop = front.offsetTop - this.tabs.offsetTop - 4;
    this.entries = [];
    const lib = this.lib, q = this.search.value.trim().toLowerCase();
    if (!lib) { this.list.replaceChildren(h('p', { class: 'empty' }, button({ label: 'Add track', onclick: () => browseLibraries(app, '#lib-add') }))); return; }
    const words = q.split(/\s+/).filter(Boolean), hit = (p) => words.every((w) => {
      const n = parseFloat(w.replace(',', '.').replace(/^[rl](?=\d)/, ''));
      return `${p.number} ${p.name} ${KIND_NAMES[p.kind]} ${p.group || ''} ${p.nominal || ''} ${(p.aliases || []).join(' ')}`.toLowerCase().includes(w) || (/^[rl]?[\d.,]+$/.test(w) && [p.length, p.radius, p.innerRadius, p.stockLength].some((v) => v !== undefined && Math.abs(v - n) < 0.5));
    });
    // Generic and own parts exist for every scale; only those for this plan are of use.
    const scale = (this.scale = app.doc.settings.scale), gauge = SCALES[scale][1], own = lib.id === 'my';
    this.perScale = lib.scale === 'Any scale' && lib.id !== 'generic';
    const all = !this.perScale ? lib.parts : lib.parts.filter((p) => (own ? p.gauge === gauge : p.scale === (scale === '00' ? 'H0' : scale)));
    const parts = all.filter((p) => (words.length ? hit(p) : !p.superseded));
    // One scale for the whole library, so that lengths can be compared by eye.
    const widest = Math.max(...all.filter((p) => p.kind !== 'flex').map((p) => { const b = emptyBox(); outline(p).forEach((r) => chainBox(r, b)); return b.x2 - b.x1; }), 1), k = (W - 10) / Math.min(widest, Math.max(420, lib.gauge * 25));
    const groups = new Map();
    for (const p of parts) {
      const name = p.group || KIND_GROUPS.find(([, , kinds]) => kinds.includes(p.kind))[1];
      (groups.get(name) || groups.set(name, []).get(name)).push(p);
    }
    const order = [...KIND_GROUPS.map((g) => g[1])], rank = (n) => (order.includes(n) ? order.indexOf(n) : 90);
    const out = [...groups].sort((a, b) => rank(a[0]) - rank(b[0])).map(([name, items]) => {
      const key = `${lib.id}/${name}`, closed = this.folded.has(key) && !words.length;
      // Pieces that differ only in colour or ties share one entry until it is opened.
      const same = new Map();
      for (const p of items) { const s = words.length || p.pack ? p.id : shapeKey(p); (same.get(s) || same.set(s, []).get(s)).push(p); }
      return h('section', { class: 'pgroup' },
        h('button', { type: 'button', class: 'phead', 'aria-expanded': String(!closed), onclick: () => { if (closed) this.folded.delete(key); else this.folded.add(key); this.build(); } }, icon(closed ? 'right' : 'chevron', 14), h('span', null, name), h('span', { class: 'n' }, String(items.length))),
        closed ? null : [...same.values()].map((set) => {
          const open = this.expanded.has(set[0].id);
          return [h('div', { class: 'pwrap' }, this.entry(set[0], k), set.length > 1 ? h('button', { type: 'button', class: 'more', 'aria-expanded': String(open), title: open ? 'Hide the other versions' : `${set.length - 1} more with the same shape`, 'aria-label': `Other versions of ${set[0].number}: ${set.length - 1}`, onclick: () => { if (open) this.expanded.delete(set[0].id); else this.expanded.add(set[0].id); this.build(); } }, open ? '−' : `+${set.length - 1}`) : own ? this.ownMenu(set[0]) : null),
            open ? set.slice(1).map((p) => this.entry(p, k, true)) : null];
        }));
    });
    const hints = words.length && !own ? this.suggestions(lib, words, parts) : [];
    if (!out.length) out.push(h('p', { class: 'empty' }, words.length ? 'Nothing found' : own ? `No parts of your own${lib.parts.length ? ` for this gauge` : ' yet'}.` : `None for ${scaleName(scale)}. Make a custom turnout instead.`));
    out.push(...hints);
    if (this.perScale) out.unshift(h('div', { class: 'ptools' }, button({ label: 'Custom turnout', icon: 'turnoutadd', onclick: () => this.turnouts.open() }), own ? [button({ label: 'Import', cls: 'flat', onclick: () => this.turnouts.importParts() }), button({ label: 'Export', cls: 'flat', onclick: () => this.turnouts.exportParts() })] : null));
    if (parts.length) out.push(h('p', { class: 'source' }, `≈ not confirmed by the maker. Source: ${lib.source.replace(/; see docs.*$/, '')}.${lib.note ? ` ${lib.note}.` : ''}`));
    this.list.replaceChildren(...out);
    this.count();
  }
  ownMenu(p) {
    const t = this.turnouts, kept = t.own.isKept(p.id), b = h('button', { type: 'button', class: 'more', title: 'Change, print, delete', 'aria-label': `More: ${p.name}`, 'aria-haspopup': 'menu', onclick: () => { const r = b.getBoundingClientRect(); showMenu(r.left, r.bottom, [
      { label: 'Change...', icon: 'edit', run: () => t.edit(p.id) }, { label: 'Print full size...', icon: 'print', run: () => t.print(p.id) },
      ...(kept ? ['-', { label: 'Delete', icon: 'trash', run: () => t.remove(p.id) }] : [{ label: 'Keep for other plans', icon: 'save', run: () => t.keepFromPlan(p.id) }])], b); } }, '…');
    return b;
  }
  /** Pieces of the maker that are left out for want of dimensions, and what can stand in for them. */
  suggestions(lib, words, found) {
    const base = { scale: lib.scale in SCALES ? lib.scale : this.app.doc.settings.scale }, all = (lib.omitted || []).filter((o) => words.every((w) => `${o.numbers.join(' ')} ${o.name}`.toLowerCase().includes(w))).slice(0, 12);
    const row = (title, why, input, name, hint) => h('div', { class: 'stand-in' }, h('strong', null, title), why ? h('span', null, why) : null, input ? button({ label: `Use a generic ${TYPES[input.type].toLowerCase()}`, onclick: () => this.turnouts.open({ start: { input: { ...base, ...input }, name, hint } }) }) : null);
    const out = all.map((o) => row(`${o.numbers.join(', ')}  ${o.name}`, `${o.why[0].toUpperCase()}${o.why.slice(1)}.`, o.input, `Generic ${o.name} for ${lib.name} ${o.numbers[0]}`, `Stands in for ${lib.name} ${o.numbers[0]}. Only the ${o.input?.type === 'curved' ? 'radii are' : o.input?.angle ? 'angle is' : 'type is'} the maker's. The size is ours, so leave room.`));
    if (!out.length && !this.perScale) {
      const text = words.join(' '), type = WANTED.find(([re]) => re.test(text))?.[1], kind = type && (KINDS[type] || type);
      if (type && !found.length && !lib.parts.some((p) => p.kind === kind && !p.superseded)) out.push(row(`No ${TYPES[type].toLowerCase()} in ${lib.name}`, '', { type, ...(type === 'crossing' ? { angle: 30 } : {}) }));
    }
    // More pieces of the same track may be in a library of their own.
    const more = this.app.libraryIndex.find((l) => l.id === `x-${lib.id}-more` && !this.app.openLibs.includes(l.id));
    if (more && !found.length) out.unshift(h('div', { class: 'stand-in' }, h('span', null, 'It may be in the pieces from XTrackCAD.'), button({ label: `Add ${more.name}`, onclick: () => this.app.openLibrary(more.id) })));
    return out.length ? [h('section', { class: 'stand-ins', 'aria-label': 'Left out' }, h('h3', null, 'Not in this library'), out)] : [];
  }
  /** In a set-up the palette offers modules: ready-made ones, those in use and the user's own. */
  buildModules() {
    const { app, modules } = this, now = modules.shelf, words = this.search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    this.entries = [];
    this.tabs.replaceChildren(...modules.shelves().map((p) => h('div', { class: `lib-tab ${p.id === now ? 'on' : ''}` }, h('button', { type: 'button', role: 'tab', 'aria-selected': String(p.id === now), onclick: () => { modules.setShelf(p.id); } }, p.name))));
    const groups = modules.offers(), all = groups.flatMap((g) => g.parts), k = (W - 10) / Math.max(1, ...all.map((p) => Math.max(...p.size)));
    const out = groups.map(({ name, parts }) => { const list = parts.filter((p) => words.every((w) => `${p.number} ${p.name}`.toLowerCase().includes(w))); return list.length ? h('section', { class: 'pgroup' }, h('div', { class: 'phead' }, h('span', null, name), h('span', { class: 'n' }, String(list.length))), list.map((p) => this.entry(p, k))) : null; }).filter(Boolean);
    if (!out.length) out.push(h('p', { class: 'empty' }, all.length ? 'No module matches this search.' : 'Loading modules...'));
    out.push(h('p', { class: 'source' }, 'Your own modules: Add from file on the Modules tab.'));
    this.list.replaceChildren(...out);
    this.count();
  }
  entry(p, k, sub) {
    const mod = p.kind === 'module', info = mod ? `${p.name}: ${p.system}, ${this.app.size(...p.size)}` : partInfo(p, this.app.unit);
    const badge = h('span', { class: 'badge', hidden: true });
    const el = h('button', { type: 'button', class: `part ${sub ? 'sub' : ''}`, 'data-part': p.id, title: `${info}\nShift+click: attach`, 'aria-label': info }, mod ? moduleSvg(p, k) : partSvg(p, k), h('span', { class: 'ptext' }, mod ? [h('span', { class: 'num' }, p.name), h('span', { class: 'nm' }, this.app.size(...p.size))] : [h('span', { class: 'num' }, p.number, p.status === 'derived' ? h('span', { class: 'approx' }, '≈') : null), h('span', { class: 'nm' }, p.nominal && !p.name.includes(p.nominal) ? `${p.nominal} ${p.name}` : p.name === p.number ? this.app.len(p.length) : p.name)]), badge);
    el.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      // A touch may be the start of scrolling, so only a sideways pull lifts a piece out.
      if (e.pointerType === 'touch') { this.touchStart(e, p); return; }
      this.input.paletteDrag(p, e, () => { if (e.shiftKey) this.actions.addAttached(p); else this.actions.addLoose(p); this.actions.view.canvas.focus(); });
    });
    el.addEventListener('dragstart', (e) => e.preventDefault());
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (e.shiftKey) this.actions.addAttached(p); else this.actions.addLoose(p); } });
    el.addEventListener('click', (e) => { if (e.pointerType === 'touch') { if (this.app.ofKind('end').length) this.actions.addAttached(p); else this.actions.addLoose(p); } });
    el.addEventListener('pointerenter', () => this.app.hint(info));
    el.addEventListener('pointerleave', () => this.app.hint(''));
    this.entries.push({ id: p.id, badge });
    return el;
  }
  touchStart(e, p) {
    const move = (q) => {
      const dx = q.clientX - e.clientX, dy = q.clientY - e.clientY;
      if (Math.hypot(dx, dy) < 10) return;
      stop();
      if (Math.abs(dx) > Math.abs(dy)) this.input.paletteDrag(p, e, () => {});
    };
    const stop = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop); };
    addEventListener('pointermove', move); addEventListener('pointerup', stop); addEventListener('pointercancel', stop);
  }
  keys(e) {
    const list = [...this.list.querySelectorAll('button')], i = list.indexOf(document.activeElement);
    if (i < 0 || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
    list[Math.max(0, Math.min(list.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))].focus();
    e.preventDefault();
    e.stopPropagation();
  }
  count() {
    const n = new Map();
    for (const p of this.app.doc.pieces) n.set(p.part, (n.get(p.part) || 0) + 1);
    for (const e of this.entries || []) { const c = n.get(e.id) || 0; e.badge.hidden = !c; e.badge.textContent = c; e.badge.title = `${c} in this plan`; }
  }
}
