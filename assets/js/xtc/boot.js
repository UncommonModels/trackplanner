// Starts XTrackCAD: loads the program and its data, mounts the browser's storage and runs it.
// Copyright (C) 2026 Uncommon Models. SPDX-License-Identifier: GPL-2.0-or-later
import { UI, h } from './ui.js';
import { HOME } from './files.js';

const root = document.getElementById('xtc'), base = root.dataset.assets, splash = document.getElementById('xtc-splash');
const statusEl = document.getElementById('xtc-status');
const say = (m) => { statusEl.textContent = m; };
let dirtyTitle = false;

async function fetchShare() {
  const r = await fetch(base + 'xtrkcad/share.data.gz', { cache: 'no-cache' });
  if (!r.ok) throw new Error(`share.data.gz: HTTP ${r.status}`);
  let buf = await r.arrayBuffer();
  // some servers send .gz with Content-Encoding: gzip, in which case it is already unpacked
  const b = new Uint8Array(buf, 0, 2);
  if (b[0] === 0x1f && b[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return new Uint8Array(buf);
}
// pack_share.py: "XSHR", u32 length of a JSON index [[path, size], ...], then the files
function unpack(FS, data) {
  const n = new DataView(data.buffer).getUint32(4, true);
  const index = JSON.parse(new TextDecoder().decode(data.subarray(8, 8 + n)));
  let at = 8 + n;
  const made = new Set();
  for (const [path, size] of index) {
    const full = '/share/xtrkcad/' + path, dir = full.slice(0, full.lastIndexOf('/'));
    if (!made.has(dir)) { FS.mkdirTree(dir); made.add(dir); }
    FS.writeFile(full, data.subarray(at, at + size), { canOwn: true });
    at += size;
  }
}

async function start() {
  if (typeof DecompressionStream === 'undefined' || typeof WebAssembly === 'undefined') throw new Error('This browser is too old. Please use a current version of Firefox, Chrome, Edge or Safari.');
  const [{ default: create }, share] = await Promise.all([
    import(base + 'xtrkcad/xtrkcad.js'), fetchShare(),
    ...['14px Jost', '600 19px Jost'].map((f) => Promise.race([document.fonts.load(f), new Promise((r) => setTimeout(r, 3000))])),
  ]);
  splashText('Starting XTrackCAD…');
  let ended = false;
  const ui = new UI(root, {
    icons: base + 'xtrkcad/icons/', guide: root.dataset.guide,
    status: (m) => { if (m === null) splash.hidden = true; else splashText(m); },
    title: (t) => { dirtyTitle = /\*/.test(t); document.title = t.replace('XTrackCAD', 'WebTrackCAD'); },
    exit: () => { ended = true; dirtyTitle = false; mod.FS.syncfs(false, () => closed('XTrackCAD was closed.')); },
  });
  const mod = await create({ ui, print: (s) => console.log(s), printErr: (s) => console.warn(s), locateFile: (f) => base + 'xtrkcad/' + f });
  const { FS } = mod;
  ui.fs = FS;
  unpack(FS, share);
  FS.mkdirTree(HOME);
  FS.mount(mod.IDBFS, { autoPersist: true }, HOME);
  await new Promise((ok) => FS.syncfs(true, (e) => { if (e) console.warn('storage', e); ok(); }));
  navigator.storage?.persist?.();
  window.xtc = { ui, mod, FS };
  try {
    await mod.callMain([]);
  } catch (e) {
    if (e?.name === 'ExitStatus' || ended) return;
    throw e;
  }
}
function splashText(m) { splash.hidden = false; say(m); }
function closed(msg) {
  root.querySelectorAll('.xmenubar, .xclient, .xwin').forEach((e) => { e.hidden = true; });
  splashText(msg);
  if (!splash.querySelector('.again')) splash.append(h('p', { class: 'again' }, h('button', { class: 'btn btn-primary', type: 'button', onclick: () => location.reload() }, 'Start it again')));
}

addEventListener('beforeunload', (e) => { if (dirtyTitle) e.preventDefault(); });
for (const n of ['error', 'unhandledrejection']) {
  addEventListener(n, (e) => { if ((e.reason || e.error) instanceof WebAssembly.RuntimeError) closed('XTrackCAD stopped because of an internal error: ' + (e.reason || e.error).message + '. Files you saved are safe.'); });
}
start().catch((e) => { console.error(e); splashText('XTrackCAD could not start. ' + (e.message || e)); });
