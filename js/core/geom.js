// Plan geometry basics. Millimetres, x right, y down; headings in degrees,
// 0 = up the screen, increasing counterclockwise.

export const RAD = Math.PI / 180;

// Multiples of 90 are exact, so square layouts stay free of 1e-14 noise.
export function sind(a) {
  const m = ((a % 360) + 360) % 360;
  if (m === 0 || m === 180) return 0;
  if (m === 90) return 1;
  if (m === 270) return -1;
  return Math.sin(m * RAD);
}
export function cosd(a) {
  const m = ((a % 360) + 360) % 360;
  if (m === 90 || m === 270) return 0;
  if (m === 0) return 1;
  if (m === 180) return -1;
  return Math.cos(m * RAD);
}
export const tand = (a) => Math.tan(a * RAD);

export const wrap180 = (a) => {
  const w = ((((a + 180) % 360) + 360) % 360) - 180;
  return w === -180 ? 180 : w;
};
export const norm360 = (a) => {
  const m = ((a % 360) + 360) % 360;
  return m === 360 ? 0 : m;
};

export const forward = (h) => [-sind(h), -cosd(h)];
export const leftOf = (h) => [-cosd(h), sind(h)];
export const headingOf = (dx, dy) => norm360(Math.atan2(-dx, -dy) / RAD);
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

/** Place a local pose {f, l, turn} in the frame of a world pose {x, y, h}. */
export function compose(pose, local) {
  const s = sind(pose.h), c = cosd(pose.h);
  return {
    x: pose.x - s * local.f - c * local.l + 0,
    y: pose.y - c * local.f + s * local.l + 0,
    h: norm360(pose.h + local.turn),
  };
}

/** World point expressed as [forward, left] in the frame of a pose. */
export function toLocal(pose, x, y) {
  const s = sind(pose.h), c = cosd(pose.h);
  const dx = x - pose.x, dy = y - pose.y;
  return [-s * dx - c * dy, -c * dx + s * dy];
}

/** Pose of a frame whose local pose `local` must land on world pose `target`. */
export function solveFrame(local, target) {
  const h = norm360(target.h - local.turn);
  const o = compose({ x: 0, y: 0, h }, local);
  return { x: target.x - o.x, y: target.y - o.y, h };
}

/** Rotate by `rot` degrees counterclockwise on screen about `from`, then carry `from` to `to`. */
export const makeMove = (rot, from, to = from) => ({
  rot, px: from[0], py: from[1], qx: to[0], qy: to[1], s: sind(rot), c: cosd(rot),
});
export function movePoint(m, x, y) {
  const dx = x - m.px, dy = y - m.py;
  return [m.qx + dx * m.c + dy * m.s, m.qy - dx * m.s + dy * m.c];
}
export function movePose(m, p) {
  const [x, y] = movePoint(m, p.x, p.y);
  return { ...p, x, y, h: norm360(p.h + m.rot) };
}
/** Movement that brings moving end `m` onto fixed end `f`, face to face. */
export const joinMove = (m, f) =>
  makeMove(wrap180(f.h + 180 - m.h), [m.x, m.y], [f.x, f.y]);

export function polygonArea(pts) {
  let a = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    a += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1];
  }
  return Math.abs(a) / 2;
}
export function pointInPolygon(pts, x, y) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/** Closest point of a segment: {d, t, x, y}. */
export function nearestOnSegment(ax, ay, bx, by, x, y) {
  const dx = bx - ax, dy = by - ay, q = dx * dx + dy * dy;
  const t = q ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / q)) : 0;
  const px = ax + t * dx, py = ay + t * dy;
  return { d: Math.hypot(x - px, y - py), t, x: px, y: py };
}
export function segmentCross(a, b, c, d) {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1];
  const q = rx * sy - ry * sx;
  if (Math.abs(q) < 1e-12) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / q;
  const w = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / q;
  return t >= 0 && t <= 1 && w >= 0 && w <= 1 ? { t, w, x: a[0] + t * rx, y: a[1] + t * ry } : null;
}

export const emptyBox = () => ({ x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity });
export function growBox(b, x, y) {
  if (x < b.x1) b.x1 = x;
  if (y < b.y1) b.y1 = y;
  if (x > b.x2) b.x2 = x;
  if (y > b.y2) b.y2 = y;
  return b;
}
export function joinBox(a, b) {
  growBox(a, b.x1, b.y1);
  return growBox(a, b.x2, b.y2);
}
export const boxOk = (b) => b.x2 >= b.x1;
export const boxesMeet = (a, b, pad = 0) =>
  a.x1 - pad <= b.x2 && a.x2 + pad >= b.x1 && a.y1 - pad <= b.y2 && a.y2 + pad >= b.y1;
