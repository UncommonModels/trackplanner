// Canvas drawing of track and objects. Everything is drawn in plan millimetres with the
// canvas transform doing the scaling, so paths can be cached and reused at any zoom.
import * as D from '../core/doc.js';
import { meanHeight } from '../core/heights.js';
import { flattenSeg, offsetSeg } from '../core/path.js';
import { terrainOutline } from '../core/terrain.js';
import { outlinePoints } from '../core/shapes.js';
import { compose, dist, headingOf, boxesMeet } from '../core/geom.js';
import { dimensionTurn } from '../export/svg.js';
import { formatLength } from '../core/units.js';
import { flatten } from '../modules/convert.js';

export const COLORS = { select: '#0b6bcb', open: '#b3480a', joint: '#4a5560', warn: '#c62828', caution: '#c77700', mild: '#b59a00', bed: '#d9d5cb', bedEdge: '#b9b3a5', tie: '#a08d74', third: '#2b2b2b', target: '#0b7a3b' };

function addSeg(path, w, first) {
  if (first) path.moveTo(w.x1, w.y1);
  if (w.t === 'line') path.lineTo(w.x2, w.y2);
  else if (w.t === 'arc') path.arc(w.cx, w.cy, w.r, Math.atan2(w.y1 - w.cy, w.x1 - w.cx), Math.atan2(w.y2 - w.cy, w.x2 - w.cx), w.a > 0);
  else if (w.t === 'bez') path.bezierCurveTo(...w.p[1], ...w.p[2], ...w.p[3]);
  else for (const p of w.pts || flattenSeg(w)) path.lineTo(p[0], p[1]);
}
const cache = new WeakMap();
/** Paths of a piece: {centre, rails}. */
export function pathsOf(geom, gauge) {
  let c = cache.get(geom);
  if (!c) {
    c = { centre: new Path2D(), rails: null };
    for (const r of geom.routes) r.segs.forEach((w, i) => addSeg(c.centre, w, i === 0));
    cache.set(geom, c);
  }
  if (!c.rails) {
    c.rails = new Path2D();
    for (const r of geom.routes) for (const s of [1, -1]) r.segs.forEach((w, i) => addSeg(c.rails, offsetSeg(w, (s * gauge) / 2), i === 0));
  }
  return c;
}

/** Sort key and paint properties are the same for all pieces of a bucket. */
const bucketCache = new WeakMap();
export function bucketsOf(doc, skip) {
  doc = flatten(doc);
  let c = bucketCache.get(doc.pieces);
  if (c && c.layers === doc.layers && c.heights === doc.heights && c.joints === doc.joints && c.skip === skip) return c.list;
  const map = new Map(), level = !doc.heights.length;
  for (const p of doc.pieces) {
    if (skip && (skip.has(p.id) || skip.has(p.of))) continue;
    const layer = D.layerOf(doc, p);
    if (!layer.visible) continue;
    const part = D.partOf(doc, p), z = level ? 0 : Math.round(meanHeight(doc, p) / 5);
    const key = `${z}|${layer.id}|${p.style}|${part.gauge}|${part.roadbedWidth || 0}|${part.rails || 2}`;
    let b = map.get(key);
    if (!b) map.set(key, (b = { z, colour: layer.color, style: p.style, gauge: part.gauge, bed: part.roadbedWidth, rails3: part.rails === 3, pieces: [], centre: new Path2D(), rails: new Path2D() }));
    const g = D.geomOf(doc, p), q = pathsOf(g, part.gauge);
    if (part.kind === 'turntable') { (b.tables ||= []).push({ p, g, part }); continue; }
    b.pieces.push({ p, g, q });
    if (part.kind === 'buffer') (b.stops ||= []).push(g.ends[part.dead[0]]);
    b.centre.addPath(q.centre);
    b.rails.addPath(q.rails);
  }
  const list = [...map.values()].sort((a, b) => a.z - b.z);
  bucketCache.set(doc.pieces, { layers: doc.layers, heights: doc.heights, joints: doc.joints, skip, list });
  return list;
}

/** Paint buckets. px: size of one screen pixel in mm. view: visible box, for skipping. */
export function drawTrack(ctx, buckets, { px, style, roadbed, showHidden = true, colour, view }) {
  for (const b of buckets) {
    if (b.style === 'hidden' && !showHidden) continue;
    const col = colour || b.colour, g = b.gauge / px, dash = b.style === 'hidden' ? [6 * px, 4 * px] : [];
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    ctx.setLineDash([]);
    if (b.tables) for (const t of b.tables) drawTurntable(ctx, t, px, col);
    if (g < 1.5 || style === 'centre') {
      if (b.style === 'bridge' && g > 1.5) { stroke(ctx, b.centre, '#7c6a55', b.gauge * 1.9); stroke(ctx, b.centre, '#ffffff', b.gauge * 1.9 - 2 * px); }
      ctx.setLineDash(dash);
      stroke(ctx, b.centre, col, (g < 1.5 ? 1.4 : 2) * px);
      ctx.setLineDash([]);
      continue;
    }
    const bed = b.bed || b.gauge * 2;
    if (b.style === 'embankment') {
      ctx.setLineDash([1.2 * px, Math.max(5 * px, b.gauge * 0.5)]);
      stroke(ctx, b.centre, '#8f9a6b', bed * 1.7);
      ctx.setLineDash([]);
    }
    if (b.style === 'bridge') { stroke(ctx, b.centre, '#5f5142', bed * 1.15 + 3 * px); stroke(ctx, b.centre, '#efe9dd', bed * 1.15); }
    else if (roadbed && b.style !== 'hidden') { stroke(ctx, b.centre, COLORS.bedEdge, bed); stroke(ctx, b.centre, COLORS.bed, bed - 2 * px); }
    if (style === 'detailed' && g > 6 && b.style !== 'hidden') {
      const w = b.gauge * 0.16;
      ctx.setLineDash([w, b.gauge * 0.3]);
      ctx.strokeStyle = COLORS.tie;
      ctx.lineWidth = b.gauge * 1.6;
      for (const { g: q, q: path } of b.pieces) if (!view || boxesMeet(q.box, view, b.gauge)) ctx.stroke(path.centre);
      ctx.setLineDash([]);
    }
    ctx.setLineDash(dash);
    if (b.rails3 && style === 'detailed' && g > 6) stroke(ctx, b.centre, COLORS.third, Math.max(px, b.gauge * 0.05));
    stroke(ctx, b.rails, col, Math.max(g > 14 ? 1.6 * px : 1.1 * px, b.gauge * 0.06));
    ctx.setLineDash([]);
    if (b.stops) {
      ctx.beginPath();
      for (const e of b.stops) { const p = compose(e, { f: 0, l: b.gauge * 0.9, turn: 0 }), q = compose(e, { f: 0, l: -b.gauge * 0.9, turn: 0 }); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); }
      ctx.strokeStyle = '#8c2f1b';
      ctx.lineWidth = Math.max(3 * px, b.gauge * 0.3);
      ctx.stroke();
    }
  }
}
function stroke(ctx, path, colour, width) { ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.stroke(path); }

function drawTurntable(ctx, { g, part }, px, colour) {
  const r = g.routes[0], cx = (r.segs[0].x1 + r.segs[0].x2) / 2, cy = (r.segs[0].y1 + r.segs[0].y2) / 2;
  const R = (part.housing || part.length) / 2, B = (part.bridge || part.length) / 2;
  ctx.lineWidth = 1.2 * px;
  ctx.strokeStyle = colour;
  for (const e of Object.values(g.ends)) {
    const a = compose({ x: cx, y: cy, h: e.h }, { f: R, l: 0, turn: 0 });
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(e.x, e.y); ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fillStyle = '#e9e6de'; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, B, 0, 7); ctx.fillStyle = '#d3cec1'; ctx.fill(); ctx.stroke();
  const e = g.ends[r.to];
  for (const s of [1, -1]) {
    const a = compose({ x: cx, y: cy, h: e.h }, { f: B, l: (s * part.gauge) / 2, turn: 0 }), b = compose({ x: cx, y: cy, h: e.h }, { f: -B, l: (s * part.gauge) / 2, turn: 0 });
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
}

export function tracePoints(ctx, pts, close) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  if (close) ctx.closePath();
}
const images = new Map();
function imageOf(o, ready) {
  let im = images.get(o.data);
  if (!im) {
    im = new Image();
    im.onload = ready;
    im.src = o.data;
    images.set(o.data, im);
  }
  return im.complete && im.naturalWidth ? im : null;
}
export const decodeImages = (doc) => Promise.all(doc.images.map((o) => { imageOf(o); return images.get(o.data).decode().catch(() => {}); }));

export function drawObject(ctx, coll, o, { px, unit, decimals, ready }) {
  ctx.setLineDash([]);
  if (coll === 'images') {
    const im = imageOf(o, ready);
    if (!im) return;
    ctx.save();
    ctx.globalAlpha = o.opacity ?? 1;
    ctx.translate(...o.at);
    ctx.rotate((-(o.angle || 0) * Math.PI) / 180);
    ctx.drawImage(im, 0, 0, o.width, o.height);
    ctx.restore();
  } else if (coll === 'terrain') {
    ctx.beginPath(); tracePoints(ctx, terrainOutline(o), true);
    ctx.fillStyle = o.kind === 'hill' ? 'rgba(143,177,104,0.45)' : 'rgba(130,190,220,0.6)'; ctx.fill();
    ctx.strokeStyle = COLORS.select; ctx.lineWidth = 1.5 * px; ctx.stroke();
  } else if (coll === 'tableTops') {
    tracePoints(ctx, outlinePoints(o), true);
    ctx.fillStyle = o.fill || '#f6f1e5';
    ctx.fill();
    ctx.strokeStyle = '#8a7a5c';
    ctx.lineWidth = 1.5 * px;
    ctx.stroke();
  } else if (coll === 'shapes') {
    const pts = outlinePoints(o);
    tracePoints(ctx, pts, o.closed);
    ctx.save();
    if (o.closed && o.fill) { ctx.globalAlpha = o.opacity ?? 1; ctx.fillStyle = o.fill; ctx.fill(); ctx.globalAlpha = 1; }
    if (o.stroke) {
      ctx.strokeStyle = o.stroke;
      ctx.lineWidth = Math.max(px, o.width || 1);
      ctx.lineJoin = 'round';
      if (o.dash) ctx.setLineDash([12 * px, 7 * px]);
      ctx.stroke();
      ctx.setLineDash([]);
      if (o.symbol === 'road') { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(px, o.width * 0.05); ctx.setLineDash([o.width * 0.35, o.width * 0.3]); tracePoints(ctx, pts, false); ctx.stroke(); ctx.setLineDash([]); }
    }
    ctx.restore();
    if (o.symbol === 'gable' || o.symbol === 'hip') roofLines(ctx, o, px);
  } else if (coll === 'texts') {
    ctx.save();
    ctx.translate(...o.at);
    ctx.rotate((-(o.angle || 0) * Math.PI) / 180);
    ctx.fillStyle = o.color;
    // Tiny fonts are unreliable in canvases, so draw large and scale down.
    ctx.scale(o.size / 100, o.size / 100);
    ctx.font = '100px system-ui, sans-serif';
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    o.text.split('\n').forEach((t, i) => ctx.fillText(t, 0, 85 + 120 * i));
    ctx.restore();
  } else if (coll === 'dimensions') {
    const h = headingOf(o.b[0] - o.a[0], o.b[1] - o.a[1]), len = dist(...o.a, ...o.b), s = 9 * px;
    ctx.strokeStyle = '#4a4a4a';
    ctx.lineWidth = px;
    ctx.beginPath();
    ctx.moveTo(...o.a);
    ctx.lineTo(...o.b);
    for (const [p, d] of [[o.a, 0], [o.b, 180]]) for (const k of [1, -1]) {
      const q = compose({ x: p[0], y: p[1], h: h + d }, { f: s, l: (k * s) / 3, turn: 0 });
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(q.x, q.y);
    }
    ctx.stroke();
    caption(ctx, formatLength(len, unit, decimals), (o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2, px, { turn: dimensionTurn(o.a, o.b), dy: -8 });
  }
}
/** Ridge lines of a four-cornered building, along its longer side. */
export function roofRidge(o) {
  const p = o.points;
  if (p.length !== 4) return null;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], k = dist(p[0][0], p[0][1], p[1][0], p[1][1]) >= dist(p[1][0], p[1][1], p[2][0], p[2][1]) ? 0 : 1;
  const q = [0, 1, 2, 3].map((i) => p[(i + k) % 4]);
  let a = mid(q[3], q[0]), b = mid(q[1], q[2]);
  if (o.symbol === 'hip') { const w = dist(q[3][0], q[3][1], q[0][0], q[0][1]) / 2, L = dist(...a, ...b) || 1, t = Math.min(0.5, w / L); [a, b] = [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [b[0] + (a[0] - b[0]) * t, b[1] + (a[1] - b[1]) * t]]; }
  return { q, a, b };
}
function roofLines(ctx, o, px) {
  const r = roofRidge(o);
  if (!r) return;
  ctx.strokeStyle = o.stroke || '#555555';
  ctx.lineWidth = px;
  ctx.beginPath();
  ctx.moveTo(...r.a);
  ctx.lineTo(...r.b);
  if (o.symbol === 'hip') for (const [c, e] of [[r.q[0], r.a], [r.q[3], r.a], [r.q[1], r.b], [r.q[2], r.b]]) { ctx.moveTo(c[0], c[1]); ctx.lineTo(...e); }
  ctx.stroke();
}

/** Text of constant screen size with a white halo, centred on a plan position. */
export function caption(ctx, text, x, y, px, { colour = '#1c2733', size = 11, turn = 0, dx = 0, dy = 0, box = null, align = 'center' } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(px, px);
  ctx.rotate((turn * Math.PI) / 180);
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (box) {
    const w = ctx.measureText(text).width + 8;
    ctx.fillStyle = box;
    ctx.fillRect(dx - (align === 'center' ? w / 2 : 4), dy - size / 2 - 3, w, size + 6);
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3.5;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, dx, dy);
  }
  ctx.fillStyle = colour;
  ctx.fillText(text, dx, dy + 0.5);
  ctx.restore();
}
