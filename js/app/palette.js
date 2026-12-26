// The track palette: tabs for open libraries, search, groups and to-scale outlines.
import { h, $ } from './dom.js';
import { icon } from './icons.js';
import { KIND_GROUPS, KIND_NAMES, outline, describePart } from '../core/parts.js';
import { packNote } from '../core/partslist.js';
import { chainBox } from '../core/path.js';
import { emptyBox } from '../core/geom.js';
import { chainPath, n4 } from '../export/svg.js';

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
const shapeKey = (p) => JSON.stringify([p.kind, p.side, p.group, p.ends, p.minLength, p.maxLength, p.stockLength, p.routes.map((r) => r.segs)]);

export class Palette {
  constructor(app, input, actions) {
    Object.assign(this, { app, input, actions, folded: new Set(), expanded: new Set() });
    this.tabs = $('#lib-tabs');
    this.list = $('#lib-list');
    this.search = $('#lib-search');
    this.search.addEventListener('input', () => this.build());
    this.search.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.search.value) { this.search.value = ''; this.build(); e.stopPropagation(); } });
    app.on('libs load unit', () => this.build());
    app.on('doc', () => this.count());
    this.list.addEventListener('keydown', (e) => this.keys(e));
  }
  get lib() { return this.app.libs.get(this.app.activeLib); }
  build() {
    const { app } = this;
    this.tabs.replaceChildren(...app.openLibs.map((id) => {
      const l = app.libs.get(id), on = id === app.activeLib;
      return h('div', { class: `lib-tab ${on ? 'on' : ''}` },
        h('button', { type: 'button', role: 'tab', 'aria-selected': String(on), title: `${l.name}, scale ${l.scale}`, onclick: () => { app.activeLib = id; app.openLibrary(id); } }, l.name),
        h('button', { type: 'button', class: 'x', title: `Close ${l.name}`, 'aria-label': `Close ${l.name}`, onclick: () => app.closeLibrary(id) }, icon('close', 12)));
    }));
    this.entries = [];
    const lib = this.lib, q = this.search.value.trim().toLowerCase();
    if (!lib) { this.list.replaceChildren(h('p', { class: 'empty' }, 'No library is open. Choose a track system on the Libraries tab.')); return; }
    const words = q.split(/\s+/).filter(Boolean), hit = (p) => words.every((w) => {
      const n = parseFloat(w.replace(',', '.').replace(/^[rl](?=\d)/, ''));
      return `${p.number} ${p.name} ${KIND_NAMES[p.kind]} ${p.group || ''} ${p.nominal || ''} ${(p.aliases || []).join(' ')}`.toLowerCase().includes(w) || (/^[rl]?[\d.,]+$/.test(w) && [p.length, p.radius, p.innerRadius, p.stockLength].some((v) => v !== undefined && Math.abs(v - n) < 0.5));
    });
    const parts = lib.parts.filter((p) => (words.length ? hit(p) : !p.superseded));
    // One scale for the whole library, so that lengths can be compared by eye.
    const widest = Math.max(...lib.parts.filter((p) => p.kind !== 'flex').map((p) => { const b = emptyBox(); outline(p).forEach((r) => chainBox(r, b)); return b.x2 - b.x1; }), 1), k = (W - 10) / Math.min(widest, Math.max(420, lib.gauge * 25));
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
          return [h('div', { class: 'pwrap' }, this.entry(set[0], k), set.length > 1 ? h('button', { type: 'button', class: 'more', 'aria-expanded': String(open), title: open ? 'Hide the other versions' : `${set.length - 1} more with the same shape, for example with other sleepers`, 'aria-label': `Other versions of ${set[0].number}: ${set.length - 1}`, onclick: () => { if (open) this.expanded.delete(set[0].id); else this.expanded.add(set[0].id); this.build(); } }, open ? '−' : `+${set.length - 1}`) : null),
            open ? set.slice(1).map((p) => this.entry(p, k, true)) : null];
        }));
    });
    if (!out.length) out.push(h('p', { class: 'empty' }, `Nothing in ${lib.name} matches "${this.search.value.trim()}".`));
    else out.push(h('p', { class: 'source' }, `Dimensions: ${lib.source}.${lib.note ? ` ${lib.note}.` : ''} "≈" marks values that are derived or not confirmed by the maker.`));
    this.list.replaceChildren(...out);
    this.count();
  }
  entry(p, k, sub) {
    const info = `${p.number} ${p.name}: ${KIND_NAMES[p.kind].toLowerCase()}, ${describePart(p, this.app.unit)}${packNote(p) ? `, ${packNote(p)}` : ''}${p.note ? `. ${p.note}` : ''}${p.status === 'derived' ? '. Not confirmed by the maker' : ''}`;
    const badge = h('span', { class: 'badge', hidden: true });
    const el = h('button', { type: 'button', class: `part ${sub ? 'sub' : ''}`, 'data-part': p.id, title: `${info}\nClick: place it. Shift+click: attach it to the selected end. Drag: put it anywhere.`, 'aria-label': info }, partSvg(p, k), h('span', { class: 'ptext' }, h('span', { class: 'num' }, p.number, p.status === 'derived' ? h('span', { class: 'approx' }, '≈') : null), h('span', { class: 'nm' }, p.nominal && !p.name.includes(p.nominal) ? `${p.nominal} ${p.name}` : p.name)), badge);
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
