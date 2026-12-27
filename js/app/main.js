// Starts the planner: builds the parts, connects them and handles the keyboard.
import * as D from '../core/doc.js';
import { App } from './state.js';
import { View } from './view.js';
import { Input } from './tools.js';
import { Actions } from './actions.js';
import { UI } from './ui.js';
import { Files } from './files.js';
import { makeCommands } from './commands.js';
import { OwnParts } from './own-parts.js';
import { Turnouts } from './turnout-form.js';
import { Ribbon } from './ribbon.js';
import { Palette } from './palette.js';
import { Inspector, Layers, Overview, Status, nearText } from './panels.js';
import { nearMisses, nearKey } from '../core/near.js';
import { TrainMode } from './trainmode.js';
import { Modules } from './modules-ui.js';
import { RulesPanel, ResultsPanel } from './module-panels.js';
import { $, h, toast, button } from './dom.js';
import { icon } from './icons.js';

const root = $('#app'), config = { name: root.dataset.name, guide: root.dataset.guide, libraries: new URL(root.dataset.libraries, location.href), modules: new URL(root.dataset.modules, location.href), examples: new URL(root.dataset.examples, location.href) };
const app = new App(config), view = new View(app, $('#plan')), act = new Actions(app, view), input = new Input(app, view, act), ui = new UI(app, view, act), files = new Files(app, ui, view);
let steps = new Set(), stepsOf = null;
// Track of different rail heights may be joined, but not with an ordinary joiner: say so once per pair.
app.on('doc load', () => {
  const d = app.doc, found = new Map(), fresh = stepsOf !== d.meta.id;
  for (const j of d.joints) { const [a, b] = [j.a, j.b].map(([id]) => D.partOf(d, D.pieceOf(d, id))), s = D.railStep(a, b); if (s) found.set(s.join(), s); }
  const news = [...found].filter(([k]) => !steps.has(k));
  if (fresh) { steps = new Set(); stepsOf = d.meta.id; }
  for (const [k] of found) steps.add(k);
  if (fresh || !news.length) return;
  const text = `Code ${news[0][1][0]} and code ${news[0][1][1]} rail differ in height. Use a transition joiner.`;
  // Adding the piece may bring up a message of its own right after this; keep both.
  setTimeout(() => { const box = $('#toast'); if (/show/.test(box.className)) box.prepend(`${text} `); else app.say(text); });
});
let gaps = new Set(), gapsOf = null;
// Ends that nearly meet: say so once, with a way to accept the gap.
app.on('doc load', () => {
  const list = nearMisses(app.doc), fresh = gapsOf !== app.doc.meta.id, news = list.find((n) => !gaps.has(nearKey(n)));
  if (fresh) { gaps = new Set(); gapsOf = app.doc.meta.id; }
  for (const n of list) gaps.add(nearKey(n));
  if (!fresh && news && !app.readOnly) setTimeout(() => toast(nearText(news, app.unit), 'info', 15000, { label: 'Join', run: () => act.acceptGap(news) }));
});
const own = new OwnParts(app), turnouts = new Turnouts(app, view, act, ui, own);
const train = new TrainMode(app, view, (v) => act.len(v));
let threeD = null;
Object.assign(app, { input, view });
act.input = input;
// For the browser tests and for looking around in the console.
root.planner = { app, view, input, D };

ui.toggleTrain = () => { if (train.active) train.stop(); else { input.setTool(null); train.start(); } };
ui.toggle3d = async () => {
  const host = $('#view3d');
  if (app.mode === '3d') { host.hidden = true; app.mode = train.active ? 'train' : 'edit'; app.emit('mode'); view.redraw(); view.canvas.focus(); return; }
  try {
    input.setTool(null);
    if (!threeD) {
      const { View3D } = await import('../view3d/view3d.js');
      threeD = new View3D(app, host, train);
      threeD.onleave = () => ui.toggle3d();
    }
    app.mode = '3d';
    threeD.show();
    app.emit('mode');
  } catch (e) { app.mode = train.active ? 'train' : 'edit'; host.hidden = true; app.say(e.message, 'warn'); }
};
const modules = new Modules(app, view, act, ui, files);
act.modules = ui.modules = modules;
const commands = makeCommands({ app, view, act, ui, files, modules, turnouts });
act.commands = commands;
root.planner.commands = commands;

new Ribbon(app, commands);
new Palette(app, input, act, modules, turnouts);
new RulesPanel(app, view, modules);
new ResultsPanel(app, view, modules);
new Inspector(app, act, commands);
new Layers(app);
new Overview(app, view);
new Status(app, view, act, ui);

// ---- quick bar ----
const quick = ['new', 'open', 'save', 'undo', 'redo'].map((id) => {
  const c = commands[id], b = button({ label: c.label, icon: c.icon, iconOnly: true, cls: 'flat', onclick: () => { const ok = c.can(); if (ok === true) c.run(); else app.hint(ok); } });
  b.dataset.quick = id;
  return b;
});
$('#quick').append(...quick);
const plan = $('#mode-2d'), space = $('#mode-3d');
plan.addEventListener('click', () => { if (app.mode === '3d') ui.toggle3d(); });
space.addEventListener('click', () => { if (app.mode !== '3d') ui.toggle3d(); });
$('#help').append(icon('help', 20));
$('#help').addEventListener('click', () => ui.help());
function header() {
  const title = app.doc.meta.title || 'Untitled plan', H = app.history;
  $('#plan-name').textContent = title + (H.dirty ? ' *' : '');
  $('#plan-name').title = H.dirty ? 'Not saved. Click to rename' : 'Click to rename';
  document.title = `${H.dirty ? '* ' : ''}${title} - ${config.name}`;
  for (const b of quick) {
    const id = b.dataset.quick, label = id === 'undo' ? H.undoLabel : id === 'redo' ? H.redoLabel : null;
    b.title = `${commands[id].tip}${label ? `: ${label}` : ''}${commands[id].key ? ` (${commands[id].key})` : ''}`;
    b.setAttribute('aria-disabled', String(commands[id].can() !== true));
  }
}
app.on('doc load mode', header);
app.on('mode', () => { plan.setAttribute('aria-pressed', String(app.mode !== '3d')); space.setAttribute('aria-pressed', String(app.mode === '3d')); document.body.dataset.mode = app.mode; });
$('#plan-name').addEventListener('click', () => { if (commands.notes.can() === true) ui.notes(); });
app.on('say', ({ text, kind, action }) => toast(text, kind, action ? 15000 : kind === 'warn' ? 8000 : 5000, action));
let warnTimer;
app.on('doc load unit', () => { clearTimeout(warnTimer); warnTimer = setTimeout(() => ui.showWarnings(), 200); });

// ---- touch toggles ----
for (const [id, key] of [['touch-box', 'box'], ['touch-add', 'add']]) $(`#${id}`).addEventListener('click', (e) => { app.touch[key] = !app.touch[key]; e.currentTarget.setAttribute('aria-pressed', String(app.touch[key])); });
if (matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') document.body.classList.add('touch'); });

// ---- panel widths ----
for (const [id, name, sign, min, max] of [['#split-left', '--left', 1, 150, 420], ['#split-right', '--right', -1, 180, 460]]) {
  const el = $(id), get = () => parseFloat(getComputedStyle(root).getPropertyValue(name)), set = (v) => { root.style.setProperty(name, `${Math.max(min, Math.min(max, v))}px`); try { localStorage.setItem(`track-planner${name}`, String(get())); } catch { /* storage may be blocked */ } };
  try { const v = parseFloat(localStorage.getItem(`track-planner${name}`)); if (v) set(v); } catch { /* storage may be blocked */ }
  el.addEventListener('pointerdown', (e) => {
    const x0 = e.clientX, w0 = get();
    el.setPointerCapture(e.pointerId);
    el.onpointermove = (q) => set(w0 + sign * (q.clientX - x0));
    el.onpointerup = () => { el.onpointermove = null; };
  });
  el.addEventListener('keydown', (e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { set(get() + sign * d * 16); e.preventDefault(); e.stopPropagation(); } });
}
for (const [id, cls] of [['#fold-left', 'no-left'], ['#fold-right', 'no-right']]) {
  const b = $(id);
  if (innerWidth < 900) document.body.classList.add(cls);
  b.setAttribute('aria-expanded', String(!document.body.classList.contains(cls)));
  b.addEventListener('click', () => { const off = document.body.classList.toggle(cls); b.setAttribute('aria-expanded', String(!off)); });
}

// ---- keyboard ----
const typing = (e) => e.target instanceof HTMLElement && (e.target.isContentEditable || (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !['checkbox', 'range', 'radio', 'color'].includes(e.target.type)));
const go = (id, arg) => { const ok = commands[id].can(); if (ok === true) commands[id].run(arg); else app.hint(ok); };
const LETTERS = { u: () => { const all = ['mm', 'cm', app.inches, 'ft']; app.setUnit(all[(all.indexOf(app.unit) + 1) % 4]); }, r: () => (act.canTurnModule ? act.nextWay() : go('rotL')), R: () => go('rotR'), t: () => go('turnLast'), m: () => go('shiftLast'), f: () => go('fit'), F: () => go('fitSel'), h: () => app.setShow('heights', !app.show.heights), g: () => app.setShow('grid', !app.show.grid), l: () => { const all = ['name', 'number', 'grade', 'none']; app.setShow('labels', all[(all.indexOf(app.show.labels) + 1) % 4]); app.hint(`Labels: ${{ name: 'part names', number: 'part numbers', grade: 'grades', none: 'none' }[app.show.labels]}`); } };
let pasting;
addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || typing(e)) {
    // The browser's own save and print would be useless here.
    if ((e.ctrlKey || e.metaKey) && ['s', 'p', 'o'].includes(e.key.toLowerCase())) { e.preventDefault(); if (!document.querySelector('dialog[open]')) { e.target.blur(); go({ s: 'save', p: 'print', o: 'open' }[e.key.toLowerCase()]); } }
    return;
  }
  const mod = e.ctrlKey || e.metaKey, k = e.key;
  if (mod && !e.altKey) {
    const low = k.toLowerCase(), id = { z: e.shiftKey ? 'redo' : 'undo', y: 'redo', x: 'cut', c: 'copy', a: 'selectAll', s: e.shiftKey ? 'saveAs' : 'save', o: 'open', p: 'print', '+': 'zoomIn', '=': 'zoomIn', '-': 'zoomOut', 0: 'actual' }[low];
    if (low === 'c' && String(getSelection())) return;
    if (id) { e.preventDefault(); go(id); }
    // Pasting normally arrives as an event with the text; some browsers send none here.
    else if (low === 'v') { clearTimeout(pasting); pasting = setTimeout(() => { if (commands.paste.can() === true) act.paste(); }, 120); }
    return;
  }
  if (k === 'Escape') { if (!$('#warnings').hidden && !input.gesture && !input.tool && !app.sel.size) ui.warningList(); else if (input.escape()) e.preventDefault(); return; }
  if (app.mode === '3d') return;
  if (input.tool?.key?.(e)) { e.preventDefault(); return; }
  const onCanvas = document.activeElement === view.canvas || document.activeElement === document.body;
  if (k === ' ') { if (!onCanvas) return; e.preventDefault(); if (!e.repeat) { input.space = true; input.spaceUsed = false; view.canvas.style.cursor = 'grab'; } return; }
  if (k === 'Tab') { if (document.activeElement !== view.canvas || !app.doc.pieces.length || app.mode !== 'edit') return; e.preventDefault(); act.nextOpenEnd(e.shiftKey ? -1 : 1); return; }
  if (k === 'Delete' || (k === 'Backspace' && onCanvas)) { e.preventDefault(); go('delete'); return; }
  const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
  if (arrow) {
    if (!onCanvas) return;
    e.preventDefault();
    if (app.pieceIds.length + app.objectIds.length && app.mode === 'edit') act.nudge(...arrow, e.shiftKey); else view.pan(-arrow[0] * 60, -arrow[1] * 60);
    return;
  }
  if (k === '?') { ui.help(); return; }
  if (LETTERS[k] && !e.altKey) { e.preventDefault(); LETTERS[k](); }
});
addEventListener('keyup', (e) => {
  if (e.key !== ' ' || !input.space) return;
  input.space = false;
  view.canvas.style.cursor = input.tool?.cursor || '';
  if (!input.spaceUsed && !input.gesture) go('repeat');
});
document.addEventListener('paste', (e) => {
  if (typing(e) || document.querySelector('dialog[open]')) return;
  clearTimeout(pasting);
  e.preventDefault();
  if (commands.paste.can() === true) act.paste(undefined, e.clipboardData?.getData('text/plain'));
});

// ---- files dropped on the window ----
addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
addEventListener('drop', async (e) => { const f = e.dataTransfer?.files[0]; if (!f) return; e.preventDefault(); if (await ui.mayLeave()) await files.openFile(f, null); });

// ---- start ----
async function start() {
  const res = await fetch(new URL('index.json', config.libraries));
  if (!res.ok) throw new Error(`The list of track libraries could not be loaded (${res.status}).`);
  app.libraryIndex = await res.json();
  await modules.loadStandards();
  let open = ['kato-n', 'piko-a'], active = 'kato-n';
  try { const s = JSON.parse(localStorage.getItem('track-planner-libs')); if (Array.isArray(s?.open)) ({ open, active } = s); } catch { /* first visit, or storage is blocked */ }
  const scale = app.libraryIndex.find((l) => l.id === active)?.scale;
  // The empty plan starts in the scale of the library in front.
  app.load(D.newDoc({ scale: scale && scale in D.SCALES ? scale : 'N', app: config.name }));
  for (const id of open) if (id === 'my' || app.libraryIndex.some((l) => l.id === id)) await app.openLibrary(id, { show: id === active });
  view.fitPlan();
  document.body.classList.add('ready');
  const wanted = new URLSearchParams(location.search).get('example');
  if (wanted && /^[a-z0-9-]+$/.test(wanted)) { try { await ui.openExample(`${wanted}.trackplan.json`); return; } catch { app.say('This example does not exist.', 'warn'); } }
  const last = (await files.versions())[0];
  if (!last || app.history.dirty) return;
  const bar = h('div', { class: 'resume', role: 'status' }, h('span', null, `Continue with "${last.title || 'Untitled plan'}" from ${new Date(last.time).toLocaleString()}?`), button({ label: 'Continue', cls: 'primary', onclick: async () => { bar.remove(); await files.loadText(last.text, { stored: true }); } }), button({ label: 'Start new', onclick: () => bar.remove() }));
  $('#stage').append(bar);
  app.on('doc', () => bar.remove());
}
start().catch((e) => app.say(e.message, 'warn'));
