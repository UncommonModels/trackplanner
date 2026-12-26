// Checks an OMRIF object for broken references and geometry before it is offered for
// download (docs/omrif.md section 7, O2 to O4, O6 to O9 and O12).
import { wrap180, headingOf, dist, RAD } from '../core/geom.js';

const angleGap = (a, b) => Math.abs(wrap180(a - b));

export function verifyOmrif(data, { fit = 10 } = {}) {
  const errors = [], { endpoints, connections, parts, sections, stretches = [], vclearancepoints = [] } = data.layout;
  const bad = (check, text, part) => errors.push({ check, text, part: part?.attributes.id, guid: part?.attributes.guid });
  const E = new Map(endpoints.map((e) => [e.id, e])), owner = new Map();
  if (E.size !== endpoints.length) bad('O2', 'Endpoint ids repeat');
  const partIds = new Set(parts.map((p) => p.attributes.id)), sectionIds = new Set(sections.map((s) => s.id));
  if (partIds.size !== parts.length) bad('O2', 'Part ids repeat');
  if (new Set(parts.map((p) => p.attributes.guid)).size !== parts.length) bad('O2', 'Part GUIDs repeat');
  for (const p of parts) {
    for (const id of p['endpoint-ids']) {
      if (!E.has(id)) bad('O2', `Endpoint ${id} does not exist`, p);
      if (owner.has(id)) bad('O2', `Endpoint ${id} belongs to two parts`, p);
      owner.set(id, p);
    }
  }
  for (const e of endpoints) if (!owner.has(e.id)) bad('O2', `Endpoint ${e.id} belongs to no part`);

  const mate = new Map();
  for (const [a, b] of connections) {
    const p = E.get(a), q = E.get(b);
    if (!p || !q) { bad('O2', 'A connection refers to a missing endpoint'); continue; }
    if (mate.has(a) || mate.has(b)) bad('O2', 'An endpoint is connected twice', owner.get(a));
    mate.set(a, b);
    mate.set(b, a);
    const d = dist(p.coord[0], p.coord[1], q.coord[0], q.coord[1]);
    if (d > fit || Math.abs((p.coord[2] || 0) - (q.coord[2] || 0)) > 0.002) bad('O3', `Connected endpoints ${a} and ${b} are apart`, owner.get(a));
    if (d === 0 && angleGap(p.direction + 180, q.direction) > 1.001) bad('O4', `Connected endpoints ${a} and ${b} do not face each other`, owner.get(a));
  }

  for (const p of parts) {
    const has = new Set(p['endpoint-ids']);
    const own = (ids) => { if (ids.some((i) => !has.has(i))) bad('O2', 'Refers to an endpoint of another part', p); };
    for (const q of p.switchpoints || []) own([q.from, q.to]);
    for (const q of p.crossingpoints || []) own([q.from1, q.to1, q.from2, q.to2]);
    for (const r of p.routes) {
      own([r.from, r.to]);
      if (r.section !== undefined && !sectionIds.has(r.section)) bad('O2', 'Refers to a missing section', p);
      if (!E.has(r.from) || !E.has(r.to)) continue;
      let at = E.get(r.from).coord, total = 0;
      const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], (a[2] || 0) - (b[2] || 0));
      r.route.forEach((g, i) => {
        const a = g.p1 || g.cp1, b = g.p2 || g.cp4;
        if (gap(at, a) > 0.002) bad('O6', 'A route is interrupted', p);
        at = b;
        let start;
        if (g.type === 'arc') {
          const [cx, cy] = g.center;
          if (Math.abs(dist(a[0], a[1], cx, cy) - g.radius) > 0.002 || Math.abs(dist(b[0], b[1], cx, cy) - g.radius) > 0.002) bad('O7', 'An arc does not match its centre', p);
          start = g.direction;
          // The centre lies 90 degrees to the left or right of the travel direction.
          const left = wrap180(headingOf(cx - a[0], cy - a[1]) - g.direction) > 0;
          const turn = wrap180(headingOf(b[0] - cx, b[1] - cy) - headingOf(a[0] - cx, a[1] - cy)) * (left ? 1 : -1);
          // Coordinates carry 0.001 mm, which on a short arc is more than 0.01 degree.
          const slack = 0.01 + 0.0015 / (g.radius * RAD);
          if (angleGap(turn, g.angle) > slack) bad('O7', 'An arc does not match its angle', p);
          total += g.radius * g.angle * RAD;
        } else if (g.type === 'bezier') {
          start = headingOf(g.cp2[0] - a[0], g.cp2[1] - a[1]);
          total += bezierLength([a, g.cp2, g.cp3, b]);
        } else {
          start = headingOf(b[0] - a[0], b[1] - a[1]);
          total += dist(a[0], a[1], b[0], b[1]);
        }
        const reach = g.type === 'bezier' ? dist(a[0], a[1], g.cp2[0], g.cp2[1]) : g.type === 'arc' ? Infinity : dist(a[0], a[1], b[0], b[1]);
        if (i === 0 && angleGap(start, E.get(r.from).direction + 180) > 0.01 + 0.0015 / (reach * RAD)) bad('O8', 'A route leaves in the wrong direction', p);
      });
      if (gap(at, E.get(r.to).coord) > 0.002) bad('O6', 'A route does not reach its end', p);
      if (Math.abs(total - r.length) > 0.01) bad('O9', `A route length is off by ${Math.abs(total - r.length).toFixed(3)} mm`, p);
    }
  }
  for (const s of stretches) {
    if (s.length % 2 || s.some((id) => !E.has(id))) bad('O12', 'A stretch is damaged');
    for (let i = 1; i < s.length - 1; i += 2) if (mate.get(s[i]) !== s[i + 1]) bad('O12', 'A stretch skips a connection', owner.get(s[i]));
    for (const id of s) if (owner.get(id)?.switchpoints) bad('O12', 'A stretch runs through a turnout', owner.get(id));
  }
  for (const c of vclearancepoints) if (!partIds.has(c.part1) || !partIds.has(c.part2)) bad('O2', 'A clearance point refers to a missing part');
  return errors;
}

export function bezierLength(p, n = 200) {
  const speed = (t) => {
    const m = 1 - t, f = (k) => 3 * (m * m * (p[1][k] - p[0][k]) + 2 * m * t * (p[2][k] - p[1][k]) + t * t * (p[3][k] - p[2][k]));
    return Math.hypot(f(0), f(1));
  };
  let s = speed(0) + speed(1);
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * speed(i / n);
  return s / (3 * n);
}
