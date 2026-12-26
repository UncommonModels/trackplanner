// Page layout and page drawings for true-size, tiled printing.
import { isImperial } from '../core/units.js';
import { geomOf, partOf, isVisible, COLLECTIONS, unionBox } from '../core/doc.js';
import { boxesMeet, joinBox, emptyBox, boxOk } from '../core/geom.js';
import { boxOf } from '../core/shapes.js';
import { planSvg, n4, esc } from './svg.js';

export const PAPERS = { A4: [210, 297], A3: [297, 420], Letter: [215.9, 279.4], Legal: [215.9, 355.6] };
/** A strip at the bottom of every page carries the notes and the calibration bar. */
export const FOOT = 12;

/** Box of an object as it is drawn: terrain ends at the edge of the boards. Null when nothing is left. */
function drawnBox(doc, c, o) {
  const b = boxOf(c, o);
  if (c !== 'terrain') return b;
  const tables = doc.tableTops.filter((t) => isVisible(doc, t)), [w, h] = doc.settings.workArea, edge = tables.length ? emptyBox() : { x1: 0, y1: 0, x2: w, y2: h };
  for (const t of tables) joinBox(edge, boxOf('tableTops', t));
  const cut = { x1: Math.max(b.x1, edge.x1), y1: Math.max(b.y1, edge.y1), x2: Math.min(b.x2, edge.x2), y2: Math.min(b.y2, edge.y2) };
  return cut.x1 < cut.x2 && cut.y1 < cut.y2 ? cut : null;
}

/** Area worth printing: everything visible, with room for the rails at the edges. */
export function contentBox(doc, pieces) {
  const box = emptyBox();
  const list = pieces || doc.pieces.filter((p) => isVisible(doc, p));
  if (list.length) joinBox(box, unionBox(doc, list.map((p) => p.id)));
  let pad = 0;
  for (const p of list) pad = Math.max(pad, (partOf(doc, p).roadbedWidth || partOf(doc, p).gauge * 1.6) / 2);
  if (boxOk(box)) { box.x1 -= pad; box.y1 -= pad; box.x2 += pad; box.y2 += pad; }
  if (!pieces) for (const c of COLLECTIONS) for (const o of doc[c]) if (isVisible(doc, o)) { const b = drawnBox(doc, c, o); if (b) joinBox(box, b); }
  return boxOk(box) ? box : { x1: 0, y1: 0, x2: doc.settings.workArea[0], y2: doc.settings.workArea[1] };
}

const letter = (i) => { let t = ''; for (let n = i; n >= 0; n = Math.floor(n / 26) - 1) t = String.fromCharCode(65 + (n % 26)) + t; return t; };

/**
 * box: plan area in mm. scale: drawn / real (1 = full size), or 'fit' for a single page.
 * margin and overlap are in mm on paper.
 */
export function layoutPages(box, { paper = 'A4', custom, landscape = false, margin = 10, overlap = 10, scale = 1 } = {}) {
  let [pw, ph] = custom || PAPERS[paper];
  if (landscape) [pw, ph] = [ph, pw];
  const w = pw - 2 * margin, h = ph - 2 * margin - FOOT;
  if (w <= overlap + 5 || h <= overlap + 5 || w < 100) return { error: 'The margins and overlap leave no room on the page' };
  const W = box.x2 - box.x1, H = box.y2 - box.y1;
  const k = scale === 'fit' ? Math.min(w / W, h / H) : scale;
  const count = (total, page) => Math.max(1, Math.ceil((total * k - overlap) / (page - overlap) - 1e-9));
  const cols = scale === 'fit' ? 1 : count(W, w), rows = scale === 'fit' ? 1 : count(H, h);
  const pages = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    pages.push({ row: r, col: c, code: letter(r) + (c + 1), x: box.x1 + (c * (w - overlap)) / k, y: box.y1 + (r * (h - overlap)) / k, w: w / k, h: h / k });
  }
  return { paper: [pw, ph], margin, overlap, scale: k, cols, rows, pages, w, h };
}

const planBox = (page) => ({ x1: page.x, y1: page.y, x2: page.x + page.w, y2: page.y + page.h });
export function pageIsEmpty(doc, page, pieces) {
  const b = planBox(page), list = pieces || doc.pieces;
  if (list.some((p) => isVisible(doc, p) && boxesMeet(geomOf(doc, p).box, b, partOf(doc, p).gauge / 2))) return false;
  return !!pieces || !COLLECTIONS.some((c) => doc[c].some((o) => { const d = isVisible(doc, o) && drawnBox(doc, c, o); return !!d && boxesMeet(d, b); }));
}
export const ratioText = (k) => (k >= 1 ? `${+k.toFixed(3)}:1` : `1:${+(1 / k).toFixed(2)}`);

/** One printed page as an SVG sized in millimetres. */
export function pageSvg(doc, layout, page, { title = '', date = '', grid = 0, crosses = true, only = null, labels = true, displayUnit, drawing = null, terrain = true } = {}) {
  const [pw, ph] = layout.paper, m = layout.margin, k = layout.scale, unit = 1 / k, b = planBox(page);
  const ids = only && new Set(only);
  const body = drawing ?? planSvg(doc, { terrain,
    unit, rails: k * 9 >= 1.2, roadbed: true, labels, displayUnit, colour: '#111111',
    filter: (o) => (!ids || ids.has(o.id)) && (!o.part || boxesMeet(geomOf(doc, o).box, b, partOf(doc, o).gauge * 2)),
  }).body;
  let lines = '';
  if (grid) {
    for (let x = Math.ceil(b.x1 / grid) * grid; x <= b.x2; x += grid) lines += `M${n4(x)} ${n4(b.y1)}V${n4(b.y2)}`;
    for (let y = Math.ceil(b.y1 / grid) * grid; y <= b.y2; y += grid) lines += `M${n4(b.x1)} ${n4(y)}H${n4(b.x2)}`;
    lines = `<path d="${lines}" stroke="#c9d3da" stroke-width="${n4(0.1 * unit)}"/>`;
  }
  const { w, h, overlap: o } = layout, bottom = m + h;
  const near = (r, c) => layout.pages.find((q) => q.row === r && q.col === c)?.code;
  let marks = '';
  if (crosses && layout.pages.length > 1) {
    for (const x of [m + o / 2, m + w - o / 2]) for (const y of [m + o / 2, bottom - o / 2]) marks += `M${n4(x - 4)} ${n4(y)}h8M${n4(x)} ${n4(y - 4)}v8`;
  }
  const say = (t, x, y, anchor = 'start', size = 2.8, turn = 0) => (t ? `<text x="${n4(x)}" y="${n4(y)}" text-anchor="${anchor}" font-size="${size}"${turn ? ` transform="rotate(${turn} ${n4(x)} ${n4(y)})"` : ''}>${esc(t)}</text>` : '');
  const { row, col } = page, y0 = bottom + 5, full = Math.abs(k - 1) < 1e-9, bar = m + w - 100;
  const foot = [
    `<text x="${n4(m)}" y="${n4(y0 + 1)}" font-size="5" font-weight="bold">${page.code}</text>`,
    say([title.slice(0, 32), date, `scale ${ratioText(k)}`].filter(Boolean).join(' · '), m + 14, y0 - 1),
    say(full ? 'Print at 100 %, without fitting to the page.' : `Page ${layout.pages.indexOf(page) + 1} of ${layout.pages.length}`, m + 14, y0 + 2.6, 'start', 2.4),
    `<path class="calibration" d="M${n4(bar)} ${n4(y0 + 5)}H${n4(bar + 100)}" stroke="#000" stroke-width="0.35"/>`,
    `<path d="${Array.from({ length: 11 }, (_, i) => `M${n4(bar + i * 10)} ${n4(y0 + 5)}v${i % 5 ? -1.2 : -2.4}`).join('')}" stroke="#000" stroke-width="0.2"/>`,
    say(full ? `This bar must measure 100 mm${isImperial(displayUnit) ? ' (3.94 in)' : ''}` : '100 mm on paper', bar + 100, y0 + 1.6, 'end', 2.4),
  ].join('');
  const beside = [
    say(near(row - 1, col), pw / 2, m - 1.2, 'middle'), say(near(row + 1, col), pw / 2, bottom + 3.2, 'middle'),
    say(near(row, col - 1), m - 1.2, m + h / 2, 'middle', 2.8, -90), say(near(row, col + 1), m + w + 3.4, m + h / 2, 'middle', 2.8, -90),
  ].join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" class="page" data-page="${page.code}" width="${n4(pw)}mm" height="${n4(ph)}mm" viewBox="0 0 ${n4(pw)} ${n4(ph)}">`
    + `<svg class="plan" x="${n4(m)}" y="${n4(m)}" width="${n4(w)}" height="${n4(h)}" viewBox="${n4(page.x)} ${n4(page.y)} ${n4(page.w)} ${n4(page.h)}" preserveAspectRatio="none"><g fill="none">${lines}${body}</g></svg>`
    + `<g fill="#000" font-family="sans-serif"><rect x="${n4(m)}" y="${n4(m)}" width="${n4(w)}" height="${n4(h)}" fill="none" stroke="#999" stroke-width="0.1"/>`
    + `<path d="${marks}" fill="none" stroke="#c0392b" stroke-width="0.15"/>${beside}${foot}</g></svg>`;
}
