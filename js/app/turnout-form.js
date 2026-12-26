// The "Custom turnout" dialog, the "My parts" commands and the tool that puts a turnout into track.
import * as D from '../core/doc.js';
import { TYPES, MEASURABLE, design, autoName, frogAngle, origins } from '../core/turnouts.js';
import { planInsert, insertTurnout, swapPart } from '../core/insert.js';
import { h, $, dialog, field, lengthBox, numberBox, selectBox, checkBox, confirmBox, alertBox, button, download, pickFile } from './dom.js';
import { makeRow, rowToPart, otherHand, partToRow } from './own-parts.js';
import { printDialog } from './printing.js';
import { trackAt } from './tools.js';
import { caption } from './draw.js';
import { fullName } from '../core/parts.js';
import { poseOnChain } from '../core/path.js';
import { planSvg, n4, chainPath, esc } from '../export/svg.js';
import { contentBox } from '../export/print.js';

const NS = 'http://www.w3.org/2000/svg';
const parse = (t) => document.importNode(new DOMParser().parseFromString(t, 'image/svg+xml').documentElement, true);
const SCALE_NAMES = { H0: 'HO / H0', '00': 'OO, British (16.5 mm track)', 'OO (US)': 'OO, American (19 mm track)' };
const LEVELS = { error: 'Not possible', warning: 'Warning', info: 'Note' };
const MORE = {
  turnout: [['frontTail', 'Joint to points'], ['lead', 'Lead, points to frog'], ['closureRadius', 'Closure radius'], ['branch', 'Branch, crossing to end'], ['length', 'Overall length'], ['toe', 'Frog toe'], ['heel', 'Frog heel']],
  curved: [['offset', 'Straight before the outer curve'], ['heel', 'Frog heel']],
  crossing: [['leg1', 'Length of track A to B'], ['leg2', 'Length of track C to D'], ['toe', 'Frog toe'], ['heel', 'Frog heel']],
};
const ENDS = { left: { B: 'Straight end', C: 'Branch end' }, right: { B: 'Straight end', C: 'Branch end' }, wye: { B: 'Left end', C: 'Right end' }, threeway: { B: 'Straight end', C: 'Left end', D: 'Right end' }, curved: { B: 'Outer end', C: 'Inner end' } };
const family = (t) => (t === 'curved' ? 'curved' : ['crossing', 'singleSlip', 'doubleSlip'].includes(t) ? 'crossing' : 'turnout');

/** A plan that holds one part, for pictures and full-size prints. */
export function docOf(part, scale) {
  const d = D.newDoc({ scale: scale in D.SCALES ? scale : 'H0', title: part.name });
  return D.addPiece(d, part, { x: 0, y: 0, h: 270 }, { label: part.name }).doc;
}
function picture(part, scale) {
  const d = docOf(part, scale), b = contentBox(d), w = b.x2 - b.x1, t = b.y2 - b.y1, pad = Math.max(w, t) / 12, W = w + 2 * pad, H = Math.max(t + 2 * pad, W * 0.3), unit = W / 260, g = D.geomOf(d, d.pieces[0]);
  const names = Object.entries(g.ends).map(([k, e]) => { const r = (e.h * Math.PI) / 180; return `<text x="${n4(e.x - Math.sin(r) * pad * 0.5)}" y="${n4(e.y - Math.cos(r) * pad * 0.5)}" font-size="${n4(8 * unit)}" text-anchor="middle" dominant-baseline="central">${esc(k)}</text>`; }).join('');
  return parse(`<svg xmlns="${NS}" role="img" aria-label="Shape of the part, joint end A at the left" viewBox="${n4(b.x1 - pad)} ${n4((b.y1 + b.y2) / 2 - H / 2)} ${n4(W)} ${n4(H)}">${planSvg({ ...d, pieces: d.pieces.map((p) => ({ ...p, label: '' })) }, { unit, rails: true, roadbed: false, labels: false, colour: '#24455e' }).body}${names}</svg>`);
}

export class Turnouts {
  constructor(app, view, act, ui, own) { Object.assign(this, { app, view, act, ui, own, frog: 6 }); }

  /**
   * The dialog. start: {input, name, number, maker, hint}; edit: id of the part being changed.
   */
  async open({ start = {}, edit = null } = {}) {
    const { app } = this, u = app.unit, planScale = app.doc.settings.scale;
    const input = { type: 'left', mode: 'frog', scale: planScale, switch: 'curved', ...structuredClone(start.input || {}) };
    if (input.type !== 'curved' && input.mode === 'frog' && !input.angle && !input.frogNumber) input.frogNumber = 6;
    input.gauge = D.SCALES[input.scale]?.[1];
    const min = () => (input.scale === app.doc.settings.scale ? app.doc.settings.minRadii[0] : 0), say = (v) => app.len(v);
    const left = h('div', { class: 'tform' }), pic = h('div', { class: 'preview turnout' }), facts = h('div', { class: 'facts' }), notes = h('ul', { class: 'checks-list', role: 'status' }), sources = h('p', { class: 'hint sources' });
    const name = h('input', { type: 'text', value: start.name || '', maxLength: 80, 'aria-label': 'Name' }), number = h('input', { type: 'text', value: start.number || '', maxLength: 40, 'aria-label': 'Part number' }), maker = h('input', { type: 'text', value: start.maker || '', maxLength: 60, 'aria-label': 'Maker' });
    const both = checkBox('Also make the mirrored hand', !edit);
    let boxes = {}, result = null, more = false;
    const mark = (k, b) => { (boxes[k] ||= []).push(Object.assign(b, { title: b.box.title })); return b; };
    const change = (k, v) => { input[k] = v; refresh(k); };
    /** A value with a default: typing overrides it, the button brings the default back. */
    const own = (k, label, hint) => {
      const box = lengthBox(1, u, (v) => change(k, v), { live: true, label, blank: true });
      const back = button({ label: `Default for ${label}`, icon: 'undo', iconOnly: true, cls: 'flat back', onclick: () => { delete input[k]; refresh(); box.focus(); } });
      const f = field(label, h('span', { class: 'pair' }, box, back), hint);
      mark(k, { box, back, own: true });
      return f;
    };
    const typed = (k, label, opts = {}, hint) => { const box = numberBox(input[k] ?? null, (v) => change(k, v), { live: true, label, blank: true, ...opts }), f = field(label, box, hint); mark(k, { box }); return f; };
    const len = (k, label, hint) => { const box = lengthBox(input[k] ?? null, u, (v) => change(k, v), { live: true, label, blank: true }); mark(k, { box }); return field(label, box, hint); };
    const pick = (k, label, list) => field(label, selectBox(list, input[k], (v) => change(k, v), { 'aria-label': label }));

    const build = () => {
      boxes = {};
      const t = input.type, kind = family(t), out = [
        field('Type', selectBox(Object.entries(TYPES), t, (v) => { const f = family(v); for (const k of ['length', 'branch', 'leg1', 'leg2', 'closureRadius', 'ends', 'angle2', 'stagger', 'offset', 'innerArc', 'outerArc']) if (f !== family(input.type) || k === 'ends') delete input[k]; input.type = v; if (!MEASURABLE.includes(v)) input.mode = 'frog'; if (f !== 'curved' && !input.angle && !input.frogNumber) input.frogNumber = 6; build(); }, { 'aria-label': 'Type' })),
        field('Scale', selectBox(Object.keys(D.SCALES).map((s) => [s, `${SCALE_NAMES[s] || s}, gauge ${D.SCALES[s][1]} mm`]), input.scale, (v) => { input.scale = v; input.gauge = D.SCALES[v][1]; refresh(); }, { 'aria-label': 'Scale' }))];
      const tab = (m, label, off) => h('button', { type: 'button', role: 'tab', id: `tt-${m}`, 'aria-selected': String(input.mode === m), disabled: !!off, title: off || '', onclick: () => { if (input.mode === m) return; if (m === 'ends') seed(); input.mode = m; build(); left.querySelector(`#tt-${m}`).focus(); } }, label);
      out.push(h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'How the shape is given' }, tab('frog', 'By frog number'), tab('ends', 'By measured ends', MEASURABLE.includes(t) ? '' : 'This type is given by its angle and its lengths')));
      const sided = ['curved', 'crossing', 'singleSlip', 'doubleSlip', 'singleCrossover'].includes(t);
      if (sided) input.side ||= 'left';
      const side = sided ? pick('side', t === 'curved' ? 'Curves to the' : 'Second track to the', [['left', 'Left'], ['right', 'Right']]) : null;
      if (input.mode === 'ends') {
        if (t === 'curved') out.push(side);
        const E = (input.ends ||= {}), cell = (k, i, label) => {
          const q = 'xya'[i], set = (v) => { E[k] = [...(E[k] || [0, 0, 0])]; E[k][i] = v; refresh(`${k}.${q}`); };
          const box = i < 2 ? lengthBox(E[k]?.[i] ?? 0, u, set, { live: true, label }) : numberBox(E[k]?.[i] ?? 0, set, { live: true, label });
          return h('td', null, mark(`${k}.${q}`, { box }).box);
        };
        const line = ([k, label]) => h('tr', null, h('th', { scope: 'row' }, `${label} (${k})`), cell(k, 0, `${label}, along`), ...(k === 'B' && t !== 'wye' && t !== 'curved' ? [h('td', { colSpan: 2, class: 'dim' }, 'on the line')] : [cell(k, 1, `${label}, sideways`), cell(k, 2, `${label}, angle`)]));
        out.push(h('table', { class: 'ends' }, h('thead', null, h('tr', null, ['', 'Along', 'Sideways', 'Angle (°)'].map((c) => h('th', null, c)))), h('tbody', null, Object.entries(ENDS[t]).map(line))));
        out.push(h('p', { class: 'hint' }, 'Measure to the middle between the rails, from the single end A. Count sideways and the angle as positive on the side of the branch.'));
        if (t !== 'curved') out.push(len('closureRadius', 'Closure radius', 'If known; only used for warnings'));
      } else if (kind === 'curved') {
        out.push(side, len('outerRadius', 'Outer radius'), len('innerRadius', 'Inner radius'), arcOf('outerArc', 'Outer arc (°)'), arcOf('innerArc', 'Inner arc (°)'));
      } else {
        const n = numberBox(1, (v) => { input.frogNumber = v; delete input.angle; refresh('frogNumber'); }, { live: true, label: 'Frog number', places: 2 }), a = numberBox(1, (v) => { input.angle = v; delete input.frogNumber; refresh('angle'); }, { live: true, label: 'Angle', places: 3 });
        out.push(...[field(t === 'wye' ? 'Frog number, both branches' : 'Frog number', n), field(t === 'wye' ? 'Angle between the branches (°)' : 'Angle (°)', a)]);
        mark('frogNumber', { box: n }); mark('angle', { box: a });
        out.push(h('div', { class: 'chips' }, (kind === 'crossing' ? [90, 60, 45, 30, 22.5, 15].map((v) => [`${v}°`, () => { input.angle = v; delete input.frogNumber; }]) : [4, 5, 6, 7, 8, 10, 12].map((v) => [`#${v}`, () => { input.frogNumber = v; delete input.angle; }])).map(([l, f]) => h('button', { type: 'button', onclick: () => { f(); refresh(); } }, l))));
        if (side) out.push(side);
        if (t === 'wye') out.push(typed('angle2', 'Of this, to the right (°)', {}, 'Empty: both the same'));
        if (kind === 'turnout') {
          if (['N', 'H0', '00'].includes(input.scale)) out.push(pick('switch', 'Points', [['curved', 'Curved switch'], ['straight', 'Straight switch']]));
          out.push(own('spacing', 'Track spacing', t.endsWith('Crossover') ? 'Between the two tracks' : 'The branch ends half of this to the side'));
        }
        if (t === 'threeway') out.push(own('stagger', 'Second branch set back by'), pick('first', 'First branch to the', [['left', 'Left'], ['right', 'Right']]));
      }
      if (input.mode === 'frog') {
        const list = MORE[kind].filter(([k]) => !(t.endsWith('Crossover') && ['branch', 'length'].includes(k)) && !(t === 'wye' && k === 'length') && !(k === 'leg2' && t !== 'crossing') && !(k === 'toe' && t === 'crossing'));
        out.push(h('details', { class: 'more-sizes', open: more, ontoggle: (e) => { more = e.currentTarget.open; } }, h('summary', null, 'More sizes'), list.map(([k, l]) => own(k, l))));
      }
      out.push(h('fieldset', null, h('legend', null, 'Names, all optional'), field('Name', name), field('Maker', maker), field('Part number', number)), both);
      left.replaceChildren(...out.filter(Boolean));
      refresh();
    };
    const arcOf = (k, label) => { const box = numberBox(1, (v) => change(k, v), { live: true, label, places: 2, blank: true }), back = button({ label: `Default for ${label}`, icon: 'undo', iconOnly: true, cls: 'flat back', onclick: () => { delete input[k]; refresh(); } }), f = field(label, h('span', { class: 'pair' }, box, back)); mark(k, { box, back, own: true }); return f; };
    /** Measured ends start from what the other tab shows, so there is always something to change. */
    const seed = () => {
      if (!result?.row) return;
      const p = rowToPart(makeRow({ input })), s = (k) => p.ends[k].map((v) => +Math.abs(v).toFixed(3));
      input.ends = Object.fromEntries(Object.keys(ENDS[input.type]).map((k) => [k, s(k)]));
      delete input.closureRadius;
    };
    const refresh = (from) => {
      result = design(input, { min: min(), say });
      const v = result.values, bad = new Map(result.checks.filter((c) => c.level !== 'info').map((c) => [c.field, c]).reverse());
      for (const [k, list] of Object.entries(boxes)) for (const b of list) {
        // The field someone types in is left alone; all others show what follows from it.
        const isOwn = input[k] !== undefined && input[k] !== null;
        if (k !== from && (b.own || ['frogNumber', 'angle'].includes(k)) && v[k] !== undefined && v[k] !== null) b.box.set(v[k]);
        if (k !== from && k === 'closureRadius' && b.own && (v[k] ?? null) === null) b.box.set(null);
        if (b.back) b.back.style.visibility = isOwn ? 'visible' : 'hidden';
        const c = bad.get(k);
        b.box.classList.toggle('flag', c?.level === 'error'); b.box.classList.toggle('flag-warn', c?.level === 'warning');
        b.box.title = c?.text || b.title;
      }
      const auto = result.row ? autoName(input, result) : '';
      name.placeholder = auto;
      const row = (a, b) => h('div', { class: 'row' }, h('span', { class: 'field-label' }, a), h('span', { class: 'value' }, b));
      notes.replaceChildren(...result.checks.map((c) => h('li', { class: c.level }, h('strong', null, `${LEVELS[c.level]}: `), c.text)));
      if (!result.row) { pic.replaceChildren(h('p', { class: 'empty' }, 'No shape with these values.')); facts.replaceChildren(); sources.textContent = ''; ready(false); return; }
      const part = rowToPart(makeRow({ input, name: auto })), d = result.derived, far = Object.entries(part.ends).filter(([k]) => k !== 'A');
      pic.replaceChildren(picture(part, input.scale));
      const n = v.frogNumber ?? d.frogNumber ?? d.looks?.C;
      facts.replaceChildren(...[
        n ? row('Frog', `#${n.toFixed(2)}, ${frogAngle(n).toFixed(3)}°`) : null, row('Overall length', say(Math.max(...far.map(([, e]) => e[0])) - Math.min(0, ...far.map(([, e]) => e[0])))),
        ...far.map(([k, [f, l, a]]) => row(`End ${k}`, `${say(f)} along${Math.abs(l) > 1e-6 ? `, ${say(Math.abs(l))} ${l > 0 ? 'left' : 'right'}` : ''}${a ? `, ${a.toFixed(2)}°` : ''}`)),
        part.checkRadius ? row('Closure radius', say(part.checkRadius)) : null, d.drawRadius ? row('Radius as drawn', say(d.drawRadius)) : null].filter(Boolean));
      sources.replaceChildren(...origins(result).flatMap(([t, l], i) => [i ? h('br') : null, h('strong', null, `${t}: `), l.join(', ')]).filter((q) => q !== null));
      both.hidden = !otherHand(makeRow({ input, name: auto }));
      ready(true);
    };
    let form = null;
    const ready = (on) => { if (form) for (const b of form.querySelectorAll('footer button.needs, footer button.primary')) b.disabled = !on; };
    left.addEventListener('focusout', () => refresh());
    build();
    const rows = () => { const r = makeRow({ name: name.value, number: number.value, maker: maker.value, input }), o = !both.hidden && both.input.checked ? otherHand(r) : null; if (o) { r.pair = o.key; o.pair = r.key; } return [r, ...(o ? [o] : [])]; };
    const can = () => !!result?.row, placed = edit ? app.doc.pieces.filter((p) => p.part === edit).length : 0;
    const answer = dialog({
      title: edit ? 'Change turnout' : 'Custom turnout', cls: 'turnout', body: [start.hint ? h('p', { class: 'info' }, start.hint) : null, h('div', { class: 'cols' }, left, h('div', { class: 'tview' }, pic, facts, notes, sources))].filter(Boolean),
      buttons: [{ label: 'Cancel', value: null }, { label: 'Print full size', run: () => { if (can()) printDialog(this.ui, docOf(rowToPart(rows()[0]), input.scale)); return false; } },
        ...(edit ? [{ label: 'Save as new part', value: 'keep', run: can }, ...(placed ? [{ label: `Update ${placed} placed`, value: 'update', primary: true, run: can }] : [{ label: 'Save', value: 'replace', primary: true, run: can }])]
          : [{ label: 'Save to my parts', value: 'keep', run: can }, { label: 'Save and place', value: 'place', primary: true, run: can }])],
      onopen: (el) => { form = el; for (const b of [...el.querySelectorAll('footer button')].slice(1)) b.classList.add('needs'); ready(can()); },
    });
    const how = await answer;
    if (!how) return null;
    const made = rows(), part = rowToPart(made[0]);
    if (how === 'update') return this.update(edit, made, part);
    this.own.keep(made, how === 'replace' && edit?.startsWith('my/') ? [edit] : []);
    await app.openLibrary('my');
    if (how === 'place') { if (app.targetEnd()) this.act.addAttached(app.findPart(part.id)); else this.act.addLoose(app.findPart(part.id)); } else app.say(`"${part.name}" is now in My parts.`);
    return part.id;
  }

  /** Exchange the placed copies of a part for its new shape. */
  async update(old, made, part) {
    const { app } = this, r = swapPart(app.doc, old, part);
    if (r.loose && !await confirmBox('Joints will no longer fit', `The new shape moves ends that are joined: ${r.loose} ${r.loose === 1 ? 'joint' : 'joints'} will be marked as a misfit. Continue?`, 'Update')) return null;
    this.own.keep(made, this.own.isKept(old) ? [old] : []);
    app.commit('Change turnout', r.doc, { select: r.ids.map((id) => ({ kind: 'piece', id })) });
    app.prune?.();
    await app.openLibrary('my');
    return part.id;
  }
  edit(id) {
    const p = this.app.findPart(id);
    if (!p?.input) return null;
    const mine = id.startsWith('my/');
    return this.open({ edit: id, start: { input: p.input, ...(mine ? partToRow(p) : {}), ...(mine ? {} : { hint: 'This changes a copy: the ready-made part stays as it is.' }) } });
  }
  keepFromPlan(id) {
    const p = this.app.findPart(id), rows = [p, p.mirror && this.app.findPart(p.mirror)].filter(Boolean).map(partToRow);
    this.own.keep(rows);
    this.app.say(`"${p.name}" is now kept for other plans.`);
  }
  print(id) { const p = this.app.findPart(id); printDialog(this.ui, docOf(p, p.scale)); }
  exportParts() {
    if (!this.own.rows.length) { this.app.say('There are no parts of your own to export yet.'); return; }
    download('my-track-parts.json', this.own.toText(), 'application/json');
  }
  async importParts() {
    const f = await pickFile('.json,application/json');
    if (!f) return;
    const r = f.size < 5e6 ? this.own.read(await f.text()) : null;
    if (!r) { await alertBox('Nothing was imported', ['This is not a file with parts of this planner.']); return; }
    await this.app.openLibrary('my');
    this.app.say(`${r.taken} ${r.taken === 1 ? 'part' : 'parts'} imported${r.left ? `; ${r.left} could not be read` : ''}.`, r.left ? 'warn' : 'info');
  }
  async remove(id) {
    const p = this.app.findPart(id);
    if (await confirmBox('Delete part', `"${p.name}" will be removed from My parts. Plans that use it keep it.`, 'Delete')) this.own.remove(id);
  }

  // ---- put a turnout into track ----
  /** The part for an input: the ready-made one where there is one, else one that lives in the plan. */
  partFor(input) {
    const lib = this.app.libs.get('generic-nmra'), scale = input.scale === '00' ? 'H0' : input.scale;
    const ready = lib?.parts.find((p) => p.input.type === input.type && p.input.scale === scale && p.input.frogNumber === input.frogNumber && p.gauge === input.gauge);
    if (ready) return ready;
    const r = makeRow({ input }), o = otherHand(r);
    if (o) r.pair = o.key;
    return rowToPart(r);
  }
  async insertTool() {
    const { app, view } = this, input = app.input, bar = $('#tool-bar');
    await app.loadLibrary('generic-nmra').catch(() => {});
    let shown = null, last = null;
    const box = numberBox(this.frog, (v) => { this.frog = v; again(); }, { min: 2, max: 30, live: true, label: 'Frog number', places: 2 }), info = h('span', { class: 'grow', role: 'status' }, 'Click a straight, a curve or flex track. The pointer chooses the side; move along the track for the direction.');
    let dir = 1;
    const flip = button({ label: 'Turn round', icon: 'swap', tip: 'Points at the other end (R)', onclick: () => { dir = -dir; again(); } });
    bar.replaceChildren(h('label', null, 'Frog number ', box), ...[4, 5, 6, 8, 10].map((n) => h('button', { type: 'button', class: 'chip', onclick: () => { box.set(n); this.frog = n; again(); } }, `#${n}`)), flip, info, button({ label: 'Done', cls: 'primary', onclick: () => input.setTool(null) }));
    const again = () => { if (last) find(last); view.redraw(); };
    const find = (pt) => {
      last = pt; shown = null;
      const t = trackAt(view, ...view.toScreen(...pt));
      if (!t || !app.doc.pieces.some((p) => p.id === t.id)) { info.textContent = 'Point at a straight, a curve or flex track.'; return; }
      const g = D.geomOf(app.doc, D.pieceOf(app.doc, t.id)), at = poseOnChain(g.routes[0].segs, t.s);
      // Left of the direction of the piece counts as positive.
      const r = (at.h * Math.PI) / 180, side = (pt[0] - at.x) * -Math.cos(r) + (pt[1] - at.y) * Math.sin(r) >= 0 ? 1 : -1;
      const plan = planInsert(app.doc, t.id, t.s, { frogNumber: this.frog, side, dir, say: (v) => app.len(v) });
      if (plan.error) { info.textContent = `${plan.error}.`; info.classList.add('warn'); return; }
      info.classList.remove('warn');
      const part = this.partFor(plan.input), out = insertTurnout(app.doc, t.id, plan, part);
      if (out.error) { info.textContent = `${out.error}.`; return; }
      info.textContent = `${fullName(part)}: click to place it.`;
      shown = { ...out, part, geom: D.geomOf(out.doc, D.pieceOf(out.doc, out.id)) };
    };
    input.setTool({
      name: 'insertTurnout', hint: 'Click track to put a turnout into it. R turns it round, Esc ends', cursor: 'crosshair',
      hover: (pt) => find(pt), key: (e) => { if (e.key.toLowerCase() !== 'r') return false; dir = -dir; again(); return true; },
      click: (pt) => {
        find(pt);
        if (!shown) { app.say(info.textContent, 'warn'); return; }
        const { doc, id, part } = shown;
        shown = last = null;
        if (app.commit('Insert turnout', doc, { select: [{ kind: 'piece', id }] })) { app.lastPiece = id; app.hint(`${fullName(part)} is in the track`); }
      },
      paint: (ctx, px) => {
        if (!shown) return;
        ctx.save(); ctx.strokeStyle = '#8e24aa'; ctx.lineWidth = Math.max(3 * px, shown.part.gauge * 0.5); ctx.globalAlpha = 0.75;
        for (const r of shown.geom.routes) ctx.stroke(new Path2D(chainPath(r.segs)));
        ctx.restore();
        const a = shown.geom.ends.A;
        ctx.beginPath(); ctx.arc(a.x, a.y, 5 * px, 0, 7); ctx.fillStyle = '#8e24aa'; ctx.fill();
        caption(ctx, 'points', a.x, a.y, px, { dy: -14, size: 12, box: '#ffffff', colour: '#6a1b7f' });
      },
      done: () => { bar.hidden = true; bar.replaceChildren(); },
    });
    bar.hidden = false;
    view.resize?.();
    view.redraw();
  }
}
