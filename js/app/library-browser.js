// The list of all track libraries: grouped by scale, searchable, with a tick for each open one.
import { h, $, dialog } from './dom.js';
import { SCALES } from '../core/doc.js';

/** Other ways to write a scale. British 00 and H0 share their gauge, so a search for either finds both. */
const ALSO = { H0: ['ho', '00', 'oo'], '00': ['oo', 'h0', 'ho'], 0: ['o'], O: ['0'], H0e: ['hoe'], H0m: ['hom'], H0i: ['hoi'] };
const plain = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const SCALE_WORDS = new Set(Object.keys(SCALES).flatMap((s) => [plain(s), ...(ALSO[s] || [])]));

/** Own parts and generic track first: they are for every scale. */
export const anyScale = (app) => [
  { id: 'my', name: 'My parts', manufacturer: '', scale: 'Any scale', parts: app.libs.get('my')?.parts.length || 0 },
  ...app.libraryIndex.filter((l) => l.scale === 'Any scale'),
];
export function matches(lib, text) {
  const scale = [plain(lib.scale), ...(ALSO[lib.scale] || [])], all = plain(`${lib.name} ${lib.manufacturer} ${lib.scale} scale gauge`);
  // "N" means the scale, not every name with an n in it.
  return plain(text).split(/\s+/).filter(Boolean).every((w) => (SCALE_WORDS.has(w) ? lib.scale === 'Any scale' || scale.includes(w) : all.includes(w)));
}
export function groupsOf(app) {
  const now = app.doc.settings.scale, order = [now, ...Object.keys(SCALES).sort((a, b) => SCALES[b][0] - SCALES[a][0])], by = new Map();
  for (const l of app.libraryIndex) if (l.scale !== 'Any scale') (by.get(l.scale) || by.set(l.scale, []).get(l.scale)).push(l);
  const rest = [...by].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
  return [['Any scale', anyScale(app)], ...rest.map(([s, l]) => [`Scale ${s}${s === now ? ', as this plan' : ''}`, l])];
}

export async function browseLibraries(app, opener) {
  const status = h('p', { class: 'lib-status', role: 'status' }), box = h('div', { class: 'lib-all' });
  const search = h('input', { type: 'search', placeholder: 'Maker, scale or code', 'aria-label': 'Search all libraries', autocomplete: 'off' });
  const say = (t) => { status.textContent = t; };
  const rows = [];
  const row = (l) => {
    const tick = h('input', { type: 'checkbox', value: l.id, checked: app.openLibs.includes(l.id), onchange: async () => {
      if (!tick.checked) { app.closeLibrary(l.id); say(`${l.name} closed.`); return; }
      try { await app.openLibrary(l.id); say(`${l.name} is open.`); } catch (e) { tick.checked = false; say(e.message); }
    } });
    const el = h('label', { class: 'lib-row' }, tick, h('span', { class: 'nm' }, l.name), h('span', { class: 'n' }, l.parts === 1 ? '1 piece' : `${l.parts} pieces`));
    rows.push({ l, el, tick });
    return el;
  };
  const sections = groupsOf(app).map(([name, list]) => h('fieldset', null, h('legend', null, name), list.map(row)));
  box.append(...sections);
  const shown = () => rows.filter((r) => !r.el.hidden);
  search.addEventListener('input', () => {
    for (const r of rows) r.el.hidden = !matches(r.l, search.value);
    for (const s of sections) s.hidden = !s.querySelector('label:not([hidden])');
    const n = shown().length;
    say(n ? (search.value.trim() ? `${n} ${n === 1 ? 'library' : 'libraries'} found.` : '') : 'No library matches this search.');
  });
  box.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key], list = shown(), i = list.findIndex((r) => r.tick === e.target);
    if (!step || i < 0) return;
    e.preventDefault();
    (list[i + step]?.tick || (step < 0 ? search : e.target)).focus();
  });
  search.addEventListener('keydown', (e) => {
    if (e.isComposing || !['ArrowDown', 'Enter'].includes(e.key)) return;
    // Enter must not close the dialog while someone is still searching.
    e.preventDefault(); e.stopPropagation();
    const list = shown();
    if (e.key === 'Enter' && list.length === 1 && !list[0].tick.checked) list[0].tick.click(); else list[0]?.tick.focus();
  });
  await dialog({
    title: 'Track libraries', cls: 'libraries', buttons: [{ label: 'Done', value: true, primary: true }],
    body: [search, app.doc.setup ? h('p', { class: 'info' }, 'The palette shows track when a module is open for editing.') : null, box, status].filter(Boolean),
  });
  // Opening a library redraws the button that led here.
  if (opener) $(opener)?.focus();
}
