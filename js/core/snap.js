// Finding the open end that dragged track should jump to.
import { wrap180, joinMove } from './geom.js';
import { endsFit, partOf, pieceOf } from './doc.js';

export const SNAP_ANGLE = 60;
/** Capture distance in mm for a gauge at a screen scale (px per mm). */
export const captureDistance = (gauge, scale) => Math.min(40 / scale, Math.max(10 / scale, 1.2 * gauge));

/**
 * moving: [{id, end, x, y, h, part}], fixed: [{id, end, x, y, h}] (open ends outside the group).
 * held: the previous result, kept until it is 1.25 capture distances away.
 */
export function findSnap(doc, moving, fixed, scale, { held = null, pointer = null } = {}) {
  let best = null;
  for (const m of moving) {
    const cap = captureDistance(m.part.gauge, scale), reach = cap * 1.25;
    for (const f of fixed) {
      const dx = Math.abs(f.x - m.x), dy = Math.abs(f.y - m.y);
      if (dx > reach || dy > reach) continue;
      const d = Math.hypot(dx, dy), a = Math.abs(wrap180(f.h + 180 - m.h));
      const keep = held && held.m.id === m.id && held.m.end === m.end && held.f.id === f.id && held.f.end === f.end;
      if (d > (keep ? reach : cap) || a > SNAP_ANGLE) continue;
      if (!endsFit(doc.settings, m.part, m.end, partOf(doc, pieceOf(doc, f.id)), f.end)) continue;
      const near = pointer ? Math.hypot(m.x - pointer[0], m.y - pointer[1]) : 0;
      const score = d / cap + a / SNAP_ANGLE - (keep ? 0.5 : 0);
      if (!best || score < best.score - 1e-6 || (score < best.score + 1e-6 && near < best.near)) best = { m, f, score, near };
    }
  }
  return best && { m: best.m, f: best.f, move: joinMove(best.m, best.f) };
}
