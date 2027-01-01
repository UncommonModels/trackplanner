// What commands do. Each action works on the current selection and commits one undo step.
import * as D from '../core/doc.js';
import * as G from '../core/geom.js';
import * as H from '../core/heights.js';
import * as F from '../core/flex.js';
import { boxOf, circle, rectangle, template, nearestEdge, outlinePoints } from '../core/shapes.js';
import { GROUNDS, curveThrough, groundAt, nameOf, shapeOf, tableAt } from '../core/terrain.js';
import { poseOnChain, chainLength, reverseChain } from '../core/path.js';
import { parseClip } from '../core/file.js';
import { fullName } from '../core/parts.js';
import { warningsOf } from '../core/checks.js';
import { COLOURS, MAX_ID, areasOf, assignRoutes, blockWith, blocksFromGaps, freeIds } from '../core/blocks.js';
import { isImperial, formatExact, formatArea } from '../core/units.js';
import { h, dialog, field, lengthBox, numberBox, selectBox, checkBox, confirmBox, alertBox, showMenu, pickFile } from './dom.js';
import { trackAt } from './tools.js';
import { COLORS, caption } from './draw.js';
import { attachments, refusal, setupIssues } from '../modules/setup.js';

const CLIP = 'track-planner-clip';
const piecesOf = (ids) => ids.map((id) => ({ kind: 'piece', id }));

const boxSide = (p) => Math.min(...[0, 1].map((c) => Math.max(...p.map((q) => q[c])) - Math.min(...p.map((q) => q[c]))));

export class Actions {
  constructor(app, view) { this.app = app; this.view = view; }
  get doc() { return this.app.doc; }
  len(v) { return this.app.len(v); }

  // ---- adding track ----
  note(part) { const r = this.app.recent; this.app.recent = [part, ...r.filter((p) => p.id !== part.id)].slice(0, 8); }
  /** Record a finished placement so that Space, T and M can continue from it. */
  added(label, doc, id, end, target, base) {
    const { app } = this, part = D.partOf(doc, D.pieceOf(doc, id));
    const before = base || app.doc;
    if (!app.commit(label, doc, { select: piecesOf([id]) })) return;
    this.note(part);
    app.lastPiece = id;
    app.lastAdd = { part, id, end: end || null, target: target ? { id: target.id, end: target.end } : null, base: before, doc: app.doc, label };
    if (target) this.selectExit(id, end);
    app.suggestTolerance(app.libraryOf(part));
  }
  selectExit(id, end) {
    const { app } = this, part = D.partOf(app.doc, D.pieceOf(app.doc, id)), piece = D.pieceOf(app.doc, id), open = D.usableEnds(app.doc, piece).filter((e) => !e.includes(':') && D.isOpen(app.doc, piece, e));
    const e = open.includes(D.mainExit(part, end)) ? D.mainExit(part, end) : open[0];
    app.select([{ kind: 'piece', id }, ...(e ? [{ kind: 'end', id, end: e }] : [])]);
    if (e) { const p = D.endPose(app.doc, id, e); this.view.ensureVisible(p.x, p.y); }
  }
  /** The plan to add a first piece to: an empty one takes over the scale of the library. */
  baseFor(part) { const lib = this.app.libraryOf(part); return D.adoptLibrary(this.doc, lib && part.input ? { ...lib, scale: part.scale } : lib, isImperial(this.app.unit)); }
  /** After the first piece: tell what was taken over, and show the new work area. */
  adopted(was) {
    const { app } = this, a = was.settings, b = this.doc.settings, out = [];
    if (a.scale !== b.scale) out.push(`scale ${D.scaleName(b.scale)}`);
    if (a.fitTolerance.distance !== b.fitTolerance.distance) out.push(`joining gaps up to ${this.len(b.fitTolerance.distance)}`);
    if (a.workArea !== b.workArea) { out.push(`a work area of ${app.size(...b.workArea)}`); this.view.fitPlan(); }
    if (out.length) app.say(`The plan now uses ${new Intl.ListFormat('en-GB').format(out)}, to suit this track.`);
  }
  /**
   * Where the first piece goes: low on the table and heading right, so that left-hand curves,
   * the way they come out of the palette, stay on it. A full circle then sits in the middle.
   */
  firstPose(doc, part) {
    if (part.kind === 'module') { const [w, h] = doc.settings.workArea; return { x: w / 2 - part.size[0] / 2, y: h - part.size[1] / 2 - 100, h: 270 }; }
    const lib = this.app.libraryOf(part), radii = (lib?.parts || []).map((p) => p.radius).filter((r) => r > 0 && lib.scale in D.SCALES).sort((a, b) => a - b);
    const [w, h] = doc.settings.workArea, r = part.kind === 'curve' && part.radius ? part.radius : radii[radii.length >> 1] || doc.settings.minRadii[2], edge = Math.min(3 * part.gauge + 20, h / 4);
    return { x: w / 2, y: Math.min(h - edge, h / 2 + r), h: 270 };
  }
  addFirst(part) {
    const { app, view } = this, was = app.doc, base = this.baseFor(part), at = this.firstPose(base, part), r = D.addPiece(base, part, D.poseAtEnd(part, Object.keys(part.ends)[0], at));
    this.added(`Add ${part.number}`, r.doc, r.piece.id);
    this.adopted(was);
    const [w, h] = app.doc.settings.workArea, v = view.visible;
    if (v.x1 > 0 || v.y1 > 0 || v.x2 < w || v.y2 < h) view.fitPlan();
  }
  /** Place a part free at the centre of the view. */
  addLoose(part) {
    const { app } = this;
    if (app.mode !== 'edit') return;
    if (!app.doc.pieces.length) { this.addFirst(part); return; }
    let [x, y] = this.view.centre;
    const taken = (a, b) => app.doc.pieces.some((p) => { const q = D.geomOf(app.doc, p).box; return Math.hypot((q.x1 + q.x2) / 2 - a, (q.y1 + q.y2) / 2 - b) < 2; });
    const probe = D.addPiece(app.doc, part, { x: 0, y: 0, h: part.kind === 'module' ? 0 : 270 }), b = D.geomOf(probe.doc, probe.piece).box;
    while (taken(x, y)) { x += Math.max(12, part.length * 0.05); y += Math.max(20, part.gauge * 1.6); }
    const d = D.movePieces(probe.doc, [probe.piece.id], G.makeMove(0, [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2], [x, y]));
    this.added(`Add ${part.number}`, d, probe.piece.id);
  }
  /** Attach a part to the target end, or place it free when there is none. */
  addAttached(part) {
    const { app } = this, t = app.targetEnd();
    if (!t || app.mode !== 'edit') return this.addLoose(part);
    const other = D.partOf(app.doc, D.pieceOf(app.doc, t.id));
    if (part.kind === 'module') return this.addModule(part, t);
    if (!D.partsFit(app.doc.settings, part, other)) {
      app.say(part.gauge === other.gauge && part.rails !== other.rails ? `${part.number} has ${part.rails || 2} rails and cannot join ${other.system}, which has ${other.rails || 2}.` : part.gauge !== other.gauge ? `${part.number} has a gauge of ${formatExact(part.gauge, app.unit)} and cannot join track of ${formatExact(other.gauge, app.unit)}.` : `${part.system} and ${other.system} are different systems. Turn on Allow mixed track in Settings.`, 'warn');
      return this.addLoose(part);
    }
    // Curves are entered at their first end; a turnout at its toe.
    const end = Object.keys(part.ends)[0], r = D.attachPart(app.doc, part, end, t);
    return this.added(`Add ${part.number}`, r.doc, r.piece.id, end, t);
  }
  /** A module goes on by the first of its ends that fits; R tries the others. */
  addModule(part, t) {
    const { app } = this, ways = attachments(app.doc, part, t);
    if (!ways.length) { app.say(`${refusal(app.doc, part, t)}.`, 'warn'); return this.addLoose(part); }
    const w = ways[0], r = D.attachPart(app.doc, part, w.end, w.target);
    this.added(`Add ${part.number}`, r.doc, r.piece.id, w.end, w.target);
    if (app.lastAdd) app.lastAdd.goal = t;
    return this.tellWay(ways, w);
  }
  tellWay(ways, w) { if (ways.length > 1) this.app.hint(`End ${w.end.replace(/:.*/, '')}. R: next of ${ways.length} ways`); }
  /** R right after adding a module: the next way in which it fits there. */
  nextWay() {
    this.redoLast((l) => {
      const ways = attachments(l.base, l.part, l.goal || l.target), i = ways.findIndex((w) => w.end === l.end && w.target.id === l.target.id && w.target.end === l.target.end);
      if (ways.length < 2) { this.app.hint('This module fits here in one way only'); return null; }
      const w = ways[(i + 1) % ways.length];
      setTimeout(() => this.tellWay(ways, w));
      return w;
    });
  }
  openModule(id) { return this.modules.open(id); }
  get canTurnModule() { const { lastAdd: l, doc } = this.app; return !!doc.setup && !!l?.target && l.doc === doc; }
  /** Why these objects may not move: the board of a module belongs to its ends. */
  boardBlocks(ids) { const b = this.doc.module?.board; return b && [...ids].includes(b) ? 'the board belongs to the module ends. Its corners can be dragged' : null; }
  repeat() { const p = this.app.recent[0]; if (p) this.addAttached(p); else this.app.hint('Add a piece first'); }
  redoLast(change) {
    const { app } = this, l = app.lastAdd;
    if (!l || l.doc !== app.doc || !l.target) { app.hint('Attach a piece first'); return; }
    const next = change(l);
    if (!next) return;
    const r = D.attachPart(l.base, l.part, next.end, next.target);
    app.commit(l.label, r.doc, { amend: true, select: piecesOf([r.piece.id]) });
    app.lastPiece = r.piece.id;
    app.lastAdd = { ...l, id: r.piece.id, end: next.end, target: next.target, ...(next.goal ? { goal: next.goal } : {}), doc: app.doc };
    this.selectExit(r.piece.id, next.end);
  }
  /** T: attach the last piece by its next end. */
  turnLast() {
    this.redoLast((l) => {
      const ends = Object.keys(l.part.ends).filter((e) => !l.part.dead?.includes(e));
      if (ends.length < 2) { this.app.hint('This piece has only one end'); return null; }
      return { end: ends[(ends.indexOf(l.end) + 1) % ends.length], target: l.target };
    });
  }
  /** M: move the last piece to the next open end of its neighbour. */
  shiftLast() {
    this.redoLast((l) => {
      const p = D.pieceOf(l.base, l.target.id), ends = D.usableEnds(l.base, p).filter((e) => !e.includes(':') && D.isOpen(l.base, p, e));
      if (ends.length < 2) { this.app.hint('The neighbour has no other open end'); return null; }
      if (l.part.kind === 'module') {
        const now = ends.indexOf(l.target.end.replace(/:.*/, ''));
        for (let i = 1; i <= ends.length; i++) { const goal = { id: p.id, end: ends[(now + i) % ends.length] }, w = attachments(l.base, l.part, goal)[0]; if (w) return { ...w, goal }; }
        return null;
      }
      return { end: l.end, target: { id: l.target.id, end: ends[(ends.indexOf(l.target.end) + 1) % ends.length] } };
    });
  }
  quickAttach(x, y) {
    const { app } = this;
    if (!app.recent.length) { app.hint('Nothing used yet'); return; }
    showMenu(x, y, app.recent.map((p) => ({ label: fullName(p), run: () => this.addAttached(p) })), this.view.canvas);
  }
  nextOpenEnd(step) {
    const { app } = this, list = D.openEnds(app.doc).filter((e) => D.isVisible(app.doc, D.pieceOf(app.doc, e.id)));
    if (!list.length) { app.hint('There are no open ends'); return; }
    const s = app.ofKind('end').at(-1), i = s ? list.findIndex((e) => e.id === s.id && e.end === s.end) : step > 0 ? -1 : 0;
    const e = list[(i + step + list.length) % list.length];
    app.select({ kind: 'end', id: e.id, end: e.end });
    this.view.ensureVisible(e.x, e.y);
  }

  // ---- moving ----
  group() { return D.connected(this.doc, this.app.pieceIds); }
  /** Move everything selected, with what is connected to it. Returns false when it may not move. */
  apply(label, move) {
    const { app } = this, ids = this.group(), why = D.blockedBy(app.doc, ids) || this.boardBlocks(app.objectIds);
    if (why) { app.hint(`This cannot be moved: ${why}`); return false; }
    const objects = new Set(app.objectIds);
    this.addTableContents(objects, ids);
    let d = ids.size ? D.autoConnect(D.movePieces(app.doc, ids, move), ids) : app.doc;
    if (objects.size) d = D.moveObjects(d, objects, move);
    return app.commit(label, d);
  }
  /** A table top carries everything whose centre lies on it. */
  addTableContents(objects, ids) {
    const doc = this.doc;
    for (const id of [...objects]) {
      const f = D.findObject(doc, id);
      if (f?.coll !== 'tableTops') continue;
      const on = (b) => { const x = (b.x1 + b.x2) / 2, y = (b.y1 + b.y2) / 2; return doc.tableTops.filter((t) => G.pointInPolygon(t.points, x, y)).at(-1)?.id === id; };
      const found = doc.pieces.filter((p) => on(D.geomOf(doc, p).box)).map((p) => p.id);
      for (const p of D.connected(doc, found)) ids.add(p);
      for (const c of ['shapes', 'texts', 'dimensions']) for (const o of doc[c]) if (on(boxOf(c, o))) objects.add(o.id);
    }
  }
  nudge(dx, dy, big) {
    const imperial = isImperial(this.app.unit), s = imperial ? (big ? 12.7 : 25.4 / 16) : big ? 10 : 1;
    this.apply('Nudge', G.makeMove(0, [0, 0], [dx * s, dy * s]));
  }
  rotate(angle) {
    const b = this.view.selectionBox();
    if (G.boxOk(b)) { const c = this.pivot(b); this.apply('Rotate', G.makeMove(angle, c)); }
  }
  pivot(b) {
    const s = [...this.app.ofKind('end'), ...this.app.ofKind('joint')];
    if (s.length === 1) { const e = D.endPose(this.doc, s[0].id, s[0].end); return [e.x, e.y]; }
    return [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2];
  }
  async rotateBy() {
    const { app, view } = this, ids = this.group(), why = D.blockedBy(app.doc, ids), c = this.pivot(view.selectionBox());
    if (why) { app.hint(`This track cannot be turned: ${why}`); return; }
    const show = (a) => { view.moving = { ids, objects: new Set(app.objectIds), move: G.makeMove(a, c) }; view.redraw(); };
    const box = numberBox(0, show, { live: true, min: -360, max: 360, label: 'Angle in degrees' });
    const reset = h('button', { type: 'button', class: 'btn-tp', onclick: () => { box.set(0); show(0); } }, 'Reset');
    const ok = await dialog({ title: 'Rotate', cls: 'side', body: [field('Angle (°)', box, 'Positive turns counterclockwise'), reset], buttons: [{ label: 'Cancel', value: false }, { label: 'Rotate', value: true, primary: true }] });
    view.moving = null;
    view.redraw();
    if (ok && box.current) this.apply('Rotate', G.makeMove(box.current, c));
  }
  flip() {
    const { app } = this, ids = this.group(), why = D.blockedBy(app.doc, ids), b = D.unionBox(app.doc, ids);
    if (why) { app.hint(`This track cannot be flipped: ${why}`); return; }
    for (const { coll, obj } of app.objects) G.joinBox(b, boxOf(coll, obj));
    const cx = (b.x1 + b.x2) / 2, r = D.flipPieces(app.doc, ids, cx, (id) => app.findPart(id));
    if (r.problems) { alertBox('Nothing was flipped', [`No mirror image for: ${r.problems.join(', ')}.`]); return; }
    let d = r.doc;
    for (const { coll, obj } of app.objects) {
      const mx = ([x, y, ...rest]) => [2 * cx - x, y, ...rest];
      if (obj.points) d = D.updateObject(d, obj.id, { points: obj.points.map(mx) });
      else if (coll === 'dimensions') d = D.updateObject(d, obj.id, { a: mx(obj.a), b: mx(obj.b) });
    }
    app.commit('Flip', d);
  }
  /** Set the pose of one end; the connected group follows. */
  setPose(id, end, pose) {
    const { app } = this, ids = D.connected(app.doc, [id]), why = D.blockedBy(app.doc, ids), e = D.endPose(app.doc, id, end);
    if (why) { app.hint(`This track cannot be moved: ${why}`); app.emit('selection'); return; }
    app.commit('Set position', D.autoConnect(D.movePieces(app.doc, ids, G.makeMove(G.wrap180(pose.h - e.h), [e.x, e.y], [pose.x, pose.y])), ids));
  }

  // ---- editing track ----
  remove() {
    const { app } = this, doc = app.doc, joints = app.ofKind('joint');
    if (joints.length && !app.pieceIds.length && !app.objectIds.length) return this.disconnect();
    const ids = [...app.pieceIds, ...app.objectIds], why = D.blockedBy(doc, app.pieceIds);
    if (!ids.length) return undefined;
    if (this.boardBlocks(app.objectIds)) { app.hint('The board of a module cannot be deleted'); return undefined; }
    if (why) { app.hint(`This track cannot be deleted: ${why}`); return undefined; }
    const s = new Set(app.pieceIds), edge = doc.joints.filter((j) => s.has(j.a[0]) !== s.has(j.b[0])).map((j) => (s.has(j.a[0]) ? j.b : j.a));
    return app.commit('Delete', D.deleteItems(doc, ids), { select: edge.length === 1 ? { kind: 'end', id: edge[0][0], end: edge[0][1] } : [] });
  }
  disconnect() {
    const { app } = this, L = D.links(app.doc);
    let d = app.doc;
    for (const s of app.ofKind('joint')) d = D.disconnectJoint(d, L.get(D.endKey(s.id, s.end)).joint);
    if (app.pieceIds.length) d = D.disconnectPieces(d, app.pieceIds);
    app.commit('Disconnect', d);
  }
  /** Connect two nearby ends by moving one side. */
  async connectEnds() {
    const { app } = this, [a, b] = app.ofKind('end'), doc = app.doc;
    const pa = D.endPose(doc, a.id, a.end), pb = D.endPose(doc, b.id, b.end), tol = doc.settings.fitTolerance;
    if (!D.compatible(doc, a.id, b.id)) { app.say('These two do not join.', 'warn'); return; }
    if (G.dist(pa.x, pa.y, pb.x, pb.y) > 10 * tol.distance || Math.abs(G.wrap180(pa.h + 180 - pb.h)) > 10 * tol.angle) { app.say(`The ends are more than ${this.len(10 * tol.distance)} or ${10 * tol.angle}° apart. Use Join ends instead.`, 'warn'); return; }
    const ga = D.connected(doc, [a.id]), gb = D.connected(doc, [b.id]);
    if (ga.has(b.id)) { app.commit('Connect', D.connect(doc, [a.id, a.end], [b.id, b.end])); return; }
    const free = (ids) => !D.blockedBy(doc, ids), nameOf = (e) => { const p = D.pieceOf(doc, e.id); return `${p.label || D.partOf(doc, p).number} (${D.connected(doc, [e.id]).size} pieces)`; };
    const which = selectBox([['a', nameOf(a)], ['b', nameOf(b)]], free(ga) ? 'a' : 'b');
    if (!await dialog({ title: 'Connect ends', body: field('Side to move', which), buttons: [{ label: 'Cancel', value: false }, { label: 'Connect', value: true, primary: true }] })) return;
    const [m, f, ids] = which.value === 'a' ? [a, b, ga] : [b, a, gb], why = D.blockedBy(doc, ids);
    if (why) { app.say(`That side cannot move: ${why}.`, 'warn'); return; }
    app.commit('Connect', D.joinGroup(doc, ids, m, f));
  }
  /** Join two ends that miss by no more than the uncertainty of a part between them. The gap stays visible. */
  acceptGap(n) {
    const L = D.links(this.doc);
    if ([n.a, n.b].some(([id, end]) => !D.pieceOf(this.doc, id) || L.has(D.endKey(id, end)))) return;
    this.app.commit('Join', D.connect(this.doc, n.a, n.b), { select: { kind: 'joint', id: n.a[0], end: n.a[1] } });
  }
  /** Remove a misfit by closing the joint exactly. */
  reconnect() {
    const { app } = this, s = app.ofKind('joint')[0], doc = app.doc, joint = D.links(doc).get(D.endKey(s.id, s.end)).joint, open = D.disconnectJoint(doc, joint);
    const ga = D.connected(open, [joint.a[0]]);
    if (ga.has(joint.b[0])) { app.say('Both sides are held by other joints.', 'warn'); return; }
    const gb = D.connected(open, [joint.b[0]]), useA = ga.size <= gb.size ? !D.blockedBy(doc, ga) : !!D.blockedBy(doc, gb);
    const [m, f, ids] = useA ? [joint.a, joint.b, ga] : [joint.b, joint.a, gb], why = D.blockedBy(doc, ids);
    if (why) { app.say(`This joint cannot be closed: ${why}.`, 'warn'); return; }
    app.commit('Reconnect', D.joinGroup(open, ids, { id: m[0], end: m[1] }, { id: f[0], end: f[1] }));
  }
  update(label, change) { this.app.commit(label, D.updatePieces(this.doc, this.app.pieceIds, change)); }
  toggleGlue() { const on = !this.app.pieces.every((p) => p.glued); this.update(on ? 'Glue' : 'Unglue', { glued: on }); }
  setStyle(style) { this.update('Track style', { style }); }
  isolate() {
    const { app } = this, L = D.links(app.doc), js = new Set(app.ofKind('joint').map((s) => L.get(D.endKey(s.id, s.end)).joint)), on = ![...js].every((j) => j.isolated);
    app.commit(on ? 'Isolate joint' : 'Remove isolation', { ...app.doc, joints: app.doc.joints.map((j) => (js.has(j) ? { ...j, isolated: on } : j)) });
  }
  cutAt(id, s) {
    const r = D.cutPiece(this.doc, id, s, this.app.unit);
    if (r.error) this.app.say(`${r.error}.`, 'warn'); else this.app.commit('Cut', r.doc, { select: piecesOf(r.ids) });
  }
  async cutDialog() {
    const { app } = this, p = app.pieces[0], len = D.geomOf(app.doc, p).len, box = lengthBox(len / 2, app.unit, null, { min: D.MIN_CUT, max: len - D.MIN_CUT, label: 'Length of the first part' });
    if (await dialog({ title: 'Cut track', body: [h('p', null, `This piece is ${this.len(len)} long.`), field('Length of the first part', box, 'From end A')], buttons: [{ label: 'Cancel', value: false }, { label: 'Cut', primary: true, run: () => box.current !== null }] })) this.cutAt(p.id, box.current);
  }
  merge() {
    const r = D.mergePieces(this.doc, ...this.app.pieceIds, this.app.unit);
    if (r.error) this.app.say(`${r.error}.`, 'warn'); else this.app.commit('Join pieces', r.doc, { select: piecesOf([r.id]) });
  }
  divide() {
    const r = D.divideFlex(this.doc, this.app.pieceIds[0]);
    if (r.error) this.app.say(`${r.error}.`, 'warn'); else this.app.commit('Divide into stock lengths', r.doc, { select: piecesOf(r.ids) });
  }
  selectRun() { this.app.select(piecesOf([...new Set(this.app.pieceIds.flatMap((id) => D.logicalRun(this.doc, id)))])); }
  selectConnected() { this.app.select(piecesOf([...this.group()])); }
  selectAll() {
    const doc = this.doc, S = this.app.show, out = piecesOf(doc.pieces.filter((p) => D.isEditable(doc, p)).map((p) => p.id));
    for (const c of D.COLLECTIONS) if (c === 'tableTops' ? S.tables : S.objects) for (const o of doc[c]) if (D.isEditable(doc, o) && !o.locked) out.push({ kind: 'object', id: o.id });
    this.app.select(out);
  }
  /** Everything wholly inside a box. */
  inBox(b) {
    const doc = this.doc, S = this.app.show, inside = (q) => q.x1 >= b.x1 && q.x2 <= b.x2 && q.y1 >= b.y1 && q.y2 <= b.y2;
    const out = piecesOf(doc.pieces.filter((p) => D.isEditable(doc, p) && inside(D.geomOf(doc, p).box)).map((p) => p.id));
    for (const c of D.COLLECTIONS) if (c === 'tableTops' ? S.tables : S.objects) for (const o of doc[c]) if (D.isEditable(doc, o) && !o.locked && inside(boxOf(c, o))) out.push({ kind: 'object', id: o.id });
    return out;
  }

  // ---- flex shapes ----
  /** Replace the shape of the selected flex, or attach a new flex at the selected end. */
  applyShape(label, shape, extra = {}) {
    const { app } = this, p = app.pieces[0];
    if (p && !app.ofKind('end').length) {
      const L = D.links(app.doc);
      // The first end stays; anything joined to the far end would no longer fit.
      let d = app.doc;
      const far = L.get(D.endKey(p.id, 'B'));
      if (far) d = D.disconnectJoint(d, far.joint);
      d = { ...d, pieces: d.pieces.map((q) => { if (q.id !== p.id) return q; const { helix, ...rest } = q; return { ...rest, shape, ...extra }; }) };
      app.commit(label, D.autoConnect(d, [p.id]));
      return p.id;
    }
    const t = app.targetEnd(), part = this.flexFor(t);
    if (!part) { app.say('Add flex track for this gauge first, for example Generic flex track.', 'warn'); return null; }
    const base = D.partsFit(app.doc.settings, part, D.partOf(app.doc, D.pieceOf(app.doc, t.id))) ? app.doc : { ...app.doc, settings: { ...app.doc.settings, mixedTrack: true } };
    const r = D.attachPart(base, part, 'A', t, { shape, ...extra });
    this.added(label, r.doc, r.piece.id, 'A', t);
    app.lastAdd = null;
    return r.piece.id;
  }
  /** Flex part that suits an open end: same system first, then generic. */
  flexParts(end) {
    const { app } = this, other = D.partOf(app.doc, D.pieceOf(app.doc, end.id)), all = [...app.libs.values()].flatMap((l) => l.parts).filter((p) => p.kind === 'flex' && p.gauge === other.gauge && p.rails === other.rails);
    const main = app.doc.settings.scale;
    return all.sort((a, b) => (b.family === other.family) - (a.family === other.family) || (b.number === `flex-${main}`) - (a.number === `flex-${main}`));
  }
  flexFor(end) { return end && this.flexParts(end)[0]; }
  shapeTarget() { return this.app.ofKind('end')[0] ? this.app.targetEnd() : null; }
  partForShape() { const t = this.shapeTarget(); return t ? this.flexFor(t) : D.partOf(this.doc, this.app.pieces[0]); }

  async flexStraight() {
    const { app } = this, p = app.pieces[0], now = p && !this.shapeTarget() ? D.geomOf(app.doc, p).len : 300, box = lengthBox(now, app.unit, null, { min: 5, max: 1e5, label: 'Length' });
    if (await dialog({ title: 'Straight flex', body: field('Length', box), buttons: [{ label: 'Cancel', value: false }, { label: 'Apply', primary: true, run: () => box.current !== null }] })) this.applyShape('Straight flex', { segs: [{ t: 'line', len: box.current }] });
  }
  async flexCurve() {
    const { app } = this, part = this.partForShape(), r = lengthBox(app.doc.settings.minRadii[1] * (part ? part.gauge / D.SCALES[app.doc.settings.scale][1] : 1), app.unit, () => tell(), { min: 1, max: 1e6, live: true, label: 'Radius' });
    const a = numberBox(45, () => tell(), { min: 0.1, max: 360, live: true, label: 'Angle' }), side = selectBox([['left', 'Left'], ['right', 'Right']], 'left'), info = h('p', { class: 'info' });
    const tell = () => { info.textContent = r.current && a.current ? `Length ${this.len(r.current * a.current * G.RAD)}` : ''; };
    tell();
    if (await dialog({ title: 'Curve flex', body: [field('Radius', r), field('Angle (°)', a), field('Bends to the', side), info], buttons: [{ label: 'Cancel', value: false }, { label: 'Apply', primary: true, run: () => r.current !== null && a.current !== null }] })) this.applyShape('Curve flex', F.curveShape(r.current, a.current, side.value));
  }
  async flexEasement() {
    const { app } = this, part = this.partForShape() || { gauge: 16.5 }, R0 = app.doc.settings.minRadii[2] * (part.gauge / D.SCALES[app.doc.settings.scale][1]);
    const r = lengthBox(R0, app.unit, (v) => { len.set(F.easementLength(part.gauge, v)); tell(); }, { min: 1, max: 1e6, live: true, label: 'Radius' });
    const len = lengthBox(F.easementLength(part.gauge, R0), app.unit, () => tell(), { min: 5, max: 1e5, live: true, label: 'Easement length' });
    const kind = selectBox([['both', 'Eased curve: in and out'], ['in', 'Straight into curve'], ['out', 'Curve into straight']], 'both', () => { ang.parentElement.hidden = kind.value !== 'both'; tell(); });
    const ang = numberBox(90, () => tell(), { min: 1, max: 360, live: true, label: 'Total angle' }), side = selectBox([['left', 'Left'], ['right', 'Right']], 'left'), info = h('p', { class: 'info' });
    let shape;
    const tell = () => {
      shape = r.current && len.current && ang.current ? F.easementShape({ radius: r.current, length: len.current, side: side.value, kind: kind.value, angle: ang.current }) : null;
      info.textContent = !shape ? '' : shape.error || `Total length ${this.len(chainLength(shape.segs))}. Shift between straight and circle ${this.len(len.current ** 2 / 24 / r.current)}.${len.current > 0.8 * r.current ? ' Too long for this radius (NEM 113).' : ''}`;
      info.classList.toggle('warn', !!shape?.error);
    };
    side.addEventListener('change', tell);
    tell();
    if (await dialog({ title: 'Easement flex', body: [field('Shape', kind), field('Radius', r), field('Easement length', len, 'Suggested from NEM 113'), field('Total angle (°)', ang), field('Bends to the', side), info], buttons: [{ label: 'Cancel', value: false }, { label: 'Apply', primary: true, run: () => { tell(); return !!shape && !shape.error; } }] })) this.applyShape('Easement flex', shape);
  }
  async helix() {
    const { app } = this, p = app.pieces[0], t = this.shapeTarget(), part = t ? D.partOf(app.doc, D.pieceOf(app.doc, t.id)) : D.partOf(app.doc, p), S = app.doc.settings;
    const h0 = p?.helix, seg = p?.shape?.segs[0] || part.routes[0].segs.find((s) => s.t === 'arc');
    const r = lengthBox(h0?.radius || (seg?.t === 'arc' ? seg.r : S.minRadii[2] * (part.gauge / D.SCALES[S.scale][1])), app.unit, () => tell(), { min: 10, max: 1e5, live: true, label: 'Radius' });
    const side = selectBox([['left', 'Left'], ['right', 'Right']], h0?.side || 'left'), turns = numberBox(h0?.turns || 2, () => tell(), { min: 0.25, max: 40, live: true, label: 'Turns' });
    const per = lengthBox(h0?.rise || S.minClearance + 5, app.unit, () => tell(), { min: -2000, max: 2000, live: true, label: 'Rise per turn' }), deck = lengthBox(h0?.deck || 10, app.unit, () => tell(), { min: 0, max: 200, live: true, label: 'Deck thickness' });
    const info = h('p', { class: 'info' });
    const tell = () => {
      const ok = [r, turns, per, deck].every((b) => b.current !== null);
      if (!ok) { info.textContent = ''; return; }
      const len = 2 * Math.PI * r.current * turns.current, g = (100 * per.current) / (2 * Math.PI * r.current), clear = Math.abs(per.current) - deck.current, bad = Math.abs(g) > S.maxGrade || (turns.current > 1 && clear + 10 < S.minClearance);
      info.textContent = `Length ${this.len(len)}, grade ${g.toFixed(2)} %, total rise ${this.len(per.current * turns.current)}, clear height ${this.len(clear)}.${Math.abs(g) > S.maxGrade ? ' The grade is above the maximum.' : ''}${turns.current > 1 && clear + 10 < S.minClearance ? ' The clear height is too low.' : ''}`;
      info.classList.toggle('warn', bad);
    };
    tell();
    const quarter = () => turns.current !== null && Math.abs(turns.current * 4 - Math.round(turns.current * 4)) < 1e-9;
    if (!await dialog({ title: 'Helix', body: [field('Radius', r), field('Turns', turns, 'For example 2.25'), field('Rise per turn', per, 'Negative goes down'), field('Deck thickness', deck), field('Turns to the', side), info], buttons: [{ label: 'Cancel', value: false }, { label: 'Create', primary: true, run: () => [r, per, deck].every((b) => b.current !== null) && quarter() }] })) return;
    const o = { radius: r.current, turns: turns.current, side: side.value, rise: per.current, deck: deck.current }, z0 = t ? H.heightsOf(app.doc).z(t.id, t.end) : H.heightsOf(app.doc).z(p.id, 'A');
    let id = p?.id, d;
    if (t) id = this.applyShape('Helix', F.helixShape(o), { helix: o });
    else if (part.kind === 'flex') this.applyShape('Helix', F.helixShape(o), { helix: o });
    else {
      // A sectional curve is replaced by flex of the same gauge, starting at the same end.
      const flex = this.flexFor({ id: p.id });
      if (!flex) { app.say('Add flex track for this gauge first, for example Generic flex track.', 'warn'); return; }
      const q = D.addPiece(D.deleteItems(app.doc, [p.id]), flex, D.poseOf(p), { shape: F.helixShape(o), helix: o });
      id = q.piece.id;
      app.commit('Helix', q.doc, { select: piecesOf([id]) });
    }
    if (!id) return;
    d = H.setHeight(H.setHeight(app.doc, id, 'A', z0), id, 'B', z0 + o.rise * o.turns);
    app.commit('Helix', d, { amend: true });
    const b = D.unionBox(app.doc, [id]);
    if (b.x2 > this.view.visible.x2 || b.x1 < this.view.visible.x1 || b.y1 < this.view.visible.y1 || b.y2 > this.view.visible.y2) this.view.fitBox(b, 80);
  }
  async parallel() {
    const { app } = this, path = D.asPath(app.doc, app.pieceIds);
    if (!path) { app.say('Select one run of track without turnouts.', 'warn'); return; }
    if (path.some((s) => D.partOf(app.doc, D.pieceOf(app.doc, s.id)).routes.length > 1)) { app.say('Select plain track only, without turnouts or crossings.', 'warn'); return; }
    const first = D.partOf(app.doc, D.pieceOf(app.doc, path[0].id));
    const d = lengthBox(first.spacing || Math.round(first.gauge * 3), app.unit, null, { min: 1, max: 5000, label: 'Distance' }), side = selectBox([['left', 'Left of the direction of travel'], ['right', 'Right of the direction of travel']], 'left', () => show());
    const show = () => {
      const s = D.endPose(app.doc, path[0].id, path[0].from), q = G.compose({ ...s, h: s.h + 180 }, { f: 0, l: 0, turn: 0 }), k = side.value === 'left' ? 1 : -1;
      this.view.overlay = (ctx, px) => {
        const a = G.compose(q, { f: 20 * px, l: k * (d.current || 0), turn: 0 }), b = G.compose(q, { f: 60 * px, l: k * (d.current || 0), turn: 0 });
        ctx.strokeStyle = COLORS.target; ctx.lineWidth = 3 * px; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); caption(ctx, 'new track', b.x, b.y, px, { dy: -14, colour: COLORS.target });
      };
      this.view.redraw();
    };
    d.addEventListener('input', show);
    show();
    const parts = this.flexParts(path[0]);
    if (!parts.length) { app.say('Add flex track for this gauge first, for example Generic flex track.', 'warn'); this.view.overlay = null; return; }
    const which = selectBox(parts.map((p) => [p.id, `${p.system}: ${p.name}`]), parts[0].id);
    const ok = await dialog({ title: 'Add parallel track', cls: 'side', body: [field('Distance between centres', d), field('Side', side), field('Track', which)], buttons: [{ label: 'Cancel', value: false }, { label: 'Add', primary: true, run: () => d.current !== null }] });
    this.view.overlay = null;
    this.view.redraw();
    if (!ok) return;
    const k = (side.value === 'left' ? 1 : -1) * d.current, part = app.findPart(which.value);
    let doc = app.doc, last = null;
    const made = [];
    for (const s of path) {
      const back = s.route.from !== s.from, g = D.geomOf(app.doc, D.pieceOf(app.doc, s.id)), chain = g.routes[0].segs.map((w) => w.src);
      const segs = F.parallelSegs(back ? reverseChain(chain) : chain, k);
      if (!segs) { app.say(`The curve ${D.partOf(app.doc, D.pieceOf(app.doc, s.id)).number} is too tight for this distance.`, 'warn'); return; }
      const e = g.ends[s.from], start = G.compose({ ...e, h: e.h + 180 }, { f: 0, l: k, turn: 0 });
      const r = D.addPiece(doc, part, start, { shape: { segs } });
      doc = r.doc;
      if (last) doc = D.connect(doc, [last, 'B'], [r.piece.id, 'A']);
      last = r.piece.id;
      made.push(last);
    }
    app.commit('Add parallel track', D.autoConnect(doc, made), { select: piecesOf(made) });
  }

  // ---- heights ----
  points() { return [...this.app.ofKind('end'), ...this.app.ofKind('joint')]; }
  async setHeight() {
    const { app } = this, pts = this.points(), ids = app.pieceIds, only = pts.length ? pts : null;
    const z0 = only ? H.heightsOf(app.doc).z(only[0].id, only[0].end) : H.meanHeight(app.doc, app.pieces[0]);
    const z = lengthBox(z0, app.unit, null, { min: -1e5, max: 1e5, label: 'Height' }), lock = checkBox('Lock', only && H.heightsOf(app.doc).fixed(only[0].id, only[0].end)?.locked);
    if (!await dialog({ title: 'Set height', body: [field('Height of the rail top', z), only ? lock : h('p', null, `Every joint and end of the ${ids.length === 1 ? 'selected piece' : `${ids.length} selected pieces`} gets this height.`)], buttons: [{ label: 'Cancel', value: false }, { label: 'Set', primary: true, run: () => z.current !== null }] })) return;
    let d = app.doc;
    if (only) for (const s of only) d = H.setHeight(d, s.id, s.end, z.current, { locked: lock.input.checked }); else d = H.setPiecesHeight(d, ids, z.current);
    app.commit('Set height', d);
    if (!app.show.heights) app.setShow('heights', true);
  }
  async raise() {
    const { app } = this, by = lengthBox(10, app.unit, null, { min: -1e4, max: 1e4, label: 'Raise by' }), ids = [...new Set([...app.pieceIds, ...this.points().map((s) => s.id)])];
    if (!await dialog({ title: 'Raise or lower', body: field('Raise by', by, 'Negative lowers.'), buttons: [{ label: 'Cancel', value: false }, { label: 'Apply', primary: true, run: () => by.current !== null }] })) return;
    let d = app.doc;
    if (app.pieceIds.length) {
      // Track without any fixed height is at 0; fix it first so that it can move at all.
      const H0 = H.heightsOf(d), loose = app.pieceIds.filter((id) => ![...D.connected(d, [id])].some((q) => D.usableEnds(d, D.pieceOf(d, q)).some((e) => H0.fixed(q, e))));
      if (loose.length) d = H.setPiecesHeight(d, loose, 0);
    }
    d = H.shiftHeights(d, ids, by.current);
    for (const id of app.objectIds) d = D.updateObject(d, id, (o) => (o.kind === 'lake' ? { level: o.level + by.current } : o.kind === 'river' ? { points: o.points.map((p) => [p[0], p[1], p[2], p[3] + by.current]) } : { z: (o.z || 0) + by.current }));
    app.commit('Raise or lower', d);
  }
  clearHeight() {
    const { app } = this;
    let d = app.doc;
    for (const s of this.points()) d = H.clearHeight(d, s.id, s.end);
    if (!this.points().length) for (const p of app.pieces) for (const e of D.usableEnds(d, p)) d = H.clearHeight(d, p.id, e, { force: false });
    app.commit('Clear height', d);
  }
  toggleHeightLock() {
    const { app } = this, s = this.points()[0], f = H.heightsOf(app.doc).fixed(s.id, s.end);
    app.commit(f.locked ? 'Unlock height' : 'Lock height', { ...app.doc, heights: app.doc.heights.map((x) => (x === f ? { ...x, locked: !x.locked } : x)) });
  }
  async slope() {
    const { app } = this, s = this.points()[0], o = D.links(app.doc).get(D.endKey(s.id, s.end)), from = [{ id: s.id, end: s.end }, ...(o ? [{ id: o.id, end: o.end }] : [])];
    const runs = from.map((f) => ({ ...f, run: H.slopeRun(app.doc, f.id, f.end) })).filter((f) => f.run.len);
    if (!runs.length) { app.say('A slope needs plain track beside this point.', 'warn'); return; }
    const z0 = H.heightsOf(app.doc).z(s.id, s.end), dirName = (h0) => ['up', 'left', 'down', 'right'][Math.round(G.norm360(h0) / 90) % 4];
    const which = selectBox(runs.map((r, i) => { const e = D.endPose(app.doc, r.id, r.end); return [String(i), `${dirName(e.h + 180)} (${r.run.pieces.length} pieces, ${this.len(r.run.len)})`]; }), '0', () => { sync(); show(); });
    const run = () => runs[+which.value].run;
    const grade = numberBox(2, () => { height.set(z0 + (run().len * grade.current) / 100); }, { live: true, min: -30, max: 30, label: 'Grade' }), height = lengthBox(z0 + run().len * 0.02, app.unit, () => { grade.set((100 * (height.current - z0)) / run().len); }, { live: true, min: -1e5, max: 1e5, label: 'End height' });
    const sync = () => height.set(z0 + (run().len * (grade.current ?? 0)) / 100);
    const show = () => { app.select(piecesOf(run().pieces), { quiet: true }); this.view.redraw(); };
    const keep = [...app.sel.values()];
    show();
    const ok = await dialog({ title: 'Create slope', cls: 'side', body: [h('p', null, `From ${this.len(z0)} to the next open end, turnout or fixed height.`), field('Direction on screen', which), field('Grade (%)', grade, 'Negative goes down'), field('Height at the far end', height)], buttons: [{ label: 'Cancel', value: false }, { label: 'Create', primary: true, run: () => height.current !== null }] });
    app.select(keep);
    if (!ok) return;
    const r = runs[+which.value];
    app.commit('Create slope', H.createSlope(app.doc, r.id, r.end, { height: height.current }).doc);
    if (!app.show.heights) app.setShow('heights', true);
  }
  smooth() { const r = H.smoothSlope(this.doc, this.app.pieceIds); if (r.error) this.app.say(`${r.error}.`, 'warn'); else this.app.commit('Smooth slope', r.doc); }

  // ---- objects ----
  addObject(coll, obj, label) { const r = D.addObject(this.doc, coll, obj); this.app.commit(label, r.doc, { select: { kind: 'object', id: r.obj.id } }); return r.obj.id; }
  async tableTop(kind) {
    const { app } = this, [W, Ht] = app.doc.settings.workArea, w = lengthBox(kind === 'rect' ? W : Math.min(W, 2400), app.unit, () => tell(), { min: 50, max: 1e5, live: true, label: 'Width' }), t = lengthBox(kind === 'rect' ? Ht : Math.min(Ht, 1800), app.unit, () => tell(), { min: 50, max: 1e5, live: true, label: 'Depth' });
    const arm = lengthBox(600, app.unit, () => tell(), { min: 20, max: 1e5, live: true, label: 'Width of the arms' }), z = lengthBox(0, app.unit, null, { min: -1e5, max: 1e5, label: 'Height' }), info = h('p', { class: 'info' });
    const fits = () => kind === 'rect' || (arm.current < t.current && arm.current * (kind === 'U' ? 2 : 1) < w.current);
    const pts = () => template(kind, Math.max(0, (W - w.current) / 2), Math.max(0, (Ht - t.current) / 2), { w: w.current, h: t.current, arm: arm.current });
    const tell = () => { const ok = w.current && t.current && arm.current; info.textContent = !ok ? '' : fits() ? `Area ${formatArea(G.polygonArea(pts()), app.unit)}` : 'The arms are too wide for this size.'; info.classList.toggle('warn', ok && !fits()); };
    tell();
    if (await dialog({ title: { rect: 'Rectangular table top', L: 'L-shaped table top', U: 'U-shaped table top' }[kind], body: [field('Width', w), field('Depth', t), kind !== 'rect' ? field('Width of the arms', arm) : null, field('Height above 0', z), info], buttons: [{ label: 'Cancel', value: false }, { label: 'Add', primary: true, run: () => [w, t, arm, z].every((b) => b.current !== null) && fits() }] })) this.addObject('tableTops', { points: pts(), z: z.current, name: '' }, 'Add table top');
  }
  /** Rectangle or circle drawn by dragging. */
  dragTool(name, hint, make) {
    const { app } = this, input = this.input;
    let a = null, b = null;
    const shape = () => (a && b ? make(a, b) : null);
    input.setTool({
      name, hint, cursor: 'crosshair',
      down: (p, e) => { a = input.guide(p, e); b = null; },
      drag: (p, e) => { b = input.guide(p, e); if (e.shiftKey && !e.ctrlKey) { const s = Math.max(Math.abs(p[0] - a[0]), Math.abs(p[1] - a[1])); b = [a[0] + Math.sign(p[0] - a[0] || 1) * s, a[1] + Math.sign(p[1] - a[1] || 1) * s]; } app.hint(`${this.len(Math.abs(b[0] - a[0]))} × ${this.len(Math.abs(b[1] - a[1]))}. Shift: square. Ctrl: snap to corners`); },
      up: () => { const s = shape(); a = null; b = null; if (s) { input.setTool(null); this.addObject(s.coll, s.obj, s.label); } },
      paint: (ctx, px) => { const s = shape(); if (!s) return; ctx.strokeStyle = COLORS.select; ctx.lineWidth = 2 * px; ctx.beginPath(); s.obj.points.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p))); ctx.closePath(); ctx.stroke(); },
    });
  }
  drawRect(kind) {
    const look = { rect: { label: 'Add rectangle', o: { fill: '#dfe7d5', stroke: '#6b7a55', width: 1 } }, building: { label: 'Add building', o: { fill: '#d9a58b', stroke: '#6d4534', width: 1, height: 80, symbol: 'gable', name: 'Building' } }, platform: { label: 'Add platform', o: { fill: '#d5d2ca', stroke: '#77736a', width: 1, height: 10, symbol: 'platform', name: 'Platform' } } }[kind];
    this.dragTool(kind, 'Drag from corner to corner', (a, b) => (Math.abs(a[0] - b[0]) < 2 || Math.abs(a[1] - b[1]) < 2 ? null : { coll: 'shapes', label: look.label, obj: { points: rectangle(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])), closed: true, z: 0, opacity: 1, ...look.o } }));
  }
  drawCircle() { this.dragTool('circle', 'Drag from the centre outwards', (a, b) => { const r = G.dist(...a, ...b); return r < 2 ? null : { coll: 'shapes', label: 'Add circle', obj: { points: circle(...a, r), closed: true, fill: '#cfe3ee', stroke: '#4f7f99', width: 1, z: 0, opacity: 1 } }; }); }
  tree() {
    this.input.setTool({ name: 'tree', hint: 'Click to plant trees. Esc ends', cursor: 'crosshair', click: ([x, y]) => { const k = D.SCALES[this.doc.settings.scale][0], r = 3200 / k; this.app.commit('Add tree', D.addObject(this.doc, 'shapes', { points: circle(x, y, r, 14), closed: true, fill: '#7fa866', stroke: '#4c6b3a', width: 1, z: 0, height: 9000 / k, opacity: 0.9, symbol: 'tree', name: 'Tree' }).doc); } });
  }
  /** Usual sizes in this scale, in round numbers of the shown unit. */
  landSizes() {
    const k = D.SCALES[this.doc.settings.scale][0], step = this.app.unit === 'mm' || this.app.unit === 'cm' ? 5 : 6.35, fit = (v, s = step) => Math.max(s, Math.round(v / s) * s);
    return { radius: fit(26000 / k, step * 4), high: fit(9600 / k), wide: fit(6400 / k), deep: Math.min(8, fit(1300 / k, step / 5)), bank: fit(3200 / k), flat: fit(9600 / k) };
  }
  land(kind, points, extra = {}) {
    const S = this.landSizes(), at = (p) => { const g = groundAt(this.doc, p[0], p[1]), t = tableAt(this.doc, p[0], p[1]); return g ? g.z - (t?.z || 0) : 0; }, low = this.app.unit === 'mm' || this.app.unit === 'cm' ? 2 : 1.5875;
    let obj = { kind, points, smooth: true, bank: S.bank, depth: S.deep };
    if (kind === 'hill') obj = { kind, points, smooth: true, z: S.high, flat: S.flat, profile: 'gentle', ground: 'grass' };
    else if (kind === 'lake') obj.level = Math.min(...points.map(at)) - low;
    else { let was = Infinity; obj = { ...obj, closed: false, points: points.map((p) => [p[0], p[1], S.wide, (was = Math.min(was, at(p) - low))]) }; }
    this.addObject('terrain', { ...obj, ...extra }, `Add ${nameOf(obj).toLowerCase()}`);
  }
  /** Ready-made hill or pond: a click gives the usual size, dragging any other. */
  landTool(kind, form) {
    const { app } = this, input = this.input, S = this.landSizes(), R = kind === 'lake' ? S.radius * 0.5 : S.radius, N = 12;
    let a = null, b = null;
    const ring = (x, y, rx, ry) => Array.from({ length: N }, (_, i) => { const t = (i * 2 * Math.PI) / N; return [x + rx * Math.cos(t), y + ry * Math.sin(t)]; });
    const shape = () => { if (!a) return null; if (!b || G.dist(...a, ...b) < 5) return form === 'oval' ? ring(...a, R * 1.5, R * 0.8) : ring(...a, R, R); return form === 'oval' ? ring((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.max(5, Math.abs(b[0] - a[0]) / 2), Math.max(5, Math.abs(b[1] - a[1]) / 2)) : ring(...a, G.dist(...a, ...b), G.dist(...a, ...b)); };
    input.setTool({
      name: kind, cursor: 'crosshair', hint: form === 'oval' ? 'Click, or drag from corner to corner' : 'Click, or drag from the centre',
      down: (p) => { a = p; b = null; }, drag: (p) => { b = p; app.hint(form === 'oval' ? `${this.len(Math.abs(b[0] - a[0]))} × ${this.len(Math.abs(b[1] - a[1]))}` : `Radius ${this.len(G.dist(...a, ...b))}`); },
      up: (p) => { a ||= p; const s = shape(); a = b = null; input.setTool(null); this.land(kind, s, kind === 'hill' ? { flat: Math.min(S.flat, boxSide(s) * 0.3) } : {}); },
      paint: (ctx, px) => { const s = shape(); if (!s) return; ctx.strokeStyle = COLORS.select; ctx.lineWidth = 2 * px; ctx.beginPath(); curveThrough(s, true).forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.stroke(); },
    });
  }
  /** Flat ground on the selected table top, or on the only one there is. */
  async groundCover() {
    const { app } = this, d = this.doc, [w, t] = d.settings.workArea, chosen = app.objects.find((o) => o.coll === 'tableTops')?.obj || (d.tableTops.length === 1 ? d.tableTops[0] : null);
    if (!chosen && d.tableTops.length) { app.hint('Select the table top first'); return; }
    const kind = selectBox(Object.entries(GROUNDS).map(([k, [n]]) => [k, n]), 'grass');
    if (!await dialog({ title: 'Ground', body: [h('p', null, `Covers ${chosen ? 'the table top' : 'the work area'}.`), field('Surface', kind)], buttons: [{ label: 'Cancel', value: false }, { label: 'Add', primary: true }] })) return;
    const o = { id: D.uuid(), layer: d.activeLayer, kind: 'hill', points: chosen ? outlinePoints(chosen).map((p) => [p[0], p[1]]) : rectangle(0, 0, w, t), smooth: false, z: 0, flat: 0, profile: 'gentle', ground: kind.value, name: 'Ground' };
    app.commit('Add ground', { ...d, terrain: [o, ...d.terrain] }, { select: { kind: 'object', id: o.id } });
  }
  addMark(id, pt) {
    const o = D.findObject(this.doc, id).obj, s = shapeOf(o), p = pt || s.middle, z = s.height(p[0], p[1]) ?? o.z;
    this.app.commit('Add height point', D.updateObject(this.doc, id, { marks: [...(o.marks || []), [p[0], p[1], Math.round(z * 10) / 10]] }));
  }
  /** Apply the way out that a warning offers. */
  fixWarning(w) {
    if (w.fix.joints) {
      const has = (j) => w.fix.joints.some(([a, b]) => D.endKey(...j.a) === D.endKey(...a) && D.endKey(...j.b) === D.endKey(...b));
      this.app.commit(w.fix.label, { ...this.doc, joints: this.doc.joints.map((j) => (has(j) ? { ...j, isolated: true } : j)) }, { select: w.pieces.map((id) => ({ kind: 'piece', id })) });
      return;
    }
    this.app.commit(w.fix.label, D.updatePieces(this.doc, w.pieces, { style: w.fix.style }), { select: w.pieces.map((id) => ({ kind: 'piece', id })) });
  }
  /** Lines and free-form areas, corner by corner. kind: line, surface, road or table. */
  drawPolyline(kind) {
    const { app } = this, input = this.input, closed = ['surface', 'table', 'hill', 'lake'].includes(kind), land = ['hill', 'lake', 'river'].includes(kind), pts = [];
    let next = null;
    const finish = () => {
      input.setTool(null);
      if (pts.length < (closed ? 3 : 2)) { app.hint('Nothing was added: too few corners'); return; }
      const k = D.SCALES[app.doc.settings.scale][0];
      if (land) this.land(kind, pts, kind === 'hill' ? { flat: Math.min(this.landSizes().flat, boxSide(pts) * 0.3) } : {});
      else if (kind === 'table') this.addObject('tableTops', { points: pts, z: 0, name: '' }, 'Add table top');
      else this.addObject('shapes', { points: pts, closed, z: 0, opacity: 1, ...(closed ? { fill: '#dfe7d5', stroke: '#6b7a55', width: 1 } : kind === 'road' ? { stroke: '#8d9196', width: 6000 / k, symbol: 'road', name: 'Road' } : { stroke: '#444444', width: 2 }) }, closed ? 'Add surface' : kind === 'road' ? 'Add road' : 'Add line');
    };
    let lastClick = 0;
    input.setTool({
      name: kind, cursor: 'crosshair', finish, hint: kind === 'river' ? 'Click along the river, downstream. Double-click ends, Backspace goes back' : 'Click each corner. Double-click ends, Backspace goes back. Shift: 45°. Ctrl: snap',
      hover: (p, e) => { next = input.guide(p, e, pts.at(-1)); if (pts.length) app.hint(`${this.len(G.dist(...pts.at(-1), ...next))}. Enter or double-click finishes`); },
      up: (p, e) => {
        const q = input.guide(p, e, pts.at(-1)), now = performance.now();
        if (pts.length && now - lastClick < 350 && G.dist(...q, ...pts.at(-1)) * this.view.scale < 6) { finish(); return; }
        lastClick = now;
        if (!pts.length || G.dist(...q, ...pts.at(-1)) > 0.5) pts.push(q);
      },
      key: (e) => { if (e.key === 'Enter') finish(); else if (e.key === 'Backspace') pts.pop(); else return false; this.view.redraw(); return true; },
      paint: (ctx, px) => {
        if (!pts.length) return;
        ctx.strokeStyle = COLORS.select; ctx.lineWidth = 2 * px; ctx.beginPath();
        [...pts, ...(next ? [next] : [])].forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        for (const p of pts) { ctx.fillRect(p[0] - 3 * px, p[1] - 3 * px, 6 * px, 6 * px); ctx.strokeRect(p[0] - 3 * px, p[1] - 3 * px, 6 * px, 6 * px); }
      },
    });
  }
  text() { this.input.setTool({ name: 'text', hint: 'Click where the text goes', cursor: 'text', click: async (p) => { this.input.setTool(null); const t = await this.textDialog({ text: '', size: 40, color: '#222222', angle: 0 }); if (t) this.addObject('texts', { at: p, ...t }, 'Add text'); } }); }
  async textDialog(o) {
    const ta = h('textarea', { rows: 3, 'aria-label': 'Text' }, o.text), size = lengthBox(o.size, this.app.unit, null, { min: 1, max: 5000, label: 'Letter size' }), color = h('input', { type: 'color', value: o.color, 'aria-label': 'Colour' }), angle = numberBox(o.angle || 0, null, { min: -360, max: 360, label: 'Angle' });
    const ok = await dialog({ title: o.text ? 'Edit text' : 'Add text', body: [field('Text', ta), field('Letter size on the plan', size), field('Colour', color), field('Angle (°)', angle)], buttons: [{ label: 'Cancel', value: false }, { label: 'OK', primary: true, run: () => ta.value.trim() !== '' && size.current !== null && angle.current !== null }] });
    return ok ? { text: ta.value.replace(/\s+$/, ''), size: size.current, color: color.value, angle: G.norm360(angle.current) } : null;
  }
  async editObject(id) {
    const f = D.findObject(this.doc, id);
    if (f.coll === 'texts') { const t = await this.textDialog(f.obj); if (t) this.app.commit('Edit text', D.updateObject(this.doc, id, t)); } else this.app.emit('inspect');
  }
  lineTool(name, hint, keep, done) {
    const input = this.input, { app } = this;
    let a = null, b = null;
    const tell = () => { const dx = b[0] - a[0], dy = b[1] - a[1]; return { d: Math.hypot(dx, dy), dx, dy, angle: G.headingOf(dx, dy) }; };
    input.setTool({
      name, hint, cursor: 'crosshair',
      down: (p, e) => { a = input.stick(p, e); b = null; },
      drag: (p, e) => { b = input.stick(p, e); const m = tell(); app.hint(`Distance ${this.len(m.d)}, across ${this.len(m.dx)}, down ${this.len(m.dy)}, direction ${m.angle.toFixed(1)}°`); },
      up: () => { if (a && b && !keep) { const s = [a, b]; input.setTool(null); done(...s); } },
      paint: (ctx, px) => {
        if (!a || !b) return;
        ctx.strokeStyle = '#8e24aa'; ctx.lineWidth = 2 * px; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
        for (const p of [a, b]) { ctx.beginPath(); ctx.arc(...p, 4 * px, 0, 7); ctx.stroke(); }
        caption(ctx, this.len(tell().d), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, px, { dy: -14, size: 13, box: '#ffffff', colour: '#6a1b7f' });
      },
    });
  }
  measure() { this.lineTool('measure', 'Drag between two points. Ctrl: no snapping. Esc ends', true); }
  dimension() { this.lineTool('dimension', 'Drag from one point to the other', false, (a, b) => { if (G.dist(...a, ...b) > 1) this.addObject('dimensions', { a, b }, 'Add dimension'); }); }
  cutTool() {
    this.input.setTool({ name: 'cut', hint: 'Click where to cut. Esc ends', cursor: 'crosshair', click: ([x, y]) => { const t = trackAt(this.view, ...this.view.toScreen(x, y)); if (t) this.cutAt(t.id, t.s); } });
  }
  async image() {
    const file = await pickFile('image/png,image/jpeg,image/webp');
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { this.app.say('Choose a PNG, JPEG or WebP picture.', 'warn'); return; }
    let bmp;
    try { bmp = await createImageBitmap(file); } catch { this.app.say('This picture could not be read.', 'warn'); return; }
    const k = Math.min(1, 4096 / Math.max(bmp.width, bmp.height)), c = h('canvas', { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const data = k < 1 ? c.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.85) : await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(file); });
    if (data.length > 10e6 && !await confirmBox('Large picture', `This picture adds ${(data.length / 1e6).toFixed(0)} MB to the plan file.`, 'Add anyway')) return;
    const [w, t] = this.doc.settings.workArea, s = Math.min(w / c.width, t / c.height);
    this.addObject('images', { at: [0, 0], width: c.width * s, height: c.height * s, angle: 0, opacity: 0.6, locked: false, data, name: file.name.slice(0, 80) }, 'Add picture');
    this.app.say('Set its true size with Calibrate, then lock it.');
  }
  calibrate() {
    const { app } = this, f = app.objects[0], pts = [];
    this.input.setTool({
      name: 'calibrate', cursor: 'crosshair', hint: 'Click two points a known distance apart',
      click: async (p) => {
        pts.push(p);
        if (pts.length < 2) { app.hint('Click the second point'); return; }
        this.input.setTool(null);
        const now = G.dist(...pts[0], ...pts[1]), box = lengthBox(now, app.unit, null, { min: 1, max: 1e6, label: 'Real distance' });
        if (now < 1 || !await dialog({ title: 'Calibrate picture', body: field('Real distance between the points', box), buttons: [{ label: 'Cancel', value: false }, { label: 'Apply', primary: true, run: () => box.current !== null }] })) return;
        // Scale about the first point, so that it stays where it is.
        const k = box.current / now, o = D.findObject(app.doc, f.obj.id).obj;
        app.commit('Calibrate picture', D.updateObject(app.doc, o.id, { at: [pts[0][0] + (o.at[0] - pts[0][0]) * k, pts[0][1] + (o.at[1] - pts[0][1]) * k], width: o.width * k, height: o.height * k }));
      },
      paint: (ctx, px) => { ctx.strokeStyle = '#8e24aa'; ctx.lineWidth = 2 * px; for (const p of pts) { ctx.beginPath(); ctx.arc(...p, 5 * px, 0, 7); ctx.moveTo(p[0] - 9 * px, p[1]); ctx.lineTo(p[0] + 9 * px, p[1]); ctx.moveTo(p[0], p[1] - 9 * px); ctx.lineTo(p[0], p[1] + 9 * px); ctx.stroke(); } },
    });
  }
  order(front) {
    const { app } = this, ids = new Set(app.objectIds), d = { ...app.doc };
    for (const c of D.COLLECTIONS) if (d[c].some((o) => ids.has(o.id))) { const a = d[c].filter((o) => !ids.has(o.id)), b = d[c].filter((o) => ids.has(o.id)); d[c] = front ? [...a, ...b] : [...b, ...a]; }
    app.commit(front ? 'Bring to front' : 'Send to back', d);
  }
  addCorner(id, pt) { const o = D.findObject(this.doc, id).obj, e = nearestEdge(o, ...pt); this.app.commit('Add corner', D.updateObject(this.doc, id, { points: [...o.points.slice(0, e.i + 1), [e.x, e.y, ...(o.kind === 'river' ? [2, 3].map((k) => (o.points[e.i][k] + o.points[e.i + 1][k]) / 2) : [])], ...o.points.slice(e.i + 1)] })); }
  corner(id, i, change) {
    const o = D.findObject(this.doc, id).obj;
    if (!change) { if (o.points.length <= (o.closed === false ? 2 : 3)) { this.app.hint('Too few corners would remain'); return; } this.app.commit('Delete corner', D.updateObject(this.doc, id, { points: o.points.filter((_, k) => k !== i) })); } else this.app.commit('Round corner', D.updateObject(this.doc, id, { points: o.points.map((p, k) => (k === i ? [p[0], p[1], ...(change.r ? [change.r] : [])] : p)) }));
  }
  async roundCorner(id, i) {
    const o = D.findObject(this.doc, id).obj, r = lengthBox(o.points[i][2] || 50, this.app.unit, null, { min: 0, max: 1e5, label: 'Radius' });
    if (await dialog({ title: 'Round corner', body: field('Radius', r, '0 makes the corner sharp again'), buttons: [{ label: 'Cancel', value: false }, { label: 'Apply', primary: true, run: () => r.current !== null }] })) this.corner(id, i, { r: r.current });
  }

  // ---- clipboard ----
  // Other tabs read the copy from local storage, which needs no permission; the system
  // clipboard gets it as well, so it also survives a change of browser.
  copy() {
    const ids = [...this.app.pieceIds, ...this.app.objectIds];
    if (!ids.length) return false;
    this.clip = JSON.stringify(D.copyItems(this.doc, ids));
    this.pastes = 0;
    try { localStorage.setItem(CLIP, this.clip); } catch { try { localStorage.removeItem(CLIP); } catch { /* storage may be blocked */ } }
    navigator.clipboard?.writeText(this.clip).catch(() => {});
    this.app.hint(`${ids.length} ${ids.length === 1 ? 'item' : 'items'} copied`);
    return true;
  }
  cut() {
    const why = D.blockedBy(this.doc, this.app.pieceIds);
    if (why) { this.app.hint(`This track cannot be cut out: ${why}`); return; }
    if (this.copy()) this.remove();
  }
  paste(at, text) {
    let stored = null;
    try { stored = localStorage.getItem(CLIP); } catch { /* storage may be blocked */ }
    const clip = (text && parseClip(text)) || parseClip(stored || this.clip || '');
    if (!clip) { this.app.hint('There is nothing to paste'); return; }
    this.pasteClip(clip, at);
  }
  pasteClip(clip, at) {
    const b = D.unionBox(clip, clip.pieces.map((p) => p.id));
    for (const c of D.COLLECTIONS) for (const o of clip[c]) G.joinBox(b, boxOf(c, o));
    const c = [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2];
    this.pastes = (this.pastes || 0) + 1;
    const s = (20 * this.pastes) / this.view.scale, r = D.pasteItems(this.doc, clip, G.makeMove(0, c, at || [c[0] + s, c[1] + s]));
    const made = new Set(r.ids);
    this.app.commit('Paste', r.doc, { select: [...piecesOf(r.doc.pieces.filter((p) => made.has(p.id)).map((p) => p.id)), ...D.COLLECTIONS.flatMap((k) => r.doc[k].filter((o) => made.has(o.id)).map((o) => ({ kind: 'object', id: o.id })))] });
  }

  // ---- layers and sections ----
  moveToLayer(id) {
    const { app } = this, ids = new Set(app.objectIds), d = D.updatePieces(app.doc, app.pieceIds, { layer: id });
    for (const c of D.COLLECTIONS) if (d[c].some((o) => ids.has(o.id))) d[c] = d[c].map((o) => (ids.has(o.id) ? { ...o, layer: id } : o));
    app.commit('Move to layer', d);
  }
  async createSection() {
    const { app } = this, picked = new Set(app.pieceIds), n = app.doc.sections.length, near = areasOf(app.flat).filter((a) => a.routes.some(([p]) => picked.has(p))), gaps = app.doc.joints.some((j) => j.isolated);
    const id = h('input', { type: 'text', value: freeIds(app.doc)[0], maxLength: MAX_ID }), name = h('input', { type: 'text', maxLength: 80, placeholder: 'For example Main, east' }), purpose = h('input', { type: 'text', maxLength: 200 }), color = h('input', { type: 'color', value: COLOURS[n % COLOURS.length] }), info = h('p', { class: 'info warn', hidden: true, role: 'status' });
    const area = selectBox([['sel', `The ${picked.size === 1 ? 'selected piece' : `${picked.size} selected pieces`}`], ['area', 'As far as the insulated joints']], gaps && picked.size === 1 ? 'area' : 'sel');
    const ok = () => { const v = id.value.trim(), used = v && blockWith(app.doc, v); info.hidden = !!v && !used; info.textContent = used ? `Block ${used.block} already exists.` : 'A block needs an ID.'; return !!v && !used; };
    id.addEventListener('input', ok);
    if (!await dialog({ title: 'New block', body: [field('Block ID', id), info, field('Name', name), field('Purpose', purpose), field('Colour', color), field('Track', area)], buttons: [{ label: 'Cancel', value: false }, { label: 'Create', primary: true, run: ok }] })) return;
    const s = { id: D.uuid(), block: id.value.trim(), name: name.value.trim(), purpose: purpose.value.trim(), color: color.value }, doc = { ...app.doc, sections: [...app.doc.sections, s] };
    if (area.value === 'area') app.commit('New block', assignRoutes(doc, s.id, near.flatMap((a) => a.routes))); else this.assignSection(doc, s.id, app.pieceIds, 'New block');
    if (!app.show.sections) app.setShow('sections', true);
    if (!app.show.blockIds) app.setShow('blockIds', true);
  }
  /** A block for every stretch between insulated joints that has none. */
  async blocksFromJoints() {
    const { app } = this, free = areasOf(app.flat).filter((a) => !a.blocks.size);
    if (!app.doc.joints.some((j) => j.isolated)) { await alertBox('No insulated joints yet', ['Blocks lie between insulated joints. Click a joint, then choose Isolate on the Joint tab.']); return; }
    if (!free.length) { app.say('All track between insulated joints already belongs to a block.'); return; }
    const first = h('input', { type: 'text', value: freeIds(app.doc)[0], maxLength: MAX_ID }), info = h('p', { class: 'info', role: 'status' }), tell = () => { const v = first.value.trim(), ids = v ? freeIds(app.doc, free.length, v) : []; info.textContent = v ? `${free.length} new ${free.length === 1 ? 'block' : 'blocks'}: ${ids.length > 4 ? `${ids.slice(0, 2).join(', ')} ... ${ids.at(-1)}` : ids.join(', ')}` : 'A block needs an ID.'; return !!v; };
    first.addEventListener('input', tell);
    tell();
    if (!await dialog({ title: 'Blocks from insulated joints', body: [h('p', null, 'Makes a block of every stretch between insulated joints that has none yet, from left to right.'), field('First ID', first), info], buttons: [{ label: 'Cancel', value: false }, { label: 'Create', primary: true, run: tell }] })) return;
    const r = blocksFromGaps(app.doc, first.value, app.flat);
    app.commit('Blocks from insulated joints', r.doc);
    if (!app.show.sections) app.setShow('sections', true);
    if (!app.show.blockIds) app.setShow('blockIds', true);
    app.say(`${r.made.length} ${r.made.length === 1 ? 'block' : 'blocks'} made.`);
  }
  assignSection(doc, sid, ids, label = 'Assign block', route = null) {
    this.app.commit(label, D.updatePieces(doc, ids, (p) => {
      const all = route ? { ...p.sections } : {};
      for (const r of D.partOf(doc, p).routes) if (!route || r.id === route) { if (sid) all[r.id] = sid; else delete all[r.id]; }
      return { sections: all };
    }));
  }

  // ---- context menu ----
  contextItems(hit, pt) {
    const { app } = this, C = this.commands, item = (id, label) => { const c = C[id], ok = c.can(); return { label: label || c.label, icon: c.icon, key: c.key, disabled: ok !== true, tip: ok === true ? c.tip : ok, checked: c.on ? c.on() : undefined, run: () => c.run(id === 'paste' ? pt : undefined) }; };
    if (!hit) {
      const locked = this.doc.images.filter((o) => o.locked);
      return [item('paste'), item('selectAll'), '-', item('fit', 'Fit plan'), item('measure'), item('cutTool'), ...(locked.length && !app.readOnly ? ['-', { label: locked.length === 1 ? 'Unlock picture' : 'Unlock pictures', icon: 'unlock', run: () => app.commit('Unlock picture', { ...this.doc, images: this.doc.images.map((o) => (o.locked ? { ...o, locked: false } : o)) }, { select: { kind: 'object', id: locked[0].id } }) }] : [])];
    }
    if (this.doc.setup && (hit.kind === 'piece' || hit.kind === 'end' || hit.kind === 'joint')) {
      if (hit.kind === 'joint') return [item('disconnect')];
      if (hit.kind === 'end') return [item('repeat', 'Attach last module again'), ...app.recent.slice(0, 6).map((p) => ({ label: `Attach ${p.name}`, run: () => this.addAttached(p) }))];
      return [item('openModule', 'Open this module'), '-', item('rotL'), item('rotR'), item('rotate'), item('glue'), item('disconnect'), '-', item('connected'), item('label', 'Label...'), item('delete')];
    }
    if (hit.kind === 'joint') return [item('disconnect'), item('reconnect'), item('isolate', 'Insulated joint'), '-', item('height', 'Set height...'), item('slope', 'Create slope...'), item('clearHeight'), item('lockHeight')];
    if (hit.kind === 'end') return [item('repeat', 'Attach last piece again'), ...app.recent.slice(0, 5).map((p) => ({ label: `Attach ${fullName(p)}`, run: () => this.addAttached(p) })), '-', item('join', 'Join to another end...'), item('connect', 'Connect the two ends'), '-', item('height', 'Set height...'), item('slope', 'Create slope...'), item('clearHeight')];
    if (hit.kind === 'piece') {
      const p = D.pieceOf(this.doc, hit.id), plain = D.canCut(this.doc, p), at = D.distanceAlong(this.doc, hit.id, ...pt).s;
      return [
        { label: 'Cut here', icon: 'knife', disabled: !plain || app.readOnly, tip: plain ? '' : 'This piece cannot be cut', run: () => this.cutAt(hit.id, at) }, item('insertTurnout'), item('merge'), item('disconnect'), ...(D.partOf(this.doc, p).input ? [item('changeTurnout', 'Change turnout...')] : []), '-',
        item('rotL'), item('rotR'), item('flip'), item('glue'), '-', item('style-hidden', 'Tunnel'), item('style-bridge'), item('style-embankment', 'Embankment'), '-', item('run'), item('connected'), '-', item('height', 'Set height...'), item('label', 'Label...'), item('section', 'New block...'), '-', item('cut'), item('copy'), item('delete')];
    }
    const f = D.findObject(this.doc, hit.id), o = f.obj, out = [];
    if (f.coll === 'texts') out.push(item('edit', 'Edit text...'), '-');
    if (o.points && !app.readOnly) {
      const i = o.points.findIndex((q) => G.dist(q[0], q[1], ...pt) * this.view.scale < 12);
      if (i < 0) out.push({ label: 'Add corner here', icon: 'addcorner', run: () => this.addCorner(o.id, pt) });
      else out.push(...(o.kind ? [] : [{ label: 'Round corner...', icon: 'edit', run: () => this.roundCorner(o.id, i) }]), { label: 'Delete corner', icon: 'trash', run: () => this.corner(o.id, i, null) });
      out.push('-');
    }
    if (f.coll === 'images') out.push(item('calibrate', 'Calibrate...'), '-');
    return [...out, item('front', 'Bring to front'), item('back', 'Send to back'), '-', item('cut'), item('copy'), item('delete')];
  }

  // ---- misc ----
  warnings() {
    const d = this.doc, c = this.warnCache;
    if (c && c.doc === d && c.unit === this.app.unit) return c.list;
    this.warnCache = { doc: d, unit: this.app.unit, list: this.allWarnings(d) };
    return this.warnCache.list;
  }
  allWarnings(d) {
    const { unit, flat } = this.app, list = warningsOf(flat, unit);
    if (!d.setup) return list;
    const of = new Map(flat.pieces.map((p) => [p.id, p.of || p.id]));
    return [...setupIssues(d, unit).map((i) => ({ level: i.level === 'info' ? 'advice' : i.level, text: `${i.text}${i.count > 1 ? ` (${i.count} times)` : ''}`, pieces: [...new Set(i.ids)], x: i.x, y: i.y })), ...list.filter((w) => w.type !== 'polarity').map((w) => ({ ...w, pieces: [...new Set(w.pieces.map((id) => of.get(id) || id))] }))];
  }
  async setLabel() {
    const p = this.app.pieces[0], i = h('input', { type: 'text', value: p.label || '', maxLength: 60 });
    if (await dialog({ title: 'Label', body: field('Label', i, 'For example W1'), buttons: [{ label: 'Cancel', value: false }, { label: 'OK', primary: true }] })) this.update('Label', { label: i.value.trim() });
  }
  middleOf(id) { const r = D.geomOf(this.doc, D.pieceOf(this.doc, id)).routes[0]; return poseOnChain(r.segs, r.len / 2); }
}
