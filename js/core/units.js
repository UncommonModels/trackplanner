// Lengths are always stored in millimetres; this module only reads and writes text.
export const UNITS = {
  mm: { label: 'Millimetres', per: 1, sign: 'mm' },
  cm: { label: 'Centimetres', per: 10, sign: 'cm' },
  inch: { label: 'Inches, decimal', per: 25.4, sign: 'in' },
  frac: { label: 'Inches, fractions', per: 25.4, sign: 'in' },
  ft: { label: 'Feet and inches', per: 25.4, sign: '' },
};
export const isImperial = (unit) => unit === 'inch' || unit === 'frac' || unit === 'ft';
/** Inches where people use them, millimetres elsewhere. */
export function unitForLocale(tag) {
  try { return ['US', 'LR', 'MM'].includes(new Intl.Locale(tag).maximize().region) ? 'inch' : 'mm'; } catch { return 'mm'; }
}
const FEET = 304.8;
/** Grid sizes in mm that are round numbers in a unit. */
export const gridSizes = (unit) => (unit === 'ft' ? [25.4, 50.8, 76.2, 152.4, FEET, 2 * FEET] : isImperial(unit) ? [25.4 / 8, 25.4 / 4, 12.7, 25.4, 50.8, 76.2, 152.4, FEET] : [1, 5, 10, 20, 50, 100, 200, 500]);
/** Minor grid step and minor steps per major line. chosen: 0 for automatic. scale: px per mm. */
export function gridStep(unit, scale, chosen = 0) {
  if (chosen > 0) { const each = isImperial(unit) ? (chosen < 25.3 ? Math.round(25.4 / chosen) : chosen < FEET ? Math.round(FEET / chosen) : 5) : 10; return { minor: chosen, major: chosen * each, each }; }
  const steps = isImperial(unit) ? [[25.4 / 8, 8], [25.4 / 4, 4], [25.4, 12], [76.2, 4], [FEET, 5], [5 * FEET, 4]] : [[1, 10], [5, 10], [10, 10], [50, 10], [100, 10], [500, 4]];
  const [minor, each] = steps.find(([m]) => m * scale >= 9) || steps[steps.length - 1];
  return { minor, major: minor * each, each };
}
/** A dimension from a catalogue: as published in mm, rounded in other units. */
export const formatExact = (mm, unit = 'mm') => (unit === 'mm' ? `${+mm.toFixed(2)} mm` : unit === 'cm' ? `${+(mm / 10).toFixed(3)} cm` : formatLength(mm, unit, 1));
/** Very small gaps, for which fractions would read 0. */
export const formatFine = (mm, unit = 'mm') => (isImperial(unit) ? `${(mm / 25.4).toFixed(4)} in` : `${mm.toFixed(3)} mm`);
const SUFFIX = { mm: 1, cm: 10, m: 1000, in: 25.4, inch: 25.4, inches: 25.4, '"': 25.4, '″': 25.4, ft: 304.8, "'": 304.8, '′': 304.8 };
const NUM = String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d*)?|[.,]\d+)`;
const TERM = new RegExp(String.raw`^(${NUM})\s*(mm|cm|m|inches|inch|in|ft|"|″|'|′)?\s*`);
const PARTIAL = /^\s*[-+]?\s*$|\d+\s+\d*$|\/\s*$|[.,]$|\d\s*[cmifn]$/;

function number(t) {
  const f = t.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
  if (f) return +f[3] === 0 ? NaN : (f[1] ? +f[1] : 0) + f[2] / f[3];
  return Number(t.replace(',', '.'));
}

/** Read a length. {ok, mm} when valid, otherwise {ok: false, partial} (partial: still being typed). */
export function parseLength(text, unit = 'mm') {
  let t = String(text).trim(), sign = 1;
  const bad = () => ({ ok: false, partial: PARTIAL.test(String(text)) });
  if (/^[-+−]/.test(t)) { if (t[0] !== '+') sign = -1; t = t.slice(1).trim(); }
  let total = 0, last = Infinity, n = 0;
  while (t) {
    const m = t.match(TERM);
    if (!m) return bad();
    const v = number(m[1]);
    if (!Number.isFinite(v)) return bad();
    // After feet, a bare number means inches.
    const per = m[2] ? SUFFIX[m[2]] : n ? (last === 304.8 ? 25.4 : NaN) : UNITS[unit].per;
    if (n && !(per < last)) return bad();
    total += v * per;
    last = per;
    n++;
    t = t.slice(m[0].length);
    if (!m[2] && t) return bad();
  }
  // Rounded so that 192 inches are 4876.8 mm and not a hair less.
  return n ? { ok: true, mm: Math.round(sign * total * 1e9) / 1e9 } : bad();
}
export function parseNumber(text) {
  const t = String(text).trim().replace(',', '.').replace('−', '-').replace(/\s*[°%‰]$/, '');
  if (/^[-+]?(\d+\.?\d*|\.\d+)$/.test(t)) return { ok: true, value: Number(t) };
  return { ok: false, partial: /^[-+]?\.?$/.test(t) };
}

function fraction(inches) {
  let whole = Math.floor(inches), n = Math.round((inches - whole) * 32), d = 32;
  if (n === 32) { whole++; n = 0; }
  while (n && n % 2 === 0) { n /= 2; d /= 2; }
  return n ? `${whole ? `${whole} ` : ''}${n}/${d}` : `${whole}`;
}
export function formatLength(mm, unit = 'mm', decimals = 1, withUnit = true) {
  const neg = mm < 0 ? '-' : '', a = Math.abs(mm);
  if (unit === 'frac') { const t = fraction(a / 25.4); return (t === '0' ? '' : neg) + t + (withUnit ? '"' : ''); }
  if (unit === 'ft') {
    let ft = Math.floor(a / 304.8 + 1e-9), inch = fraction(Math.max(0, a / 25.4 - ft * 12));
    if (inch === '12') { ft++; inch = '0'; }
    return `${ft || inch !== '0' ? neg : ''}${ft ? `${ft}' ` : ''}${inch}"`;
  }
  const u = UNITS[unit], places = unit === 'mm' ? decimals : unit === 'cm' ? decimals + 1 : decimals + 2;
  const t = (a / u.per).toFixed(places);
  return (Number(t) === 0 ? '' : neg) + t + (withUnit ? ` ${u.sign}` : '');
}
/** Text for editing a value: about a thousandth of a millimetre. */
export function editLength(mm, unit = 'mm') {
  if (unit === 'frac' || unit === 'ft') {
    const t = formatLength(mm, unit), back = parseLength(t, unit);
    if (back.ok && Math.abs(back.mm - mm) < 1e-6) return t;
    return `${+(mm / 25.4).toFixed(4)} in`;
  }
  return `${+(mm / UNITS[unit].per).toFixed(unit === 'mm' ? 3 : 4)}`;
}
export function formatArea(mm2, unit = 'mm') {
  return unit === 'mm' || unit === 'cm' ? `${(mm2 / 1e6).toFixed(2)} m²` : `${(mm2 / 304.8 ** 2).toFixed(2)} sq ft`;
}
