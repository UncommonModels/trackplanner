// ASCII DXF, release 12: LINE, ARC, POLYLINE and TEXT in millimetres. DXF has y up.
import { geomOf, partOf, isVisible } from '../core/doc.js';
import { offsetSeg, flattenSeg } from '../core/path.js';
import { outlinePoints } from '../core/shapes.js';
import { formatLength } from '../core/units.js';
import { dist } from '../core/geom.js';
import { dimensionTurn } from './svg.js';

const num = (v) => { const t = v.toFixed(6); return Number(t) === 0 ? '0.0' : t; };
// Release 12 layer names allow only these characters.
const layerName = (t) => t.normalize('NFKD').replace(/[^A-Za-z0-9_$-]+/g, '_').toUpperCase().slice(0, 24) || 'LAYER';
const ascii = (t) => t.replace(/[äöüß]/g, (c) => ({ ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' })[c]).replace(/[^\x20-\x7e]/g, '?');

export function exportDxf(doc, { rails = true, displayUnit = doc.settings.displayUnit } = {}) {
  const out = [], put = (...a) => { for (let i = 0; i < a.length; i += 2) out.push(String(a[i]), String(a[i + 1])); };
  const names = new Map(), taken = new Set();
  for (const l of doc.layers) {
    let n = layerName(l.name), i = 2;
    while (taken.has(n)) n = `${layerName(l.name).slice(0, 21)}_${i++}`;
    taken.add(n);
    names.set(l.id, n);
  }
  const all = [...names.values()].flatMap((n) => [n, `${n}_CENTRE`, `${n}_RAILS`]);
  put(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 0, 'ENDSEC');
  put(0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LTYPE', 70, 1, 0, 'LTYPE', 2, 'CONTINUOUS', 70, 0, 3, 'Solid line', 72, 65, 73, 0, 40, '0.0', 0, 'ENDTAB');
  put(0, 'TABLE', 2, 'LAYER', 70, all.length);
  all.forEach((n, i) => put(0, 'LAYER', 2, n, 70, 0, 62, i % 3 === 2 ? 8 : 7, 6, 'CONTINUOUS'));
  put(0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');

  const line = (l, a, b) => put(0, 'LINE', 8, l, 10, num(a[0]), 20, num(-a[1]), 30, '0.0', 11, num(b[0]), 21, num(-b[1]), 31, '0.0');
  const polyline = (l, pts, closed) => {
    put(0, 'POLYLINE', 8, l, 66, 1, 70, closed ? 1 : 0, 10, '0.0', 20, '0.0', 30, '0.0');
    for (const p of pts) put(0, 'VERTEX', 8, l, 10, num(p[0]), 20, num(-p[1]), 30, '0.0');
    put(0, 'SEQEND', 8, l);
  };
  const seg = (l, w) => {
    if (w.t === 'line') return line(l, [w.x1, w.y1], [w.x2, w.y2]);
    if (w.t === 'arc') {
      // Turning left on screen is counterclockwise in DXF too, once y is flipped.
      const angle = (x, y) => ((Math.atan2(-(y - w.cy), x - w.cx) * 180) / Math.PI + 360) % 360;
      const s = angle(w.x1, w.y1), e = angle(w.x2, w.y2);
      return put(0, 'ARC', 8, l, 10, num(w.cx), 20, num(-w.cy), 30, '0.0', 40, num(w.r), 50, num(w.a > 0 ? s : e), 51, num(w.a > 0 ? e : s));
    }
    return polyline(l, w.pts || flattenSeg(w));
  };
  for (const p of doc.pieces) {
    if (!isVisible(doc, p)) continue;
    const l = names.get(p.layer), part = partOf(doc, p);
    for (const r of geomOf(doc, p).routes) for (const w of r.segs) {
      seg(`${l}_CENTRE`, w);
      if (rails) for (const s of [1, -1]) seg(`${l}_RAILS`, offsetSeg(w, (s * part.gauge) / 2));
    }
  }
  const text = (l, at, size, angle, t) => put(0, 'TEXT', 8, l, 10, num(at[0]), 20, num(-at[1]), 30, '0.0', 40, num(size), 1, ascii(t), 50, num(angle));
  for (const c of ['tableTops', 'shapes']) for (const o of doc[c]) if (isVisible(doc, o)) polyline(names.get(o.layer), outlinePoints(o), o.closed !== false);
  for (const o of doc.texts) {
    if (!isVisible(doc, o)) continue;
    const a = ((o.angle || 0) * Math.PI) / 180;
    o.text.split('\n').forEach((t, i) => {
      const d = o.size * (0.85 + 1.2 * i);
      text(names.get(o.layer), [o.at[0] + Math.sin(a) * d, o.at[1] + Math.cos(a) * d], o.size * 0.7, o.angle || 0, t);
    });
  }
  for (const o of doc.dimensions) {
    if (!isVisible(doc, o)) continue;
    const l = names.get(o.layer);
    line(l, o.a, o.b);
    text(l, [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2], 8, -dimensionTurn(o.a, o.b), formatLength(dist(...o.a, ...o.b), displayUnit, doc.settings.decimals));
  }
  put(0, 'ENDSEC', 0, 'EOF');
  return `${out.join('\r\n')}\r\n`;
}
