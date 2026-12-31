// Dialogs and commands for modules and set-ups.
import * as D from '../core/doc.js';
import { parsePlan, serialise, fileName, EXTENSION } from '../core/file.js';
import { partsList } from '../core/partslist.js';
import { formatLength, isImperial } from '../core/units.js';
import { h, $, dialog, field, lengthBox, numberBox, selectBox, checkBox, confirmBox, alertBox, button, download, pickFile } from './dom.js';
import { count } from './panels.js';
import { AID } from './module-panels.js';
import { register, profileOf, allProfiles, typeOf } from '../modules/profile.js';
import { createModule, gradeLength } from '../modules/create.js';
import { makeLanes, paramsOf, widthNeeded } from '../modules/shape.js';
import { checkModule, summary, centrePoses, chordAt } from '../modules/rules.js';
import { modulePart, moduleFile, fromFile, flatten, isLane } from '../modules/convert.js';
import { changeFace, addFace, removeFace, mirrorModule, reverseModule, replaceModule, compareModules, readyMade } from '../modules/edit.js';
import { inventory, inventoryCsv, csv, modulesOf } from '../modules/setup.js';
import { plateSet, cutBackDrawing, topDrawing, drawingSvg, drawingDxf, drawingBody } from '../modules/template.js';
import { planSvg, n4 } from '../export/svg.js';
import { contentBox, layoutPages, pageSvg, PAPERS } from '../export/print.js';

const NS = 'http://www.w3.org/2000/svg';
const parse = (text) => document.importNode(new DOMParser().parseFromString(text, 'image/svg+xml').documentElement, true);
const link = (url, text) => h('a', { href: url, target: '_blank', rel: 'noopener' }, text);

export class Modules {
  constructor(app, view, act, ui, files) {
    Object.assign(this, { app, view, act, ui, files, parked: null, own: [], kept: [], made: new Map() });
    app.on('load', () => { if (!this.mine) this.parked = null; this.mine = false; this.bar(); if (app.doc.setup) this.openShelf(app.doc.setup.standard); });
    app.on('doc', () => this.bar());
  }
  get doc() { return this.app.doc; }
  len(v) { return this.app.len(v); }

  // ---- standards ----
  async loadStandards() {
    const get = async (f) => { const r = await fetch(new URL(f, this.app.config.modules)); if (!r.ok) throw new Error(`The module standards could not be loaded (${r.status}).`); return r.json(); };
    for (const p of await Promise.all((await get('index.json')).map((e) => get(e.file)))) register(p);
  }
  libraries(profile) { return Promise.all(profile.libraries.map((id) => this.app.loadLibrary(id))); }
  find = (id) => this.app.findPart(id);

  // ---- new module ----
  async newModule() {
    if (!await this.ui.mayLeave()) return;
    const { app } = this, u = app.unit, L = (v) => this.len(v), given = { side: 'left' };
    let profile = profileOf(this.doc.module?.standard || this.doc.setup?.standard || (this.doc.settings.scale === 'H0' ? 'free-mo' : this.doc.settings.scale === 'Z' ? 't-trak-z' : 'free-trak')), type = 'straight', cls = null, made = null;
    const std = selectBox(allProfiles().map((p) => [p.id, `${p.name}, ${D.scaleName(p.scale)}`]), profile.id, () => { cls = null; restart(); }), about = h('p', { class: 'hint' }), classes = h('div'), types = selectBox([], '', () => { type = types.value; clear(); fields(); });
    const box = h('div', { class: 'params' }), picture = h('div', { class: 'preview module' }), info = h('div', { class: 'made', role: 'status' }), title = h('input', { type: 'text', maxLength: 120, placeholder: 'Name of the module' }), starter = checkBox('Lay starter track', true, () => draw());
    const clear = () => { for (const k of Object.keys(given)) if (k !== 'side' && k !== 'tracks') delete given[k]; };
    const restart = async () => {
      profile = profileOf(std.value, cls);
      about.replaceChildren(link(profile.url, 'Read the standard'), profile.classNote ? ` ${profile.classNote}` : '', profile.proposal ? ' This class is still a proposal.' : '');
      classes.replaceChildren(...(profile.classes ? [field('Class', selectBox(profile.classes.map((c) => [c.id, c.name]), cls || (cls = profile.classes[0].id), (v) => { cls = v; restart(); }))] : []));
      profile = profileOf(std.value, cls);
      delete given.tracks;
      clear();
      if (!profile.types.some((t) => t.id === type)) type = 'straight';
      const option = (t) => h('option', { value: t.id }, `${t.name}${t.custom ? ' (custom)' : t.nonStandard ? ' (non-standard)' : ''}`), groups = [...new Set(profile.types.map((t) => t.group).filter(Boolean))];
      types.replaceChildren(...(groups.length ? groups.map((g) => h('optgroup', { label: g }, profile.types.filter((t) => t.group === g).map(option))) : profile.types.map(option)));
      types.value = type;
      made = null;
      await this.libraries(profile);
      fields();
    };
    const fields = () => {
      const t = typeOf(profile, type), p = () => paramsOf(profile, type, given), out = [], set = (k) => (v) => { given[k] = v; draw(); };
      const size = (k, label, hint, opts = {}) => {
        const quick = t.quick?.[k], b = lengthBox(p()[k], u, set(k), { min: 1, max: 30000, live: true, label, ...opts });
        // T-TRAK sizes come in fixed steps only.
        if (t.only === k) { out.push(field(label, selectBox(quick.map((v) => [String(v), L(v)]), String(p()[k]), (v) => { given[k] = +v; draw(); }))); return; }
        out.push(field(label, b, hint), quick ? h('div', { class: 'chips' }, quick.map((v) => h('button', { type: 'button', onclick: () => { b.set(v); given[k] = v; draw(); } }, L(v)))) : null);
      };
      const both = Object.keys(profile.interfaces).length > 1 && !profile.tracks, front = profile.front, has = (k) => k in (t.defaults || {});
      const plates = profile.plate.sizes, choice = t.tracks || (both ? [1, 2] : []);
      if (both && type !== 'transition' && choice.length > 1) out.push(field('Tracks', selectBox([['1', 'Single'], ['2', 'Double']], String(p().tracks), (v) => { given.tracks = +v; draw(); })));
      if (has('length')) size('length', 'Length');
      if (has('angle')) { const b = numberBox(p().angle, set('angle'), { min: 1, max: 180, live: true, label: 'Angle' }); out.push(field('Angle (°)', b), h('div', { class: 'chips' }, (t.quick?.angle || []).map((v) => h('button', { type: 'button', onclick: () => { b.set(v); given.angle = v; draw(); } }, `${v}°`)))); }
      if (has('radius') && !(front && ['corner', 'endcap', 'junction'].includes(type) && !t.quick)) size('radius', 'Radius', two() ? (type === 'balloon' ? 'Of the tightest curve' : 'Of the inner track') : null);
      if (has('shift')) size('shift', 'Sideways shift', null, { min: -5000 });
      if (has('across')) size('across', 'Length across', 'Between ends C and D');
      if (has('branchStraight')) size('branchStraight', 'Straight to end C', 'Longer where the boards would touch', { min: 0 });
      if (['branch', 'siding', 'spur'].includes(type)) { size('from', 'Turnout from end A', null, { min: 0 }); out.at(-2).querySelector('input').set(p().endStraight); }
      if (has('reach')) size('reach', 'Distance of the third end', 'From the main line');
      if (has('rise')) { const n = selectBox([1, 2, 3, 4, 5, 6].map((i) => [String(19.05 * i), `${L(19.05 * i)}`]), String(p().rise), (v) => { given.rise = +v; tell(); draw(); }), hint = h('p', { class: 'hint' }), tell = () => { const least = profile.rules.find((r) => r.check === 'grade')?.max || 2; hint.textContent = `Needs ${L(gradeLength(p().rise, least, p().endStraight))} or more at ${least} %.`; }; tell(); out.push(field('Rise', n), hint); }
      if (!front && ['corner', 'transition', 'branch', 'siding', 'spur'].includes(type) || (type === 'balloon' && !two())) out.push(field(['corner', 'transition'].includes(type) ? 'Curves to the' : 'Turnout to the', selectBox([['left', 'Left'], ['right', 'Right']], given.side, set('side'))));
      if (!front && ['corner', 'split', 'wye', 'balloon'].includes(type)) size('endStraight', type === 'balloon' ? 'Straight at the end' : type === 'corner' ? 'Straight at both ends' : 'Straight at every end', null, { min: 0 });
      if (type === 'transition' && has('turnout')) out.push(checkBox('Lay the turnout to the second track', p().turnout, set('turnout')));
      if (has('depth')) size('depth', 'Depth');
      if (has('cut')) out.push(checkBox('Cut the back corner', false, set('cut')));
      if (!front && !plates) { size('width', 'End-plate width'); out.at(-2).querySelector('input').set(p().width ?? (p().tracks === 2 && profile.plate.widthDouble) ?? profile.plate.width); if (!out.at(-1)) out.pop(); }
      if (plates) out.push(...ends(t));
      else if (profile.extraTracks) for (const [k, l] of [['extraLeft', 'Extra tracks, left'], ['extraRight', 'Extra tracks, right']]) out.push(field(l, numberBox(0, set(k), { min: 0, max: 8, int: true, live: true, label: l })));
      box.replaceChildren(...out.filter(Boolean), ...(t.note || t.custom ? [h('p', { class: 'hint' }, `${t.custom ? 'The standard does not define this type. ' : ''}${t.note || ''}`)] : []));
      draw();
    };
    const two = () => paramsOf(profile, type, given).tracks === 2;
    /** End plates: one size for all or one for each end, and extra tracks where they can run through. */
    const ends = (t) => {
      const names = t.group === 'One end' ? ['A'] : type === 'cross' ? ['A', 'B', 'C', 'D'] : t.group === 'Three and four ends' ? ['A', 'B', 'C'] : ['A', 'B'], extra = profile.extraTracks && ['straight', 'corner', 'offset', 'transition', 'terminal', 'free'].includes(type), sizes = profile.plate.sizes;
      const width = (k, label) => {
        const own = h('div', { hidden: true }, lengthBox(given[k] ?? sizes[0], u, (v) => { given[k] = v; draw(); }, { min: 1, max: 3000, live: true, label: `${label}, other` }));
        const pick = selectBox([['', k === 'width' ? 'To suit the tracks' : 'As the others'], ...sizes.map((v) => [String(v), L(v)]), ['own', 'Other...']], given[k] === undefined ? '' : sizes.includes(given[k]) ? String(given[k]) : 'own', (v) => { own.hidden = v !== 'own'; if (v === '') delete given[k]; else given[k] = v === 'own' ? own.firstChild.current ?? sizes[0] : +v; draw(); }, { 'aria-label': label });
        own.hidden = pick.value !== 'own';
        return [pick, own];
      };
      const number = (k, label, auto) => numberBox(given[k] ?? auto() ?? 0, (v) => { given[k] = v; if (!k.endsWith('B')) for (const f of follow) f(); draw(); }, { min: 0, max: 8, int: true, live: true, label }), follow = [];
      const each = names.length > 1 ? h('details', { class: 'sub', open: names.some((n) => given[`width${n}`] !== undefined || given[`extraLeft${n}`] !== undefined) }, h('summary', null, 'Each end on its own'), names.map((n) => h('div', { class: 'one-end' }, field(`End ${n}, width`, width(`width${n}`, `End ${n}, width`))))) : null;
      const out = [field('End-plate width', width('width', 'End-plate width'))];
      if (extra) {
        out.push(field('Extra tracks, left', number('extraLeft', 'Extra tracks, left', () => 0), names.length > 1 ? 'Looking out at end A' : 'Looking out'), field('Extra tracks, right', number('extraRight', 'Extra tracks, right', () => 0)), checkBox('Lay the extra tracks too', given.layExtra ?? true, (v) => { given.layExtra = v; draw(); }));
        if (names.length > 1) for (const [k, l, from] of [['extraLeftB', 'End B, extra left', 'extraRight'], ['extraRightB', 'End B, extra right', 'extraLeft']]) {
          const b = number(k, l, () => given[from]);
          follow.push(() => { if (given[k] === undefined) b.set(given[from] || 0); });
          each.append(field(l, b, k === 'extraLeftB' ? 'Looking out at end B' : null));
        }
      }
      if (each) out.push(each);
      return out;
    };
    const draw = () => {
      made = null;
      let r;
      try { r = createModule(profile, type, given, this.find, { starter: starter.input.checked, title: title.value.trim(), app: app.config.name }); } catch (e) { console.error(e); r = { error: 'These sizes do not work together.' }; }
      if (r.error) { picture.replaceChildren(); info.replaceChildren(h('p', { class: 'info warn' }, typeof r.error === 'string' ? r.error : `Not possible: ${r.error.text}${r.error.need ? `. At least ${L(r.error.need)}` : ''}.`)); return; }
      made = r;
      picture.replaceChildren(preview(r.doc));
      const c = checkModule(r.doc, u), s = summary(c.counts), part = modulePart(r.doc), rows = c.rows.filter((q) => ['error', 'warning', 'advice'].includes(q.state));
      info.replaceChildren(h('p', { class: `verdict ${s.state}` }, h('strong', null, s.text), h('span', null, `Board ${app.size(...part.size)}, ${count(flatten(r.doc).pieces.length, 'piece')} of track`)), h('ul', null, rows.slice(0, 6).map((q) => h('li', null, `${q.cite}: ${q.rule.title}. ${q.value}`)), r.notes.map((n) => h('li', null, n))));
    };
    title.addEventListener('input', () => { if (made) made.doc = { ...made.doc, meta: { ...made.doc.meta, title: title.value.trim() || made.doc.meta.title }, module: { ...made.doc.module, name: title.value.trim() } }; });
    await restart();
    const ok = await dialog({ title: 'New module', cls: 'print', body: [h('div', { class: 'opts' }, field('Name', title), field('Standard', std), about, classes, field('Type', types), box, starter), h('div', { class: 'side-by' }, picture, info, h('p', { class: 'hint' }, AID))], buttons: [{ label: 'Cancel', value: false }, { label: 'Create', primary: true, run: () => !!made }] });
    if (!ok) return;
    this.app.load(made.doc, { saved: false });
    for (const [i, id] of profile.libraries.entries()) await app.openLibrary(id, { show: i === 0 });
    this.view.fitPlan();
    this.view.canvas.focus();
  }

  // ---- this module ----
  commit(label, doc, opts) { return this.app.commit(label, doc, opts); }
  module(label, change) { this.commit(label, { ...this.doc, module: { ...this.doc.module, ...change } }); }
  tick(id, v) { const { [id]: _, ...rest } = this.doc.module.manualChecks; this.module(v ? 'Mark as checked' : 'Mark as not checked', { manualChecks: v ? { ...rest, [id]: true } : rest }); }
  async accept(r) {
    const why = h('textarea', { rows: 3, maxLength: 300 });
    if (!await dialog({ title: 'Accept a deviation', body: [h('p', null, h('strong', null, r.rule.title), h('br'), `${r.value}. ${r.rule.original ? `The rule: ${r.rule.original}.` : ''}`), field('Reason', why), h('p', { class: 'hint' }, 'It stays on the data sheet. The organiser may still refuse the module.')], buttons: [{ label: 'Cancel', value: false }, { label: 'Accept', primary: true }] })) return;
    this.module('Accept deviation', { waivers: [...this.doc.module.waivers.filter((w) => w.rule !== r.rule.id), { rule: r.rule.id, reason: why.value.trim() }] });
  }
  unaccept(id) { this.module('Withdraw deviation', { waivers: this.doc.module.waivers.filter((w) => w.rule !== id) }); }
  markThrough() {
    const ids = this.app.pieceIds, all = this.doc.module.throughRoutes, on = all.find((r) => ids.every((id) => r.pieces.includes(id)));
    if (on) { this.module('Clear through route', { throughRoutes: all.filter((r) => r !== on) }); this.app.hint('Through route: the shortest way'); return; }
    this.module('Mark through route', { throughRoutes: [...all.filter((r) => !r.pieces.some((id) => ids.includes(id))), { pieces: ids }] });
    this.app.hint('Through route set');
  }
  mirror() {
    const r = mirrorModule(this.doc, this.find);
    if (r.problems) { alertBox('Nothing was mirrored', [`No mirror image for: ${r.problems.join(', ')}.`]); return; }
    this.commit('Mirror module', r.doc);
    this.lost(r.lost);
  }
  reverse() { const r = reverseModule(this.doc); this.commit('Reverse module', r.doc); this.lost(r.lost); }
  lost(list) { if (list.length) this.app.say(`Track came loose at ${list.join(', ')}.`, 'warn'); }
  async editFace() {
    const { app } = this, u = app.unit, profile = profileOf(this.doc.module.standard, this.doc.module.class), sel = app.ofKind('end').at(-1);
    let doc = this.doc, id = (sel && isLane(sel.id) && doc.module.interfaces.find((f) => f.lanes.some((l) => `lane:${l.id}` === sel.id))?.id) || doc.module.interfaces[0].id, lost = [];
    const box = h('div'), info = h('p', { class: 'info' }), face = () => doc.module.interfaces.find((f) => f.id === id);
    const apply = (r) => { doc = r.doc; lost = [...new Set([...lost, ...r.lost])].filter((l) => doc.module.interfaces.some((f) => f.lanes.some((q) => q.id === l)) && !D.links(doc).has(D.endKey(`lane:${l}`, 'A'))); app.preview(doc); tell(); };
    const set = (c) => apply(changeFace(doc, id, c));
    const tell = () => { const need = profile && !face().front ? widthNeeded(profile, face().lanes) : 0, thin = need > face().width + 1e-6; info.textContent = `${lost.length ? `Track comes loose at ${lost.join(', ')}.` : 'All track stays joined.'}${thin ? ` These tracks need a plate of ${this.len(need)} or more.` : ''}`; info.classList.toggle('warn', lost.length > 0 || thin); };
    const show = () => {
      const f = face(), L = (label, k, opts = {}) => field(label, lengthBox(f[k], u, (v) => set({ [k]: v }), { min: 0, max: 5000, live: true, label, ...opts })), roles = f.lanes.map((l) => l.role), first = roles.indexOf('main'), last = roles.lastIndexOf('main');
      const tracks = { n: roles.filter((r) => r === 'main').length, extraLeft: first, extraRight: roles.length - 1 - last }, lanes = () => set({ lanes: makeLanes(profile, id, tracks.n, tracks) });
      box.replaceChildren(...[
        L('End-plate width', 'width', { min: 20 }), profile?.plate.sizes ? h('div', { class: 'chips' }, profile.plate.sizes.map((v) => h('button', { type: 'button', onclick: () => { set({ width: v }); show(); } }, this.len(v)))) : null, L('End-plate height', 'height', { min: 10 }),
        profile && Object.keys(profile.interfaces).length > 1 ? field('Main tracks', selectBox([['1', 'Single'], ['2', 'Double']], String(tracks.n), (v) => { tracks.n = +v; lanes(); })) : null,
        profile?.extraTracks ? [field('Extra tracks, left', numberBox(tracks.extraLeft, (v) => { tracks.extraLeft = v; lanes(); }, { min: 0, max: 8, int: true, label: 'Extra tracks, left' }), 'Looking out of the module'), field('Extra tracks, right', numberBox(tracks.extraRight, (v) => { tracks.extraRight = v; lanes(); }, { min: 0, max: 8, int: true, label: 'Extra tracks, right' }))] : null,
        L('Track overhang', 'faceInset', { max: 20 }), f.railInset || profile?.railInset ? L('Rails cut back by', 'railInset', { max: 100 }) : null,
        field('X', lengthBox(f.at[0], u, (v) => set({ at: [v, face().at[1]] }), { label: 'X' })), field('Y', lengthBox(f.at[1], u, (v) => set({ at: [face().at[0], v] }), { label: 'Y' })), field('Direction (°)', numberBox(f.heading, (v) => set({ heading: ((v % 360) + 360) % 360 }), { label: 'Direction' }), '0 is up, counterclockwise'),
        profile?.heightStep ? field('Height above end A', lengthBox(f.z, u, (v) => set({ z: v }), { min: -500, max: 500, label: 'Height' }), `In steps of ${this.len(profile.heightStep)}`) : null,
      ].flat().filter(Boolean));
      tell();
    };
    const pick = selectBox([], id, (v) => { id = v; show(); }), names = () => { pick.replaceChildren(...doc.module.interfaces.map((f) => h('option', { value: f.id }, `End ${f.id}`))); pick.value = id; };
    names(); show();
    const more = h('div', { class: 'pair' }, button({ label: 'Add an end', onclick: () => { if (doc.module.interfaces.length > 11) return; const f = face(), r = addFace(doc, { ...f, at: [f.at[0], f.at[1] + f.width + 50] }); id = r.id; apply(r); names(); show(); } }), button({ label: 'Delete this end', onclick: () => { if (doc.module.interfaces.length < 2) { app.hint('A module needs at least one end'); return; } apply(removeFace(doc, id)); id = doc.module.interfaces[0].id; names(); show(); } }));
    const ok = await dialog({ title: 'Module ends', cls: 'side', body: [field('End', pick), box, info, more], buttons: [{ label: 'Cancel', value: false }, { label: 'OK', primary: true }] });
    app.previewDoc = null;
    if (ok && doc !== this.doc) this.commit('Edit module end', doc); else this.view.redraw();
  }
  async divide() {
    const { app } = this, list = h('ul', { class: 'plain' }), poses = centrePoses(this.doc, profileOf(this.doc.module.standard, this.doc.module.class)), board = this.doc.tableTops.find((t) => t.id === this.doc.module.board), end = poses.at(-1)?.s || 0, at = lengthBox(end / 2, app.unit, null, { min: 1, max: end, label: 'Distance' });
    let cuts = this.doc.module.sectionCuts;
    const show = () => { list.replaceChildren(...(cuts.length ? cuts.map((c) => h('li', { class: 'pair' }, h('span', null, `Cut of ${this.len(Math.hypot(c.a[0] - c.b[0], c.a[1] - c.b[1]))}${c.at ? ` at ${this.len(c.at)}` : ''}`), button({ label: 'Remove', cls: 'flat', onclick: () => { cuts = cuts.filter((q) => q !== c); show(); } }))) : [h('li', null, 'The module is in one piece.')])); app.preview({ ...this.doc, module: { ...this.doc.module, sectionCuts: cuts } }); };
    show();
    const add = () => { if (at.current === null || !board) return; const p = poses.reduce((a, b) => (Math.abs(b.s - at.current) < Math.abs(a.s - at.current) ? b : a)), s = at.current - p.s, r = (p.h * Math.PI) / 180, c = chordAt(board.points, { x: p.x - Math.sin(r) * s, y: p.y - Math.cos(r) * s, h: p.h }); if (c) { cuts = [...cuts, { a: c[0], b: c[1], at: at.current }]; show(); } else app.hint('There is no board at this distance'); };
    const ok = await dialog({ title: 'Divide module', cls: 'side', body: [h('p', null, 'For carrying. The sections always stay together.'), field('Distance from end A', at, ''), button({ label: 'Add a cut', onclick: add }), h('h3', null, 'Cuts'), list], buttons: [{ label: 'Cancel', value: false }, { label: 'OK', primary: true }] });
    app.previewDoc = null;
    if (ok && cuts !== this.doc.module.sectionCuts) this.module('Divide module', { sectionCuts: cuts }); else this.view.redraw();
  }
  async dataSheet() {
    const { app } = this, m = this.doc.module, profile = profileOf(m.standard, m.class), text = (k) => h('input', { type: 'text', value: k === 'name' ? this.doc.meta.title : m[k] || '', maxLength: 120 }), name = text('name'), owner = text('owner'), number = text('number'), stand = lengthBox(m.standHeight || 0, app.unit, null, { min: 0, max: 3000, label: 'Height' });
    const save = () => { const next = { name: name.value.trim(), owner: owner.value.trim(), number: number.value.trim(), standHeight: stand.current ?? m.standHeight }; if (app.readOnly || (next.name === this.doc.meta.title && Object.entries(next).every(([k, v]) => k === 'name' || this.doc.module[k] === v))) return; this.commit('Module data', { ...this.doc, meta: { ...this.doc.meta, title: next.name }, module: { ...this.doc.module, ...next } }); };
    await dialog({ title: 'Module data sheet', body: [field('Name', name), field('Number', number), field('Owner', owner), field(profile?.maxHeight ? 'At the lowest end' : 'Height when set up', stand), m.waivers.length ? [h('h3', null, 'Accepted deviations'), h('ul', null, m.waivers.map((w) => h('li', null, `${profile?.rules.find((r) => r.id === w.rule)?.title || w.rule}: ${w.reason || 'no reason given'}`)))] : h('p', { class: 'hint' }, 'No deviations have been accepted.')].flat(), buttons: [{ label: 'Print sheet', run: () => { save(); this.printSheet(); return false; } }, { label: 'Cancel', value: false }, { label: 'OK', primary: true, run: () => { save(); return true; } }] });
  }
  printSheet() {
    const m = this.doc.module, profile = profileOf(m.standard, m.class), c = checkModule(this.doc, this.app.unit), s = summary(c.counts), part = modulePart(this.doc), li = (r) => h('li', null, `${r.cite}: ${r.rule.title}. ${r.value}${r.waiver ? `. Reason: ${r.waiver.reason || 'none given'}` : ''}`), some = (t, ...states) => { const l = c.rows.filter((r) => states.includes(r.state)); return l.length ? [h('h2', null, t), h('ul', null, l.map(li))] : []; };
    const pic = h('div', { class: 'sheet-pic' }, preview(this.doc)), row = (a, b) => h('tr', null, h('th', null, a), h('td', null, b || ''));
    const waived = c.rows.filter((r) => r.state === 'waived'), label = waived.length ? h('div', { class: 'mating-label' }, h('strong', null, `Deviates from ${profile?.name || m.standard} ${m.standardVersion}`), h('ul', null, waived.map((r) => h('li', null, `${r.rule.title}: ${r.value}. ${r.waiver.reason}`))), h('p', null, [this.doc.meta.title, m.number, m.owner].filter(Boolean).join(', '))) : null;
    this.ui.printHtml(this.doc.meta.title || 'Module', h('div', null, h('table', { class: 'list' }, h('tbody', null, row('Number', m.number), row('Owner', m.owner), row('Standard', `${profile?.name || m.standard}${profile?.className ? ` ${profile.className}` : ''} ${m.standardVersion}`), row('Board', this.app.size(...part.size)), row('Ends', m.interfaces.map((f) => `${f.id}: ${count(f.lanes.length, 'track')}, ${this.len(f.width)}`).join('; ')), row('Rules', [s.text, s.hand].filter(Boolean).join('; ')))), pic, some('Accepted deviations', 'waived'), some('Not met', 'error', 'warning'), some('To check by hand', 'hand'), h('p', null, AID), label ? [h('h2', null, 'Label for the mating face'), label] : null));
  }

  // ---- templates ----
  async templates() {
    const { app } = this, m0 = this.doc.module, u = app.unit;
    let holes = m0.holes;
    const now = () => ({ ...this.doc, module: { ...this.doc.module, holes } }), what = selectBox([['plate', 'End plates'], ...(m0.interfaces.some((f) => f.railInset > 0) ? [['cut', 'Rails cut back at the ends']] : []), ['top', 'Top of the module with track']], 'plate', () => show());
    const paper = selectBox(Object.keys(PAPERS).map((p) => [p, p]), isImperial(u) ? 'Letter' : 'A4', () => show()), side = selectBox([['p', 'Portrait'], ['l', 'Landscape']], 'p', () => show()), box = h('div', { class: 'preview' }), info = h('p', { class: 'info' }), list = h('ul', { class: 'plain' });
    const drawings = () => { const d = now(); return what.value === 'plate' ? plateSet(d) : what.value === 'cut' ? m0.interfaces.map((f) => cutBackDrawing(d, f.id)).filter(Boolean).slice(0, 1) : [topDrawing(d)].filter(Boolean); };
    /** All drawings one below the other: {body, w, h}. */
    const sheet = () => { let y = 0, w = 0, body = ''; for (const d of drawings()) { body += `<g transform="translate(0 ${n4(y)})">${drawingBody(d)}</g>`; y += d.height + 14; w = Math.max(w, d.width); } return { body, w, h: Math.max(1, y - 14) }; };
    const layout = () => { const s = sheet(); return layoutPages({ x1: 0, y1: 0, x2: s.w, y2: s.h }, { paper: paper.value, landscape: side.value === 'l' }); };
    const show = () => {
      const s = sheet(), l = layout(), k = Math.max(s.w, s.h) / 60;
      box.replaceChildren(parse(`<svg xmlns="${NS}" viewBox="${n4(-k)} ${n4(-k)} ${n4(s.w + 2 * k)} ${n4(s.h + 2 * k)}">${s.body}${l.pages.map((p) => `<rect class="on" x="${n4(p.x)}" y="${n4(p.y)}" width="${n4(p.w)}" height="${n4(p.h)}" stroke-width="${n4(k / 6)}"/>`).join('')}</svg>`));
      info.textContent = `${count(drawings().length, 'drawing')}, ${count(l.pages.length, 'page')} at full size. Print at 100 % and check the 100 mm bar.`;
      list.replaceChildren(...holes.map((q) => h('li', { class: 'pair' }, h('span', null, `End ${q.face || 'all'}: ${this.len(q.x)}, ${this.len(q.y)}${q.d ? `, diameter ${this.len(q.d)}` : ''}`), button({ label: 'Remove', cls: 'flat', onclick: () => { holes = holes.filter((o) => o !== q); show(); } }))));
    };
    const face = selectBox([['', 'Every end'], ...m0.interfaces.map((f) => [f.id, `End ${f.id}`])], ''), x = lengthBox(m0.interfaces[0].width / 2, u, null, { min: 0, max: 3000, label: 'From the left' }), y = lengthBox(m0.interfaces[0].height / 2, u, null, { min: 0, max: 1000, label: 'From the bottom' }), dia = lengthBox(6, u, null, { min: 0, max: 200, label: 'Diameter' });
    const print = () => {
      const s = sheet(), l = layout(), root = $('#print-root'), [w, t] = l.paper, style = h('style', null, `@page { size: ${w}mm ${t}mm; margin: 0 }`), title = `${this.doc.meta.title || 'Module'}, templates`;
      root.replaceChildren(...l.pages.map((p) => h('div', { class: 'sheet' }, parse(pageSvg(this.doc, l, p, { title, date: new Date().toISOString().slice(0, 10), drawing: s.body, displayUnit: u })))));
      root.dataset.kind = 'plan';
      document.head.append(style);
      addEventListener('afterprint', () => { root.replaceChildren(); style.remove(); }, { once: true });
      window.print();
    };
    const each = (ext, type, fn) => { for (const d of drawings()) download(`${this.ui.base} ${d.name.toLowerCase()}.${ext}`, fn(d), type); return false; };
    show();
    await dialog({ title: 'Templates at full size', cls: 'print', body: [h('div', { class: 'opts' }, field('Drawing', what), field('Paper', paper), field('Orientation', side), h('fieldset', null, h('legend', null, 'Holes in the end plates'), field('End', face), field('From the left', x, 'Seen from outside'), field('From the bottom', y), field('Diameter', dia), button({ label: 'Add hole', onclick: () => { if ([x, y, dia].some((b) => b.current === null)) return; holes = [...holes, { x: x.current, y: y.current, d: dia.current, ...(face.value ? { face: face.value } : {}) }]; show(); } }), list)), h('div', { class: 'side-by' }, box, info)], buttons: [{ label: 'SVG', run: () => each('svg', 'image/svg+xml', (d) => drawingSvg(d, `${this.doc.meta.title || 'Module'}, ${d.name}`)) }, { label: 'DXF', run: () => each('dxf', 'application/dxf', drawingDxf) }, { label: 'Print', run: () => { print(); return false; } }, { label: 'Close', primary: true }] });
    if (holes !== m0.holes && !app.readOnly) this.module('Holes in the end plates', { holes });
  }

  // ---- set-ups ----
  async newSetup() {
    if (!await this.ui.mayLeave()) return;
    const { app } = this, title = h('input', { type: 'text', maxLength: 120, placeholder: 'Name of the set-up' }), std = selectBox(allProfiles().map((p) => [p.id, `${p.name}, ${D.scaleName(p.scale)}`]), this.doc.module?.standard || 'free-trak', () => tell()), info = h('p', { class: 'hint' });
    const tell = () => { info.replaceChildren(link(profileOf(std.value).url, 'Read the standard')); };
    tell();
    if (!await dialog({ title: 'New set-up', body: [h('p', null, 'Join whole modules for a meeting.'), field('Name', title), field('Standard', std), info, h('p', { class: 'hint' }, AID)], buttons: [{ label: 'Cancel', value: false }, { label: 'Create', primary: true }] })) return;
    const p = profileOf(std.value), d = D.newDoc({ title: title.value.trim(), scale: p.scale, app: app.config.name, workArea: p.maxHeight && p.scale === 'H0' ? [9000, 6000] : [4500, 3000] });
    d.setup = { version: 1, standard: p.id, walkway: 914.4 };
    app.load(d);
    this.view.fitPlan();
    this.view.canvas.focus();
  }
  // The palette.
  shelves() { return allProfiles().filter((p) => p.scale === this.doc.settings.scale); }
  setShelf(id) { this.openShelf(id); this.app.emit('palette'); }
  async openShelf(id) {
    this.shelf = profileOf(id) ? id : this.shelves()[0]?.id;
    const p = this.shelf && profileOf(this.shelf);
    if (!p) return;
    try { await this.libraries(p); } catch (e) { this.app.say(e.message, 'warn'); return; }
    this.kept = [];
    const seen = new Set();
    for (const v of (await this.files.versions()).filter((q) => q.kind === 'module')) { if (seen.has(v.plan) || seen.size >= 20) continue; seen.add(v.plan); const r = this.read(v.text); if (r.doc?.module && r.doc.settings.scale === p.scale) this.kept.push(modulePart(r.doc)); }
    if (this.doc.setup) this.app.emit('palette');
  }
  ready() {
    const p = profileOf(this.shelf), key = `${p?.id}|${this.app.unit}`;
    if (!p) return [];
    if (!this.made.has(key)) {
      if (!p.libraries.every((id) => this.app.libs.has(id))) return [];
      const full = p.classes ? profileOf(p.id, p.classes[0].id) : p;
      this.made.set(key, readyMade(full, this.app.unit).map((r) => ({ group: r.group, part: modulePart(createModule(full, r.type, r.params, this.find, { title: r.title, app: this.app.config.name, id: r.id, now: new Date(0) }).doc) })));
    }
    return this.made.get(key);
  }
  offers() {
    const ready = this.ready(), known = new Set(ready.map((r) => r.part.id)), out = [], groups = new Map(), of = (parts) => parts.filter((p) => { if (known.has(p.id)) return false; known.add(p.id); return true; });
    const own = of(this.own.filter((p) => p.scale === this.doc.settings.scale)), used = of(Object.values(this.doc.partDefs).filter((p) => p.kind === 'module')), kept = of(this.kept);
    if (own.length) out.push({ name: 'From your files', parts: own });
    if (used.length) out.push({ name: 'In this set-up', parts: used });
    for (const r of ready) (groups.get(r.group) || groups.set(r.group, []).get(r.group)).push(r.part);
    for (const [name, parts] of groups) out.push({ name, parts });
    if (kept.length) out.push({ name: 'Kept in this browser', parts: kept });
    return out;
  }
  read(text) { const p = parsePlan(text); if (!p.doc) return p; const r = fromFile(p.doc); return p.readOnly || r.readOnly ? { doc: null, errors: ['This file was made by a newer version of the program.'] } : r; }
  /** Modules in a file: one, or all of a set-up. */
  async pick() {
    const f = await pickFile('.json,application/json');
    if (!f) return null;
    if (f.size > 100e6) { await alertBox('This file is too large', 'Plans can be up to 100 MB.'); return null; }
    const r = this.read(await f.text());
    if (!r.doc) { await alertBox('This file could not be used', r.errors.slice(0, 6)); return null; }
    const parts = r.doc.setup ? Object.values(r.doc.partDefs).filter((p) => p.kind === 'module') : r.doc.module ? [modulePart(r.doc)] : [], fit = parts.filter((p) => p.scale === this.doc.settings.scale);
    if (!fit.length) { await alertBox('No module to use', [parts.length ? `The module is ${D.scaleName(parts[0].scale)}, the set-up ${D.scaleName(this.doc.settings.scale)}.` : 'This is an ordinary plan, not a module.']); return null; }
    return fit;
  }
  async addFile() {
    const parts = await this.pick();
    if (!parts) return;
    this.own = [...parts, ...this.own.filter((p) => !parts.some((q) => q.id === p.id))];
    this.app.emit('palette');
    this.app.say(`${count(parts.length, 'module')} added to the palette.`);
  }
  async updateFromFile() {
    const parts = await this.pick(), { app } = this;
    if (!parts) return;
    const all = modulesOf(this.doc), same = parts.map((p) => ({ part: p, ids: all.filter((q) => { const o = D.partOf(this.doc, q); return o.plan.module.id === p.plan.module.id && o.id !== p.id; }).map((q) => q.id) })).filter((r) => r.ids.length);
    if (!same.length) { await alertBox('Nothing to update', ['This module is not in the set-up. Use Add from file.']); return; }
    const [{ part, ids }] = same, old = D.partOf(this.doc, D.pieceOf(this.doc, ids[0])), older = part.plan.module.revision < old.plan.module.revision;
    if (!await dialog({ title: `Update ${old.name}`, body: [h('p', null, `${count(ids.length, 'copy', 'copies')} will be replaced.${older ? ' The file holds an older version than this set-up.' : ''}`), h('ul', null, compareModules(old, part, app.unit).map((t) => h('li', null, t)))], buttons: [{ label: 'Cancel', value: false }, { label: 'Replace', primary: true }] })) return;
    this.swap(ids, part, 'Update module');
  }
  swap(ids, part, label) {
    const r = replaceModule(this.doc, ids, part);
    this.commit(label, r.doc, { select: ids.map((id) => ({ kind: 'piece', id })) });
    if (r.lost) this.app.say(`${count(r.lost, 'joint')} no longer ${r.lost === 1 ? 'fits' : 'fit'} and came apart.`, 'warn');
  }
  table(length) {
    const { app, view } = this, [cx, cy] = view.centre, w = length / 2, t = 381, stand = profileOf(this.doc.setup.standard)?.standHeight || 0;
    const r = D.addObject(this.doc, 'tableTops', { points: [[cx - w, cy - t], [cx + w, cy - t], [cx + w, cy + t], [cx - w, cy + t]], z: stand < 200 ? -stand : 0, name: 'Folding table', fill: '#dfe4e8' });
    this.commit('Add table', r.doc, { select: { kind: 'object', id: r.obj.id } });
  }
  saveModule() { const p = D.partOf(this.doc, D.pieceOf(this.doc, this.app.pieceIds[0])); download(`${fileName(p.name)}${EXTENSION}`, serialise(moduleFile(p.plan)), 'application/json'); this.app.say(`Saved as ${fileName(p.name)}${EXTENSION}`); }
  async partsByModule() {
    const { app } = this, groups = inventory(this.doc).map((r) => ({ name: r.name, copies: r.count, rows: partsList(flatten(r.part.plan)).rows })), total = partsList(app.flat), T = (rows, times) => rows.map((r) => h('tr', null, h('td', null, r.number), h('td', null, r.name), h('td', { class: 'num' }, r.count), times ? h('td', { class: 'num strong' }, r.count * times) : h('td', { class: 'num strong' }, r.count)));
    const area = h('div', { class: 'scroll' }, h('table', { class: 'list' }, h('thead', null, h('tr', null, h('th', null, 'Part number'), h('th', null, 'Name'), h('th', { class: 'num' }, 'In one'), h('th', { class: 'num' }, 'Altogether'))), h('tbody', null, groups.map((g) => [h('tr', { class: 'head' }, h('th', { colSpan: 4, scope: 'rowgroup' }, `${g.name}, ${count(g.copies, 'copy', 'copies')}`)), T(g.rows, g.copies)]), h('tr', { class: 'head' }, h('th', { colSpan: 4, scope: 'rowgroup' }, 'Total')), T(total.rows))));
    const table = [['Module', 'Count', 'Number', 'Name', 'Quantity'], ...groups.flatMap((g) => g.rows.map((r) => [g.name, g.copies, r.number, r.name, r.count * g.copies])), ...total.rows.map((r) => ['Total', '', r.number, r.name, r.count])];
    await dialog({ title: 'Parts by module', cls: 'wide', body: [area, h('p', { class: 'info' }, `${count(total.pieces, 'piece')} of track in ${count(modulesOf(this.doc).length, 'module')}.`)], buttons: [{ label: 'CSV', run: () => { download(`${this.ui.base} parts by module.csv`, `\ufeff${csv(table)}`, 'text/csv'); return false; } }, { label: 'Print', run: () => { this.ui.printHtml(`Parts by module: ${this.doc.meta.title || 'Untitled plan'}`, area); return false; } }, { label: 'Close', primary: true }] });
  }
  async inventory() {
    const { app } = this, rows = inventory(this.doc), area = h('div', { class: 'scroll' }, h('table', { class: 'list' }, h('thead', null, h('tr', null, ['Number', 'Name', 'Owner', 'Type', 'Size', 'Count', 'Rules', 'Accepted'].map((t) => h('th', { scope: 'col' }, t)))), h('tbody', null, rows.map((r) => h('tr', null, h('td', null, r.number), h('td', null, h('strong', null, r.name)), h('td', null, r.owner), h('td', null, `${r.standard}: ${r.type}`), h('td', null, app.size(...r.size)), h('td', { class: 'num' }, r.count), h('td', null, [r.rules.text, r.rules.hand].filter(Boolean).join('; ')), h('td', null, r.waivers.map((w) => w.reason || w.rule).join('; ')))))));
    await dialog({ title: 'Modules in this set-up', cls: 'print', body: [h('div', { class: 'whole' }, area, h('p', { class: 'hint' }, AID))], buttons: [{ label: 'CSV', run: () => { download(`${this.ui.base} modules.csv`, `\ufeff${inventoryCsv(this.doc, app.unit)}`, 'text/csv'); return false; } }, { label: 'Print', run: () => { this.ui.printHtml(`Modules: ${this.doc.meta.title || 'Untitled plan'}`, area); return false; } }, { label: 'Close', primary: true }] });
  }

  // ---- a module opened from its set-up ----
  async open(id) {
    const { app } = this, part = D.partOf(this.doc, D.pieceOf(this.doc, id)), copies = this.doc.pieces.filter((p) => p.part === part.id).length;
    if (app.readOnly || app.mode !== 'edit') return;
    const profile = profileOf(part.standard, part.class), parked = { history: app.history, handle: app.fileHandle, id, partId: part.id, copies, name: part.name, title: this.doc.meta.title || 'the set-up' };
    if (app.history.dirty) this.files.keep();
    this.parked = parked;
    this.mine = true;
    app.swapHistory();
    app.load(part.plan);
    if (profile) for (const [i, l] of profile.libraries.entries()) await app.openLibrary(l, { show: i === 0 });
    this.view.fitPlan();
  }
  close(all) {
    const { app, parked } = this, plan = this.doc;
    this.parked = null;
    this.mine = true;
    app.resume(parked.history, parked.handle);
    if (all === null) { this.view.fitPlan(); return; }
    const ids = this.doc.pieces.filter((p) => p.part === parked.partId && (all || p.id === parked.id)).map((p) => p.id);
    // One copy that differs from the others is a module of its own.
    const doc = all || parked.copies < 2 ? plan : { ...plan, module: { ...plan.module, id: D.uuid(), revision: 1 } };
    this.swap(ids, modulePart(doc), 'Change module');
    this.view.fitPlan();
  }
  bar() {
    const el = $('#module-bar'), p = this.parked, on = !!p && this.app.planKind === 'module';
    el.hidden = !on;
    if (!on) return;
    const dirty = this.app.history.dirty;
    el.replaceChildren(h('span', { class: 'grow' }, `"${p.name}" from ${p.title}`), ...(dirty ? [button({ label: p.copies > 1 ? `Use in all ${p.copies} places` : 'Use in the set-up', cls: 'primary', onclick: () => this.close(true) }), p.copies > 1 ? button({ label: 'Use in this place only', onclick: () => this.close(false) }) : null] : []).filter(Boolean), button({ label: dirty ? 'Back without the changes' : 'Back to the set-up', onclick: async () => { if (!this.app.history.dirty || await confirmBox('Back to the set-up', 'Discard the changes to this module?', 'Continue')) this.close(null); } }));
  }
}

/** Small picture of a module with its board, track and ends. */
export function preview(doc) {
  const flat = flatten(doc), b = contentBox(flat), pad = Math.max(b.x2 - b.x1, b.y2 - b.y1) / 14, unit = (b.x2 - b.x1 + 2 * pad) / 420;
  const marks = doc.module.interfaces.map((f) => { const r = (f.heading * Math.PI) / 180, x = f.at[0] - Math.sin(r) * pad * 0.55, y = f.at[1] - Math.cos(r) * pad * 0.55; return `<text x="${n4(x)}" y="${n4(y)}" font-size="${n4(13 * unit)}" text-anchor="middle" dominant-baseline="central" font-family="sans-serif" font-weight="bold" fill="#22313c">${f.id}</text>`; }).join('');
  return parse(`<svg xmlns="${NS}" viewBox="${n4(b.x1 - pad)} ${n4(b.y1 - pad)} ${n4(b.x2 - b.x1 + 2 * pad)} ${n4(b.y2 - b.y1 + 2 * pad)}">${planSvg(flat, { unit, rails: false, roadbed: false, labels: false, colour: '#24455e' }).body}${marks}</svg>`);
}
