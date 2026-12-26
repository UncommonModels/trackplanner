// Pointer and touch input. A press starts a gesture ({move, up, cancel}); a tool, when one
// is active, takes over presses on the canvas until it finishes.
import * as D from '../core/doc.js';
import * as G from '../core/geom.js';
import { findSnap, captureDistance } from '../core/snap.js';
import { handlesOf, flexBetween, arcHeading } from '../core/flex.js';
import { arcHandle, joinEnds } from '../core/join.js';
import { chainLength, chainMinRadius, nearestOnChain } from '../core/path.js';
import { COLORS, caption } from './draw.js';
import { showMenu } from './dom.js';
import { setHeight, heightsOf } from '../core/heights.js';
import { mate } from '../modules/mate.js';
import { isLane } from '../modules/convert.js';

const DRAG = { mouse: 4, pen: 4, touch: 8 };
const LONG_PRESS = 500;

export class Input {
  constructor(app, view, actions) {
    Object.assign(this, { app, view, actions, canvas: view.canvas, gesture: null, tool: null, space: false, clicks: { n: 0 } });
    this.touches = new Map();
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => this.down(e));
    addEventListener('pointermove', (e) => this.move(e));
    addEventListener('pointerup', (e) => this.up(e));
    addEventListener('pointercancel', (e) => { this.touches.delete(e.pointerId); this.cancel(); });
    c.addEventListener('pointerleave', () => { view.pointer = null; view.redraw(); app.emit('pointer', null); });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('wheel', (e) => this.wheel(e), { passive: false });
    addEventListener('blur', () => { this.space = false; });
  }
  local(e) { const r = this.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  inside(e) { const r = this.canvas.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }
  get len() { return (v) => this.app.len(v); }

  // ---- events ----
  wheel(e) {
    e.preventDefault();
    const [x, y] = this.local(e), { app, view } = this, k = e.deltaMode === 1 ? 24 : e.deltaMode === 2 ? view.height : 1;
    const spot = app.show.heights && app.mode === 'edit' && !e.ctrlKey && view.heightAt(x, y);
    if (spot && (app.isSelected({ kind: 'end', id: spot.id, end: spot.end }) || this.jointSelected(spot))) {
      const z = heightsOf(app.doc).z(spot.id, spot.end) + (e.deltaY < 0 || e.deltaX < 0 ? 1 : -1) * (e.shiftKey ? 10 : 1);
      app.commit('Change height', setHeight(app.doc, spot.id, spot.end, z), { amend: app.history.undoLabel === 'Change height' });
      return;
    }
    if (e.ctrlKey || e.metaKey || app.show.wheelZoom) {
      // Trackpad pinches arrive as many small steps, mouse wheels as large ones.
      const d = (e.deltaY || e.deltaX) * k, step = Math.abs(d) >= 40 ? Math.sign(d) : d / 100;
      view.zoomAt(1.15 ** -step, x, y);
    } else if (e.shiftKey && !e.deltaX) view.pan(-e.deltaY * k, 0);
    else view.pan(-e.deltaX * k, -e.deltaY * k);
  }
  jointSelected(s) {
    const o = D.links(this.app.doc).get(D.endKey(s.id, s.end));
    return !!o && this.app.isSelected({ kind: 'joint', id: o.joint.a[0], end: o.joint.a[1] });
  }
  down(e) {
    if (e.pointerType === 'touch') {
      this.touches.set(e.pointerId, this.local(e));
      if (this.touches.size === 2) { this.cancel(); return this.startPinch(); }
      if (this.touches.size > 2) return undefined;
    }
    if (this.gesture) return undefined;
    this.canvas.focus({ preventScroll: true });
    const [x, y] = this.local(e), touch = e.pointerType === 'touch';
    const press = { x, y, button: e.button, touch, type: e.pointerType, e };
    if (e.button === 1 || e.button === 2 || (e.button === 0 && this.space)) {
      if (e.button === 1) e.preventDefault();
      this.spaceUsed = this.space;
      return this.begin(press, { pan: true, move: (q) => { this.view.pan(q.x - q.px, q.y - q.py); }, click: () => { if (e.button === 2) this.contextMenu(x, y, e); } });
    }
    if (e.button !== 0) return undefined;
    if (this.tool) {
      const pt = this.view.toPlan(x, y);
      this.tool.down?.(pt, e);
      return this.begin(press, { tool: true, move: (q) => this.tool?.drag?.(this.view.toPlan(q.x, q.y), q.e), up: (q) => this.tool?.up?.(this.view.toPlan(q.x, q.y), q.e), click: (q) => this.tool?.click?.(this.view.toPlan(q.x, q.y), q.e) });
    }
    if (this.app.mode === 'train') return this.begin(press, { click: () => this.app.trainClick(this.view.toPlan(x, y), x, y), move: (q) => { this.view.pan(q.x - q.px, q.y - q.py); } });
    const hit = this.view.hit(x, y, { touch });
    if (touch) this.longPress = setTimeout(() => { if (this.gesture && !this.gesture.dragging) { this.cancel(); this.contextMenu(x, y, e); } }, LONG_PRESS);
    return this.begin(press, this.gestureFor(hit, press));
  }
  begin(press, g) {
    this.gesture = { ...g, press, last: [press.x, press.y], dragging: false };
    if (!g.palette) try { this.canvas.setPointerCapture(press.e.pointerId); } catch { /* pointer already gone */ }
  }
  move(e) {
    const [x, y] = this.local(e), v = this.view;
    if (this.touches.has(e.pointerId)) { this.touches.set(e.pointerId, [x, y]); if (this.pinch) return this.movePinch(); }
    const g = this.gesture;
    if (!g) {
      if (e.target !== this.canvas) return undefined;
      v.pointer = [x, y];
      const pt = v.toPlan(x, y);
      this.app.emit('pointer', pt);
      if (this.tool) { this.tool.hover?.(pt, e); v.redraw(); } else this.hoverAt(x, y);
      v.redraw();
      return undefined;
    }
    v.pointer = [x, y];
    this.app.emit('pointer', v.toPlan(x, y));
    if (!g.dragging) {
      if (Math.hypot(x - g.press.x, y - g.press.y) < DRAG[g.press.type] && !g.instant) return undefined;
      clearTimeout(this.longPress);
      g.dragging = true;
      if (g.start && g.start() === false) { this.gesture = null; return undefined; }
      if (g.pan) this.canvas.style.cursor = 'grabbing';
    }
    const q = { x, y, px: g.last[0], py: g.last[1], dx: x - g.press.x, dy: y - g.press.y, e };
    g.last = [x, y];
    g.move?.(q);
    v.redraw();
    return undefined;
  }
  up(e) {
    this.touches.delete(e.pointerId);
    clearTimeout(this.longPress);
    if (this.pinch) { if (this.touches.size < 2) this.pinch = null; return; }
    const g = this.gesture;
    if (!g || e.button !== g.press.button) return;
    this.gesture = null;
    this.canvas.style.cursor = this.tool?.cursor || '';
    const [x, y] = this.local(e), q = { x, y, e };
    if (g.dragging) g.up?.(q); else { g.up && g.tool && g.up(q); g.click?.(q); }
    this.view.redraw();
  }
  cancel() {
    const g = this.gesture;
    clearTimeout(this.longPress);
    this.gesture = null;
    if (g?.dragging) g.cancel?.();
    this.view.moving = null;
    this.app.previewDoc = null;
    if (!this.tool) this.view.overlay = null;
    this.canvas.style.cursor = this.tool?.cursor || '';
    this.view.redraw();
    return !!g;
  }
  escape() {
    if (this.gesture) { this.cancel(); this.app.hint('Cancelled'); return true; }
    if (this.tool) { this.setTool(null); return true; }
    if (this.app.sel.size) { this.app.clearSelection(); return true; }
    return false;
  }
  startPinch() {
    const [a, b] = [...this.touches.values()];
    this.pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
  }
  movePinch() {
    const [a, b] = [...this.touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    this.view.pan(c[0] - this.pinch.c[0], c[1] - this.pinch.c[1]);
    this.view.zoomAt(d / this.pinch.d, ...c);
    this.pinch = { d, c };
  }
  hoverAt(x, y) {
    const h = this.view.hit(x, y);
    this.canvas.style.cursor = !h ? '' : h.kind === 'handle' ? (h.type === 'rotate' ? (h.off ? 'not-allowed' : 'grab') : 'crosshair') : 'pointer';
    this.app.emit('hover', h);
  }
  setTool(tool) {
    this.tool?.done?.();
    this.tool = tool;
    this.view.overlay = tool?.paint || null;
    this.canvas.style.cursor = tool?.cursor || '';
    this.app.hint(tool?.hint || '');
    this.app.emit('tool', tool?.name || null);
    this.view.redraw();
  }

  // ---- choosing a gesture ----
  gestureFor(hit, press) {
    const { app } = this, e = press.e, ctrl = e.ctrlKey || e.metaKey || (press.touch && app.touch.add);
    if (app.readOnly && hit?.kind === 'handle') hit = null;
    if (!hit) {
      if (press.touch && !app.touch.box) return { pan: true, move: (q) => this.view.pan(q.x - q.px, q.y - q.py), click: () => app.clearSelection() };
      return this.boxSelect(press, ctrl);
    }
    if (hit.kind === 'handle') return this.handleGesture(hit);
    const click = () => this.click(hit, press, ctrl);
    if (hit.kind === 'object') return { ...this.dragGroup(hit, e), click };
    return { ...this.dragGroup(hit.kind === 'joint' || hit.kind === 'end' ? { kind: 'piece', id: hit.id } : hit, e), click };
  }
  click(hit, press, ctrl) {
    const { app } = this, now = performance.now(), c = this.clicks, e = press.e;
    const again = now - c.t < 450 && Math.hypot(press.x - c.x, press.y - c.y) < 6;
    this.clicks = { t: now, x: press.x, y: press.y, n: again ? c.n + 1 : 1 };
    const n = this.clicks.n, item = { kind: hit.kind, id: hit.id, end: hit.end }, all = (ids) => ids.map((id) => ({ kind: 'piece', id }));
    if (hit.kind === 'piece' && app.doc.setup) {
      if (n === 2) return this.actions.openModule(hit.id);
      if (n >= 3) return undefined;
    } else if (hit.kind === 'piece') {
      if (n === 2) return app.select(all(D.logicalRun(app.doc, hit.id)), { add: ctrl });
      if (n >= 3) return app.select(all([...D.connected(app.doc, [hit.id])]), { add: ctrl });
      if (e.shiftKey && app.pieceIds.length) {
        const way = D.shortestRoute(app.doc, app.pieceIds.at(-1), hit.id);
        if (way) return app.select(all(way), { add: true });
        app.hint('These pieces are not connected');
      }
    }
    if (hit.kind === 'end' && n === 2) { app.select(item); return this.actions.quickAttach(e.clientX, e.clientY); }
    if (hit.kind === 'object' && n === 2) { app.select(item); return this.actions.editObject(hit.id); }
    return app.select(item, { toggle: ctrl, add: false });
  }
  contextMenu(x, y, e) {
    if (this.app.mode !== 'edit') return;
    if (this.tool) { if (this.tool.finish) this.tool.finish(); else this.setTool(null); return; }
    const hit = this.view.hit(x, y, { touch: e.pointerType === 'touch' });
    if (hit && hit.kind !== 'handle' && !this.app.isSelected(hit)) this.app.select({ kind: hit.kind, id: hit.id, end: hit.end });
    if (!hit) this.app.clearSelection();
    const pt = this.view.toPlan(x, y);
    showMenu(e.clientX, e.clientY, this.actions.contextItems(hit, pt), this.canvas);
  }

  boxSelect(press, ctrl) {
    const { app, view } = this, [x0, y0] = view.toPlan(press.x, press.y);
    let box = null;
    const done = () => { view.overlay = null; };
    return {
      click: () => { if (!ctrl) app.clearSelection(); },
      move: (q) => {
        const [x, y] = view.toPlan(q.x, q.y);
        box = { x1: Math.min(x0, x), y1: Math.min(y0, y), x2: Math.max(x0, x), y2: Math.max(y0, y) };
        view.overlay = (ctx, px) => {
          ctx.fillStyle = 'rgba(11,107,203,0.10)'; ctx.strokeStyle = COLORS.select; ctx.lineWidth = px;
          ctx.fillRect(box.x1, box.y1, box.x2 - box.x1, box.y2 - box.y1); ctx.strokeRect(box.x1, box.y1, box.x2 - box.x1, box.y2 - box.y1);
        };
      },
      up: () => { done(); app.select(this.actions.inBox(box), { add: ctrl }); },
      cancel: done,
    };
  }

  // ---- moving groups ----
  /** Open ends of a group and the open ends it may join. */
  ends(doc, ids) {
    const moving = [], fixed = [];
    for (const e of D.joinableEnds(doc)) {
      const p = D.pieceOf(doc, e.id);
      if (ids.has(e.id)) moving.push({ ...e, part: D.partOf(doc, p) }); else if (D.isVisible(doc, p)) fixed.push(e);
    }
    return { moving, fixed };
  }
  /** Movement for a rotation and shift, corrected by a snap when one is in reach. */
  snapped(state, rot, from, to, e) {
    const base = G.makeMove(rot, from, to), { app, view } = this;
    state.snap = null;
    if (app.doc.settings.autoConnect && !(e.ctrlKey || e.metaKey) && state.ends.fixed.length) {
      const now = state.ends.moving.map((m) => ({ ...G.movePose(base, m), id: m.id, end: m.end, part: m.part }));
      const s = findSnap(state.doc, now, state.ends.fixed, view.scale, { held: state.held, pointer: view.toPlan(...view.pointer) });
      state.held = s;
      if (s) {
        const m0 = state.ends.moving.find((m) => m.id === s.m.id && m.end === s.m.end);
        state.snap = s;
        return G.makeMove(rot + G.wrap180(s.f.h + 180 - s.m.h), [m0.x, m0.y], [s.f.x, s.f.y]);
      }
      state.refused = app.doc.setup ? this.refusal(state.doc, now, state.ends.fixed) : null;
    } else state.held = state.refused = null;
    return base;
  }
  /** In a set-up: the nearest module end that would be joined if the two fitted together. */
  refusal(doc, now, fixed) {
    let best = null;
    for (const m of now) for (const f of fixed) {
      if (m.end.includes(':') || f.end.includes(':')) continue;
      const d = G.dist(m.x, m.y, f.x, f.y), reach = captureDistance(m.part.gauge, this.view.scale);
      if (d > reach || (best && d >= best.d) || Math.abs(G.wrap180(m.h + 180 - f.h)) > 60) continue;
      const r = mate(m.part, m.end, D.partOf(doc, D.pieceOf(doc, f.id)), f.end);
      if (!r.ok) best = { d, x: f.x, y: f.y, reason: r.reason };
    }
    return best;
  }
  showSnap(state) {
    const s = state.snap, no = state.refused;
    if (!s && no) {
      this.view.overlay = (ctx, px) => { ctx.strokeStyle = COLORS.warn; ctx.lineWidth = 3 * px; ctx.beginPath(); ctx.arc(no.x, no.y, 11 * px, 0, 7); ctx.moveTo(no.x - 7 * px, no.y - 7 * px); ctx.lineTo(no.x + 7 * px, no.y + 7 * px); ctx.moveTo(no.x + 7 * px, no.y - 7 * px); ctx.lineTo(no.x - 7 * px, no.y + 7 * px); ctx.stroke(); };
      return;
    }
    this.view.overlay = s ? (ctx, px) => {
      ctx.strokeStyle = COLORS.target; ctx.lineWidth = 3 * px;
      ctx.beginPath(); ctx.arc(s.f.x, s.f.y, 11 * px, 0, 7); ctx.stroke();
      ctx.fillStyle = COLORS.target; ctx.beginPath(); ctx.arc(s.f.x, s.f.y, 4 * px, 0, 7); ctx.fill();
    } : null;
  }
  place(state, move, e) {
    let d = state.ids.size ? D.movePieces(state.doc, state.ids, move) : state.doc;
    if (state.snap) d = D.joinGroup(d, state.ids, state.snap.m, state.snap.f);
    else if (!(e.ctrlKey || e.metaKey)) d = D.autoConnect(d, state.ids);
    return state.objects?.size ? D.moveObjects(d, state.objects, move) : d;
  }
  dragGroup(hit, e) {
    const { app, view } = this, state = { ids: new Set(), objects: new Set() };
    let from, move, alone;
    return {
      start: () => {
        if (app.readOnly) { app.hint('This plan is open for viewing only'); return false; }
        if (hit.kind === 'piece' && isLane(hit.id)) { app.hint('The ends of the module stay in place. "Edit end" on the Modules tab changes them'); return false; }
        const chosen = app.isSelected(hit);
        alone = e.altKey;
        if (!chosen) app.select({ kind: hit.kind, id: hit.id });
        const pieces = app.pieceIds, ids = alone ? new Set(pieces) : D.connected(app.doc, pieces);
        state.objects = new Set(app.objectIds.filter((id) => !D.findObject(app.doc, id).obj.locked));
        if (!(e.ctrlKey || e.metaKey)) this.actions.addTableContents(state.objects, ids);
        const why = D.blockedBy(app.doc, ids) || this.actions.boardBlocks(state.objects);
        if (why) { app.hint(`This cannot be moved: ${why}`); return false; }
        state.ids = ids;
        state.doc = alone ? D.detach(app.doc, ids) : app.doc;
        state.ends = this.ends(state.doc, ids);
        from = view.toPlan(this.gesture.press.x, this.gesture.press.y);
        app.previewDoc = alone ? state.doc : null;
        this.canvas.style.cursor = 'move';
        return true;
      },
      move: (q) => {
        const to = view.toPlan(q.x, q.y);
        move = this.snapped(state, 0, from, to, q.e);
        view.moving = { ids: state.ids, objects: state.objects, move, list: view.moving?.list };
        this.showSnap(state);
        app.hint(state.snap ? 'Release to join' : state.refused ? `${state.refused.reason}.` : `Moved ${this.len(Math.hypot(to[0] - from[0], to[1] - from[1]))}. Ctrl: do not join`);
      },
      up: (q) => {
        const d = move && this.place(state, move, q.e);
        this.endGroup();
        if (d) app.commit(state.snap ? 'Move and join' : 'Move', d);
        app.hint(state.snap ? 'Joined' : '');
      },
      cancel: () => this.endGroup(),
    };
  }
  endGroup() {
    this.view.moving = null;
    this.view.overlay = this.tool?.paint || null;
    this.app.previewDoc = null;
    this.canvas.style.cursor = '';
  }

  // ---- palette ----
  /** Follow the pointer from a palette entry; a press without movement is a click. */
  paletteDrag(part, e, onclick) {
    const { app, view } = this, state = {};
    let ghost, mid, was, move = null;
    const [x, y] = this.local(e);
    this.begin({ x, y, button: e.button, type: e.pointerType, touch: e.pointerType === 'touch', e }, {
      palette: true, click: onclick,
      start: () => {
        if (app.readOnly || app.mode !== 'edit') { app.hint('Track cannot be added now'); return false; }
        was = app.doc;
        ghost = D.addPiece(this.actions.baseFor(part), part, { x: 0, y: 0, h: part.kind === 'module' ? 0 : 270 });
        const b = D.geomOf(ghost.doc, ghost.piece).box;
        mid = [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2];
        state.doc = ghost.doc;
        state.ids = new Set([ghost.piece.id]);
        state.ends = this.ends(ghost.doc, state.ids);
        app.previewDoc = ghost.doc;
        document.body.classList.add('dragging-part');
        return true;
      },
      move: (q) => {
        move = null;
        view.moving = { ids: state.ids, move: G.makeMove(0, [0, 0], [1e9, 1e9]) };
        view.overlay = null;
        if (this.inside(q.e)) {
          move = this.snapped(state, 0, mid, view.toPlan(q.x, q.y), q.e);
          view.moving = { ids: state.ids, move };
          this.showSnap(state);
        }
        app.hint(!move ? 'Release outside the plan to cancel' : state.snap ? 'Release to join' : state.refused ? `${state.refused.reason}.` : 'Release to place. Ctrl: do not join');
      },
      up: (q) => {
        const d = move && this.place(state, move, q.e);
        this.endGroup();
        document.body.classList.remove('dragging-part');
        if (d) { this.actions.added(`Add ${part.number}`, d, ghost.piece.id, state.snap?.m.end, state.snap?.f); if (!was.pieces.length) this.actions.adopted(was); }
        this.canvas.focus({ preventScroll: true });
        app.hint('');
      },
      cancel: () => { this.endGroup(); document.body.classList.remove('dragging-part'); },
    });
  }

  // ---- handles ----
  handleGesture(h) {
    if (h.type === 'rotate') return this.rotateGesture(h);
    if (h.type.startsWith('end') || h.type.startsWith('dir')) return this.flexGesture(h);
    return this.pointGesture(h);
  }
  pivot(box) {
    const { app } = this, s = [...app.ofKind('end'), ...app.ofKind('joint')];
    if (s.length === 1) { const e = D.endPose(app.doc, s[0].id, s[0].end); return [e.x, e.y]; }
    return [(box.x1 + box.x2) / 2, (box.y1 + box.y2) / 2];
  }
  rotateGesture(h) {
    const { app, view } = this, state = {}, c = this.pivot(h.box);
    let a0, move, angle = 0;
    return {
      start: () => {
        state.ids = D.connected(app.doc, app.pieceIds);
        const why = D.blockedBy(app.doc, state.ids) || this.actions.boardBlocks(app.objectIds);
        if (why) { app.hint(`This cannot be turned: ${why}`); return false; }
        state.objects = new Set(app.objectIds);
        state.doc = app.doc;
        state.ends = this.ends(app.doc, state.ids);
        a0 = G.headingOf(h.x - c[0], h.y - c[1]);
        return true;
      },
      move: (q) => {
        const [x, y] = view.toPlan(q.x, q.y);
        angle = G.wrap180(G.headingOf(x - c[0], y - c[1]) - a0);
        if (q.e.shiftKey) angle = Math.round(angle / 15) * 15;
        move = this.snapped(state, angle, c, c, q.e);
        view.moving = { ids: state.ids, objects: state.objects, move, list: view.moving?.list };
        this.showSnap(state);
        const snap = view.overlay, shown = G.wrap180(move.rot);
        view.overlay = (ctx, px) => { snap?.(ctx, px); caption(ctx, `${shown.toFixed(1)}°`, x, y, px, { dy: -22, size: 13, box: '#ffffff', colour: '#0b4f96' }); };
        app.hint('Shift: steps of 15°. Ctrl: do not join');
      },
      up: (q) => { const d = move && this.place(state, move, q.e); this.endGroup(); if (d) app.commit('Rotate', d); app.hint(''); },
      cancel: () => this.endGroup(),
    };
  }
  flexGesture(h) {
    const { app, view } = this, doc = app.doc, piece = D.pieceOf(doc, h.id), k = handlesOf(piece, D.geomOf(doc, piece)), L = D.links(doc);
    const tail = h.type.endsWith('B'), end = tail ? 'B' : 'A', tied = L.has(D.endKey(h.id, end)), part = D.partOf(doc, piece);
    // An end held by its neighbour cannot move on its own; dragging it moves the group.
    if (h.type.startsWith('end') && tied) return this.dragGroup({ kind: 'piece', id: h.id }, { altKey: false });
    const reach = captureDistance(part.gauge, view.scale);
    const open = D.openEnds(doc).filter((q) => q.id !== h.id && D.compatible(doc, h.id, q.id) && D.isVisible(doc, D.pieceOf(doc, q.id)));
    let next = null, target = null;
    return {
      start: () => { const why = app.readOnly ? 'the plan is open for viewing only' : D.blockedBy(doc, [h.id]); if (why) app.hint(`This track cannot be changed: ${why}`); return !why; },
      move: (q) => {
        const [x, y] = view.toPlan(q.x, q.y), ctrl = q.e.ctrlKey || q.e.metaKey, shift = q.e.shiftKey;
        let { a, b, k1, k2 } = k;
        target = null;
        if (h.type.startsWith('dir')) {
          const base = tail ? b : a, d = Math.max(1, Math.hypot(x - base.x, y - base.y));
          if (tied || shift) {
            const [f] = G.toLocal({ ...base, h: tail ? base.h + 180 : base.h }, x, y);
            if (tail) k2 = Math.max(1, f); else k1 = Math.max(1, f);
          } else if (tail) { b = { ...b, h: G.headingOf(b.x - x, b.y - y) }; k2 = d; } else { a = { ...a, h: G.headingOf(x - a.x, y - a.y) }; k1 = d; }
        } else {
          if (!ctrl && doc.settings.autoConnect) for (const o of open) { const d = G.dist(o.x, o.y, x, y); if (d < reach && (!target || d < target.d)) target = { ...o, d }; }
          const fixed = tail ? a : { x: b.x, y: b.y, h: b.h + 180 };
          let p;
          if (target) {
            p = { x: target.x, y: target.y, h: target.h + 180 };
            const [best] = joinEnds(fixed, { x: target.x, y: target.y, h: target.h }, { shape: 'smooth' });
            if (best?.segs[0].t === 'bez') { const c = best.segs[0].p; k1 = c[0][0]; k2 = G.dist(...c[1], ...c[2]); if (!tail) [k1, k2] = [k2, k1]; } else k1 = k2 = G.dist(fixed.x, fixed.y, p.x, p.y) / 3;
          } else if (shift) {
            const was = tail ? b.h : a.h + 180;
            p = { x, y, h: was };
            k1 = k2 = arcHandle(G.dist(fixed.x, fixed.y, x, y), Math.min(200, Math.abs(G.wrap180(was - fixed.h))));
          } else { const r = arcHeading(fixed, x, y); p = { x, y, h: r.h }; k1 = k2 = Math.max(1, r.k); }
          if (tail) b = { ...p, h: G.norm360(p.h) }; else a = { ...p, h: G.norm360(p.h + 180) };
        }
        const shape = flexBetween(a, b, k1, k2);
        next = D.setShape(doc, h.id, shape, a);
        app.previewDoc = next;
        const len = chainLength(shape.segs), r = chainMinRadius(shape.segs), max = D.maxLength(doc.settings, part);
        view.overlay = target ? (ctx, px) => { ctx.strokeStyle = COLORS.target; ctx.lineWidth = 3 * px; ctx.beginPath(); ctx.arc(target.x, target.y, 11 * px, 0, 7); ctx.stroke(); } : null;
        app.hint(`Length ${this.len(len)}, ${len > max ? `${this.len(len - max)} too long` : `${this.len(max - len)} left`}, smallest radius ${r > 1e5 ? 'straight' : this.len(r)}. Shift: keep direction`);
        app.emit('preview');
      },
      up: (q) => {
        let d = next;
        this.endGroup();
        if (d) {
          if (target) d = D.connect(d, [h.id, end], [target.id, target.end]);
          if (!(q.e.ctrlKey || q.e.metaKey)) d = D.autoConnect(d, [h.id]);
          app.commit(target ? 'Shape and join flex' : 'Shape flex', d);
        }
        app.hint(target ? 'Joined' : '');
      },
      cancel: () => this.endGroup(),
    };
  }
  /** Corners of surfaces, ends of dimensions, size of pictures. */
  pointGesture(h) {
    const { app, view } = this, f = D.findObject(app.doc, h.id);
    let next = null;
    return {
      move: (q) => {
        let p = view.toPlan(q.x, q.y);
        const o = f.obj;
        if (h.type === 'corner') {
          const n = o.points.length, prev = o.points[(h.i + n - 1) % n];
          p = this.guide(p, q.e, [prev[0], prev[1]], h.id);
          next = D.updateObject(app.doc, h.id, { points: o.points.map((c, i) => (i === h.i ? [...p, ...c.slice(2)] : c)) });
        } else if (h.type === 'mark') next = D.updateObject(app.doc, h.id, { marks: o.marks.map((c, i) => (i === h.i ? [...p, c[2]] : c)) });
        else if (h.type === 'size') {
          const [fw, l] = G.toLocal({ x: o.at[0], y: o.at[1], h: o.angle || 0 }, ...p), k = Math.max(0.02, Math.max(-l / o.width, -fw / o.height));
          next = D.updateObject(app.doc, h.id, { width: o.width * k, height: o.height * k });
        } else next = D.updateObject(app.doc, h.id, { [h.type === 'dimA' ? 'a' : 'b']: this.stick(p, q.e) });
        app.preview(next);
      },
      up: () => { const d = next; this.endGroup(); if (d) app.commit('Change shape', d); },
      cancel: () => this.endGroup(),
    };
  }
  /** Ctrl: snap to existing corners. Shift: keep to multiples of 45 degrees from `from`. */
  guide(p, e, from, except) {
    if (e.ctrlKey || e.metaKey) return this.nearCorner(p, except) || p;
    if (e.shiftKey && from) {
      const a = Math.round(G.headingOf(p[0] - from[0], p[1] - from[1]) / 45) * 45, u = G.forward(a), d = (p[0] - from[0]) * u[0] + (p[1] - from[1]) * u[1];
      return [from[0] + u[0] * d, from[1] + u[1] * d];
    }
    return p;
  }
  nearCorner(p, except) {
    const r = 12 / this.view.scale, doc = this.app.doc, [w, h] = doc.settings.workArea;
    let best = null;
    const test = (x, y) => { const d = G.dist(x, y, ...p); if (d < r && (!best || d < best.d)) best = { d, p: [x, y] }; };
    for (const c of ['shapes', 'tableTops']) for (const o of doc[c]) if (o.id !== except) for (const q of o.points) test(q[0], q[1]);
    for (const [x, y] of [[0, 0], [w, 0], [w, h], [0, h]]) test(x, y);
    return best?.p || null;
  }
  /** Snap to track ends and corners unless Ctrl is held. */
  stick(p, e) {
    if (e?.ctrlKey || e?.metaKey) return p;
    const r = 12 / this.view.scale;
    let best = null;
    for (const q of this.app.doc.pieces) {
      const g = D.geomOf(this.app.doc, q);
      if (p[0] < g.box.x1 - r || p[0] > g.box.x2 + r || p[1] < g.box.y1 - r || p[1] > g.box.y2 + r) continue;
      for (const c of Object.values(g.ends)) { const d = G.dist(c.x, c.y, ...p); if (d < r && (!best || d < best.d)) best = { d, p: [c.x, c.y] }; }
    }
    return best?.p || this.nearCorner(p) || p;
  }
}

/** Track piece and distance under a plan position, for tools that click on track. */
export function trackAt(view, px, py) {
  const h = view.hit(px, py, { tracksOnly: true });
  if (!h) return null;
  const doc = view.app.flat, g = D.geomOf(doc, D.pieceOf(doc, h.id)), r = g.routes.find((q) => q.id === h.route);
  return { ...h, ...nearestOnChain(r.segs, ...view.toPlan(px, py)) };
}
