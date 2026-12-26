// Dialogs and lists that belong to the whole plan rather than to the selection.
import * as D from '../core/doc.js';
import * as H from '../core/heights.js';
import { joinEnds } from '../core/join.js';
import { partsList, toCsv, toTsv, packNote } from '../core/partslist.js';
import { fileName } from '../core/file.js';
import { UNITS, formatExact, isImperial } from '../core/units.js';
import { placeChain } from '../core/path.js';
import { boxOk, wrap180, dist } from '../core/geom.js';
import { h, $, dialog, field, lengthBox, numberBox, selectBox, checkBox, confirmBox, alertBox, showMenu, button, download, keyText } from './dom.js';
import { COLORS, decodeImages, pathsOf } from './draw.js';
import { gradeText, count } from './panels.js';
import { contentBox } from '../export/print.js';
import { SIDE_SLOPE } from '../core/terrain.js';
import { printDialog } from './printing.js';
import { flatten } from '../modules/convert.js';
import { results } from '../modules/setup.js';

const GAUGE = (s) => `${s}  (1:${D.SCALES[s][0]}, gauge ${D.SCALES[s][1]} mm)`;
const SHAPES = { arc: 'Arc and straights', scurve: 'S-curve', smooth: 'Smooth flex' };

export class UI {
  constructor(app, view, act) { Object.assign(this, { app, view, act }); }
  get doc() { return this.app.doc; }
  len(v) { return this.app.len(v); }
  get base() { return fileName(this.doc.meta.title); }

  // ---- plans ----
  async mayLeave() { return !this.app.history.dirty || confirmBox('Unsaved changes', 'The current plan has changes that are not saved in a file. It stays available under Recent for now. Continue?', 'Continue'); }
  async newPlan() {
    if (!await this.mayLeave()) return;
    const { app } = this, title = h('input', { type: 'text', maxLength: 120, placeholder: 'Untitled plan' });
    let picked = false, sized = false, w, t;
    const size = ([a, b]) => {
      const box = (v, label) => lengthBox(v, unit.value, () => { sized = true; }, { min: 100, max: 1e5, label }), W = box(a, 'Width'), T = box(b, 'Depth');
      w?.replaceWith(W); t?.replaceWith(T);
      w = W; t = T;
    };
    const again = () => size(sized ? [w.current ?? 2400, t.current ?? 1200] : D.defaultArea(scale.value, isImperial(unit.value)));
    const unit = selectBox(Object.entries(UNITS).map(([k, v]) => [k, v.label]), app.unit, () => { picked = true; again(); });
    const libs = h('div', { class: 'checks', onchange: () => suggest() }), scale = selectBox(Object.keys(D.SCALES).sort((a, b) => D.SCALES[a][0] < D.SCALES[b][0] ? -1 : 1).map((s) => [s, GAUGE(s)]), this.doc.settings.scale, () => { list(); suggest(); again(); });
    again();
    const table = checkBox('Add a table top of this size', true);
    // A library may prefer a unit, but only as long as the visitor has never chosen one.
    const suggest = () => {
      if (picked || app.unitChosen) return;
      const on = libs.querySelector('input:checked'), u = app.libraryIndex.find((l) => l.id === on?.value)?.unit || app.unit;
      if (u !== unit.value) { unit.value = u; again(); }
    };
    const list = () => {
      const s = scale.value, fit = app.libraryIndex.filter((l) => l.scale === s || (['H0', '00'].includes(s) && ['H0', '00'].includes(l.scale)) || l.id === 'generic');
      libs.replaceChildren(...fit.map((l) => { const c = checkBox(`${l.name} (${l.parts})`, app.openLibs.includes(l.id) || l === fit[0]); c.input.value = l.id; return c; }));
    };
    list();
    suggest();
    const ok = await dialog({ title: 'New plan', body: [field('Name', title), field('Scale', scale), field('Lengths in', unit), field('Width', w), field('Depth', t), table, h('fieldset', null, h('legend', null, 'Track libraries to open'), libs)], buttons: [{ label: 'Cancel', value: false }, { label: 'Create', primary: true, run: () => w.current !== null && t.current !== null }] });
    if (!ok) return;
    let d = D.newDoc({ scale: scale.value, workArea: [w.current, t.current], title: title.value.trim(), app: app.config.name });
    d.settings.displayUnit = unit.value;
    app.setUnit(unit.value, { chosen: picked || !!app.unitChosen });
    if (table.input.checked) d = D.addObject(d, 'tableTops', { points: [[0, 0], [w.current, 0], [w.current, t.current], [0, t.current]], z: 0, name: '' }).doc;
    const want = [...libs.querySelectorAll('input:checked')].map((i) => i.value);
    // Start with the fit tolerance that the chosen track needs.
    for (const id of want) try { const l = await app.loadLibrary(id); if (l.fitTolerance > d.settings.fitTolerance.distance) d.settings.fitTolerance = { ...d.settings.fitTolerance, distance: l.fitTolerance }; } catch { /* reported when it is opened below */ }
    app.load(d);
    app.openLibs = [];
    for (const id of want) await app.openLibrary(id, { show: id === want[0] });
    this.view.fitPlan();
  }
  async examples() {
    if (!await this.mayLeave()) return;
    const { app } = this, list = await (await fetch(new URL('index.json', app.config.examples))).json();
    const pick = (e) => async () => { d.finish(null); try { await this.openExample(e.file); } catch { app.say('The example could not be loaded.', 'warn'); } };
    let d;
    await dialog({ title: 'Example layouts', onopen: (q) => { d = q; }, body: h('div', { class: 'cards' }, list.map((e) => h('button', { type: 'button', class: 'card-tp', onclick: pick(e) }, h('img', { src: new URL(e.image, app.config.examples).href, alt: '', width: '220', height: '130' }), h('strong', null, e.title), h('span', null, e.text)))) });
  }
  async openExample(file) {
    const res = await fetch(new URL(file, this.app.config.examples));
    if (!res.ok) throw new Error('missing');
    await this.files.loadText(await res.text(), { example: true });
  }
  async versions() {
    const list = await this.files.versions();
    let d;
    const rows = list.map((v) => h('tr', null, h('td', null, h('strong', null, v.title || 'Untitled plan')), h('td', null, new Date(v.time).toLocaleString()), h('td', { class: 'num' }, count(v.pieces, 'piece')), h('td', null, button({ label: 'Open', onclick: async () => { if (!await this.mayLeave()) return; d.finish(null); await this.files.loadText(v.text, { stored: true }); } }), ' ', button({ label: 'Delete', cls: 'flat', onclick: async (e) => { const tr = e.currentTarget.closest('tr'); await this.files.forget(v.key); tr.remove(); } }))));
    await dialog({ title: 'Recent plans', cls: 'wide', onopen: (q) => { d = q; }, body: [h('p', null, 'Your work is kept in this browser as you go: up to ten versions of each plan. Clearing the browser data deletes them, so save important plans as files.'), rows.length ? h('div', { class: 'scroll' }, h('table', { class: 'list' }, h('tbody', null, rows))) : h('p', { class: 'empty' }, 'Nothing has been kept yet.')] });
  }
  async notes() {
    const { app } = this, d = this.doc, title = h('input', { type: 'text', value: d.meta.title, maxLength: 120 }), ta = h('textarea', { rows: 10 }, d.meta.notes || '');
    if (await dialog({ title: 'Plan notes', cls: 'wide', body: [field('Name', title), field('Notes', ta)], buttons: [{ label: 'Cancel', value: false }, { label: 'OK', primary: true }] }) && (title.value.trim() !== d.meta.title || ta.value !== d.meta.notes)) app.commit('Plan notes', { ...d, meta: { ...d.meta, title: title.value.trim(), notes: ta.value } });
  }
  async settings() {
    const { app } = this, d = this.doc, s = d.settings, u = app.unit, L = (k, v, label, min = 0) => (b[k] = lengthBox(v, u, null, { min, max: 1e6, label })), N = (k, v, label, o) => (b[k] = numberBox(v, null, { label, ...o })), b = {};
    const scale = selectBox(Object.keys(D.SCALES).sort((x, y) => D.SCALES[x][0] < D.SCALES[y][0] ? -1 : 1).map((q) => [q, GAUGE(q)]), s.scale, () => { D.defaultRadii(D.SCALES[scale.value][1]).forEach((r, i) => b[`r${i}`].set(r)); b.clear.set(D.defaultClearance(scale.value)); });
    const unit = selectBox(Object.entries(UNITS).map(([k, v]) => [k, v.label]), u), gu = selectBox([['%', 'Percent'], ['‰', 'Per mille']], s.gradeUnit), yUp = checkBox('Measure Y upwards from the bottom edge', s.yUp);
    const body = h('div', { class: 'columns' },
      h('fieldset', null, h('legend', null, 'Plan'), field('Scale', scale, 'Changing it also resets the limits below'), field('Width', L('w', s.workArea[0], 'Width', 100)), field('Depth', L('t', s.workArea[1], 'Depth', 100)), field('Lengths in', unit), field('Decimals shown', N('dec', s.decimals, 'Decimals', { min: 0, max: 3, int: true })), yUp),
      h('fieldset', null, h('legend', null, 'Track limits'), field('Smallest radius, permitted', L('r0', s.minRadii[0], 'Smallest radius')), field('Better radius', L('r1', s.minRadii[1], 'Better radius')), field('Comfortable radius', L('r2', s.minRadii[2], 'Comfortable radius')), h('p', { class: 'hint' }, 'Other gauges in the plan use these values in proportion.'), field('Stock length of generic flex', L('stock', s.genericStock, 'Stock length', 50))),
      h('fieldset', null, h('legend', null, 'Heights'), field('Grade shown in', gu), field('Steep above (%)', N('caut', s.cautionGrade, 'Steep above', { min: 0, max: 30 })), field('Maximum grade (%)', N('max', s.maxGrade, 'Maximum grade', { min: 0, max: 30 })), field('Side slope of cuttings and banks', N('side', s.sideSlope || SIDE_SLOPE, 'Side slope', { min: 0.2, max: 5 }), 'Width for each 1 of height'), field('Smallest clearance', L('clear', s.minClearance, 'Smallest clearance'), 'Rail top to rail top, including the deck')),
      h('fieldset', null, h('legend', null, 'Fit tolerance'), field('Gap', L('fd', s.fitTolerance.distance, 'Gap')), field('Angle (°)', N('fa', s.fitTolerance.angle, 'Angle', { min: 0, max: 15 })), h('p', { class: 'hint' }, 'Ends closer than this connect without being moved. Kato N plans need ' + this.len(1) + '.')));
    if (!await dialog({ title: 'Plan settings', cls: 'wide', body, buttons: [{ label: 'Cancel', value: false }, { label: 'OK', primary: true, run: () => Object.values(b).every((x) => x.current !== null) }] })) return;
    const v = (k) => b[k].current;
    if (unit.value !== app.unit) app.setUnit(unit.value);
    const next = { ...s, scale: scale.value, decimals: v('dec'), workArea: [v('w'), v('t')], yUp: yUp.input.checked, minRadii: [v('r0'), v('r1'), v('r2')], genericStock: v('stock'), gradeUnit: gu.value, cautionGrade: v('caut'), maxGrade: v('max'), minClearance: v('clear'), ...(v('side') !== SIDE_SLOPE || s.sideSlope ? { sideSlope: v('side') } : {}), fitTolerance: { ...s.fitTolerance, distance: v('fd'), angle: v('fa') } };
    if (JSON.stringify(next) !== JSON.stringify(s)) app.commit('Plan settings', { ...d, settings: next });
  }

  // ---- lists ----
  async partsList() {
    const { app } = this, area = h('div', { class: 'scroll' }), foot = h('p', { class: 'info' });
    let list;
    const what = selectBox([['all', 'Whole plan'], ['visible', 'Visible layers'], ...(app.pieceIds.length ? [['sel', 'Selection']] : [])], 'all', () => show()), by = checkBox('Group by layer', false, () => show());
    let d;
    const show = () => {
      const flat = app.flat, pieces = what.value === 'sel' ? app.flatPieces : what.value === 'visible' ? flat.pieces.filter((p) => D.isVisible(flat, p)) : flat.pieces;
      list = partsList(flat, { pieces, byLayer: by.input.checked });
      let last = null;
      area.replaceChildren(h('table', { class: 'list' },
        h('thead', null, h('tr', null, ['Part number', 'Name', 'Buy', 'Placed', 'Each', 'Total', 'Note'].map((t, i) => h('th', { class: i > 1 && i < 6 ? 'num' : '', scope: 'col' }, t)))),
        h('tbody', null, list.rows.flatMap((r) => {
          const head = by.input.checked ? `${r.layer}: ${r.system}` : r.system, out = [];
          if (head !== last) { last = head; out.push(h('tr', { class: 'head' }, h('th', { colSpan: 7, scope: 'rowgroup' }, head))); }
          out.push(h('tr', { class: 'click', title: 'Show these pieces on the plan', onclick: () => { d.finish(null); app.select([...new Set(r.ids.map((id) => D.pieceOf(app.flat, id).of || id))].map((id) => ({ kind: 'piece', id }))); const b = this.view.selectionBox(); if (boxOk(b)) this.view.fitBox(b, 80); } },
            h('td', null, h('button', { type: 'button', class: 'link' }, r.number)), h('td', null, r.name === r.number ? '' : r.name), h('td', { class: 'num strong' }, r.count), h('td', { class: 'num' }, r.placed), h('td', { class: 'num' }, this.len(r.each)), h('td', { class: 'num' }, this.len(r.total)), h('td', null, packNote(r.part) || (r.part.kind === 'flex' ? `${r.stock} by length` : ''))));
          return out;
        }))));
      foot.replaceChildren(`${count(list.pieces, 'piece')}, ${count(list.turnouts, 'turnout or slip', 'turnouts and slips')}, ${this.len(list.length)} of track.`, ...(list.packs.length ? [h('br'), `Packs to buy for pieces without an order number of their own: ${list.packs.map((k) => `${k.count} × ${k.number} (for ${k.of.join(', ')})`).join('; ')}.`] : []));
    };
    show();
    await dialog({ title: 'Parts list', cls: 'wide', onopen: (q) => { d = q; }, body: [h('div', { class: 'bar' }, field('Count', what), by), area, foot], buttons: [
      { label: 'Copy', run: () => { navigator.clipboard.writeText(toTsv(list, by.input.checked, app.unit)).then(() => app.say('Copied. Paste it into a spreadsheet.'), () => app.say('The browser did not allow copying. Use CSV instead.', 'warn')); return false; } },
      { label: 'CSV', run: () => { download(`${this.base} parts.csv`, `\ufeff${toCsv(list, by.input.checked, app.unit)}`, 'text/csv'); return false; } },
      { label: 'Print', run: () => { this.printHtml(`Parts list: ${this.doc.meta.title || 'Untitled plan'}`, area, foot); return false; } }, { label: 'Close', primary: true }] });
  }
  printHtml(title, ...parts) {
    const root = $('#print-root');
    root.replaceChildren(h('div', { class: 'print-list' }, h('h1', null, title), ...parts.map((p) => p.cloneNode(true))));
    root.dataset.kind = 'list';
    const style = h('style', null, '@page { margin: 15mm }');
    document.head.append(style);
    addEventListener('afterprint', () => { root.replaceChildren(); style.remove(); }, { once: true });
    print();
  }
  warningList() {
    const box = $('#warnings'), on = box.hidden;
    box.hidden = !on;
    if (on) this.showWarnings(); else this.view.canvas.focus();
  }
  showWarnings() {
    const box = $('#warnings');
    if (box.hidden) return;
    const all = this.act.warnings(), rank = { error: 0, warning: 1, advice: 2 }, seen = this.app.show.advice ? all : all.filter((w) => w.level !== 'advice'), more = all.length - seen.length;
    const list = [...seen].sort((a, b) => rank[a.level] - rank[b.level]);
    const kept = box.querySelector('.scroll')?.scrollTop || 0;
    box.replaceChildren(h('header', null, h('h2', null, `Warnings (${list.length})`), button({ label: 'Close', icon: 'close', iconOnly: true, cls: 'flat', onclick: () => this.warningList() })),
      h('div', { class: 'scroll' }, list.length ? h('ul', null, list.slice(0, 500).map((w) => h('li', null, h('button', { type: 'button', class: w.level, onclick: () => { this.app.select([...w.pieces.map((id) => ({ kind: 'piece', id })), ...(this.app.doc.setup ? [] : w.objects || []).map((id) => ({ kind: 'object', id }))]); this.view.centreOn(w.x, w.y); } }, h('span', { class: 'lvl' }, { error: 'Problem', warning: 'Warning', advice: 'Advice' }[w.level]), w.text), w.fix && !this.app.doc.setup && !this.app.readOnly ? h('button', { type: 'button', class: 'link fix', onclick: () => { this.act.fixWarning(w); this.showWarnings(); } }, w.fix.label) : null))) : h('p', { class: 'empty' }, 'No problems found.')),
      h('footer', null, checkBox(more ? `Show advice (${more} more)` : 'Show advice', this.app.show.advice, (v) => { this.app.setShow('advice', v); this.showWarnings(); })));
    box.querySelector('.scroll').scrollTop = kept;
  }
  async sections() {
    const { app } = this, area = h('div', { class: 'scroll' });
    let d;
    const show = () => {
      const len = new Map();
      for (const p of this.doc.pieces) for (const r of D.geomOf(this.doc, p).routes) { const s = p.sections?.[r.id]; if (s) { const q = len.get(s) || { n: 0, ids: new Set() }; q.n += r.len; q.ids.add(p.id); len.set(s, q); } }
      const set = (id, c, label) => { app.commit(label, { ...this.doc, sections: this.doc.sections.map((s) => (s.id === id ? { ...s, ...c } : s)) }); show(); };
      area.replaceChildren(this.doc.sections.length ? h('table', { class: 'list' }, h('thead', null, h('tr', null, ['', 'Name', 'Purpose', 'Pieces', 'Length', ''].map((t) => h('th', null, t)))), h('tbody', null, this.doc.sections.map((s) => {
        const q = len.get(s.id) || { n: 0, ids: new Set() }, c = h('input', { type: 'color', value: s.color, 'aria-label': `Colour of ${s.name}`, onchange: () => set(s.id, { color: c.value }, 'Section colour') }), n = h('input', { type: 'text', value: s.name, maxLength: 80, 'aria-label': 'Name', onchange: () => set(s.id, { name: n.value.trim() || s.name }, 'Rename section') }), p = h('input', { type: 'text', value: s.purpose || '', maxLength: 200, 'aria-label': 'Purpose', onchange: () => set(s.id, { purpose: p.value.trim() }, 'Section purpose') });
        return h('tr', null, h('td', null, c), h('td', null, n), h('td', null, p), h('td', { class: 'num' }, q.ids.size), h('td', { class: 'num' }, this.len(q.n)), h('td', null, button({ label: 'Show', cls: 'flat', onclick: () => { d.finish(null); app.select([...q.ids].map((id) => ({ kind: 'piece', id }))); } }), button({ label: 'Delete', cls: 'flat', onclick: () => { const drop = (o) => { const { [Object.keys(o).find((k) => o[k] === s.id)]: _, ...rest } = o; return Object.values(rest).includes(s.id) ? drop(rest) : rest; }; app.commit('Delete section', { ...this.doc, sections: this.doc.sections.filter((x) => x !== s), pieces: this.doc.pieces.map((x) => (x.sections && Object.values(x.sections).includes(s.id) ? { ...x, sections: drop(x.sections) } : x)) }); show(); } })));
      }))) : h('p', { class: 'empty' }, 'There are no sections yet. Mark joints as isolated, select track and choose "New section" on the Track tab.'));
    };
    show();
    await dialog({ title: 'Electrical sections', cls: 'wide', onopen: (q) => { d = q; }, body: [area] });
  }
  layerMenu(e) {
    const r = e.currentTarget.getBoundingClientRect(), l = this.doc.layers;
    showMenu(r.left, r.bottom, l.map((q) => ({ label: q.name, checked: this.app.pieces.concat(this.app.objects.map((o) => o.obj)).every((o) => o.layer === q.id), run: () => this.act.moveToLayer(q.id) })), e.currentTarget);
  }

  // ---- join ends ----
  joinEnds() {
    const { app } = this, e = app.ofKind('end');
    if (e.length === 2) { this.joinPair(e[0], e[1]); return; }
    let first = e[0] || null;
    app.input.setTool({
      name: 'join', cursor: 'crosshair', hint: first ? 'Now click the other open end' : 'Click the first open end',
      click: (p) => {
        const s = app.view.hit(...app.view.toScreen(...p));
        if (s?.kind !== 'end') { app.hint('Please click an open end'); return; }
        if (!first) { first = s; app.select({ kind: 'end', id: s.id, end: s.end }); app.hint('Now click the other open end'); return; }
        if (s.id === first.id && s.end === first.end) return;
        const a = first;
        app.input.setTool(null);
        app.select([{ kind: 'end', id: a.id, end: a.end }, { kind: 'end', id: s.id, end: s.end }]);
        this.joinPair(a, s);
      },
    });
  }
  async joinPair(a, b) {
    const { app, view } = this, d = this.doc, ea = D.endPose(d, a.id, a.end), eb = D.endPose(d, b.id, b.end), tol = d.settings.fitTolerance, pa = D.partOf(d, D.pieceOf(d, a.id)), pb = D.partOf(d, D.pieceOf(d, b.id));
    if (pa.rails !== pb.rails) { app.say('Three-rail and two-rail track cannot be joined.', 'warn'); return; }
    if (pa.gauge !== pb.gauge) { app.say(`These ends have different gauges: ${formatExact(pa.gauge, app.unit)} and ${formatExact(pb.gauge, app.unit)}.`, 'warn'); return; }
    if (dist(ea.x, ea.y, eb.x, eb.y) <= tol.distance && Math.abs(wrap180(ea.h + 180 - eb.h)) <= tol.angle) { app.commit('Connect', D.connect(d, [a.id, a.end], [b.id, b.end])); app.hint('The ends already fit and are now connected'); return; }
    const parts = this.act.flexParts(a);
    if (!parts.length) { app.say(pa.rails === 3 ? 'There is no flex track for this three-rail system. Close the gap with fitters.' : 'Open a library with flex track for this gauge first, for example "Generic flex track".', 'warn'); return; }
    const all = Object.fromEntries(Object.keys(SHAPES).map((s) => [s, joinEnds(ea, eb, { shape: s })[0]]).filter(([, r]) => r));
    const best = joinEnds(ea, eb)[0], auto = best?.shape;
    if (!auto) { app.say('No track can be laid between these ends.', 'warn'); return; }
    const u = app.unit, info = h('p', { class: 'info' }), shape = selectBox(Object.keys(all).map((s) => [s, SHAPES[s]]), auto in all ? auto : Object.keys(all)[0], () => { r.set(all[shape.value].minR); r.disabled = shape.value === 'smooth'; show(); });
    const which = selectBox(parts.map((p) => [p.id, `${p.system}: ${p.name}`]), parts[0].id, () => show()), r = lengthBox(Math.min(1e6, all[shape.value].minR), u, () => show(), { min: 1, max: 1e6, live: true, label: 'Radius' });
    r.disabled = shape.value === 'smooth';
    let sol;
    const show = () => {
      const top = all[shape.value].minR, R = r.current;
      sol = R === null ? null : shape.value === 'smooth' || Math.abs(R - top) < 0.01 || R > top ? all[shape.value] : joinEnds(ea, eb, { shape: shape.value, radius: R })[0];
      const lim = d.settings.minRadii[0] * (pa.gauge / D.SCALES[d.settings.scale][1]), bad = sol && sol.minR < lim - 1e-6;
      if (sol) { const n = Math.ceil(sol.length / D.maxLength(d.settings, app.findPart(which.value)) - 1e-9); info.textContent = `Length ${this.len(sol.length)}, smallest radius ${sol.minR > 1e6 ? 'straight' : this.len(sol.minR)}, ${n} ${n === 1 ? 'length' : 'lengths'} of flex.${R > top + 0.01 ? ` The largest radius that fits is ${this.len(top)}.` : ''}${bad ? ' This is tighter than the smallest permitted radius.' : ''}`; } else info.textContent = 'No solution with this radius.';
      info.classList.toggle('warn', !sol || bad);
      const g = sol && pathsOf({ routes: [{ segs: placeChain(sol.segs, ea) }] }, pa.gauge);
      view.overlay = (ctx, px) => { if (!g) return; ctx.strokeStyle = bad ? COLORS.warn : COLORS.target; ctx.globalAlpha = 0.35; ctx.lineWidth = Math.max(6 * px, pa.gauge * 1.6); ctx.stroke(g.centre); ctx.globalAlpha = 1; ctx.lineWidth = 2 * px; ctx.stroke(g.rails); };
      view.redraw();
    };
    show();
    const ok = await dialog({ title: 'Join ends', cls: 'side', body: [field('Shape', shape), field('Radius', r, 'Starts with the largest that fits'), field('Track to use', which), info], buttons: [{ label: 'Cancel', value: false }, { label: 'Join', primary: true, run: () => !!sol }] });
    view.overlay = null;
    view.redraw();
    if (!ok) return;
    const n = D.addPiece(this.doc, app.findPart(which.value), { x: ea.x, y: ea.y, h: ea.h }, { shape: { segs: sol.segs } });
    app.commit('Join ends', D.connect(D.connect(n.doc, [a.id, a.end], [n.piece.id, 'A']), [n.piece.id, 'B'], [b.id, b.end]), { select: { kind: 'piece', id: n.piece.id } });
  }

  // ---- profile ----
  async profile() {
    const { app } = this, path = D.asPath(this.doc, app.pieceIds);
    if (!path) { app.say('Select one unbranched run of connected track.', 'warn'); return; }
    const W = 760, T = 300, m = [54, 20, 34, 20], NS = 'http://www.w3.org/2000/svg', wrap = h('div', { class: 'profile' });
    const s = (t, a, text) => { const e = document.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); if (text !== undefined) e.textContent = text; return e; };
    const info = h('p', { class: 'info' }, 'Filled points are fixed heights: drag them up or down. Empty points are calculated.');
    const draw = () => {
      const d = this.doc, H0 = H.heightsOf(d), pts = [];
      let at = 0;
      path.forEach((q, i) => { if (!i) pts.push({ s: 0, id: q.id, end: q.from }); at += q.len; pts.push({ s: at, id: q.id, end: q.to, len: q.len }); });
      for (const p of pts) { p.z = H0.z(p.id, p.end); p.f = H0.fixed(p.id, p.end); }
      let lo = Math.min(...pts.map((p) => p.z)), hi = Math.max(...pts.map((p) => p.z));
      const pad = Math.max(10, (hi - lo) * 0.2);
      lo -= pad; hi += pad;
      const X = (v) => m[0] + (v / at) * (W - m[0] - m[1]), Y = (z) => T - m[2] - ((z - lo) / (hi - lo)) * (T - m[2] - m[3]);
      const svg = s('svg', { viewBox: `0 0 ${W} ${T}`, role: 'img', 'aria-label': 'Height along the selected track' });
      const step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find((k) => (hi - lo) / k <= 7) || 2000;
      for (let z = Math.ceil(lo / step) * step; z <= hi; z += step) svg.append(s('line', { x1: m[0], x2: W - m[1], y1: Y(z), y2: Y(z), class: 'gridline' }), s('text', { x: m[0] - 6, y: Y(z) + 4, 'text-anchor': 'end' }, this.len(z)));
      for (let k = 0; k <= 4; k++) svg.append(s('text', { x: X((at * k) / 4), y: T - 12, 'text-anchor': k === 0 ? 'start' : k === 4 ? 'end' : 'middle' }, this.len((at * k) / 4)));
      svg.append(s('polyline', { points: pts.map((p) => `${X(p.s)},${Y(p.z)}`).join(' '), class: 'curve' }));
      let shown = -99, g0 = null;
      pts.forEach((p, i) => { if (!i) return; const g = (100 * (p.z - pts[i - 1].z)) / p.len, x = (X(p.s) + X(pts[i - 1].s)) / 2; if ((g0 === null || Math.abs(g - g0) > 0.005) && x - shown > 60) { svg.append(s('text', { x, y: Math.min(Y(p.z), Y(pts[i - 1].z)) - 12, 'text-anchor': 'middle', class: Math.abs(g) > d.settings.maxGrade ? 'steep' : 'grade' }, gradeText(g, d.settings))); shown = x; } g0 = g; });
      for (const p of pts) {
        const c = s('circle', { cx: X(p.s), cy: Y(p.z), r: p.f ? 6 : 3, class: p.f ? (p.f.locked ? 'fixed locked' : 'fixed') : 'free' });
        c.append(s('title', {}, `${this.len(p.z)}${p.f ? p.f.locked ? ', locked' : ', fixed' : ''}`));
        if (p.f && !p.f.locked && !app.readOnly) c.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          c.setPointerCapture(e.pointerId);
          let z = p.z;
          const k = (hi - lo) / (T - m[2] - m[3]), y0 = e.clientY, f = T / svg.getBoundingClientRect().height;
          c.onpointermove = (q) => { z = Math.round((p.z - (q.clientY - y0) * f * k) * 2) / 2; c.setAttribute('cy', Y(z)); info.textContent = `Height ${this.len(z)}`; };
          c.onpointerup = () => { c.onpointermove = c.onpointerup = null; if (z !== p.z) app.commit('Change height', H.setHeight(this.doc, p.id, p.end, z)); draw(); };
        });
        svg.append(c);
      }
      wrap.replaceChildren(svg);
    };
    draw();
    await dialog({ title: 'Height profile', cls: 'wide', body: [wrap, info] });
  }

  // ---- export ----
  async exportOmrif() {
    const { exportOmrif, lossesOf } = await import('../export/omrif.js'), nums = checkBox('Put part numbers into the part names', false), { app } = this;
    const doc = this.app.flat, kind = app.planKind, names = checkBox('Put the module name before section names, as "Module: section"', false);
    const extra = { module: ['the outline of the module, its ends and the rule checks'], setup: ['which track belongs to which module, the outlines, the module ends and the rule checks', ...(results(this.doc).bridgeRails ? ['rail cut-backs: rails run through every module joint'] : [])], plan: [] }[kind];
    const list = h('ul', null, [...lossesOf(doc), ...extra].map((t) => h('li', null, t)));
    const ok = await dialog({ title: 'Export OMRIF', body: [h('p', null, 'OMRIF is an open format that carries the geometry of your track to train control and simulation programs. It is still new, so check what your program can read.'), h('p', null, 'The format has no place for the following, so the exported file leaves it out:'), list, h('p', null, 'Keep your own plan file too: this export cannot be opened here again.'), nums, kind === 'setup' && doc.sections.length ? names : null], buttons: [{ label: 'Cancel', value: false }, { label: 'Export', primary: true }] });
    if (!ok) return;
    const r = exportOmrif(flatten(this.doc, { prefix: names.input.checked }), { partNumbers: nums.input.checked });
    if (r.errors.length) {
      const own = r.errors.map((e) => ({ ...e, piece: doc.pieces.find((p) => p.id === e.guid) }));
      await alertBox('Nothing was exported', [h('p', null, 'The check before the export found these problems:'), h('ul', null, own.slice(0, 12).map((e) => h('li', null, `${e.piece ? `${D.partOf(doc, e.piece).number}: ` : ''}${e.text}`)))]);
      const ids = own.filter((e) => e.piece).map((e) => ({ kind: 'piece', id: e.piece.of || e.piece.id }));
      if (ids.length) app.select(ids);
      return;
    }
    download(`${this.base}.omrif`, r.text, 'application/json');
    app.say(`Exported ${r.data.layout.parts.length} parts and ${r.data.layout.connections.length} connections. All checks passed.`);
  }
  async exportSvg() {
    const { exportSvg } = await import('../export/svg.js'), scale = selectBox([['1', '1:1'], ['0.5', '1:2'], ['0.2', '1:5'], ['0.1', '1:10'], ['0.05', '1:20']], '1'), rails = checkBox('Draw both rails', true), labels = checkBox('Part numbers', false);
    if (await dialog({ title: 'Export SVG', body: [field('Scale', scale), rails, labels], buttons: [{ label: 'Cancel', value: false }, { label: 'Export', primary: true }] })) download(`${this.base}.svg`, exportSvg(this.app.flat, { scale: +scale.value, rails: rails.input.checked, labels: labels.input.checked, displayUnit: this.app.unit }), 'image/svg+xml');
  }
  async exportDxf() {
    const { exportDxf } = await import('../export/dxf.js'), rails = checkBox('Rails as well as centre lines', true);
    if (await dialog({ title: 'Export DXF', body: [h('p', null, 'A drawing in millimetres for CAD programs, with one layer for each layer of the plan.'), rails], buttons: [{ label: 'Cancel', value: false }, { label: 'Export', primary: true }] })) download(`${this.base}.dxf`, exportDxf(this.app.flat, { rails: rails.input.checked, displayUnit: this.app.unit }), 'application/dxf');
  }
  async exportPng() {
    const { app, view } = this, area = selectBox([['all', 'Whole plan'], ['view', 'What is on screen now']], 'all', () => tell()), res = numberBox(2, () => tell(), { min: 0.05, max: 20, live: true, label: 'Pixels per mm' }), clear = checkBox('Transparent background', false), info = h('p', { class: 'info' });
    const boxFor = () => {
      if (area.value === 'view') return view.visible;
      const b = contentBox(this.app.flat), p = 10;
      return { x1: b.x1 - p, y1: b.y1 - p, x2: b.x2 + p, y2: b.y2 + p };
    };
    const size = () => { const b = boxFor(); return [Math.round((b.x2 - b.x1) * res.current), Math.round((b.y2 - b.y1) * res.current)]; }, fits = ([w, t]) => w > 0 && t > 0 && w <= 16000 && t <= 16000 && w * t < 1.5e8;
    const tell = () => { if (res.current === null) return; const s = size(); info.textContent = fits(s) ? `${s[0]} × ${s[1]} pixels` : `${s[0]} × ${s[1]} pixels is too large. Use fewer pixels per mm.`; info.classList.toggle('warn', !fits(s)); };
    const b0 = boxFor();
    res.set(Math.min(2, +(8000 / Math.max(b0.x2 - b0.x1, b0.y2 - b0.y1)).toFixed(2)));
    tell();
    if (!await dialog({ title: 'Export PNG', body: [field('Area', area), field('Pixels per mm', res), clear, info], buttons: [{ label: 'Cancel', value: false }, { label: 'Export', primary: true, run: () => res.current !== null && fits(size()) }] })) return;
    await decodeImages(this.app.flat);
    const b = boxFor(), k = res.current, [w, t] = size(), c = h('canvas', { width: w, height: t }), ctx = c.getContext('2d');
    if (!clear.input.checked) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, t); }
    ctx.setTransform(k, 0, 0, k, -b.x1 * k, -b.y1 * k);
    view.paintPlan(ctx, 1 / Math.min(k, 2), b, { bare: true });
    const blob = await new Promise((ok) => { c.toBlob(ok, 'image/png'); });
    if (blob) download(`${this.base}.png`, blob); else app.say('The browser could not make a picture of this size.', 'warn');
  }
  print() { printDialog(this); }

  // ---- help ----
  help() {
    const keys = [['Click a palette piece', 'Place it'], ['Shift+click a palette piece', 'Attach it to the selected open end'], ['Space', 'Attach the last piece again'], ['T', 'Attach the last piece by its next end'], ['M', "Move the last piece to the neighbour's next end"], ['Tab, Shift+Tab', 'Next or previous open end'], ['Drag track', 'Move it with everything connected'], ['Alt+drag track', 'Detach the selection and move it'], ['Ctrl while dragging', 'Do not join'], ['R, Shift+R', 'Rotate by 90°. Right after adding a module: attach it by another end'], ['Arrow keys', 'Nudge by 1 mm or 1/16"; with Shift 10 mm or 1/2"'], ['Double-click track', 'Select the run up to the next turnout'], ['Triple-click track', 'Select everything connected'], ['Shift+click track', 'Select the shortest route to it'], ['Delete', 'Delete track, or disconnect a selected joint'], ['Wheel, Shift+wheel', 'Scroll'], ['Ctrl+wheel, pinch', 'Zoom'], ['Right-drag, Space+drag', 'Pan'], ['F, Shift+F', 'Fit the plan or the selection'], ['Ctrl+Plus, Ctrl+Minus, Ctrl+0', 'Zoom in, zoom out, life size'], ['H, G, L', 'Heights, grid, labels'], ['U', 'Next unit: mm, cm, inches, feet and inches'], ['Ctrl+Z, Ctrl+Y', 'Undo, redo'], ['Ctrl+S, Ctrl+O, Ctrl+P', 'Save, open, print'], ['Esc', 'Cancel or clear the selection']];
    const { name, guide } = this.app.config;
    dialog({ title: `Help for ${name}`, cls: 'wide', body: [h('p', null, h('a', { href: guide, target: '_blank', rel: 'noopener' }, 'Read the guide'), ' for a tour of planning a first layout.'), h('div', { class: 'keys' }, keys.map(([k, t]) => h('div', null, h('kbd', null, keyText(k)), h('span', null, t)))), h('h3', null, 'About'), h('p', null, `${name} runs entirely in your browser. Plans stay on this device; nothing is sent anywhere. It is open source under the MIT licence.`), h('p', null, 'It is an independent program. It is not affiliated with or endorsed by any track manufacturer or by the makers of other planning software. Product names are used only to identify the track. Check critical dimensions before you buy or cut.')] });
  }
}
