// The print dialog with its live preview, and the pages handed to the browser.
import { formatExact, isImperial } from '../core/units.js';
import { h, $, dialog, field, lengthBox, numberBox, selectBox, checkBox } from './dom.js';
import { PAPERS, contentBox, layoutPages, pageIsEmpty, ratioText, pageSvg } from '../export/print.js';
import { planSvg, n4 } from '../export/svg.js';

const NS = 'http://www.w3.org/2000/svg';
const parse = (text) => document.importNode(new DOMParser().parseFromString(text, 'image/svg+xml').documentElement, true);

/** `one`: print this plan instead of the open one, as for a single part. */
export async function printDialog(ui, one = null) {
  const { app } = ui, doc = one || app.flat, off = new Set();
  const show = () => draw(), u = app.unit, big = isImperial(u) ? 101.6 : 100;
  const scale = selectBox([['1', '1:1, true size'], ['0.5', '1:2'], ['0.2', '1:5'], ['0.1', '1:10'], ['0.05', '1:20'], ['fit', 'Fit on one page'], ['own', 'Other']], '1', () => { own.parentElement.hidden = scale.value !== 'own'; off.clear(); show(); });
  const own = numberBox(4, () => show(), { min: 0.2, max: 200, live: true, label: 'Scale 1 to' }), paper = selectBox([...Object.keys(PAPERS).map((p) => [p, p]), ['own', 'Other size']], 'A4', () => { pw.parentElement.hidden = pt.parentElement.hidden = paper.value !== 'own'; off.clear(); show(); });
  const pw = lengthBox(210, u, () => show(), { min: 60, max: 2000, live: true, label: 'Paper width' }), pt = lengthBox(297, u, () => show(), { min: 60, max: 3000, live: true, label: 'Paper height' });
  const side = selectBox([['p', 'Portrait'], ['l', 'Landscape']], 'p', () => { off.clear(); show(); }), margin = lengthBox(10, u, () => show(), { min: 0, max: 50, live: true, label: 'Margin' }), overlap = lengthBox(10, u, () => show(), { min: 0, max: 60, live: true, label: 'Overlap' });
  const sel = checkBox('Selected track only', false, show, { disabled: !!one || !app.pieceIds.length }), skip = checkBox('Leave out empty pages', true, show), crosses = checkBox('Alignment crosses', true), grid = checkBox(`Grid of ${formatExact(big, u === 'inch' ? 'frac' : u)}`, false), land = checkBox('Hills and water', true, () => { drawPlan(); draw(); }, { disabled: !doc.terrain.length }), labels = checkBox('Part numbers', true);
  const F = [field('Scale', scale), field('1 to', own), field('Paper', paper), field('Paper width', pw), field('Paper height', pt), field('Orientation', side), field('Margin', margin), field('Overlap', overlap)];
  own.parentElement.hidden = pw.parentElement.hidden = pt.parentElement.hidden = true;
  const box = h('div', { class: 'preview' }), info = h('p', { class: 'info' });
  let layout = null, chosen = [];
  const only = () => (sel.input.checked ? app.flatPieces.map((p) => p.id) : null);
  // The drawing under the page frames does not depend on the page settings.
  const plan = document.createElementNS(NS, 'g');
  plan.setAttribute('fill', 'none');
  const drawPlan = () => { const ids = only() && new Set(only()); plan.replaceChildren(...parse(`<svg xmlns="${NS}">${planSvg(doc, { unit: 4, rails: false, roadbed: false, labels: false, colour: '#33414c', displayUnit: u, terrain: land.input.checked, filter: (o) => !ids || ids.has(o.id) }).body}</svg>`).childNodes); };
  function draw() {
    const nums = [own, pw, pt, margin, overlap];
    if (nums.some((n) => n.current === null)) return;
    const pieces = only() && app.flatPieces, shown = land.input.checked ? doc : { ...doc, terrain: [] }, b = contentBox(shown, pieces);
    layout = layoutPages(b, { paper: paper.value, custom: paper.value === 'own' ? [pw.current, pt.current] : undefined, landscape: side.value === 'l', margin: margin.current, overlap: overlap.current, scale: scale.value === 'fit' ? 'fit' : scale.value === 'own' ? 1 / own.current : +scale.value });
    info.classList.toggle('warn', !!layout.error);
    if (layout.error) { info.textContent = `${layout.error}.`; box.replaceChildren(); layout = null; return; }
    if (layout.pages.length > 600) { info.textContent = `That would be ${layout.pages.length} pages. Choose a smaller scale.`; info.classList.add('warn'); layout = null; box.replaceChildren(); return; }
    const last = layout.pages.at(-1), W = last.x + last.w - b.x1, T = last.y + last.h - b.y1, unit = Math.max(W, T) / 100;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `${n4(b.x1 - unit)} ${n4(b.y1 - unit)} ${n4(W + 2 * unit)} ${n4(T + 2 * unit)}`);
    svg.append(plan);
    chosen = [];
    for (const p of layout.pages) {
      const empty = skip.input.checked && pageIsEmpty(shown, p, pieces), on = !empty && !off.has(p.code), g = document.createElementNS(NS, 'g'), r = document.createElementNS(NS, 'rect'), t = document.createElementNS(NS, 'text');
      if (on) chosen.push(p);
      for (const [k, v] of Object.entries({ x: p.x, y: p.y, width: p.w, height: p.h, class: on ? 'on' : 'off', 'stroke-width': unit * 0.3 })) r.setAttribute(k, v);
      for (const [k, v] of Object.entries({ x: p.x + p.w / 2, y: p.y + p.h / 2, 'font-size': Math.min(p.w, p.h) * 0.25, 'text-anchor': 'middle', 'dominant-baseline': 'middle', class: on ? 'on' : 'off' })) t.setAttribute(k, v);
      t.textContent = p.code;
      g.append(r, t);
      if (!empty) {
        for (const [k, v] of Object.entries({ role: 'checkbox', tabindex: 0, 'aria-checked': on, 'aria-label': `Page ${p.code}` })) g.setAttribute(k, v);
        const flip = () => { if (off.has(p.code)) off.delete(p.code); else off.add(p.code); draw(); box.querySelector(`[aria-label="Page ${p.code}"]`)?.focus(); };
        g.addEventListener('click', flip);
        g.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } });
      }
      svg.append(g);
    }
    box.replaceChildren(svg);
    info.textContent = `${layout.cols} × ${layout.rows} sheets at ${ratioText(layout.scale)}; ${chosen.length} will be printed. Click a page to leave it out.`;
  }
  drawPlan();
  sel.input.addEventListener('change', () => { drawPlan(); draw(); });
  draw();
  const ok = await dialog({ title: 'Print', cls: 'print', body: [h('div', { class: 'opts' }, F, sel, skip, crosses, grid, labels, doc.terrain.length ? land : null), h('div', { class: 'side-by' }, box, info)], buttons: [{ label: 'Cancel', value: false }, { label: 'Print', primary: true, run: () => !!layout && chosen.length > 0 }] });
  if (!ok) return;
  const date = new Date().toISOString().slice(0, 10), root = $('#print-root');
  const pages = chosen.map((p) => h('div', { class: 'sheet' }, parse(pageSvg(doc, layout, p, { title: doc.meta.title || 'Untitled plan', date, crosses: crosses.input.checked, grid: grid.input.checked ? big : 0, displayUnit: u, labels: labels.input.checked, terrain: land.input.checked, only: only() }))));
  const [w, t] = layout.paper, style = h('style', null, `@page { size: ${w}mm ${t}mm; margin: 0 }`);
  root.replaceChildren(...pages);
  root.dataset.kind = 'plan';
  document.head.append(style);
  addEventListener('afterprint', () => { root.replaceChildren(); style.remove(); }, { once: true });
  window.print();
}
