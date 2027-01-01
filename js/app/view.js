// The plan canvas: coordinate conversion, painting and hit-testing.
import { labelSpots, blockLabel, inkOn } from '../core/blocks.js';
import * as D from '../core/doc.js';
import { COLORS, bucketsOf, drawTrack, drawObject, pathsOf, caption, tracePoints } from './draw.js';
import { heightsOf, heightAlong, gradeOf } from '../core/heights.js';
import { radiusLevel, isOverLong, crossings } from '../core/checks.js';
import { handlesOf } from '../core/flex.js';
import { compose, boxOk, emptyBox, joinBox, pointInPolygon, boxesMeet, dist } from '../core/geom.js';
import { nearestOnChain, poseOnChain } from '../core/path.js';
import { boxOf, edgeDistance, outlinePoints } from '../core/shapes.js';
import { formatLength, UNITS, gridStep } from '../core/units.js';
import { contentBox } from '../export/print.js';
import { flatten } from '../modules/convert.js';
import { drawTerrain, drawPortals } from './terrain-draw.js';
import { portalsOf, terrainEdge, terrainOutline } from '../core/terrain.js';
import { drawModules, drawModuleNames, drawModuleSelection } from './module-draw.js';

export const NOMINAL = 96 / 25.4;
export const MIN_SCALE = NOMINAL / 100, MAX_SCALE = NOMINAL * 5;
const RULER = 22;

export class View {
  constructor(app, canvas) {
    this.app = app;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scale = 0.4;
    this.ox = 0;
    this.oy = 0;
    this.moving = null; // {ids, move, objects}
    this.overlay = null; // drawn last by the active tool
    this.pointer = null;
    this.hover = null;
    this.frame = 0;
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    app.on('doc preview selection show load train unit', () => this.redraw());
    this.resize();
  }
  resize() {
    const r = this.canvas.parentElement.getBoundingClientRect(), k = window.devicePixelRatio || 1;
    if (!r.width || !r.height) return;
    // Bars that open around the drawing must not push a plan that was in full view out of it.
    const [W, T] = this.app.doc.settings.workArea, all = () => { const v = this.visible; return v.x1 <= 0 && v.y1 <= 0 && v.x2 >= W && v.y2 >= T; }, before = this.width && this.scale && all();
    this.width = r.width;
    this.height = r.height;
    this.canvas.width = Math.round(r.width * k);
    this.canvas.height = Math.round(r.height * k);
    if (before && !all()) this.fitPlan(); else this.redraw();
  }
  redraw() { if (!this.frame) this.frame = requestAnimationFrame(() => { this.frame = 0; this.paint(); }); }

  // ---- coordinates ----
  toPlan(px, py) { return [this.ox + px / this.scale, this.oy + py / this.scale]; }
  toScreen(x, y) { return [(x - this.ox) * this.scale, (y - this.oy) * this.scale]; }
  get visible() { const [x1, y1] = this.toPlan(0, 0), [x2, y2] = this.toPlan(this.width, this.height); return { x1, y1, x2, y2 }; }
  get centre() { return this.toPlan(this.width / 2 + RULER / 2, this.height / 2 + RULER / 2); }
  zoomAt(factor, px = this.width / 2, py = this.height / 2) {
    const [x, y] = this.toPlan(px, py), s = Math.max(MIN_SCALE, Math.min(MAX_SCALE, this.scale * factor));
    this.scale = s;
    this.ox = x - px / s;
    this.oy = y - py / s;
    this.changed();
  }
  pan(dx, dy) { this.ox -= dx / this.scale; this.oy -= dy / this.scale; this.changed(); }
  centreOn(x, y) { this.ox = x - this.width / 2 / this.scale; this.oy = y - this.height / 2 / this.scale; this.changed(); }
  changed() { this.redraw(); this.app.emit('view'); }
  fitBox(b, pad = 40) {
    if (!boxOk(b)) return;
    const w = Math.max(20, b.x2 - b.x1), h = Math.max(20, b.y2 - b.y1), top = this.app.show.rulers ? RULER : 0;
    this.scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, Math.min((this.width - top - 2 * pad) / w, (this.height - top - 2 * pad) / h)));
    this.ox = (b.x1 + b.x2) / 2 - (this.width + top) / 2 / this.scale;
    this.oy = (b.y1 + b.y2) / 2 - (this.height + top) / 2 / this.scale;
    this.changed();
  }
  fitPlan() {
    const d = this.app.doc, f = flatten(d), b = f.pieces.length || f.tableTops.length ? contentBox(f) : emptyBox(), [w, h] = d.settings.workArea;
    // A set-up has no edge of its own: show the modules, or a first empty area.
    this.fitBox(d.setup && boxOk(b) ? b : joinBox(b, { x1: 0, y1: 0, x2: w, y2: h }));
  }
  selectionBox() {
    const b = D.unionBox(this.app.doc, this.app.pieceIds);
    for (const { coll, obj } of this.app.objects) joinBox(b, boxOf(coll, obj));
    for (const s of [...this.app.ofKind('end'), ...this.app.ofKind('joint')]) { const e = D.endPose(this.app.doc, s.id, s.end); joinBox(b, { x1: e.x, y1: e.y, x2: e.x, y2: e.y }); }
    return b;
  }
  ensureVisible(x, y) {
    const [px, py] = this.toScreen(x, y);
    if (px < 60 || py < 60 || px > this.width - 60 || py > this.height - 60) this.centreOn(x, y);
  }

  // ---- hit-testing ----
  /** What lies under a screen position; the order follows the specification. */
  hit(px, py, { touch = false, tracksOnly = false } = {}) {
    const doc = tracksOnly ? flatten(this.app.doc) : this.app.doc, [x, y] = this.toPlan(px, py), r = (touch ? 16 : 8) / this.scale;
    if (!tracksOnly) { const h = this.handleAt(px, py, touch); if (h) return h; }
    let best = null;
    const L = D.links(doc), lanes = !!doc.module;
    if (!tracksOnly) {
      for (const p of doc.pieces) {
        const g = D.geomOf(doc, p);
        if (x < g.box.x1 - r || x > g.box.x2 + r || y < g.box.y1 - r || y > g.box.y2 + r || !(D.isEditable(doc, p) || (lanes && D.partOf(doc, p).kind === 'lane'))) continue;
        const ends = D.usableEnds(doc, p);
        for (const e of ends) {
          if (e.includes(':')) continue;
          const q = g.ends[e], d = dist(q.x, q.y, x, y);
          if (d > r || (best && d >= best.d - 1e-9)) continue;
          // A double module end may be joined on one of its tracks.
          const o = L.get(D.endKey(p.id, e)) || (doc.setup && L.get(D.endKey(p.id, ends.find((q) => q.startsWith(`${e}:`) && L.has(D.endKey(p.id, q))))));
          best = o ? { kind: 'joint', id: o.joint.a[0], end: o.joint.a[1], d, joint: o.joint } : { kind: 'end', id: p.id, end: e, d };
        }
      }
      if (best) return best;
    }
    const H = heightsOf(doc);
    for (const p of doc.pieces) {
      const part = D.partOf(doc, p), g = D.geomOf(doc, p), reach = Math.max(part.gauge / 2, (touch ? 14 : 6) / this.scale);
      if (x < g.box.x1 - reach || x > g.box.x2 + reach || y < g.box.y1 - reach || y > g.box.y2 + reach || !D.isEditable(doc, p)) continue;
      for (const q of g.routes) {
        const n = nearestOnChain(q.segs, x, y);
        if (n.d > reach) continue;
        const z = heightAlong(H, p.id, part, g, q)(poseOnChain(q.segs, n.s), n.s);
        if (!best || z > best.z + 0.5 || (z > best.z - 0.5 && n.d < best.d)) best = { kind: 'piece', id: p.id, d: n.d, z, s: n.s, route: q.id };
      }
    }
    if (best || tracksOnly) return best;
    const edge = 6 / this.scale;
    for (const c of ['texts', 'dimensions', 'shapes', 'terrain', 'tableTops', 'images']) {
      if (c === 'terrain' && (doc.setup || !this.app.show.terrain)) continue;
      if (c === 'tableTops' && doc.setup) for (let i = doc.pieces.length - 1; i >= 0; i--) { const p = doc.pieces[i], o = D.geomOf(doc, p).outline; if (o && D.isEditable(doc, p) && pointInPolygon(o, x, y)) return { kind: 'piece', id: p.id }; }
      if ((c === 'tableTops' && !this.app.show.tables) || (c !== 'tableTops' && !this.app.show.objects)) continue;
      for (let i = doc[c].length - 1; i >= 0; i--) {
        const o = doc[c][i];
        if (!D.isEditable(doc, o) || o.locked) continue;
        const b = boxOf(c, o);
        if (x < b.x1 - edge || x > b.x2 + edge || y < b.y1 - edge || y > b.y2 + edge) continue;
        const near = c === 'texts' || c === 'images' ? true
          : c === 'terrain' ? terrainEdge(o, x, y) < edge || ((o.kind !== 'hill' || o.z) && pointInPolygon(terrainOutline(o), x, y))
          : c === 'dimensions' ? edgeDistance({ points: [o.a, o.b], closed: false }, x, y) < edge
            : edgeDistance(o, x, y) < Math.max(edge, (c === 'shapes' ? o.width || 0 : 0) / 2) || (c === 'shapes' && o.closed && o.fill && !o.background && pointInPolygon(outlinePoints(o), x, y));
        if (near) return { kind: 'object', id: o.id, coll: c };
      }
    }
    return null;
  }
  handles() {
    const app = this.app, doc = app.shownDoc, out = [];
    if (app.mode !== 'edit' || this.moving || app.readOnly) return out;
    const ids = app.pieceIds;
    if (ids.length === 1 && app.sel.size - app.ofKind('end').length === 1) {
      const p = D.pieceOf(doc, ids[0]);
      if (p?.shape && D.partOf(doc, p).kind === 'flex' && !p.helix && !p.glued) {
        const k = handlesOf(p, D.geomOf(doc, p)), a = compose(k.a, { f: k.k1, l: 0, turn: 0 }), b = compose(k.b, { f: -k.k2, l: 0, turn: 0 });
        out.push({ kind: 'handle', type: 'dirA', id: p.id, x: a.x, y: a.y, from: k.a }, { kind: 'handle', type: 'dirB', id: p.id, x: b.x, y: b.y, from: k.b });
        out.push({ kind: 'handle', type: 'endA', id: p.id, x: k.a.x, y: k.a.y }, { kind: 'handle', type: 'endB', id: p.id, x: k.b.x, y: k.b.y });
      }
    }
    const objs = app.objectIds;
    if (objs.length === 1 && !ids.length) {
      const f = D.findObject(doc, objs[0]);
      if (f && (f.coll === 'shapes' || f.coll === 'tableTops' || f.coll === 'terrain') && f.obj.points.length <= 24) f.obj.points.forEach((q, i) => out.push({ kind: 'handle', type: 'corner', id: f.obj.id, i, x: q[0], y: q[1] }));
      if (f?.obj.marks) f.obj.marks.forEach((q, i) => out.push({ kind: 'handle', type: 'mark', id: f.obj.id, i, x: q[0], y: q[1], text: app.len(q[2]) }));
      if (f?.coll === 'dimensions') out.push({ kind: 'handle', type: 'dimA', id: f.obj.id, x: f.obj.a[0], y: f.obj.a[1] }, { kind: 'handle', type: 'dimB', id: f.obj.id, x: f.obj.b[0], y: f.obj.b[1] });
      if (f?.coll === 'images') out.push({ kind: 'handle', type: 'size', id: f.obj.id, ...pick(compose({ x: f.obj.at[0], y: f.obj.at[1], h: f.obj.angle || 0 }, { f: -f.obj.height, l: -f.obj.width, turn: 0 })) });
    }
    if (ids.length || objs.length) {
      const b = this.selectionBox();
      if (boxOk(b)) out.push({ kind: 'handle', type: 'rotate', x: (b.x1 + b.x2) / 2, y: b.y1 - 34 / this.scale, box: b, off: !!D.blockedBy(app.doc, D.connected(app.doc, ids)) });
    }
    return out;
  }
  handleAt(px, py, touch) {
    const [x, y] = this.toPlan(px, py), r = (touch ? 22 : 8) / this.scale;
    let best = null;
    for (const h of this.handles()) { const d = dist(h.x, h.y, x, y); if (d <= r && (!best || d < best.d)) best = { ...h, d }; }
    return best;
  }

  // ---- painting ----
  paint() {
    const { ctx, app } = this, k = window.devicePixelRatio || 1, S = app.show;
    this.started = performance.now();
    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.fillStyle = '#c3c7cb';
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.setTransform(k * this.scale, 0, 0, k * this.scale, -this.ox * this.scale * k, -this.oy * this.scale * k);
    this.paintPlan(ctx, 1 / this.scale, this.visible);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    if (S.rulers) this.paintRulers(ctx);
    this.lastPaint = performance.now() - this.started;
  }
  /** Draw the plan in the current transform. px: mm per pixel. */
  paintPlan(ctx, px, view, { bare = false } = {}) {
    const { app } = this, plan = app.shownDoc, doc = flatten(plan), S = app.show, [w, h] = doc.settings.workArea, set = doc.settings, open = !!plan.setup;
    ctx.fillStyle = '#ffffff';
    if (!bare) { if (open) ctx.fillRect(view.x1, view.y1, view.x2 - view.x1, view.y2 - view.y1); else ctx.fillRect(0, 0, w, h); }
    const env = { px, unit: app.unit, decimals: set.decimals, ready: () => this.redraw() }, mv = this.moving;
    const skip = mv?.ids.size ? mv.ids : null, movedObj = mv?.objects?.size ? mv.objects : null;
    const each = (c, f = () => true) => {
      for (const o of doc[c]) {
        if (!D.isVisible(doc, o) || movedObj?.has(o.id) || skip?.has(o.of) || !f(o)) continue;
        if (boxesMeet(boxOf(c, o), view, (o.width || 0) / 2 + 20 * px)) drawObject(ctx, c, o, env);
      }
    };
    if (S.objects) each('images');
    if (S.tables) each('tableTops');
    if (S.objects) each('shapes', (o) => o.background);
    // The grid lies on the ground, but below contours and water.
    const land = S.terrain && doc.terrain.length ? (pass) => drawTerrain(ctx, movedObj || (skip && open) ? this.without(doc, movedObj, skip) : doc, { px, unit: app.unit, lines: S.contours, bare, pass }) : null;
    land?.('fill');
    if (S.grid && !bare) this.paintGrid(ctx, px, view, w, h, open);
    land?.('lines');
    if (!bare && !open) { ctx.strokeStyle = '#7d8790'; ctx.lineWidth = px; ctx.strokeRect(0, 0, w, h); }
    if (S.objects) each('shapes', (o) => !o.background);
    if (plan !== doc) drawModules(ctx, plan, { px, view, skip, bare });
    const opts = { px, style: S.trackStyle, roadbed: S.roadbed, showHidden: S.hidden, view };
    if (S.sections && doc.sections.length) this.paintSections(ctx, doc, px);
    drawTrack(ctx, bucketsOf(doc, skip), opts);
    if (S.terrain && doc.terrain.length) drawPortals(ctx, this.portals(doc), px);
    if (S.objects) { each('texts'); each('dimensions'); }
    if (!bare) {
      if (S.warnings) this.paintLimits(ctx, doc, px, view, skip);
      this.paintSelection(ctx, plan, px, skip);
    }
    this.paintEnds(ctx, plan, px, view, skip);
    this.paintLabels(ctx, doc, px, view, skip);
    if (S.blockIds && doc.sections.length) this.paintBlockIds(ctx, doc, px, view, skip);
    if (open) drawModuleNames(ctx, plan, { px, view, skip });
    if (mv) {
      const m = mv.move, sub = { ...doc, setup: undefined, module: undefined, pieces: mv.list ||= doc.pieces.filter((p) => mv.ids.has(p.id) || mv.ids.has(p.of)) };
      ctx.save();
      ctx.transform(m.c, -m.s, m.s, m.c, m.qx - m.c * m.px - m.s * m.py, m.qy + m.s * m.px - m.c * m.py);
      if (open) {
        if (S.tables) for (const o of doc.tableTops) if (mv.ids.has(o.of)) drawObject(ctx, 'tableTops', o, env);
        drawModules(ctx, plan, { px, only: mv.ids });
      }
      drawTrack(ctx, bucketsOf(sub), { ...opts, view: null });
      if (open) for (const id of mv.ids) drawModuleSelection(ctx, D.geomOf(plan, D.pieceOf(plan, id)).outline, px); else
      for (const p of sub.pieces) { ctx.strokeStyle = COLORS.select; ctx.globalAlpha = 0.35; ctx.lineWidth = Math.max(4 * px, D.partOf(doc, p).gauge * 0.7); ctx.stroke(pathsOf(D.geomOf(doc, p), D.partOf(doc, p).gauge).centre); ctx.globalAlpha = 1; }
      for (const id of mv.objects || []) { const f = D.findObject(doc, id); drawObject(ctx, f.coll, f.obj, env); }
      ctx.restore();
    }
    if (!bare) {
      this.paintHandles(ctx, px);
      this.overlay?.(ctx, px);
    }
    app.trainPainter?.(ctx, px, doc);
  }
  /** The plan without the terrain that is being dragged; the same object until that changes. */
  without(doc, objects, placed) {
    const c = this.rest;
    if (c?.doc === doc && c.objects === objects && c.placed === placed) return c.plan;
    const plan = { ...doc, terrain: doc.terrain.filter((o) => !objects?.has(o.id) && !placed?.has(o.of)) };
    this.rest = { doc, objects, placed, plan };
    return plan;
  }
  /** Tunnel mouths, worked out again only after the plan has come to rest. */
  portals(doc) {
    if (this.mouths?.doc === doc) return this.mouths.list;
    if (this.moving || this.app.previewDoc) return this.mouths?.list || [];
    this.mouths = { doc, list: portalsOf(doc) };
    return this.mouths.list;
  }
  gridStep() { return gridStep(this.app.unit, this.scale, this.app.grid); }
  paintGrid(ctx, px, v, w, h, open) {
    const { minor, major } = this.gridStep();
    const [x1, x2, y1, y2] = open ? [v.x1, v.x2, v.y1, v.y2] : [Math.max(0, v.x1), Math.min(w, v.x2), Math.max(0, v.y1), Math.min(h, v.y2)];
    for (const [step, colour] of [[minor, '#e6eaed'], [major, '#cdd5db']]) {
      if (step / px < 6) continue;
      ctx.beginPath();
      for (let i = Math.ceil(x1 / step); i * step <= x2 + 1e-6; i++) { ctx.moveTo(i * step, y1); ctx.lineTo(i * step, y2); }
      for (let i = Math.ceil(y1 / step); i * step <= y2 + 1e-6; i++) { ctx.moveTo(x1, i * step); ctx.lineTo(x2, i * step); }
      ctx.strokeStyle = colour;
      ctx.lineWidth = px;
      ctx.stroke();
    }
  }
  paintSections(ctx, doc, px) {
    const col = new Map(doc.sections.map((s) => [s.id, s.color]));
    for (const p of doc.pieces) {
      if (!p.sections || !D.isVisible(doc, p) || this.moving?.ids.has(p.id) || this.moving?.ids.has(p.of)) continue;
      const g = D.geomOf(doc, p), part = D.partOf(doc, p), w = Math.max(9 * px, part.gauge * 2.6, (part.roadbedWidth || 0) + Math.max(8 * px, part.gauge * 0.7));
      for (const r of g.routes) {
        const c = col.get(p.sections[r.id]);
        if (!c) continue;
        ctx.strokeStyle = c;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = w;
        ctx.stroke(pathsOf({ routes: [r] }, 1).centre);
        ctx.globalAlpha = 1;
      }
    }
  }
  paintBlockIds(ctx, doc, px, view, skip) {
    const done = [];
    for (const q of labelSpots(doc)) {
      if (skip?.has(q.piece.id) || skip?.has(q.piece.of) || q.x < view.x1 || q.x > view.x2 || q.y < view.y1 || q.y > view.y2) continue;
      const t = blockLabel(q.s), w = (t.length * 7 + 14) * px;
      // Zoomed far out the labels would hide each other.
      if (done.some((o) => Math.abs(o.x - q.x) < (o.w + w) / 2 && Math.abs(o.y - q.y) < 17 * px)) continue;
      done.push({ x: q.x, y: q.y, w });
      caption(ctx, t, q.x, q.y, px, { colour: inkOn(q.s.color), size: 11.5, box: q.s.color });
    }
  }
  paintLimits(ctx, doc, px, view, skip) {
    const S = this.app.show, set = doc.settings;
    for (const p of doc.pieces) {
      const g = D.geomOf(doc, p);
      if (skip?.has(p.id) || skip?.has(p.of) || !boxesMeet(g.box, view) || !D.isVisible(doc, p)) continue;
      const part = D.partOf(doc, p), over = isOverLong(set, p, part, g.len), lvl = radiusLevel(set, part, D.radiusOf(doc, p));
      const c = over || lvl === 3 ? COLORS.warn : S.advice && lvl === 2 ? COLORS.caution : S.advice && lvl === 1 ? COLORS.mild : null;
      if (!c) continue;
      ctx.strokeStyle = c;
      ctx.lineWidth = Math.max(2 * px, part.gauge * 0.22);
      ctx.stroke(pathsOf(g, part.gauge).centre);
    }
    if (S.clearance) {
      for (const c of crossings(doc)) {
        if (c.dz >= set.minClearance || skip?.has(c.a) || skip?.has(c.b)) continue;
        ctx.strokeStyle = COLORS.warn;
        ctx.lineWidth = 2 * px;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 11 * px, 0, 7);
        ctx.stroke();
        caption(ctx, c.dz < 1 ? 'collision' : `clearance ${this.app.len(c.dz)}`, c.x, c.y, px, { colour: COLORS.warn, dy: -20 });
      }
    }
  }
  paintSelection(ctx, doc, px, skip) {
    const { app } = this;
    for (const id of app.pieceIds) {
      const p = D.pieceOf(doc, id);
      if (!p || skip?.has(id)) continue;
      const { outline } = D.geomOf(doc, p);
      if (outline) { drawModuleSelection(ctx, outline, px); continue; }
      const gauge = D.partOf(doc, p).gauge, q = pathsOf(D.geomOf(doc, p), gauge);
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = COLORS.select;
      ctx.lineWidth = Math.max(8 * px, gauge * 2.1);
      ctx.stroke(q.centre);
      ctx.globalAlpha = 1;
      if (gauge / px >= 1.5 && app.show.trackStyle !== 'centre') { ctx.lineWidth = Math.max(2 * px, gauge * 0.09); ctx.stroke(q.rails); } else { ctx.lineWidth = 3 * px; ctx.stroke(q.centre); }
    }
    for (const { coll, obj } of app.objects.map((o) => D.findObject(doc, o.obj.id)).filter(Boolean)) {
      if (this.moving?.objects?.has(obj.id)) continue;
      ctx.strokeStyle = COLORS.select;
      ctx.lineWidth = 2 * px;
      if (coll === 'terrain') { tracePoints(ctx, terrainOutline(obj), true); ctx.stroke(); } else if (coll === 'shapes' || coll === 'tableTops') { tracePoints(ctx, outlinePoints(obj), obj.closed !== false); ctx.stroke(); } else { const b = boxOf(coll, obj), m = 4 * px; ctx.setLineDash([5 * px, 3 * px]); ctx.strokeRect(b.x1 - m, b.y1 - m, b.x2 - b.x1 + 2 * m, b.y2 - b.y1 + 2 * m); ctx.setLineDash([]); }
    }
  }
  paintEnds(ctx, doc, px, view, skip) {
    const { app } = this, S = app.show, r = 3.2 * px;
    const inside = (e) => e.x > view.x1 - 20 * px && e.x < view.x2 + 20 * px && e.y > view.y1 - 20 * px && e.y < view.y2 + 20 * px;
    if (S.joints) {
      ctx.lineWidth = 1.2 * px;
      for (const j of doc.joints) {
        if (skip?.has(j.a[0])) continue;
        const p = D.pieceOf(doc, j.a[0]), e = D.geomOf(doc, p).ends[j.a[1]], part = D.partOf(doc, p);
        if (part.kind === 'module' || !inside(e) || !D.isVisible(doc, p) || (part.gauge / px < 3 && !app.isSelected({ kind: 'joint', id: j.a[0], end: j.a[1] }) && !j.isolated)) continue;
        ctx.beginPath();
        ctx.arc(e.x, e.y, r, 0, 7);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = COLORS.joint;
        ctx.stroke();
        if (j.isolated) {
          const a = compose(e, { f: 0, l: part.gauge * 0.9 + 4 * px, turn: 0 }), b = compose(e, { f: 0, l: -part.gauge * 0.9 - 4 * px, turn: 0 });
          ctx.strokeStyle = '#6a1b9a'; ctx.lineWidth = 3 * px;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          ctx.lineWidth = 1.2 * px;
        }
        if (S.misfits && D.isMisfit(D.residual(doc, j))) {
          const m = 6 * px;
          ctx.beginPath(); ctx.moveTo(e.x, e.y - m); ctx.lineTo(e.x + m, e.y); ctx.lineTo(e.x, e.y + m); ctx.lineTo(e.x - m, e.y); ctx.closePath();
          ctx.fillStyle = '#ffd54f'; ctx.fill(); ctx.strokeStyle = '#8a5a00'; ctx.stroke();
        }
      }
    }
    if (S.ends) {
      for (const e of D.openEnds(doc)) {
        if (skip?.has(e.id) || !inside(e)) continue;
        const p = D.pieceOf(doc, e.id);
        if (D.isVisible(doc, p) && D.partOf(doc, p).kind !== 'lane') this.paintEnd(ctx, e, D.partOf(doc, p).gauge, px, COLORS.open);
      }
    }
    for (const s of app.sel.values()) {
      if (s.kind !== 'end' && s.kind !== 'joint') continue;
      const p = D.pieceOf(doc, s.id);
      if (!p || skip?.has(s.id)) continue;
      const e = D.geomOf(doc, p).ends[s.end];
      if (s.kind === 'end') this.paintEnd(ctx, e, D.partOf(doc, p).gauge, px, COLORS.select, true);
      ctx.beginPath(); ctx.arc(e.x, e.y, 6.5 * px, 0, 7);
      ctx.fillStyle = 'rgba(11,107,203,0.25)'; ctx.fill();
      ctx.strokeStyle = COLORS.select; ctx.lineWidth = 2 * px; ctx.stroke();
    }
  }
  paintEnd(ctx, e, gauge, px, colour, bold) {
    const half = Math.max(5 * px, gauge * 0.62), tip = Math.max(7 * px, Math.min(12 * px, gauge * 0.8));
    const a = compose(e, { f: 0, l: half, turn: 0 }), b = compose(e, { f: 0, l: -half, turn: 0 });
    const c = compose(e, { f: tip, l: 0, turn: 0 }), l = compose(e, { f: tip * 0.35, l: tip * 0.4, turn: 0 }), r = compose(e, { f: tip * 0.35, l: -tip * 0.4, turn: 0 });
    ctx.strokeStyle = colour; ctx.fillStyle = colour; ctx.lineWidth = (bold ? 3 : 2) * px;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(l.x, l.y); ctx.lineTo(r.x, r.y); ctx.closePath(); ctx.fill();
  }
  paintLabels(ctx, doc, px, view, skip) {
    const S = this.app.show, set = doc.settings, H = heightsOf(doc), mode = S.labels, grade = (g) => (set.gradeUnit === '‰' ? `${(g * 10).toFixed(1)} ‰` : `${g.toFixed(2)} %`);
    const space = new Map();
    // Skip captions that would land on one already drawn.
    const free = (x, y, w = 46) => {
      const [sx, sy] = [x / px, y / px], k = [Math.round(sx / w), Math.round(sy / 13)], id = `${k[0]},${k[1]}`;
      if (space.has(id)) return false;
      space.set(id, 1);
      return true;
    };
    for (const p of doc.pieces) {
      const g = D.geomOf(doc, p);
      if (skip?.has(p.id) || skip?.has(p.of) || !boxesMeet(g.box, view) || !D.isVisible(doc, p)) continue;
      const part = D.partOf(doc, p), long = g.len / px;
      const r = g.routes[0], m = poseOnChain(r.segs, r.len / 2), off = Math.max(part.gauge, 9 * px);
      let t = p.label && mode !== 'none' ? p.label : mode === 'number' ? part.number : mode === 'name' ? part.name : p.label || '';
      if (p.helix) t = t || `helix, ${p.helix.turns} turns`;
      if (t && long > 24) {
        const q = p.helix ? { x: (g.box.x1 + g.box.x2) / 2, y: (g.box.y1 + g.box.y2) / 2 } : compose(m, { f: 0, l: off + 7 * px, turn: 0 });
        if (free(q.x, q.y, Math.max(30, t.length * 7))) caption(ctx, t, q.x, q.y, px, { size: 10.5 });
      }
      if ((S.grades || mode === 'grade') && doc.heights.length && long > 26) {
        for (const q of g.routes) {
          const v = gradeOf(doc, p, q), a = Math.abs(v);
          if (a < 0.005) continue;
          const e = poseOnChain(q.segs, q.len / 2), up = v > 0 ? e.h : e.h + 180, c = a > set.maxGrade + 1e-6 ? COLORS.warn : a > set.cautionGrade + 1e-6 ? '#a35c00' : '#2e6b3a';
          const o = compose(e, { f: 0, l: -(off + 8 * px), turn: 0 });
          if (!free(o.x, o.y, 58)) continue;
          caption(ctx, grade(a), o.x, o.y, px, { colour: c, size: 10.5 });
          arrow(ctx, compose({ ...e, h: up }, { f: 0, l: 0, turn: 0 }), px, c);
        }
      }
    }
    this.heightSpots = [];
    if (S.heights) {
      const seen = new Set();
      for (const p of doc.pieces) {
        if (skip?.has(p.id) || skip?.has(p.of) || !D.isVisible(doc, p)) continue;
        const g = D.geomOf(doc, p);
        if (!boxesMeet(g.box, view)) continue;
        for (const e of D.usableEnds(doc, p)) {
          const q = g.ends[e], id = `${q.x.toFixed(1)},${q.y.toFixed(1)}`;
          if (seen.has(id)) continue;
          seen.add(id);
          const f = H.fixed(p.id, e), o = compose(q, { f: 0, l: Math.max(D.partOf(doc, p).gauge, 12 * px) + 6 * px, turn: 0 });
          if (!f && !free(o.x, o.y, 40)) continue;
          const t = `${f?.locked ? '🔒 ' : ''}${this.app.len(H.z(p.id, e), false)}`;
          caption(ctx, t, o.x, o.y, px, { colour: f ? '#ffffff' : '#24405a', size: 10.5, box: f ? '#24405a' : '#e3ecf5' });
          this.heightSpots.push({ x: o.x, y: o.y, id: p.id, end: e });
        }
      }
    }
  }
  heightAt(px, py) {
    const [x, y] = this.toPlan(px, py);
    return this.heightSpots?.find((s) => Math.abs(s.x - x) * this.scale < 22 && Math.abs(s.y - y) * this.scale < 10) || null;
  }
  paintHandles(ctx, px) {
    for (const h of this.handles()) {
      ctx.lineWidth = 1.5 * px;
      ctx.setLineDash([]);
      if (h.type === 'rotate') {
        const b = h.box;
        ctx.strokeStyle = h.off ? '#8b949c' : COLORS.select;
        ctx.setLineDash([4 * px, 3 * px]);
        ctx.strokeRect(b.x1 - 10 * px, b.y1 - 10 * px, b.x2 - b.x1 + 20 * px, b.y2 - b.y1 + 20 * px);
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(h.x, b.y1 - 10 * px); ctx.lineTo(h.x, h.y); ctx.stroke();
        dot(ctx, h.x, h.y, 7 * px, '#ffffff', ctx.strokeStyle, px);
        ctx.beginPath(); ctx.arc(h.x, h.y, 3.4 * px, -2.6, 1.4); ctx.stroke();
      } else if (h.type.startsWith('dir')) {
        ctx.strokeStyle = '#6a7b8a';
        ctx.beginPath(); ctx.moveTo(h.from.x, h.from.y); ctx.lineTo(h.x, h.y); ctx.stroke();
        dot(ctx, h.x, h.y, 5 * px, '#ffcf66', '#7a5200', px);
      } else if (h.type === 'mark') { dot(ctx, h.x, h.y, 6 * px, '#ffe9a8', '#7a5200', px); caption(ctx, h.text, h.x, h.y, px, { size: 11, dy: -14 }); } else if (h.type.startsWith('end')) dot(ctx, h.x, h.y, 6 * px, '#ffffff', COLORS.select, px);
      else { ctx.fillStyle = '#ffffff'; ctx.strokeStyle = COLORS.select; ctx.fillRect(h.x - 4 * px, h.y - 4 * px, 8 * px, 8 * px); ctx.strokeRect(h.x - 4 * px, h.y - 4 * px, 8 * px, 8 * px); }
    }
  }
  paintRulers(ctx) {
    const { width: W, height: H, scale: s } = this, set = this.app.doc.settings, { minor, each } = this.gridStep(), u = this.app.unit;
    ctx.fillStyle = '#f4f5f6';
    ctx.fillRect(0, 0, W, RULER);
    ctx.fillRect(0, 0, RULER, H);
    ctx.strokeStyle = '#aab2b9';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, RULER - 0.5); ctx.lineTo(W, RULER - 0.5);
    ctx.moveTo(RULER - 0.5, 0); ctx.lineTo(RULER - 0.5, H);
    ctx.fillStyle = '#4b5661';
    ctx.font = '10px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    const text = (v) => (u === 'ft' ? formatLength(v, 'ft').replace(/ 0"$/, '') : u === 'frac' ? formatLength(v, 'frac', 1, false) : String(+(v / UNITS[u].per).toFixed(3)));
    // Label every major line, or every second, fifth ... when they get too close.
    let every = each;
    for (const k of [2, 5, 10, 20, 50]) { if (every * minor * s >= 46) break; every = each * k; }
    const fine = minor * s >= 5;
    for (let i = Math.ceil((this.ox + RULER / s) / minor); (i * minor - this.ox) * s < W; i++) {
      const x = Math.round((i * minor - this.ox) * s) + 0.5, big = i % every === 0;
      if (!big && !fine) continue;
      ctx.moveTo(x, RULER); ctx.lineTo(x, big ? 9 : RULER - 5);
      if (big) ctx.fillText(text(i * minor), x + 3, 7);
    }
    const flip = set.yUp ? set.workArea[1] : null;
    for (let i = Math.ceil((this.oy + RULER / s) / minor); (i * minor - this.oy) * s < H; i++) {
      const y = Math.round((i * minor - this.oy) * s) + 0.5, big = i % every === 0;
      if (!big && !fine) continue;
      ctx.moveTo(RULER, y); ctx.lineTo(big ? 9 : RULER - 5, y);
      if (big) { ctx.save(); ctx.translate(7, y - 3); ctx.rotate(-Math.PI / 2); ctx.fillText(text(flip === null ? i * minor : flip - i * minor), 0, 0); ctx.restore(); }
    }
    ctx.stroke();
    if (this.pointer) {
      ctx.fillStyle = COLORS.select;
      ctx.fillRect(this.pointer[0] - 0.5, 0, 1.5, RULER);
      ctx.fillRect(0, this.pointer[1] - 0.5, RULER, 1.5);
    }
    ctx.fillStyle = '#e4e7ea';
    ctx.fillRect(0, 0, RULER - 1, RULER - 1);
    ctx.fillStyle = '#33404a';
    ctx.textAlign = 'center';
    ctx.fillText({ mm: 'mm', cm: 'cm', inch: 'in', frac: 'in', ft: 'ft' }[u], RULER / 2, RULER / 2);
    ctx.textAlign = 'start';
  }
}
const pick = (p) => ({ x: p.x, y: p.y });
function dot(ctx, x, y, r, fill, line, px) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = line; ctx.lineWidth = 1.8 * px; ctx.stroke();
}
function arrow(ctx, e, px, colour) {
  const a = compose(e, { f: 8 * px, l: 0, turn: 0 }), l = compose(e, { f: -4 * px, l: 5 * px, turn: 0 }), r = compose(e, { f: -4 * px, l: -5 * px, turn: 0 });
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(l.x, l.y); ctx.lineTo(r.x, r.y); ctx.closePath(); ctx.fill();
}
