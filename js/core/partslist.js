import { isImperial } from './units.js';
import { partOf, geomOf, maxLength, layerOf } from './doc.js';

/** Rows of the parts list. options: {pieces, byLayer}. */
export function partsList(doc, { pieces = doc.pieces, byLayer = false } = {}) {
  const rows = new Map();
  let length = 0, turnouts = 0;
  for (const p of pieces) {
    const part = partOf(doc, p), g = geomOf(doc, p), layer = byLayer ? layerOf(doc, p)?.name || '' : '';
    const len = part.separate ? g.routes.reduce((n, r) => n + r.len, 0) : g.len;
    const key = `${layer}|${part.id}`;
    let r = rows.get(key);
    if (!r) rows.set(key, (r = { layer, part, system: part.system, number: part.number, name: part.name, count: 0, placed: 0, total: 0, ids: [], cuts: new Set() }));
    r.placed++;
    r.total += len;
    r.ids.push(p.id);
    if (p.cutOf && part.kind !== 'flex') r.cuts.add(p.cutOf); else r.count++;
    length += len;
    if (['turnout', 'wye', 'threeway', 'curvedTurnout', 'doubleSlip', 'singleSlip', 'doubleCrossover'].includes(part.kind)) turnouts++;
  }
  const list = [...rows.values()].map(({ cuts, ...r }) => {
    r.count += cuts.size;
    r.each = r.part.length;
    if (r.part.kind === 'flex') {
      r.each = maxLength(doc.settings, r.part);
      r.stock = Math.ceil(r.total / r.each - 1e-9);
      r.count = Math.max(r.stock, r.placed);
    }
    return r;
  });
  list.sort((a, b) => a.layer.localeCompare(b.layer) || a.system.localeCompare(b.system) || a.number.localeCompare(b.number, undefined, { numeric: true }));
  return { rows: list, packs: packsFor(list), length, turnouts, pieces: pieces.length };
}

/** Packs to buy for pieces that have no order number of their own. */
function packsFor(rows) {
  const packs = new Map();
  for (const r of rows) {
    const k = r.part.pack;
    if (!k || k.included) continue;
    const id = `${r.system}|${k.number}`, q = packs.get(id) || { system: r.system, number: k.number, count: 0, of: new Map() };
    q.of.set(r.number, (q.of.get(r.number) || 0) + r.count);
    q.count = Math.max(q.count, Math.ceil(q.of.get(r.number) / k.per));
    packs.set(id, q);
  }
  return [...packs.values()].map((q) => ({ ...q, of: [...q.of.keys()] }));
}
export function packNote(part) {
  if (!part.pack) return '';
  return part.pack.included ? `comes with ${part.pack.number}` : `in pack ${part.pack.number}${part.pack.per > 1 ? `, ${part.pack.per} per pack` : ''}`;
}

/** Spreadsheets get plain numbers, so every inch unit becomes decimal inches. */
function table(list, byLayer, unit = 'mm') {
  const [per, sign, places] = isImperial(unit) ? [25.4, 'in', 3] : unit === 'cm' ? [10, 'cm', 3] : [1, 'mm', 2], L = (v) => +(v / per).toFixed(places);
  const HEAD = ['System', 'Part number', 'Name', 'Buy', 'Placed', `Length each (${sign})`, `Total length (${sign})`, 'Note'];
  const head = byLayer ? ['Layer', ...HEAD] : HEAD;
  return [head, ...list.rows.map((r) => {
    const c = [r.system, r.number === r.name ? '' : r.number, r.name, r.count, r.placed, L(r.each), L(r.total), packNote(r.part)];
    return byLayer ? [r.layer, ...c] : c;
  })];
}
// A leading = + - or @ would run as a formula in a spreadsheet.
const safe = (v) => (typeof v === 'string' && /^[=+\-@\t]/.test(v) ? `'${v}` : String(v));
export const toCsv = (list, byLayer, unit) =>
  `${table(list, byLayer, unit).map((r) => r.map((v) => `"${safe(v).replace(/"/g, '""')}"`).join(',')).join('\r\n')}\r\n`;
export const toTsv = (list, byLayer, unit) => table(list, byLayer, unit).map((r) => r.map((v) => safe(v).replace(/[\t\r\n]/g, ' ')).join('\t')).join('\n');
