// Full-size drawings for building a module: end plates seen from outside, a plan strip for
// rails that are cut back, and the whole top. One list of shapes serves SVG, DXF and print.
import * as D from '../core/doc.js';
import { compose, emptyBox, growBox, boxOk } from '../core/geom.js';
import { flattenChain } from '../core/path.js';
import { esc, n4 } from '../export/svg.js';
import { profileOf } from './profile.js';
import { isLane } from './convert.js';

/**
 * End plate in its own coordinates: origin at the lower left seen from outside, y up.
 * {width, height, shapes: [{t: line | circle | text, layer, ...}]}.
 */
export function plateDrawing(doc, faceId) {
  const m = doc.module, f = m.interfaces.find((i) => i.id === faceId), profile = profileOf(m.standard, m.class), W = f.width, H = f.height, bed = (profile?.roadbed || 0) / 2, gauge = D.SCALES[doc.settings.scale][1] / 2;
  const s = [], line = (layer, ...pts) => s.push({ t: 'line', layer, pts }), text = (x, y, t, o = {}) => s.push({ t: 'text', layer: 'NOTES', x, y, text: t, size: 4, ...o });
  // Seen from outside, the left of the outward heading is on the viewer's right.
  const mid = f.front === 'left' ? W - profile.frontEdge : f.front === 'right' ? profile.frontEdge : W / 2, X = (offset) => mid + offset;
  s.push({ t: 'poly', layer: 'CUT', pts: [[0, 0], [W, 0], [W, H], [0, H]] });
  line('CENTRE', [mid, 0], [mid, H]);
  for (const l of f.lanes) {
    const x = X(l.offset);
    line('TRACK', [x, H], [x, H - 12]);
    for (const k of [gauge, -gauge]) line('TRACK', [x + k, H], [x + k, H - 4]);
    if (bed) for (const k of [bed, -bed]) line('ROADBED', [x + k, H], [x + k, H - 7]);
    text(x, H - 17, l.id);
  }
  if (profile?.sideZone) for (const x of [profile.sideZone, W - profile.sideZone]) { line('LIMIT', [x, H], [x, H - 25]); text(x, H - 30, '4 in limit'); }
  if (f.slot) {
    const { width: w, height: h, bottom: b } = f.slot, r = Math.min(h, w) / 2, x1 = W / 2 - w / 2, x2 = W / 2 + w / 2;
    s.push({ t: 'slot', layer: 'CUT', x1, x2, y1: b, y2: b + h, r });
    text(W / 2, b + h / 2 - 1.4, 'wiring slot', { size: 3.4 });
    text(W / 2, H - 40 > b + h ? H - 40 : b + h + 4, 'keep the module at this height for the first 12.7 mm (1/2 in)', { size: 3 });
  }
  for (const q of m.holes.filter((h) => !h.face || h.face === f.id)) { for (const [a, b] of [[4, 0], [0, 4]]) line('HOLES', [q.x - a, q.y - b], [q.x + a, q.y + b]); if (q.d) s.push({ t: 'circle', layer: 'HOLES', x: q.x, y: q.y, r: q.d / 2 }); }
  text(4, H - 6, `outside face, end ${f.id}`, { anchor: 'start' });
  text(W - 4, H - 6, 'top', { anchor: 'end' });
  if (f.front === 'left' || f.front === 'right') text(f.front === 'left' ? W - 4 : 4, H / 2, 'front', { anchor: f.front === 'left' ? 'end' : 'start' });
  return { name: `End ${f.id}`, width: W, height: H, shapes: s, face: f };
}
/** Plan view of the last stretch before the joint: how far the rails are cut back. */
export function cutBackDrawing(doc, faceId) {
  const m = doc.module, f = m.interfaces.find((i) => i.id === faceId), gauge = D.SCALES[doc.settings.scale][1] / 2, W = f.width, H = 90, s = [];
  if (!(f.railInset > 0)) return null;
  s.push({ t: 'poly', layer: 'CUT', pts: [[0, 0], [W, 0], [W, H], [0, H]] });
  for (const l of f.lanes) {
    const x = W / 2 + l.offset;
    for (const k of [gauge, -gauge]) s.push({ t: 'line', layer: 'TRACK', pts: [[x + k, f.railInset], [x + k, H]] });
    for (let y = 4; y < H; y += 12) s.push({ t: 'line', layer: 'ROADBED', pts: [[x - 2 * gauge, y], [x + 2 * gauge, y]] });
  }
  s.push({ t: 'line', layer: 'LIMIT', pts: [[0, f.railInset], [W, f.railInset]] });
  s.push({ t: 'text', layer: 'NOTES', x: 6, y: f.railInset + 3, text: 'rails end here; sleepers run on to the end of the module', size: 4, anchor: 'start' }, { t: 'text', layer: 'NOTES', x: 6, y: 4, text: `end of the module, ${f.id}, seen from above`, size: 4, anchor: 'start' });
  return { name: `Rails at ${f.id}`, width: W, height: H, shapes: s };
}
/** The whole board from above, y up, with every track centre line. */
export function topDrawing(doc) {
  const m = doc.module, board = doc.tableTops.find((t) => t.id === m.board), b = emptyBox(), s = [];
  if (!board) return null;
  for (const p of board.points) growBox(b, ...p);
  const at = (x, y) => [x - b.x1, b.y2 - y];
  s.push({ t: 'poly', layer: 'CUT', pts: board.points.map((p) => at(...p)) });
  for (const p of doc.pieces) if (!isLane(p.id)) for (const r of D.geomOf(doc, p).routes) s.push({ t: 'line', layer: 'TRACK', pts: flattenChain(r.segs).map(([x, y]) => at(x, y)) });
  for (const c of m.sectionCuts) s.push({ t: 'line', layer: 'LIMIT', pts: [at(...c.a), at(...c.b)] });
  for (const f of m.interfaces) { const q = compose({ x: f.at[0], y: f.at[1], h: f.heading }, { f: -f.faceInset - 12, l: 0, turn: 0 }), [x, y] = at(q.x, q.y); s.push({ t: 'text', layer: 'NOTES', x, y, text: f.id, size: 8 }); }
  return boxOk(b) ? { name: 'Module top', width: b.x2 - b.x1, height: b.y2 - b.y1, shapes: s } : null;
}
/** One drawing for each end plate that differs from the others. */
export function plateSet(doc) {
  const seen = new Map();
  for (const f of doc.module.interfaces) {
    const d = plateDrawing(doc, f.id), k = JSON.stringify([d.width, d.height, f.slot, f.front, f.lanes.map((l) => l.offset), doc.module.holes.filter((h) => h.face === f.id)]);
    if (seen.has(k)) seen.get(k).also.push(f.id); else seen.set(k, { ...d, also: [f.id] });
  }
  return [...seen.values()].map((d) => ({ ...d, name: d.also.length > 1 ? `Ends ${d.also.join(', ')}` : d.name }));
}

const STYLE = { CUT: ['#c00000', 0.35], TRACK: ['#1d3344', 0.25], ROADBED: ['#777777', 0.2], CENTRE: ['#0b6bcb', 0.2, '6 2 1 2'], LIMIT: ['#c77700', 0.25, '3 2'], HOLES: ['#c00000', 0.25], NOTES: ['#333333', 0] };
const slotPath = (q, Y) => `M${n4(q.x1 + q.r)} ${n4(Y(q.y1))}H${n4(q.x2 - q.r)}A${n4(q.r)} ${n4(q.r)} 0 0 0 ${n4(q.x2 - q.r)} ${n4(Y(q.y2))}H${n4(q.x1 + q.r)}A${n4(q.r)} ${n4(q.r)} 0 0 0 ${n4(q.x1 + q.r)} ${n4(Y(q.y1))}Z`;
/** Shapes as an SVG fragment; the drawing's upper left corner is at (0, 0). */
export function drawingBody(d) {
  const Y = (y) => d.height - y;
  return d.shapes.map((q) => {
    const [colour, w, dash] = STYLE[q.layer], pen = `fill="none" stroke="${colour}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''} data-layer="${q.layer}"`;
    if (q.t === 'text') return `<text x="${n4(q.x)}" y="${n4(Y(q.y))}" font-family="sans-serif" font-size="${q.size}" text-anchor="${q.anchor || 'middle'}" fill="${colour}">${esc(q.text)}</text>`;
    if (q.t === 'circle') return `<circle cx="${n4(q.x)}" cy="${n4(Y(q.y))}" r="${n4(q.r)}" ${pen}/>`;
    if (q.t === 'slot') return `<path class="slot" d="${slotPath(q, Y)}" ${pen}/>`;
    return `<path d="M${q.pts.map(([x, y]) => `${n4(x)} ${n4(Y(y))}`).join('L')}${q.t === 'poly' ? 'Z' : ''}" ${pen}/>`;
  }).join('\n');
}
/** Stand-alone file at 1:1, with a bar to check the print against. */
export function drawingSvg(d, title) {
  const m = 10, W = Math.max(d.width, 110) + 2 * m, H = d.height + 2 * m + 14, y = d.height + m + 14;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${n4(W)}mm" height="${n4(H)}mm" viewBox="0 0 ${n4(W)} ${n4(H)}">\n<title>${esc(title)}</title>\n<g transform="translate(${m} ${m})">\n${drawingBody(d)}\n</g>\n`
    + `<path class="calibration" d="M${m} ${n4(y)}H${m + 100}M${m} ${n4(y - 2)}v4M${m + 100} ${n4(y - 2)}v4" fill="none" stroke="#000000" stroke-width="0.3"/>\n<text x="${m}" y="${n4(y - 4)}" font-family="sans-serif" font-size="3.4">This bar must measure 100 mm (3.94 in). ${esc(title)}</text>\n</svg>\n`;
}
/** The same shapes for a laser cutter or CAD program, in mm. */
export function drawingDxf(d) {
  const out = [0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 4, 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES'];
  const line = (layer, a, b) => out.push(0, 'LINE', 8, layer, 10, n4(a[0]), 20, n4(a[1]), 30, 0, 11, n4(b[0]), 21, n4(b[1]), 31, 0), arc = (layer, x, y, r, a, b) => out.push(0, 'ARC', 8, layer, 10, n4(x), 20, n4(y), 30, 0, 40, n4(r), 50, a, 51, b);
  for (const q of d.shapes) {
    if (q.t === 'text') out.push(0, 'TEXT', 8, q.layer, 10, n4(q.x), 20, n4(q.y), 30, 0, 40, q.size, 1, q.text.replace(/[^\x20-\x7e]/g, '?'));
    else if (q.t === 'circle') out.push(0, 'CIRCLE', 8, q.layer, 10, n4(q.x), 20, n4(q.y), 30, 0, 40, n4(q.r));
    else if (q.t === 'slot') { const y = (q.y1 + q.y2) / 2; line(q.layer, [q.x1 + q.r, q.y1], [q.x2 - q.r, q.y1]); arc(q.layer, q.x2 - q.r, y, q.r, 270, 90); line(q.layer, [q.x2 - q.r, q.y2], [q.x1 + q.r, q.y2]); arc(q.layer, q.x1 + q.r, y, q.r, 90, 270); } else { const p = q.t === 'poly' ? [...q.pts, q.pts[0]] : q.pts; for (let i = 1; i < p.length; i++) line(q.layer, p[i - 1], p[i]); }
  }
  out.push(0, 'ENDSEC', 0, 'EOF');
  return `${out.join('\r\n')}\r\n`;
}
