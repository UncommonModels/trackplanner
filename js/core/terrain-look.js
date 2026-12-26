// Colours and lines of terrain for all flat drawings: screen, SVG and print share them.
import { GROUNDS, terrainArt } from './terrain.js';
import { formatLength } from './units.js';

/** Base colour, and the veil that every contour step adds to it. */
const LOOK = {
  grass: ['#d3e2b8', 'rgba(128,112,48,0.13)'], rock: ['#d9d6cf', 'rgba(82,74,62,0.12)'], sand: ['#f0e3bf', 'rgba(158,112,40,0.11)'],
  earth: ['#dcc7a6', 'rgba(104,66,28,0.12)'], snow: ['#f4f8fa', 'rgba(96,124,158,0.10)'],
};
export const LINE = { low: '#5f7d8c', shade: '#6d5f33', light: '#ffffff', shore: '#3d7ea6', water: '#a8d3ea', shallow: '#cde8f3', flow: '#5c9dc0' };
export const DEEP = 'rgba(44,84,84,0.12)';
export const lookOf = (o) => LOOK[o.ground] || LOOK.grass;
export const groundColour = (o) => (GROUNDS[o.ground] || GROUNDS.grass)[1];

export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const shades = new WeakMap();
/** Sides of a contour that face the light (upper left) and those that do not: [[points], ...] each. */
export function lit(line) {
  let r = shades.get(line);
  if (r) return r;
  const parts = [[], []], n = line.points.length;
  let was = -1;
  for (let i = 0; i < n; i++) {
    const a = line.points[i], b = line.points[(i + 1) % n];
    // Higher ground is on the right of the line, so it falls away to the left: (dy, -dx).
    const side = -(b[1] - a[1]) + (b[0] - a[0]) > 0 ? 0 : 1;
    if (side !== was) parts[side].push([a]);
    parts[side].at(-1).push(b);
    was = side;
  }
  shades.set(line, (r = parts));
  return r;
}
/** Where heights are written: on the longest line of each level, at its lower right. */
export function labelsOf(art, unit) {
  const best = new Map();
  for (const l of art.lines) if (!best.has(l.level) || best.get(l.level).points.length < l.points.length) best.set(l.level, l);
  return [...best.values()].map((l) => {
    const i = l.points.reduce((m, p, k) => (p[0] * 0.3 + p[1] > l.points[m][0] * 0.3 + l.points[m][1] ? k : m), 0), n = l.points.length, a = l.points[(i + n - 2) % n], b = l.points[(i + 2) % n];
    let turn = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
    if (turn > 90) turn -= 180;
    if (turn <= -90) turn += 180;
    let len = 0;
    l.points.forEach((p, k) => { const q = l.points[(k + 1) % n]; len += Math.hypot(q[0] - p[0], q[1] - p[1]); });
    return { x: l.points[i][0], y: l.points[i][1], turn, len, level: l.level, text: formatLength(l.level, unit).replace(/(\.\d*?)0+(?=\D|$)/, '$1').replace(/\.(?=\D|$)/, '') };
  }).toSorted((a, b) => Math.abs(a.level) - Math.abs(b.level));
}
/** Arrows along a river: [[x, y, angle]] in radians. */
export function flowOf(line, every = 140) {
  const out = [];
  let run = every * 0.6;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    run += d;
    if (run >= every && d) { run = 0; out.push([b[0], b[1], Math.atan2(b[1] - a[1], b[0] - a[0]), b[2]]); }
  }
  return out;
}
export { terrainArt };
