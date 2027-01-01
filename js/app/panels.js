// The docked panels: inspector, layers, overview map and status bar.
import { blockTitle } from '../core/blocks.js';
import * as D from '../core/doc.js';
import * as H from '../core/heights.js';
import { h, $, field, lengthBox, numberBox, selectBox, checkBox, showMenu, confirmBox, button, steadyPanel } from './dom.js';
import { icon } from './icons.js';
import { describePart, fullName, KIND_NAMES } from '../core/parts.js';
import { packNote } from '../core/partslist.js';
import { formatArea, formatFine } from '../core/units.js';
import { areaOf, boxOf } from '../core/shapes.js';
import { fromPlanY, toPlanY } from './axes.js';
import { contentBox } from '../export/print.js';
import { drawTrack, bucketsOf, tracePoints, COLORS } from './draw.js';
import { MIN_SCALE, MAX_SCALE } from './view.js';
import { DEEPEST, GROUNDS, PROFILES, TABLE_THICKNESS, nameOf, risingPoints, shapeOf, terrainArea } from '../core/terrain.js';
import { drawTerrain } from './terrain-draw.js';
import { isLane, laneOf } from '../modules/convert.js';
import { profileOf } from '../modules/profile.js';
import { nearMisses } from '../core/near.js';
import { checkModule, summary } from '../modules/rules.js';
import { closureGaps, modulesOf } from '../modules/setup.js';

export const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const gradeText = (g, s) => (s.gradeUnit === '‰' ? `${(g * 10).toFixed(1)} ‰` : `${g.toFixed(2)} %`);
export const STYLE_NAMES = { normal: 'Normal', hidden: 'Tunnel', bridge: 'Bridge', embankment: 'Embankment' };
const row = (label, value, title) => h('div', { class: 'row' }, h('span', { class: 'field-label' }, label), h('span', { class: 'value', title: title || '' }, value));
const LENGTH_ALL = (doc, pieces) => pieces.reduce((n, p) => { const g = D.geomOf(doc, p); return n + (D.partOf(doc, p).separate ? g.routes.reduce((a, r) => a + r.len, 0) : g.len); }, 0);

/** What is to be said about how sure the dimensions of a part are. */
/** Platforms drawn before they had a symbol are known by their name. */
const isPlatform = (o) => o.symbol === 'platform' || (!o.symbol && o.name === 'Platform');
export const sureness = (p) => (p.input ? p.input.mode === 'ends' ? '. Measured by you' : '. Generic, not a product' : p.sure ? `. ${p.sure}` : p.status === 'derived' ? '. Size not confirmed by the maker' : '');

/** A gap that the uncertain size of a part explains. */
export const nearText = (n, unit) => `Gap of ${formatFine(n.distance, unit)}. The size of ${n.part.number} is not certain, so it may still fit.`;

export class Inspector {
  constructor(app, actions, commands) {
    Object.assign(this, { app, act: actions, cmd: commands, el: $('#inspector') });
    this.replace = steadyPanel(this.el, () => `${app.doc.meta.id} ${[...app.sel.keys()]} ${this.end}`);
    app.on('selection doc load unit', () => this.later());
    app.on('inspect', () => { this.el.closest('details').open = true; this.el.querySelector('input, select')?.focus(); });
  }
  later() { if (!this.wait) this.wait = requestAnimationFrame(() => { this.wait = 0; this.build(); }); }
  len(v) { return this.app.len(v); }
  size(a, b) { return this.app.size(a, b); }
  build() {
    const { app } = this, ps = app.pieces, os = app.objects, pts = this.act.points();
    let kids;
    if (pts.length === 1 && !os.length) kids = this.point(pts[0]);
    else if (ps.length === 1 && !os.length) kids = this.piece(ps[0]);
    else if (os.length === 1 && !ps.length) kids = this.object(os[0]);
    else if (ps.length + os.length + pts.length === 0) kids = this.plan();
    else kids = this.many(ps, os, pts);
    this.replace(...kids.flat().filter(Boolean));
  }
  plan() {
    const { app } = this, d = app.doc, flat = app.flat, kind = app.planKind, m = d.module, profile = m && profileOf(m.standard, m.class), name = h('input', { type: 'text', value: d.meta.title, 'aria-label': 'Plan name', maxLength: 120, placeholder: 'Untitled plan', onchange: () => app.commit('Rename plan', { ...app.doc, meta: { ...app.doc.meta, title: name.value.trim() } }) });
    const len = LENGTH_ALL(flat, flat.pieces), n = this.act.warnings().filter((w) => w.level !== 'advice').length;
    return [h('h3', null, { plan: 'This plan', module: 'This module', setup: 'This set-up' }[kind]), field('Name', name), kind === 'module' ? row('Standard', `${profile?.name || m.standard}${profile?.className ? ` ${profile.className}` : ''} ${m.standardVersion}`) : null, kind === 'setup' ? row('Modules', String(modulesOf(d).length)) : null, row('Scale', `${D.scaleName(d.settings.scale)}  1:${D.SCALES[d.settings.scale][0]}`), kind === 'setup' ? null : row('Work area', this.size(...d.settings.workArea)), row('Track', `${count(flat.pieces.length, 'piece')}, ${this.len(len)}`), row(kind === 'setup' ? 'Open module ends' : 'Open ends', String(D.openEnds(d).length)), row('Warnings', String(n)), h('p', { class: 'tip' }, kind === 'setup' ? 'Click a module to place it, Shift+click to attach it. Double-click one on the plan to open it.' : 'Click a piece to place it, Shift+click to attach it.')];
  }
  pose(id, end) {
    const { app } = this, e = D.endPose(app.doc, id, end), off = !!D.blockedBy(app.doc, D.connected(app.doc, [id])) || app.readOnly, set = (c) => this.act.setPose(id, end, { ...D.endPose(app.doc, id, end), ...c });
    return [
      field('X', lengthBox(e.x, app.unit, (v) => set({ x: v }), { disabled: off, label: 'X' })),
      field('Y', lengthBox(fromPlanY(app.doc, e.y), app.unit, (v) => set({ y: toPlanY(app.doc, v) }), { disabled: off, label: 'Y' })),
      field('Direction (°)', numberBox(e.h, (v) => set({ h: v }), { disabled: off, label: 'Direction', places: 6 }), '0 is up, counterclockwise'),
    ];
  }
  height(id, end) {
    const H0 = H.heightsOf(this.app.doc), f = H0.fixed(id, end);
    return row(`Height at ${end}`, `${this.len(H0.z(id, end))}${f ? (f.locked ? ' (locked)' : ' (fixed)') : ''}`);
  }
  module(p) {
    const { app } = this, part = D.partOf(app.doc, p), m = part.plan.module, profile = profileOf(m.standard, m.class), s = summary(checkModule(part.plan, app.unit).counts), same = app.doc.pieces.filter((q) => q.part === p.part).length, ends = Object.keys(part.faces);
    if (!ends.includes(this.end)) [this.end] = ends;
    const label = h('input', { type: 'text', value: p.label || '', maxLength: 60, 'aria-label': 'Label', placeholder: part.number, disabled: app.readOnly, onchange: () => app.commit('Label', D.updatePieces(app.doc, [p.id], { label: label.value.trim() })) });
    return [
      h('h3', null, part.name), h('p', { class: 'tip' }, `${part.system}, ${this.size(...part.size)}${m.owner ? `, ${m.owner}` : ''}. ${same > 1 ? `${same} copies in this set-up.` : ''}`),
      field('Label', label), row('Rules', `${s.text}${s.hand ? `; ${s.hand}` : ''}`), row('Track', count(part.plan.pieces.filter((q) => !isLane(q.id)).length, 'piece')),
      ends.length > 1 ? field('Position of end', selectBox(ends.map((e) => [e, e]), this.end, (v) => { this.end = v; this.build(); }, { 'aria-label': 'Position of end' })) : null, this.pose(p.id, this.end),
      checkBox('Glued in place', p.glued, () => this.act.toggleGlue(), { disabled: app.readOnly }), this.layer(),
      h('div', { class: 'pair' }, button({ label: 'Open this module', icon: 'edit', onclick: () => this.act.openModule(p.id) })),
    ];
  }
  piece(p) {
    if (D.partOf(this.app.doc, p).kind === 'module') return this.module(p);
    const { app } = this, doc = app.doc, part = D.partOf(doc, p), g = D.geomOf(doc, p), ends = D.usableEnds(doc, p);
    if (!ends.includes(this.end)) this.end = ends[0];
    const label = h('input', { type: 'text', value: p.label || '', maxLength: 60, 'aria-label': 'Label', disabled: app.readOnly, onchange: () => app.commit('Label', D.updatePieces(app.doc, [p.id], { label: label.value.trim() })) });
    const max = part.kind === 'flex' && D.maxLength(doc.settings, part), R = D.radiusOf(doc, p), limit = part.checkRadius === null ? 'not published' : Number.isFinite(R) ? this.len(R) : 'straight', secs = doc.sections;
    const now = p.sections || {}, same = part.routes.every((r) => now[r.id] === now[part.routes[0].id]);
    const secBox = (r) => selectBox([['', 'none'], ...secs.map((s) => [s.id, blockTitle(s)])], (r ? now[r.id] : same ? now[part.routes[0].id] : '') || '', (v) => this.act.assignSection(app.doc, v || null, [p.id], 'Assign block', r?.id || null), { 'aria-label': r ? `Block of route ${r.id}` : 'Block', disabled: app.readOnly });
    return [
      h('h3', null, fullName(part)),
      h('p', { class: 'tip' }, `${part.system}. ${KIND_NAMES[part.kind]}, ${describePart(part, app.unit)}${p.cut ? ', cut to length' : ''}${packNote(part) ? `; ${packNote(part)}` : ''}${sureness(part)}${part.note ? `. ${part.note}` : ''}`),
      part.origin ? h('p', { class: 'tip origin' }, `${part.origin}.`) : null, part.input ? button({ label: 'Change turnout', icon: 'edit', disabled: app.readOnly, onclick: () => this.cmd.changeTurnout.run() }) : null,
      field('Label', label),
      row('Length', max ? `${this.len(g.len)} (${g.len > max ? `${this.len(g.len - max)} too long` : `${this.len(max - g.len)} left`})` : this.len(g.len)),
      row('Smallest radius', limit),
      ends.length > 1 ? field('Position of end', selectBox(ends.map((e) => [e, e]), this.end, (v) => { this.end = v; this.build(); }, { 'aria-label': 'Position of end' })) : null,
      this.pose(p.id, this.end),
      ends.slice(0, 6).map((e) => this.height(p.id, e)),
      row('Grade', gradeText(H.maxGradeOf(doc, p), doc.settings)),
      field('Built as', selectBox(D.STYLES.map((s) => [s, STYLE_NAMES[s]]), p.style || 'normal', (v) => this.act.setStyle(v), { 'aria-label': 'Built as', disabled: app.readOnly })),
      checkBox('Glued in place', p.glued, () => this.act.toggleGlue(), { disabled: app.readOnly }),
      this.layer(),
      secs.length ? (part.crossings || part.separate) && part.routes.length > 1 && part.routes.length < 5 ? part.routes.map((r) => field(`Block, ${r.from} to ${r.to}`, secBox(r))) : field('Block', secBox(null)) : null,
    ];
  }
  layer() {
    const { app } = this, all = [...app.pieces, ...app.objects.map((o) => o.obj)], first = all[0]?.layer, one = all.every((o) => o.layer === first);
    return field('Layer', selectBox([...(one ? [] : [['', 'several']]), ...app.doc.layers.map((l) => [l.id, l.name])], one ? first : '', (v) => v && this.act.moveToLayer(v), { 'aria-label': 'Layer', disabled: app.readOnly }));
  }
  point(s) {
    if (isLane(s.id) || this.app.doc.setup) return this.moduleEnd(s);
    const { app } = this, o = D.links(app.doc).get(D.endKey(s.id, s.end)), p = D.pieceOf(app.doc, s.id), name = (q) => `${q.label ? `${q.label}, ` : ''}${D.partOf(app.doc, q).number}`;
    const H0 = H.heightsOf(app.doc), f = H0.fixed(s.id, s.end), z = lengthBox(H0.z(s.id, s.end), app.unit, (v) => app.commit('Set height', H.setHeight(app.doc, s.id, s.end, v)), { label: 'Height', disabled: app.readOnly });
    const out = [h('h3', null, o ? 'Joint' : 'Open end'), row('Piece', `${name(p)}, end ${s.end}`)];
    if (o) {
      const r = D.residual(app.doc, o.joint);
      out.push(row('Joined to', `${name(D.pieceOf(app.doc, o.id))}, end ${o.end}`), row('Gap', D.isMisfit(r) ? `${formatFine(r.distance, app.unit)}, ${r.angle.toFixed(3)}°` : 'none'), checkBox('Electrically isolated', o.joint.isolated, () => this.act.isolate(), { disabled: app.readOnly }));
    }
    const near = o ? null : nearMisses(app.doc).find((n) => [n.a, n.b].some(([id, end]) => id === s.id && end === s.end));
    if (near) out.push(h('p', { class: 'info' }, nearText(near, app.unit)), button({ label: 'Join', icon: 'link', disabled: app.readOnly, onclick: () => this.act.acceptGap(near) }));
    out.push(this.pose(s.id, s.end), field('Height', z, f ? 'Fixed here' : 'Calculated; typing a value fixes it'));
    if (f) out.push(button({ label: 'Clear height', icon: 'clear', onclick: () => this.act.clearHeight() }));
    return out;
  }
  /** A track at the end of this module, or an end of a placed one. */
  moduleEnd(s) {
    const { app } = this, d = app.doc, p = D.pieceOf(d, s.id), e = D.endPose(d, s.id, s.end), o = D.links(d).get(D.endKey(s.id, s.end)), name = (id, end) => (isLane(id) ? laneOf(id) : `${D.pieceOf(d, id).label || D.partOf(d, D.pieceOf(d, id)).number}, end ${end}`);
    const at = [row('X', this.len(e.x)), row('Y', this.len(fromPlanY(d, e.y))), row('Direction', `${+e.h.toFixed(3)}°`)];
    if (isLane(s.id)) { const f = d.module.interfaces.find((i) => i.lanes.some((l) => l.id === laneOf(s.id))), l = f.lanes.find((q) => q.id === laneOf(s.id)); return [h('h3', null, `Track ${l.id} at end ${f.id}`), row('Use', l.role === 'main' ? 'Main track' : 'Extra track'), row('From the middle', this.len(Math.abs(l.offset))), row('Joined to', o ? name(o.id, o.end) : 'nothing yet'), ...at, h('p', { class: 'tip' }, 'Change module ends with Edit end on the Modules tab.')]; }
    const f = D.partOf(d, p).faces[s.end.split(':')[0]];
    return [h('h3', null, o ? 'Module joint' : 'Module end'), row('Module', name(p.id, s.end)), o ? row('Joined to', name(o.id, o.end)) : null, row('Tracks', f.lanes.map((l) => l.id).join(', ')), row('End plate', this.len(f.width)), ...at];
  }
  many(ps, os, pts) {
    const { app } = this, by = new Map();
    for (const p of ps) { const k = D.partOf(app.doc, p); by.set(k, (by.get(k) || 0) + 1); }
    return [
      h('h3', null, 'Selection'), ps.length ? row('Track', `${count(ps.length, 'piece')}, ${this.len(LENGTH_ALL(app.doc, ps))}`) : null, os.length ? row('Objects', String(os.length)) : null, pts.length ? row('Joints and ends', String(pts.length)) : null,
      ps.length || os.length ? this.layer() : null,
      ps.length && app.doc.sections.length ? field('Block', selectBox([['?', 'choose'], ['', 'none'], ...app.doc.sections.map((s) => [s.id, blockTitle(s)])], '?', (v) => v !== '?' && this.act.assignSection(app.doc, v || null, app.pieceIds), { 'aria-label': 'Block' })) : null,
      h('ul', { class: 'plain' }, [...by].slice(0, 30).map(([p, n]) => h('li', null, `${n} × ${fullName(p)}`))),
    ];
  }
  terrain(o, set, len, off, b) {
    const { app } = this, u = app.unit, S = shapeOf(o), live = () => D.findObject(app.doc, o.id).obj, pts = (i, c) => live().points.map((p, k) => (k === i ? p.map((v, q) => c[q] ?? v) : p)), act = this.act;
    const pick = (label, key, list) => field(label, selectBox(list, o[key], (v) => set(label, { [key]: v }), { 'aria-label': label, disabled: off })), curve = checkBox(o.kind === 'river' ? 'Smooth course' : 'Smooth outline', o.smooth, (v) => set('Outline', { smooth: v }), { disabled: off });
    const cell = (label, v, fn, opts = {}) => lengthBox(v, u, fn, { disabled: off, label, min: -5000, max: 5000, ...opts });
    if (o.kind === 'hill') {
      const flat = !o.z && !o.marks?.length;
      return [row('Size', this.size(b.x2 - b.x1, b.y2 - b.y1)), pick('Surface', 'ground', Object.entries(GROUNDS).map(([k, [n]]) => [k, n])), field('Height', lengthBox(o.z, u, (v) => set('Height', { z: v }), { disabled: off, label: 'Height', min: DEEPEST, max: 5000 }), o.z < 0 ? null : 'Less than 0 makes a valley'),
        ...(flat ? [] : [field('Flat top', lengthBox(o.flat || 0, u, (v) => set('Flat top', { flat: v }), { disabled: off, label: 'Flat top', min: 0 }), `Up to ${this.len(S.radius * 2)} across`), pick('Slope', 'profile', Object.entries(PROFILES))]), curve,
        ...(o.marks?.length ? [h('h3', null, 'Height points'), h('div', { class: 'marks' }, o.marks.map((m, i) => h('div', { class: 'pair' }, cell(`Height of point ${i + 1}`, m[2], (v) => set('Height point', { marks: live().marks.map((q, k) => (k === i ? [q[0], q[1], v] : q)) })), button({ label: `Delete point ${i + 1}`, icon: 'trash', iconOnly: true, cls: 'flat', disabled: off, onclick: () => { const rest = live().marks.filter((_, k) => k !== i); set('Delete height point', { marks: rest.length ? rest : undefined }); } }))))] : []),
        flat ? null : button({ label: 'Add height point', icon: 'plus', disabled: off, onclick: () => act.addMark(o.id) }), h('p', { class: 'tip' }, 'Heights count from the table top.')].filter(Boolean);
    }
    const common = [len('Depth', 'depth', 8, 0), len('Bank width', 'bank', 0, 0), curve];
    if (o.kind === 'lake') return [row('Size', this.size(b.x2 - b.x1, b.y2 - b.y1)), row('Area', formatArea(terrainArea(o), u)), len('Water level', 'level'), ...common, h('p', { class: 'tip' }, 'Counts from the table top.')];
    const up = new Set(risingPoints(o));
    return [...common, h('h3', null, 'Points, downstream'), h('table', { class: 'river' }, h('thead', null, h('tr', null, ['', 'Width', 'Level'].map((t) => h('th', null, t)))), h('tbody', null, o.points.map((p, i) => h('tr', { class: up.has(i) ? 'bad' : '' }, h('td', null, i + 1), h('td', null, cell(`Width at point ${i + 1}`, p[2], (v) => set('River width', { points: pts(i, { 2: v }) }), { min: 1 })), h('td', null, cell(`Level at point ${i + 1}`, p[3], (v) => set('Water level', { points: pts(i, { 3: v }) }))))))), up.size ? h('p', { class: 'info warn' }, 'The water runs uphill at the marked points.') : null, button({ label: 'Turn the river round', icon: 'swap', disabled: off, onclick: () => set('Turn river round', { points: o.points.map((p, i, all) => [p[0], p[1], p[2], all[i][3]]).toReversed().map((p, i) => [p[0], p[1], p[2], o.points[i][3]]) }) })].filter(Boolean);
  }
  object({ coll, obj: o }) {
    const { app } = this, set = (label, c) => app.commit(label, D.updateObject(app.doc, o.id, c)), off = app.readOnly, b = boxOf(coll, o);
    const color = (label, key, none) => {
      const i = h('input', { type: 'color', value: o[key] || '#dfe7d5', 'aria-label': label, disabled: off || (none && !o[key]), onchange: () => set(label, { [key]: i.value }) });
      return field(label, none ? h('span', { class: 'pair' }, i, checkBox('Show', !!o[key], (v) => set(label, { [key]: v ? i.value : null }))) : i);
    };
    const len = (label, key, d = 0, min = -1e5) => field(label, lengthBox(o[key] ?? d, app.unit, (v) => set(label, { [key]: v }), { disabled: off, label, min }));
    const name = h('input', { type: 'text', value: o.name || '', maxLength: 80, 'aria-label': 'Name', disabled: off, onchange: () => set('Rename', { name: name.value.trim() }) });
    const out = [h('h3', null, { tableTops: 'Table top', shapes: o.closed === false ? 'Line' : 'Surface', texts: 'Text', dimensions: 'Dimension', images: 'Picture', terrain: o.kind && nameOf({ ...o, name: '' }) }[coll])];
    if (coll !== 'dimensions' && coll !== 'texts') out.push(field('Name', name));
    if (coll === 'tableTops') out.push(row('Size', this.size(b.x2 - b.x1, b.y2 - b.y1)), row('Area', formatArea(areaOf(o), app.unit)), len('Height', 'z'), len('Thickness', 'thickness', TABLE_THICKNESS, 1), color('Colour', 'fill', true));
    if (coll === 'terrain') out.push(...this.terrain(o, set, len, off, b));
    if (coll === 'shapes') {
      if (o.closed !== false) out.push(row('Size', this.size(b.x2 - b.x1, b.y2 - b.y1)), row('Area', formatArea(areaOf(o), app.unit)), color('Fill', 'fill', true));
      out.push(color('Outline', 'stroke', o.closed !== false), len(o.symbol === 'road' ? 'Road width' : 'Line width', 'width', 1, 0),
        field('Line style', selectBox([['', 'Solid'], ['dash', 'Dashed']], o.dash ? 'dash' : '', (v) => set('Line style', { dash: v ? 1 : 0 }), { 'aria-label': 'Line style', disabled: off })),
        field('Opacity (%)', numberBox(Math.round((o.opacity ?? 1) * 100), (v) => set('Opacity', { opacity: v / 100 }), { min: 5, max: 100, label: 'Opacity', disabled: off })), len('Bottom height', 'z'), len(o.closed === false ? 'Wall height' : 'Height of the body', 'height', 0, 0));
      if (o.closed !== false && o.points.length === 4 && !isPlatform(o)) out.push(field('Roof', selectBox([['', 'Flat'], ['gable', 'Gable'], ['hip', 'Hipped']], ['gable', 'hip'].includes(o.symbol) ? o.symbol : '', (v) => set('Roof', { symbol: v || undefined }), { 'aria-label': 'Roof', disabled: off })));
      out.push(checkBox('Behind everything else', o.background, (v) => set('Background', { background: v }), { disabled: off }));
    }
    if (coll === 'texts') out.push(h('p', { class: 'tip pre' }, o.text), len('Letter size', 'size', 40, 1), color('Colour', 'color'), field('Angle (°)', numberBox(o.angle || 0, (v) => set('Angle', { angle: v }), { label: 'Angle', disabled: off })), button({ label: 'Edit text', icon: 'edit', onclick: () => this.act.editObject(o.id) }));
    if (coll === 'dimensions') out.push(row('Length', this.len(Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]))));
    if (coll === 'images') out.push(len('Width', 'width', 100, 1), len('Height', 'height', 100, 1), field('Angle (°)', numberBox(o.angle || 0, (v) => set('Angle', { angle: v }), { label: 'Angle', disabled: off })), field('Opacity (%)', numberBox(Math.round((o.opacity ?? 1) * 100), (v) => set('Opacity', { opacity: v / 100 }), { min: 5, max: 100, label: 'Opacity', disabled: off })), checkBox('Locked', o.locked, (v) => set(v ? 'Lock picture' : 'Unlock picture', { locked: v }), { disabled: off }));
    out.push(this.layer());
    return out;
  }
}

export class Layers {
  constructor(app) {
    this.app = app;
    this.el = $('#layers');
    $('#layer-add').append(icon('plus', 16));
    $('#layer-add').addEventListener('click', () => this.add());
    app.on('doc load', () => { if (this.shown !== app.doc.layers || this.counted !== app.doc.pieces || this.active !== app.doc.activeLayer) this.build(); });
    this.build();
  }
  change(label, layers, extra = {}) { this.app.commit(label, { ...this.app.doc, layers, ...extra }); this.app.prune(); this.build(); }
  set(id, label, c) { this.change(label, this.app.doc.layers.map((l) => (l.id === id ? { ...l, ...c } : l))); this.dropHidden(); }
  dropHidden() {
    const { app } = this, keep = [...app.sel.values()].filter((s) => { const o = s.kind === 'object' ? D.findObject(app.doc, s.id).obj : D.pieceOf(app.doc, s.id); return D.isEditable(app.doc, o); });
    if (keep.length !== app.sel.size) app.select(keep);
  }
  add() {
    const d = this.app.doc, names = new Set(d.layers.map((l) => l.name)), colours = ['#2f5d7c', '#8a5a2b', '#3f7d4e', '#8a3f6b', '#5b5ba6', '#a0522d'];
    let i = d.layers.length + 1;
    while (names.has(`Layer ${i}`)) i++;
    const l = { id: D.uuid(), name: `Layer ${i}`, visible: true, locked: false, color: colours[d.layers.length % colours.length] };
    this.change('Add layer', [...d.layers, l], { activeLayer: l.id });
  }
  rename(id, el) {
    const l = this.app.doc.layers.find((q) => q.id === id), i = h('input', { type: 'text', value: l.name, maxLength: 60, 'aria-label': 'Layer name' });
    let done = false;
    const end = (ok) => {
      if (done) return;
      done = true;
      const v = i.value.trim();
      if (ok && v && v !== l.name) {
        if (this.app.doc.layers.some((q) => q.name === v)) { this.app.say(`There is already a layer named "${v}".`, 'warn'); this.build(); } else this.set(id, 'Rename layer', { name: v });
      } else this.build();
    };
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') end(true); if (e.key === 'Escape') { end(false); e.stopPropagation(); } });
    i.addEventListener('blur', () => end(true));
    el.replaceWith(i);
    i.focus();
    i.select();
  }
  async remove(id) {
    const { app } = this, d = app.doc, l = d.layers.find((q) => q.id === id), n = this.count(id);
    if (n && !await confirmBox('Delete layer', `"${l.name}" holds ${n} ${n === 1 ? 'item' : 'items'}. Delete them too?`, 'Delete')) return;
    const ids = [...d.pieces, ...D.COLLECTIONS.flatMap((c) => d[c])].filter((o) => o.layer === id && o.id !== d.module?.board).map((o) => o.id), rest = d.layers.filter((q) => q.id !== id);
    const next = d.activeLayer === id ? rest[0].id : d.activeLayer, board = d.tableTops.find((t) => t.id === d.module?.board && t.layer === id), kept = board ? D.updateObject(d, board.id, { layer: next }) : d;
    app.commit('Delete layer', { ...(ids.length ? D.deleteItems(kept, ids) : kept), layers: rest.map((q) => (q.id === next ? { ...q, visible: true, locked: false } : q)), activeLayer: next });
  }
  count(id) { const d = this.app.doc; return d.pieces.filter((p) => p.layer === id).length + D.COLLECTIONS.reduce((n, c) => n + d[c].filter((o) => o.layer === id).length, 0); }
  build() {
    const { app } = this, d = app.doc;
    this.shown = d.layers; this.counted = d.pieces; this.active = d.activeLayer;
    this.el.replaceChildren(...d.layers.map((l, i) => {
      const active = l.id === d.activeLayer, small = (name, label, run, on, off) => h('button', { type: 'button', class: `mini ${on ? '' : 'off'}`, 'aria-pressed': String(on), 'aria-label': `${label}: ${l.name}`, title: off || label, disabled: !!off || app.readOnly, onclick: run }, icon(name, 16));
      const colour = h('input', { type: 'color', value: l.color, title: 'Colour of this layer', 'aria-label': `Colour: ${l.name}`, disabled: app.readOnly, onchange: () => this.set(l.id, 'Layer colour', { color: colour.value }) });
      const name = h('button', { type: 'button', class: 'lname', title: active ? 'Active layer. Double-click to rename' : 'Click to make active. Double-click to rename', 'aria-pressed': String(active), onclick: () => { if (!active) this.change('Active layer', d.layers.map((q) => (q.id === l.id ? { ...q, visible: true, locked: false } : q)), { activeLayer: l.id }); }, ondblclick: () => this.rename(l.id, this.el.children[i].querySelector('.lname')) }, l.name);
      const menu = h('button', { type: 'button', class: 'mini', 'aria-label': `More: ${l.name}`, title: 'More', disabled: app.readOnly, onclick: () => { const r = menu.getBoundingClientRect(); showMenu(r.right - 180, r.bottom, this.menu(l, i), menu); } }, icon('chevron', 14));
      const line = h('div', { class: `layer ${active ? 'active' : ''}`, draggable: 'true' },
        small(l.visible ? 'eye' : 'eyeoff', l.visible ? 'Hide' : 'Show', () => this.set(l.id, l.visible ? 'Hide layer' : 'Show layer', { visible: !l.visible }), l.visible, active && 'This is the active layer'),
        small(l.locked ? 'lock' : 'unlock', l.locked ? 'Unlock' : 'Lock', () => this.set(l.id, l.locked ? 'Unlock layer' : 'Lock layer', { locked: !l.locked }), !l.locked, active && 'This is the active layer'),
        colour, name, h('span', { class: 'n' }, String(this.count(l.id))), menu);
      line.addEventListener('dragstart', (e) => { this.drag = l.id; e.dataTransfer.setData('text/plain', l.name); });
      line.addEventListener('dragover', (e) => { if (this.drag) { e.preventDefault(); line.classList.add('over'); } });
      line.addEventListener('dragleave', () => line.classList.remove('over'));
      line.addEventListener('drop', (e) => { e.preventDefault(); this.reorder(this.drag, i); this.drag = null; });
      line.addEventListener('dragend', () => { this.drag = null; });
      return line;
    }));
  }
  reorder(id, to) {
    const list = this.app.doc.layers, from = list.findIndex((l) => l.id === id);
    if (from < 0 || from === to || to < 0 || to >= list.length) return;
    const next = [...list];
    next.splice(to, 0, ...next.splice(from, 1));
    this.change('Reorder layers', next);
  }
  menu(l, i) {
    const n = this.app.doc.layers.length;
    return [
      { label: 'Rename', icon: 'edit', run: () => this.rename(l.id, this.el.children[i].querySelector('.lname')) },
      { label: 'Select everything on it', icon: 'all', disabled: !l.visible || l.locked, run: () => { const d = this.app.doc; this.app.select([...d.pieces.filter((p) => p.layer === l.id).map((p) => ({ kind: 'piece', id: p.id })), ...D.COLLECTIONS.flatMap((c) => d[c].filter((o) => o.layer === l.id).map((o) => ({ kind: 'object', id: o.id })))]); } },
      { label: 'Move up', icon: 'raise', disabled: i === 0, run: () => this.reorder(l.id, i - 1) }, { label: 'Move down', disabled: i === n - 1, run: () => this.reorder(l.id, i + 1) },
      '-', { label: 'Delete', icon: 'trash', disabled: n === 1, tip: n === 1 ? 'A plan needs at least one layer' : '', run: () => this.remove(l.id) },
    ];
  }
}

export class Overview {
  constructor(app, view) {
    Object.assign(this, { app, view, el: $('#overview') });
    app.on('doc load view show mode', () => this.later());
    new ResizeObserver(() => this.later()).observe(this.el.parentElement);
    const go = (e) => { const r = this.el.getBoundingClientRect(); view.centreOn(this.x + (e.clientX - r.left) / this.k, this.y + (e.clientY - r.top) / this.k); };
    this.el.addEventListener('pointerdown', (e) => { this.el.setPointerCapture(e.pointerId); this.on = true; go(e); });
    this.el.addEventListener('pointermove', (e) => { if (this.on) go(e); });
    this.el.addEventListener('pointerup', () => { this.on = false; });
  }
  later() { if (!this.wait) this.wait = requestAnimationFrame(() => { this.wait = 0; this.paint(); }); }
  paint() {
    const w = this.el.clientWidth, t = this.el.clientHeight, q = window.devicePixelRatio || 1, d = this.app.flat;
    if (!w || !t || this.app.mode === '3d') return;
    const [W0, T0] = d.settings.workArea, b = this.app.doc.setup && d.pieces.length + d.tableTops.length ? contentBox(d) : { x1: 0, y1: 0, x2: W0, y2: T0 }, W = b.x2 - b.x1, T = b.y2 - b.y1, k = Math.min((w - 12) / W, (t - 12) / T), px = 1 / k;
    this.k = k; this.x = b.x1 - (w / k - W) / 2; this.y = b.y1 - (t / k - T) / 2;
    // The plan itself is drawn once per change; panning only moves the frame.
    if (this.drawn !== d || this.size !== `${w}x${t}x${q}`) {
      this.drawn = d; this.size = `${w}x${t}x${q}`;
      this.cache = Object.assign(document.createElement('canvas'), { width: w * q, height: t * q });
      const c = this.cache.getContext('2d');
      c.setTransform(k * q, 0, 0, k * q, -this.x * k * q, -this.y * k * q);
      c.fillStyle = '#ffffff'; c.fillRect(b.x1, b.y1, W, T);
      c.strokeStyle = '#a9b0b6'; c.lineWidth = px; if (!this.app.doc.setup) c.strokeRect(0, 0, W, T);
      for (const o of d.tableTops) if (D.isVisible(d, o)) { c.fillStyle = '#efe7d6'; c.beginPath(); tracePoints(c, o.points, true); c.fill(); }
      if (this.app.show.terrain) drawTerrain(c, d, { px, unit: this.app.unit, lines: false });
      drawTrack(c, bucketsOf(d), { px, style: 'centre', roadbed: false });
    }
    this.el.width = w * q; this.el.height = t * q;
    const c = this.el.getContext('2d'), v = this.view.visible;
    c.drawImage(this.cache, 0, 0);
    c.setTransform(k * q, 0, 0, k * q, -this.x * k * q, -this.y * k * q);
    c.fillStyle = 'rgba(11,107,203,0.10)'; c.strokeStyle = COLORS.select; c.lineWidth = 1.5 * px;
    c.fillRect(v.x1, v.y1, v.x2 - v.x1, v.y2 - v.y1); c.strokeRect(v.x1, v.y1, v.x2 - v.x1, v.y2 - v.y1);
  }
}

export class Status {
  constructor(app, view, actions, ui) {
    Object.assign(this, { app, view, act: actions });
    const L = Math.log(MAX_SCALE / MIN_SCALE), z = $('#zoom');
    z.addEventListener('input', () => view.zoomAt((MIN_SCALE * Math.exp((L * z.value) / 1000)) / view.scale));
    app.on('view load', () => { z.value = Math.round((1000 * Math.log(view.scale / MIN_SCALE)) / L); const k = view.scale / (96 / 25.4); $('#zoom-text').textContent = k >= 1 ? `${k.toFixed(1)}:1` : `1:${(1 / k).toFixed(k > 0.1 ? 1 : 0)}`; });
    app.on('pointer', (p) => { this.pos = p; $('#st-pos').textContent = p ? this.where(p) : ''; });
    app.on('hint', (t) => { this.hintText = t; this.info(); });
    app.on('hover', (s) => { const k = s && s.id ? `${s.kind}${s.id}` : ''; if (k !== this.hoverKey) { this.hoverKey = k; this.over = s?.id && s.kind !== 'handle' ? s : null; this.info(); } });
    app.on('selection doc load unit', () => this.info());
    app.on('unit', () => { $('#st-pos').textContent = this.pos ? this.where(this.pos) : ''; this.units(); });
    this.units();
    app.on('doc load', () => { clearTimeout(this.timer); this.timer = setTimeout(() => this.warn(), 150); });
    $('#st-warn').addEventListener('click', () => ui.warningList());
  }
  len(v) { return this.app.len(v); }
  where(p) { return `${this.len(p[0])}, ${this.len(fromPlanY(this.app.doc, p[1]))}`; }
  /** One button per unit; "in" returns to the form of inches used last. */
  units() {
    const { app } = this, box = $('#units');
    if (!box.children.length) for (const [u, text, tip] of [['mm', 'mm', 'Millimetres'], ['cm', 'cm', 'Centimetres'], ['in', 'in', 'Inches'], ['ft', 'ft in', 'Feet and inches']]) box.append(h('button', { type: 'button', 'data-unit': u, title: `${tip} (U for the next unit)`, 'aria-label': tip, onclick: () => app.setUnit(u === 'in' ? app.inches : u) }, text));
    const now = app.unit === 'inch' || app.unit === 'frac' ? 'in' : app.unit;
    for (const b of box.children) b.setAttribute('aria-pressed', String(b.dataset.unit === now));
  }
  describe(id) {
    const { app } = this, p = D.pieceOf(app.doc, id);
    if (!p) return '';
    const part = D.partOf(app.doc, p);
    if (part.kind === 'lane') return `Track ${laneOf(id)} at the end of this module`;
    if (part.kind === 'module') return `${p.label ? `${p.label}: ` : ''}${part.name}, ${part.system}, ${this.app.size(...part.size)}. Double-click to open`;
    const g = D.geomOf(app.doc, p), H0 = H.heightsOf(app.doc), ends = D.usableEnds(app.doc, p).slice(0, 4);
    return `${p.label ? `${p.label}: ` : ''}${part.system} ${fullName(part)}, ${part.kind === 'flex' ? `${this.len(g.len)}, smallest radius ${Number.isFinite(g.minR) ? this.len(g.minR) : 'straight'}` : describePart(part, app.unit)}; heights ${ends.map((e) => this.len(H0.z(id, e))).join(' / ')}; grade ${gradeText(H.maxGradeOf(app.doc, p), app.doc.settings)}${p.glued ? '; glued' : ''}`;
  }
  /** How far the ends of a nearly closed loop are apart. */
  gap() {
    const { app } = this, g = app.doc.setup && closureGaps(app.doc)[0];
    return g && `Closure gap ${this.len(g.distance)}: ${this.len(g.along)} along the track, ${this.len(g.across)} across, ${g.angle.toFixed(1)}°`;
  }
  info() {
    const { app } = this, ps = app.pieces, at = $('#st-info');
    at.textContent = this.hintText || (this.over?.kind !== 'object' && this.over && D.pieceOf(app.doc, this.over.id) ? this.describe(this.over.id) : ps.length === 1 ? this.describe(ps[0].id) : ps.length + app.objectIds.length ? `${ps.length + app.objectIds.length} selected${ps.length ? `, track length ${this.len(LENGTH_ALL(app.doc, ps))}` : ''}` : this.gap() || 'Ready');
    at.title = at.textContent;
    const locked = ps.some((p) => p.glued);
    $('#st-lock').textContent = app.readOnly ? 'View only' : locked ? 'Glued' : '';
  }
  warn() {
    const n = this.act.warnings().filter((w) => w.level !== 'advice').length, b = $('#st-warn');
    b.replaceChildren(icon('warn', 14), `${n} ${n === 1 ? 'warning' : 'warnings'}`);
    b.classList.toggle('some', n > 0);
  }
}
