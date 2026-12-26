// Module ends, zones and names on the plan canvas.
import * as D from '../core/doc.js';
import { compose } from '../core/geom.js';
import { profileOf } from '../modules/profile.js';
import { lanePose } from '../modules/shape.js';
import { sideEdges } from '../modules/rules.js';
import { laneId } from '../modules/convert.js';
import { COLORS, caption, tracePoints } from './draw.js';

const PLATE = '#22313c', ZONE = '#c77700', FREE = '#b3480a';
const at = (f, forward, left) => compose({ x: f.at[0], y: f.at[1], h: f.heading }, { f: forward, l: left, turn: 0 });
const stroke = (ctx, a, b) => { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); };

/** view: visible box. skip, only: ids of placed modules to leave out, or to draw alone. */
export function drawModules(ctx, plan, { px, view = null, skip = null, only = null, bare = false }) {
  if (plan.module?.interfaces) { drawInside(ctx, plan, px, bare); return; }
  if (!plan.setup) return;
  for (const p of plan.pieces) {
    const part = D.partOf(plan, p);
    if (part.kind !== 'module' || skip?.has(p.id) || (only && !only.has(p.id)) || !D.isVisible(plan, p)) continue;
    const g = D.geomOf(plan, p), b = g.box, { frontEdge } = profileOf(part.standard) || {};
    if (view && (b.x2 < view.x1 || b.x1 > view.x2 || b.y2 < view.y1 || b.y1 > view.y2)) continue;
    ctx.strokeStyle = '#8a7a5c'; ctx.lineWidth = 1.2 * px;
    ctx.beginPath(); tracePoints(ctx, g.outline, true); ctx.stroke();
    for (const f of Object.values(part.faces)) plate(ctx, { ...f, frontEdge, at: [g.ends[f.id].x, g.ends[f.id].y], heading: g.ends[f.id].h }, px, 2.2);
  }
}
/** Names go on top of the track. */
export function drawModuleNames(ctx, plan, { px, view, skip = null }) {
  if (!plan.setup) return;
  for (const p of plan.pieces) {
    const part = D.partOf(plan, p);
    if (part.kind !== 'module' || skip?.has(p.id) || !D.isVisible(plan, p)) continue;
    const g = D.geomOf(plan, p), b = g.box;
    if (b.x2 < view.x1 || b.x1 > view.x2 || b.y2 < view.y1 || b.y1 > view.y2) continue;
    const wide = Math.min(b.x2 - b.x1, b.y2 - b.y1) / px, name = p.label || part.name;
    if (wide > 34 && (b.x2 - b.x1) / px > name.length * 5.5) { const c = centroid(g.outline); caption(ctx, name, c[0], c[1], px, { colour: '#4a3c1f', size: 11, box: 'rgba(255, 252, 243, 0.88)' }); }
  }
}
function centroid(pts) {
  let x = 0, y = 0, a = 0;
  pts.forEach(([x1, y1], i) => { const [x2, y2] = pts[(i + 1) % pts.length], k = x1 * y2 - x2 * y1; a += k; x += (x1 + x2) * k; y += (y1 + y2) * k; });
  return Math.abs(a) < 1e-6 ? pts[0] : [x / (3 * a), y / (3 * a)];
}
function plate(ctx, f, px, width) {
  ctx.strokeStyle = PLATE; ctx.lineWidth = width * px;
  if (f.front) {
    // The plate of a T-TRAK end lies off centre: the edge towards the audience is near.
    const near = f.frontEdge ?? f.width / 2, sg = f.front === 'right' ? -1 : 1;
    if (f.front !== 'either') { stroke(ctx, at(f, -f.faceInset, sg * near), at(f, -f.faceInset, sg * (near - f.width))); return; }
  }
  stroke(ctx, at(f, -f.faceInset, f.width / 2), at(f, -f.faceInset, -f.width / 2));
}

function drawInside(ctx, plan, px, bare) {
  const m = plan.module, profile = profileOf(m.standard, m.class), board = plan.tableTops.find((t) => t.id === m.board), L = D.links(plan), zone = profile?.advisedStraight || profile?.endStraight || 0;
  if (profile?.sideZone && board && !bare) {
    // Closer to the side than the standard allows.
    ctx.save();
    ctx.beginPath(); tracePoints(ctx, board.points, true); ctx.clip();
    ctx.strokeStyle = 'rgba(214, 120, 20, 0.13)'; ctx.lineWidth = 2 * profile.sideZone; ctx.lineCap = 'butt';
    ctx.beginPath();
    for (const [a, b] of sideEdges(board, m.interfaces)) { ctx.moveTo(...a); ctx.lineTo(...b); }
    ctx.stroke();
    ctx.restore();
  }
  for (const c of m.sectionCuts) { ctx.strokeStyle = PLATE; ctx.lineWidth = 1.6 * px; ctx.setLineDash([8 * px, 4 * px, 2 * px, 4 * px]); stroke(ctx, { x: c.a[0], y: c.a[1] }, { x: c.b[0], y: c.b[1] }); ctx.setLineDash([]); }
  for (const f of m.interfaces) {
    const face = profile?.frontEdge ? { ...f, frontEdge: profile.frontEdge } : f;
    if (zone && !bare) { ctx.strokeStyle = ZONE; ctx.lineWidth = 1.3 * px; ctx.setLineDash([6 * px, 4 * px]); stroke(ctx, at(f, -zone, f.width / 2), at(f, -zone, -f.width / 2)); ctx.setLineDash([]); }
    plate(ctx, face, px, 4);
    for (const l of f.lanes) {
      const p = lanePose(f, l.offset), on = L.has(D.endKey(laneId(l.id), 'A')), r = (l.role === 'main' ? 5 : 3.6) * px;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7);
      ctx.fillStyle = on ? PLATE : '#ffffff'; ctx.fill();
      ctx.strokeStyle = on ? PLATE : FREE; ctx.lineWidth = 2 * px; ctx.stroke();
    }
    const t = at(f, 15 * px, 0);
    caption(ctx, f.id, t.x, t.y, px, { size: 13, colour: PLATE });
    if (face.frontEdge && (f.front === 'left' || f.front === 'right')) { const q = at(f, -45 - 14 * px, (f.front === 'left' ? 1 : -1) * (face.frontEdge - 9 * px)); caption(ctx, 'Front', q.x, q.y, px, { size: 11, colour: '#6b4e00' }); }
  }
}
export function drawModuleSelection(ctx, outline, px) {
  ctx.beginPath(); tracePoints(ctx, outline, true);
  ctx.fillStyle = 'rgba(11, 107, 203, 0.13)'; ctx.fill();
  ctx.strokeStyle = COLORS.select; ctx.lineWidth = 2.5 * px; ctx.stroke();
}
