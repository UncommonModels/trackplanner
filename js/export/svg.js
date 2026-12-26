// Vector drawing of a plan as SVG text; also used for printed pages.
import { geomOf, partOf, isVisible, openEnds, links } from '../core/doc.js';
import { offsetSeg, poseOnChain } from '../core/path.js';
import { compose, dist, headingOf } from '../core/geom.js';
import { formatLength } from '../core/units.js';
import { outlinePoints } from '../core/shapes.js';

export const n4 = (v) => { const r = Math.round(v * 1e4) / 1e4; return r === 0 ? '0' : String(r); };
export const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
  // Control characters are not allowed in XML at all.
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

export function segPath(w, first = true) {
  const move = first ? `M${n4(w.x1)} ${n4(w.y1)}` : '';
  if (w.t === 'line') return `${move}L${n4(w.x2)} ${n4(w.y2)}`;
  if (w.t === 'arc') {
    const big = Math.abs(w.a) > 180 ? 1 : 0;
    return `${move}A${n4(w.r)} ${n4(w.r)} 0 ${big} ${w.a > 0 ? 0 : 1} ${n4(w.x2)} ${n4(w.y2)}`;
  }
  if (w.t === 'bez') return `${move}C${w.p.slice(1).map((p) => `${n4(p[0])} ${n4(p[1])}`).join(' ')}`;
  if (w.pts) return move + w.pts.slice(1).map((p) => `L${n4(p[0])} ${n4(p[1])}`).join('');
  return segPath({ ...offsetSeg(w, 0) }, first);
}
export const chainPath = (segs) => segs.map((w, i) => segPath(w, i === 0)).join('');
export const offsetPath = (segs, d) => segs.map((w, i) => segPath(offsetSeg(w, d), i === 0)).join('');

const poly = (pts, close) => `M${pts.map((p) => `${n4(p[0])} ${n4(p[1])}`).join('L')}${close ? 'Z' : ''}`;

/** Fragment for one piece. unit: plan mm per drawn mm, for line widths. */
export function pieceSvg(doc, p, { rails = true, roadbed = false, centre = true, colour = '#1d3344', unit = 1 }) {
  const part = partOf(doc, p), g = geomOf(doc, p), out = [];
  const dash = p.style === 'hidden' ? ` stroke-dasharray="${n4(3 * unit)} ${n4(2 * unit)}"` : '';
  for (const r of g.routes) {
    if (roadbed && part.roadbedWidth) for (const s of [1, -1]) out.push(`<path class="roadbed" d="${offsetPath(r.segs, (s * part.roadbedWidth) / 2)}" stroke="#9a9a9a" stroke-width="${n4(0.15 * unit)}"/>`);
    if (rails) for (const s of [1, -1]) out.push(`<path class="rail" d="${offsetPath(r.segs, (s * part.gauge) / 2)}" stroke="${colour}" stroke-width="${n4(0.3 * unit)}"${dash}/>`);
    if (centre) out.push(`<path class="centre" d="${chainPath(r.segs)}" stroke="${colour}" stroke-width="${n4((!rails ? 0.6 : part.rails === 3 ? 0.3 : 0.12) * unit)}"${dash}/>`);
  }
  return `<g data-part="${esc(part.number)}">${out.join('')}</g>`;
}
function tick(e, half) {
  const a = compose(e, { f: 0, l: half, turn: 0 }), b = compose(e, { f: 0, l: -half, turn: 0 });
  return `M${n4(a.x)} ${n4(a.y)}L${n4(b.x)} ${n4(b.y)}`;
}

export function objectSvg(coll, o, { unit = 1, displayUnit = 'mm', decimals = 1 } = {}) {
  if (coll === 'tableTops') return `<path d="${poly(outlinePoints(o), true)}" fill="${o.fill || '#f4efe4'}" stroke="#8a7a5c" stroke-width="${n4(0.4 * unit)}"/>`;
  if (coll === 'shapes') {
    const fill = o.closed && o.fill ? o.fill : 'none';
    return `<path d="${poly(outlinePoints(o), o.closed)}" fill="${fill}" fill-opacity="${o.opacity ?? 1}" stroke="${o.stroke || 'none'}" stroke-width="${n4(o.width || 1)}"${o.dash ? ` stroke-dasharray="${n4(6 * unit)} ${n4(4 * unit)}"` : ''}/>`;
  }
  if (coll === 'texts') {
    const lines = o.text.split('\n').map((t, i) => `<tspan x="0" y="${n4(o.size * (0.85 + 1.2 * i))}">${esc(t)}</tspan>`).join('');
    return `<text transform="translate(${n4(o.at[0])} ${n4(o.at[1])}) rotate(${n4(-(o.angle || 0))})" font-family="sans-serif" font-size="${n4(o.size)}" fill="${o.color}" stroke="none">${lines}</text>`;
  }
  if (coll === 'dimensions') {
    const [a, b] = [o.a, o.b], h = headingOf(b[0] - a[0], b[1] - a[1]), len = dist(...a, ...b), s = 3 * unit;
    const head = (p, d) => { const q = { x: p[0], y: p[1], h: h + d }; const l = compose(q, { f: s, l: s / 3, turn: 0 }), r = compose(q, { f: s, l: -s / 3, turn: 0 }); return `M${n4(l.x)} ${n4(l.y)}L${n4(p[0])} ${n4(p[1])}L${n4(r.x)} ${n4(r.y)}`; };
    return `<path d="${poly([a, b])}${head(a, 0)}${head(b, 180)}" fill="none" stroke="#555555" stroke-width="${n4(0.25 * unit)}"/>`
      + `<text transform="translate(${n4((a[0] + b[0]) / 2)} ${n4((a[1] + b[1]) / 2)}) rotate(${n4(dimensionTurn(a, b))})" y="${n4(-1.2 * unit)}" text-anchor="middle" font-family="sans-serif" font-size="${n4(3.5 * unit)}" fill="#333333">${esc(formatLength(len, displayUnit, decimals))}</text>`;
  }
  return `<image href="${o.data}" width="${n4(o.width)}" height="${n4(o.height)}" opacity="${o.opacity ?? 1}" preserveAspectRatio="none" transform="translate(${n4(o.at[0])} ${n4(o.at[1])}) rotate(${n4(-(o.angle || 0))})"/>`;
}
/** Clockwise screen angle for text along a line, always readable from below. */
export function dimensionTurn(a, b) {
  let t = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  if (t > 90) t -= 180;
  if (t <= -90) t += 180;
  return t;
}

/** Everything drawn inside a plan, one group per layer, in drawing order. */
export function planSvg(doc, opts = {}) {
  const { unit = 1, joints = true, labels = false, filter = () => true } = opts, L = links(doc), text = { unit, displayUnit: opts.displayUnit || doc.settings.displayUnit, decimals: doc.settings.decimals };
  const groups = doc.layers.filter((l) => l.visible).map((l) => {
    const on = (o) => o.layer === l.id && filter(o), out = [];
    for (const c of ['images', 'tableTops', 'shapes']) for (const o of doc[c].filter(on)) out.push(objectSvg(c, o, text));
    for (const p of doc.pieces.filter(on)) {
      out.push(pieceSvg(doc, p, { ...opts, colour: opts.colour || l.color }));
      const g = geomOf(doc, p), part = partOf(doc, p);
      if (joints) out.push(`<path class="joint" d="${Object.entries(g.ends).map(([, e]) => tick(e, part.gauge * 0.75)).join('')}" stroke="#444444" stroke-width="${n4(0.2 * unit)}"/>`);
      if (labels) {
        const m = poseOnChain(g.routes[0].segs, g.routes[0].len / 2);
        out.push(`<text x="${n4(m.x)}" y="${n4(m.y)}" font-family="sans-serif" font-size="${n4(3 * unit)}" text-anchor="middle" dy="0.35em" fill="#222222" stroke="#ffffff" stroke-width="${n4(0.6 * unit)}" paint-order="stroke">${esc(p.label || part.number)}</text>`);
      }
    }
    for (const c of ['texts', 'dimensions']) for (const o of doc[c].filter(on)) out.push(objectSvg(c, o, text));
    return `<g id="layer-${esc(l.id)}" fill="none" stroke-linecap="butt"><title>${esc(l.name)}</title>${out.join('\n')}</g>`;
  });
  return { body: groups.join('\n'), open: openEnds(doc).length, joints: L.size / 2 };
}

/** Stand-alone SVG file. scale: drawn size / plan size. */
export function exportSvg(doc, { scale = 1, rails = true, labels = false, box, displayUnit } = {}) {
  const [w, h] = doc.settings.workArea, b = box || { x1: 0, y1: 0, x2: w, y2: h };
  for (const p of box ? [] : doc.pieces) {
    if (!isVisible(doc, p)) continue;
    const q = geomOf(doc, p).box, m = partOf(doc, p).gauge;
    b.x1 = Math.min(b.x1, q.x1 - m); b.y1 = Math.min(b.y1, q.y1 - m); b.x2 = Math.max(b.x2, q.x2 + m); b.y2 = Math.max(b.y2, q.y2 + m);
  }
  const W = b.x2 - b.x1, H = b.y2 - b.y1;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${n4(W * scale)}mm" height="${n4(H * scale)}mm" viewBox="${n4(b.x1)} ${n4(b.y1)} ${n4(W)} ${n4(H)}">
<title>${esc(doc.meta.title || 'Track plan')}</title>
<rect x="${n4(b.x1)}" y="${n4(b.y1)}" width="${n4(W)}" height="${n4(H)}" fill="#ffffff"/>
${planSvg(doc, { unit: Math.min(6, 1 / scale), rails, labels, joints: true, displayUnit }).body}
</svg>
`;
}
