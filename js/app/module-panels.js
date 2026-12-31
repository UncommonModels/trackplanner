// The panels beside the plan for modules (rules) and set-ups (sizes, loops, gaps).
import * as D from '../core/doc.js';
import { h, $, button, checkBox, lengthBox, field, steadyPanel } from './dom.js';
import { count } from './panels.js';
import { checkModule, summary, STATE_NAMES } from '../modules/rules.js';
import { results, fillerFor } from '../modules/setup.js';
import { profileOf } from '../modules/profile.js';
import { formatArea, formatLength, isImperial } from '../core/units.js';

const ORDER = ['error', 'warning', 'advice', 'hand', 'waived', 'info', 'pass'];
export const AID = 'A planning aid. The published standard decides.';

class Panel {
  constructor(app, view, modules, box, body) {
    Object.assign(this, { app, view, modules, box: $(box), el: $(body) });
    this.replace = steadyPanel(this.el, () => app.doc.meta.id);
    app.on('doc load unit', () => { clearTimeout(this.timer); this.timer = setTimeout(() => this.build(), 60); });
  }
}

export class RulesPanel extends Panel {
  constructor(app, view, modules) { super(app, view, modules, '#rules-box', '#rules'); this.opened = new Set(); }
  show(r) {
    const { app, view } = this;
    if (r.ids.length) { app.select(r.ids.map((id) => ({ kind: 'piece', id }))); const b = D.unionBox(app.doc, r.ids); view.centreOn((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2); } else if (r.at) view.centreOn(r.at.x, r.at.y);
  }
  build() {
    const { app } = this, m = app.doc.module, on = app.planKind === 'module';
    this.box.hidden = !on;
    document.body.classList.toggle('has-module', on);
    if (!on) { this.replace(); return; }
    const start = performance.now(), { rows, counts, unknown } = checkModule(app.doc, app.unit), profile = profileOf(m.standard, m.class);
    this.took = performance.now() - start;
    if (unknown) { this.replace(h('p', { class: 'empty' }, `This planner has no rules for the standard "${m.standard}".`)); return; }
    const s = summary(counts), by = ORDER.map((k) => rows.filter((r) => r.state === k)), scroll = this.box.scrollTop;
    const entry = (r) => {
      const can = r.ids.length || r.at, url = r.rule.url || (r.rule.level === 'own' ? null : profile.url), limit = r.rule.original && r.rule.check !== 'note' ? `Rule: ${r.rule.original}` : '';
      return h('li', { class: `rule ${r.state}`, 'data-rule': r.rule.id },
        h('button', { type: 'button', class: 'rmain', disabled: !can, title: can ? 'Show it on the plan' : '', onclick: () => this.show(r) }, h('span', { class: 'lvl' }, STATE_NAMES[r.state]), h('span', { class: 'what' }, h('strong', null, r.rule.title), r.value ? h('span', null, r.value) : null, limit ? h('span', { class: 'dim' }, limit) : null)),
        h('div', { class: 'rfoot' }, url ? h('a', { href: url, target: '_blank', rel: 'noopener' }, r.cite) : h('span', { class: 'dim' }, r.cite === 'Planner' ? 'Planner note' : r.cite),
          r.state === 'hand' || (r.state === 'pass' && m.manualChecks[r.rule.id]) ? checkBox('Checked', !!m.manualChecks[r.rule.id], (v) => this.modules.tick(r.rule.id, v), { disabled: app.readOnly, 'aria-label': `Checked: ${r.rule.title}` }) : null,
          (r.state === 'error' || r.state === 'warning') && r.rule.level !== 'own' && !app.readOnly ? h('button', { type: 'button', class: 'link', onclick: () => this.modules.accept(r) }, 'Accept deviation') : null,
          r.waiver ? [h('span', null, r.waiver.reason || 'no reason given'), h('button', { type: 'button', class: 'link', onclick: () => this.modules.unaccept(r.rule.id) }, 'Withdraw')] : null));
    };
    const group = (key, title, list, open) => (list.length ? h('details', { class: 'sub', open: open || this.opened.has(key), ontoggle: (e) => { if (e.currentTarget.open) this.opened.add(key); else this.opened.delete(key); } }, h('summary', null, title), h('ul', { class: 'rules' }, list.map(entry))) : null);
    this.replace(
      h('p', { class: `verdict ${s.state}`, role: 'status' }, h('strong', null, s.text), s.hand ? h('span', null, s.hand) : null),
      h('ul', { class: 'rules' }, [...by[0], ...by[1], ...by[2], ...by[4]].map(entry)),
      ...[group('hand', `To check by hand (${by[3].length})`, by[3]), group('pass', `Met (${by[6].length})`, by[6]), group('info', `Notes (${by[5].length})`, by[5])].filter(Boolean),
      h('p', { class: 'tip' }, `${AID} `, h('a', { href: profile.url, target: '_blank', rel: 'noopener' }, `${profile.name} ${profile.version}`)));
    this.box.scrollTop = scroll;
  }
}

export class ResultsPanel extends Panel {
  constructor(app, view, modules) { super(app, view, modules, '#results-box', '#results'); }
  build() {
    const { app, view } = this, on = app.planKind === 'setup';
    this.box.hidden = !on;
    document.body.classList.toggle('has-setup', on);
    if (!on) { this.replace(); return; }
    const r = results(app.doc, app.unit), len = (v) => app.len(v), row = (a, b, t) => h('div', { class: 'row' }, h('span', { class: 'field-label' }, a), h('span', { class: 'value', title: t || '' }, b));
    if (!r.count) { this.replace(h('p', { class: 'empty' }, 'Add modules from the palette.')); return; }
    const walk = app.doc.setup.walkway ?? 914.4, [w, t] = r.size.size, same = Math.abs(r.size.tight[0] - Math.max(w, t)) < 1 && Math.abs(r.size.tight[1] - Math.min(w, t)) < 1;
    const loops = r.tracks.filter((q) => q.loop).length, ends = D.openEnds(app.doc), go = (id, end) => () => { const e = D.endPose(app.doc, id, end); app.select({ kind: 'end', id, end }); view.ensureVisible(e.x, e.y); };
    const name = (id) => { const p = D.pieceOf(app.doc, id); return p.label || D.partOf(app.doc, p).number; };
    const gap = r.gaps[0], fill = gap && fillerFor(app.doc, gap), bad = r.issues.filter((i) => i.level !== 'info'), part = r.open.filter((o) => o.joined);
    this.replace(...[
      gap ? h('div', { class: 'info gap' }, h('strong', null, `Closure gap ${len(gap.distance)}`), h('p', null, `${len(Math.abs(gap.along))} ${gap.along < 0 ? 'overlap ' : ''}along the track, ${len(Math.abs(gap.across))} across, ${Math.abs(gap.angle).toFixed(2)}°.`), fill ? h('p', null, `${formatLength(fill.total, 'mm', 0)} = ${fill.count} × S33 (33 mm) per track. Put the filler track beside ${fill.beside.slice(0, 4).join(', ') || 'a straight module on the shorter side'}.`) : null, button({ label: 'Show', onclick: go(gap.from.id, gap.from.end) })) : null,
      row('Size', app.size(w, t)), same ? null : row('Smallest rectangle', app.size(...r.size.tight), 'At any angle'), row('Area of the boards', formatArea(r.size.area, app.unit)), row('With walkway', app.size(w + 2 * walk, t + 2 * walk)),
      field('Walkway', lengthBox(walk, app.unit, (v) => app.commit('Walkway', { ...app.doc, setup: { ...app.doc.setup, walkway: v } }), { min: 0, max: 10000, label: 'Walkway', disabled: app.readOnly })),
      row('Modules', String(r.count)), row('Loops', String(loops + r.tracks.filter((q) => q.turns > 1).length)), r.heights && r.heights[1] > 1 ? row(profileOf(app.doc.setup.standard)?.maxHeight ? 'Rail height' : 'Heights', r.heights[0] === r.heights[1] ? len(r.heights[0]) : `${len(r.heights[0])} to ${len(r.heights[1])}`) : null,
      r.bridgeRails ? row('Bridge rails', `${r.bridgeRails} of ${isImperial(app.unit) ? '2 in' : '50.8 mm'}`, 'Two per track and joint') : null,
      h('h3', null, 'Through tracks'), h('ul', { class: 'plain' }, r.tracks.map((q, i) => h('li', null, `${i + 1}. ${len(q.len)}, ${q.loop ? 'a loop' : q.turns > 1 ? 'there and back between two balloon loops' : q.turns ? 'from an end to a balloon loop and back' : 'from end to end'} through ${count(q.modules, 'module')}`))),
      ends.length + part.length ? [h('h3', null, `Open ends (${ends.length + part.length})`), h('ul', { class: 'plain' }, [...ends.map((e) => ({ id: e.id, end: e.end, text: `${name(e.id)}, end ${e.end}` })), ...part.map((o) => ({ id: o.id, end: o.face, track: true, text: `${name(o.id)}, track ${o.lane}: nothing connects to it` }))].slice(0, 40).map((e) => h('li', null, h('button', { type: 'button', class: 'link', onclick: e.track ? () => { app.select({ kind: 'piece', id: e.id }); } : go(e.id, e.end) }, e.text))))] : null,
      bad.length ? [h('h3', null, `Problems (${bad.length})`), h('ul', { class: 'plain issues' }, bad.slice(0, 12).map((i) => h('li', { class: i.level }, h('button', { type: 'button', class: 'link', onclick: () => { app.select([...new Set(i.ids)].map((id) => ({ kind: 'piece', id }))); view.centreOn(i.x, i.y); } }, `${i.text}${i.count > 1 ? ` (${i.count} times)` : ''}`))))] : null,
      h('p', { class: 'tip' }, AID)].flat().filter(Boolean));
  }
}
