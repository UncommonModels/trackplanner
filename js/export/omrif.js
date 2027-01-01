// OMRIF 1.0 export. See docs/omrif.md; choices made where the format is silent are
// listed in docs/decisions.md.
import { blockTitle } from '../core/blocks.js';
import { norm360 } from '../core/geom.js';
import { chainLength, placeChain, poseOnChain, reverseChain, segLength } from '../core/path.js';
import { geomOf, partOf, links, endKey, residual } from '../core/doc.js';
import { heightsOf } from '../core/heights.js';
import { fitBeziers } from '../core/flex.js';
import { crossings } from '../core/checks.js';
import { uuid5 } from '../core/uuid5.js';
import { verifyOmrif } from './omrif-check.js';

const TYPES = {
  straight: 'straight', expansion: 'straight', curve: 'curve', flex: 'flex', buffer: 'buffer', wye: 'turnout',
  threeway: 'threeway', crossing: 'crossing', doubleSlip: 'slipswitch', singleSlip: 'slipswitch',
  singleCrossover: 'crossover', doubleCrossover: 'crossover', doubleCrossing: 'crossing', turntable: 'turntable',
};
const typeOf = (part) => (part.kind === 'turnout' || part.kind === 'curvedTurnout' ? `turnout-${part.side}` : TYPES[part.kind] || 'unknown');
const lineType = (route) => (route.segs.every((w) => w.t === 'line') ? 'straight' : 'curve');

const r3 = (v) => { const n = Math.round(v * 1e3) / 1e3; return n === 0 ? 0 : n; };
const r6 = (v) => { const n = Math.round(v * 1e6) / 1e6; return n === 0 ? 0 : n; };
const dir = (v) => { const n = r3(norm360(v)); return n >= 360 ? 0 : n; };

/** A second, equally stable id for a piece that has to be written as several parts. */
export function derivedGuid(id, n) {
  if (!n) return id;
  const head = (parseInt(id.slice(0, 8), 16) ^ Math.imul(0x9e3779b9, n)) >>> 0;
  return head.toString(16).padStart(8, '0') + id.slice(8);
}
/** Track of a placed module: the second id is made first, then combined with the placement. */
const guidOf = (p, n) => (p.from ? uuid5(p.from.ns, derivedGuid(p.from.id, n)) : derivedGuid(p.id, n));

/**
 * One entry per OMRIF part. Double track becomes two parts, a helix one per half turn:
 * the format has no type for either, and separate parts keep every program able to follow them.
 */
function unitsOf(doc, piece, H) {
  const part = partOf(doc, piece), g = geomOf(doc, piece), z = (e) => H.z(piece.id, e);
  const base = { piece, part, type: typeOf(part) };
  const end = (e) => ({ key: e, ...g.ends[e], z: z(e) });
  if (part.separate) {
    return g.routes.map((r, n) => ({ ...base, type: lineType(r), guid: guidOf(piece, n), ends: [end(r.from), end(r.to)], routes: [r], covers: (q) => q === r.id }));
  }
  if (piece.helix) {
    const r = g.routes[0], za = z(r.from), zb = z(r.to);
    let s = 0;
    return r.segs.map((w, n) => {
      const s0 = s, s1 = (s += w.len), last = n === r.segs.length - 1;
      const a = n ? { key: `h${n}`, x: w.x1, y: w.y1, h: norm360(w.h1 + 180), z: za + ((zb - za) * s0) / r.len } : end(r.from);
      const b = last ? end(r.to) : { key: `h${n + 1}'`, x: w.x2, y: w.y2, h: w.h2, z: za + ((zb - za) * s1) / r.len };
      return {
        ...base, guid: guidOf(piece, n), ends: [a, b], covers: (q, d) => d >= s0 && (d <= s1 || last), chainNext: !last,
        routes: [{ ...r, from: a.key, to: b.key, segs: [w], len: w.len }],
      };
    });
  }
  return [{ ...base, guid: piece.id, ends: Object.keys(part.ends).map(end), routes: part.kind === 'turntable' ? g.routes.slice(0, 1) : g.routes, covers: () => true }];
}

const bezCache = new WeakMap();
// Clothoids have no counterpart in the format, so they are written as fitted Béziers.
function plainSegs(segs) {
  return segs.flatMap((w) => {
    if (w.t !== 'clo') return [w];
    let fit = bezCache.get(w.src);
    if (!fit) {
      const base = placeChain([w.src], { x: 0, y: 0, h: 0 });
      bezCache.set(w.src, (fit = fitBeziers((s) => poseOnChain(base, s), segLength(w.src))));
    }
    return placeChain(fit, { x: w.x1, y: w.y1, h: w.h1 });
  });
}

/** Side of a diverging route for a train entering at `end`: 1 left, -1 right, with its sharpness. */
function divergence(part, route, end) {
  const segs = route.from === end ? route.segs : reverseChain(route.segs);
  const g = segs.find((q) => q.t === 'arc');
  return g ? { side: Math.sign(g.a), k: 1 / g.r } : { side: 0, k: 0 };
}
function switchLegs(part) {
  const out = [];
  for (const e of Object.keys(part.ends)) {
    const rs = part.routes.filter((r) => r.from === e || r.to === e);
    if (rs.length < 2) continue;
    const side = rs.map((r) => (r.leg === 'through' ? { side: 0, k: 0 } : divergence(part, r, e)));
    rs.forEach((r, i) => {
      const s = side[i], rivals = side.filter((q) => q.side === s.side);
      let leg = s.side === 0 ? 'N' : s.side > 0 ? 'L' : 'R';
      if (leg !== 'N' && rivals.length > 1 && s.k >= Math.max(...rivals.map((q) => q.k))) leg += leg;
      out.push({ from: e, to: r.from === e ? r.to : r.from, leg });
    });
  }
  return out;
}

/** Build the OMRIF object. options: {partNumbers: use the part number where there is no label}. */
export function buildOmrif(doc, { partNumbers = false } = {}) {
  const H = heightsOf(doc), L = links(doc);
  const pieces = [...doc.pieces].sort((a, b) => (a.id < b.id ? -1 : 1));
  const units = pieces.flatMap((p) => unitsOf(doc, p, H)), byPiece = new Map();
  units.forEach((u, i) => { u.id = i; (byPiece.get(u.piece.id) || byPiece.set(u.piece.id, []).get(u.piece.id)).push(u); });

  let x1 = 0, y1 = 0, [x2, y2] = doc.settings.workArea;
  for (const p of pieces) {
    const b = geomOf(doc, p).box;
    x1 = Math.min(x1, b.x1); y1 = Math.min(y1, b.y1); x2 = Math.max(x2, b.x2); y2 = Math.max(y2, b.y2);
  }
  const dx = x1 < 0 ? -Math.floor(x1) : 0, dy = y1 < 0 ? -Math.floor(y1) : 0;
  const at = (x, y, z) => [r3(x + dx), r3(y + dy), ...(z === undefined ? [] : [r3(z)])];

  const endpoints = [], idOf = new Map();
  for (const u of units) for (const e of u.ends) {
    e.id = endpoints.length;
    idOf.set(endKey(u.piece.id, e.key), e.id);
    endpoints.push({ id: e.id, coord: at(e.x, e.y, e.z), direction: dir(e.h) });
  }
  const connections = [];
  const link = (a, b, exact) => {
    if (exact) {
      endpoints[b].coord = [...endpoints[a].coord];
      endpoints[b].direction = dir(endpoints[a].direction + 180);
    }
    connections.push(a < b ? [a, b] : [b, a]);
  };
  for (const j of doc.joints) {
    const r = residual(doc, j), [a, b] = [idOf.get(endKey(...j.a)), idOf.get(endKey(...j.b))].sort((p, q) => p - q);
    // Below output precision both sides are the same point and must be written alike.
    link(a, b, r.distance < 4e-4 && r.angle < 4e-4);
  }
  units.forEach((u, i) => { if (u.chainNext) link(u.ends[1].id, units[i + 1].ends[0].id, true); });
  connections.sort((a, b) => a[0] - b[0]);

  const sectionNo = new Map(doc.sections.map((s, i) => [s.id, i])), sectionLen = doc.sections.map(() => 0);

  const parts = units.map((u) => {
    const { piece, part } = u, width = part.gauge;
    const attributes = { id: u.id, guid: u.guid, type: u.type, bridge: piece.style === 'bridge', hidden: piece.style === 'hidden' };
    const label = piece.label || (partNumbers ? part.number : '');
    if (label) attributes.label = label;
    const lines = [], arcs = [], beziers = [], seen = new Set();
    const local = (key) => u.ends.find((e) => e.key === key);
    const routes = u.routes.map((r) => {
      const a = local(r.from), b = local(r.to), segs = plainSegs(r.segs), route = [];
      let s = 0, p1 = endpoints[a.id].coord;
      segs.forEach((w, i) => {
        s += w.len;
        const p2 = i === segs.length - 1 ? endpoints[b.id].coord : at(w.x2, w.y2, a.z + ((b.z - a.z) * s) / r.len);
        let seg;
        if (w.t === 'line') {
          seg = { type: 'line', p1, p2 };
          once(seen, p1, p2, () => lines.push({ p1, p2, width }));
        } else if (w.t === 'arc') {
          const o = { p1, p2, center: at(w.cx, w.cy), radius: r6(w.r), angle: r6(Math.abs(w.a)), direction: dir(w.h1) };
          seg = { type: 'arc', ...o };
          once(seen, p1, p2, () => arcs.push({ ...o, width }));
        } else {
          const o = { cp1: p1, cp2: at(...w.p[1]), cp3: at(...w.p[2]), cp4: p2 };
          seg = { type: 'bezier', ...o };
          once(seen, p1, p2, () => beziers.push({ ...o, width }));
        }
        route.push(seg);
        p1 = p2;
      });
      const out = { from: a.id, to: b.id, 'direction-of-travel': 'both', length: r3(chainLength(segs.map((w) => w.src))) };
      const sec = sectionNo.get(piece.sections?.[r.id]);
      if (sec !== undefined) { out.section = sec; sectionLen[sec] += out.length; }
      out.route = route;
      return out;
    });
    const drawing = {};
    if (lines.length) drawing.lines = lines;
    if (arcs.length) drawing.arcs = arcs;
    if (beziers.length) drawing.beziers = beziers;
    const out = { attributes, drawing, 'endpoint-ids': u.ends.map((e) => e.id), routes };
    const legs = part.kind === 'turntable' ? [] : switchLegs(part);
    if (legs.length) out.switchpoints = legs.map((q) => ({ from: local(q.from).id, to: local(q.to).id, leg: q.leg }));
    if (part.crossings) {
      out.crossingpoints = part.crossings.map((pair) => {
        const [m, n] = pair.map((id) => u.routes.find((r) => r.id === id));
        return { from1: local(m.from).id, to1: local(m.to).id, from2: local(n.from).id, to2: local(n.to).id };
      });
    }
    return out;
  });

  const layout = {
    attributes: { units: 'mm', length: r3(Math.max(1, Math.ceil(x2) + dx)), width: r3(Math.max(1, Math.ceil(y2) + dy)) },
    endpoints, connections, parts,
    sections: doc.sections.map((s, i) => ({ id: i, name: s.block || s.name ? blockTitle(s) : '', length: r3(sectionLen[i]) })),
  };
  const stretches = stretchesOf(parts, connections);
  if (stretches.length) layout.stretches = stretches;
  const clear = crossings(doc).map((c) => {
    const pick = (id, route, s) => byPiece.get(id).find((u) => u.covers(route, s)).id;
    const [p, q] = [pick(c.a, c.ra, c.sa), pick(c.b, c.rb, c.sb)].sort((a, b) => a - b);
    return { part1: p, part2: q, pos: at(c.x, c.y), clearance: r3(c.dz) };
  }).sort((a, b) => a.part1 - b.part1 || a.part2 - b.part2 || a.pos[0] - b.pos[0] || a.pos[1] - b.pos[1]);
  if (clear.length) layout.vclearancepoints = clear;
  return { version: '1.0', layout };
}
function once(seen, a, b, add) {
  const k = [a.join(), b.join()].sort().join('|');
  if (!seen.has(k)) { seen.add(k); add(); }
}

function stretchesOf(parts, connections) {
  const mate = new Map(), owner = new Map(), out = [], used = new Set();
  for (const [a, b] of connections) { mate.set(a, b); mate.set(b, a); }
  const plain = parts.filter((p) => p['endpoint-ids'].length === 2 && !p.switchpoints);
  for (const p of plain) for (const e of p['endpoint-ids']) owner.set(e, p);
  const through = (p, e) => p['endpoint-ids'].find((x) => x !== e);
  for (const p of plain) {
    if (used.has(p)) continue;
    // Walk back to where the run begins; a closed loop simply begins here.
    let first = p, enter = p['endpoint-ids'][0];
    for (;;) {
      const m = mate.get(enter), q = owner.get(m);
      if (!q || q === p) break;
      first = q;
      enter = through(q, m);
    }
    if (owner.get(mate.get(enter)) === p) { first = p; enter = p['endpoint-ids'][0]; }
    const run = [];
    for (let q = first, e = enter; q && !used.has(q);) {
      used.add(q);
      const x = through(q, e);
      run.push(e, x);
      e = mate.get(x);
      q = owner.get(e);
    }
    out.push(run);
  }
  return out;
}

/** What this plan contains that the format cannot carry. */
export function lossesOf(doc) {
  const out = [];
  if (doc.pieces.length) out.push('part numbers and manufacturers', 'scale and gauge');
  if (doc.layers.length > 1) out.push('layers');
  if (doc.tableTops.length) out.push('table tops');
  if (doc.terrain?.some((o) => o.kind === 'hill')) out.push('hills and valleys');
  if (doc.terrain?.some((o) => o.kind !== 'hill')) out.push('lakes and rivers');
  if (doc.shapes.length) out.push('lines, surfaces and structures');
  if (doc.texts.length) out.push('text');
  if (doc.dimensions.length) out.push('dimensions');
  if (doc.images.length) out.push('background images');
  if (doc.heights.length) out.push('which heights are fixed');
  if (doc.joints.some((j) => j.isolated)) out.push('insulated joints, except where blocks change');
  if (doc.pieces.some((p) => p.style === 'embankment')) out.push('embankments');
  if (doc.pieces.some((p) => p.glued)) out.push('glued track');
  if (doc.sections.length) out.push('block colours and purposes');
  if (doc.meta.notes) out.push('plan notes');
  out.push('radius, grade and clearance limits');
  return out;
}

/** {text, errors, data}. Nothing should be downloaded when there are errors. */
export function exportOmrif(doc, options) {
  const data = buildOmrif(doc, options), errors = verifyOmrif(data);
  return { data, errors, text: write(data) };
}
// One list item per line: compact, yet readable and easy to compare.
function write(data) {
  const { version, layout } = data;
  const body = Object.entries(layout).map(([k, v]) => {
    if (!Array.isArray(v)) return `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`;
    return `  ${JSON.stringify(k)}: [${v.length ? `\n${v.map((x) => `   ${JSON.stringify(x)}`).join(',\n')}\n  ` : ''}]`;
  });
  return `{\n "version": ${JSON.stringify(version)},\n "layout": {\n${body.join(',\n')}\n }\n}\n`;
}
