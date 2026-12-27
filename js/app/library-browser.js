// The picker for track: chips for the scale, then makers with their lines of track.
import { h, $, dialog } from './dom.js';
import { SCALES, scaleName } from '../core/doc.js';

/** Other ways to write a scale. */
const ALSO = { H0: ['ho', 'oo', '00'], 0: ['o'], O: ['0'], H0e: ['hoe'], H0m: ['hom'], H0i: ['hoi'] };
const plain = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** British OO runs on H0 track, so both share one chip. */
const family = (scale) => (scale === '00' ? 'H0' : scale);
const wordsOf = (scale) => [plain(scale), ...(ALSO[scale] || [])];
const SCALE_WORDS = new Set(Object.keys(SCALES).flatMap((s) => wordsOf(family(s))));
const ANY = 'Any scale';
/** Scales shown at once. The others wait behind "More". */
const COMMON = new Set(['Z', 'N', 'TT', 'H0', 'S', 'O', 'G']);

export function matches(lib, text) {
  const all = plain(`${lib.name} ${lib.line} ${lib.maker || lib.manufacturer} scale gauge track`);
  // "N" means the scale, not every name with an n in it.
  return plain(text).split(/\s+/).filter(Boolean).every((w) => (SCALE_WORDS.has(w) ? lib.scale === ANY || wordsOf(family(lib.scale)).includes(w) : all.includes(w)));
}
/** Libraries to offer: the index, and the visitor's own parts once there are any. */
export function offered(app) {
  const mine = app.libs.get('my')?.parts.length || app.openLibs.includes('my');
  return [...app.libraryIndex, ...(mine ? [{ id: 'my', name: 'My parts', line: 'My parts', maker: 'Your own', scale: ANY, look: 'turnout' }] : [])];
}
/** Scales that have track, the plan's own first, then from small to large. */
export function scalesOf(app) {
  const now = family(app.doc.settings.scale), have = new Set(app.libraryIndex.map((l) => family(l.scale)));
  return Object.keys(SCALES).filter((s) => have.has(s)).sort((a, b) => (b === now) - (a === now) || SCALES[b][0] - SCALES[a][0]);
}

/** A short stretch of track from above: enough to tell roadbed track from plain track. */
function picture(look) {
  const g = [], ties = (y, x = 4, to = 64) => { for (let i = x; i < to; i += 6) g.push(`<rect x="${i}" y="${y - 6}" width="3" height="12" class="tie"/>`); }, rail = (y) => g.push(`<path d="M2 ${y}h64" class="rl"/>`);
  const bed = (y, t) => g.push(`<rect x="1" y="${y}" width="66" height="${t}" rx="1" class="bed"/>`), line = (y) => { ties(y); rail(y - 3.5); rail(y + 3.5); };
  if (look === 'street') { bed(3, 20); for (const y of [9.5, 16.5]) rail(y); g.push('<path d="M23 3v20M45 3v20" class="seam"/>'); }
  else if (look === 'double') { bed(0, 26); line(6.5); line(19.5); }
  else if (look === 'flex' || look === 'turnout') {
    if (look === 'turnout') line(18);
    const c = look === 'flex' ? 'M2 20C24 20 40 8 66 6' : 'M2 18C24 18 40 12 66 5';
    g.push(`<path d="${c}" class="tie" fill="none" stroke-width="11" stroke-dasharray="3 3"/><path d="${c}" class="rl" stroke-width="8.4"/><path d="${c}" class="gap"/>`);
  } else {
    if (look !== 'plain') bed(3, 20);
    line(13);
    if (look === 'three') rail(13);
    if (look === 'studs') for (let i = 8.5; i < 64; i += 6) g.push(`<circle cx="${i}" cy="13" r="1" class="stud"/>`);
  }
  const box = h('span', { class: 'lib-pic', 'aria-hidden': 'true' });
  box.innerHTML = `<svg width="68" height="26" viewBox="0 0 68 26">${g.join('')}</svg>`;
  return box;
}

export async function browseLibraries(app, opener) {
  const status = h('p', { class: 'sr-only', role: 'status' }), box = h('div', { class: 'lib-all' }), scales = scalesOf(app), now = family(app.doc.settings.scale);
  const name = (s) => scaleName(s === now ? app.doc.settings.scale : s), search = h('input', { type: 'search', placeholder: 'Search all track', 'aria-label': 'Search all track', autocomplete: 'off' });
  let scale = scales.includes(now) ? now : '';
  const chip = (value, label) => h('label', { class: 'chip' }, h('input', { type: 'radio', name: 'lib-scale', value, checked: value === scale, onchange: () => { scale = value; search.value = ''; show(); } }), h('span', null, label));
  const chips = h('div', { class: 'chips', role: 'radiogroup', 'aria-label': 'Scale' }, chip('', 'All'), scales.map((s) => chip(s, name(s))));
  const more = h('button', { type: 'button', class: 'chip-more', 'aria-expanded': 'false', onclick: () => fold(more.getAttribute('aria-expanded') === 'true') });
  const fold = (yes) => {
    for (const i of chips.querySelectorAll('input')) i.parentElement.hidden = yes && !!i.value && !COMMON.has(i.value) && i.value !== now && !i.checked;
    more.textContent = yes ? 'More' : 'Fewer';
    more.setAttribute('aria-expanded', String(!yes));
  };
  if (scales.some((s) => !COMMON.has(s))) chips.append(more);
  fold(true);
  const row = (l) => {
    const state = h('span', { class: 'state', 'aria-hidden': 'true' }), draw = () => { state.textContent = tick.checked ? '✓ Added' : 'Add'; };
    const tick = h('input', { type: 'checkbox', value: l.id, checked: app.openLibs.includes(l.id), 'aria-label': l.name, onchange: async () => {
      draw();
      if (!tick.checked) { app.closeLibrary(l.id); status.textContent = `${l.name} removed`; return; }
      try { await app.openLibrary(l.id); status.textContent = `${l.name} added`; } catch (e) { tick.checked = false; draw(); box.prepend(h('p', { class: 'info warn' }, e.message)); }
    } });
    draw();
    return h('div', { class: 'lib-row' }, picture(l.look), h('span', { class: 'nm', 'aria-hidden': 'true' }, l.line), state, tick);
  };
  const makers = (list) => {
    const by = new Map();
    for (const l of list) { const k = l.maker || l.manufacturer; (by.get(k) || by.set(k, []).get(k)).push(l); }
    return h('div', { class: 'makers' }, [...by].sort(([a], [b]) => (a === 'Generic') - (b === 'Generic') || a.localeCompare(b)).map(([maker, l]) => h('fieldset', null, h('legend', null, maker), l.map(row))));
  };
  const show = () => {
    const text = search.value.trim(), at = text ? '' : scale, list = offered(app).filter((l) => (text ? matches(l, text) : !at || l.scale === ANY || family(l.scale) === at));
    // Searching looks everywhere, and the chips say so.
    chips.querySelector(`input[value="${at}"]`).checked = true;
    const any = list.filter((l) => l.scale === ANY);
    if (at) box.replaceChildren(makers(list));
    else box.replaceChildren(...scales.map((s) => [s, list.filter((l) => family(l.scale) === s)]).filter(([, l]) => l.length).map(([s, l]) => h('section', { 'aria-label': name(s) }, h('h3', null, name(s)), makers(l))), ...(any.length ? [h('section', null, makers(any))] : []));
    if (!list.length) box.replaceChildren(h('p', { class: 'empty' }, 'Nothing found'));
    box.scrollTop = 0;
    status.textContent = list.length ? '' : 'Nothing found';
  };
  const ticks = () => [...box.querySelectorAll('input')];
  search.addEventListener('input', show);
  box.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key], list = ticks(), i = list.indexOf(e.target);
    if (!step || i < 0) return;
    e.preventDefault();
    (list[i + step] || (step < 0 ? search : e.target)).focus();
  });
  search.addEventListener('keydown', (e) => {
    if (e.isComposing || !['ArrowDown', 'Enter'].includes(e.key)) return;
    // Enter must not close the dialog while someone is still searching.
    e.preventDefault(); e.stopPropagation();
    const list = ticks();
    if (e.key === 'Enter' && list.length === 1 && !list[0].checked) list[0].click(); else list[0]?.focus();
  });
  show();
  await dialog({ title: 'Add track', cls: 'libraries', body: [search, chips, box, status], buttons: [{ label: 'Done', value: true, primary: true }] });
  // Opening a library redraws the button that led here.
  if (opener) $(opener)?.focus();
}
