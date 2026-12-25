// Files: XTrackCAD works on a file system kept in this browser's storage; this is its file dialog,
// with upload from and download to the computer.
// Copyright (C) 2026 Uncommon Models. SPDX-License-Identifier: GPL-2.0-or-later
import { h } from './ui.js';

export const HOME = '/home/web';
const LIB = '/share/xtrkcad';
const PLACES = [[HOME, 'My files'], [LIB + '/examples', 'Example layouts'], [LIB + '/params', 'Parameter library']];

export function download(fs, path) {
  const a = h('a', { href: URL.createObjectURL(new Blob([fs.readFile(path)])), download: path.split('/').pop() });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

function patternsOf(s) { // "XTrackCAD Layout|*.xtc|All|*"
  const p = (s || '').split('|'), out = [];
  for (let i = 0; i + 1 < p.length; i += 2) if (p[i + 1]) out.push({ name: p[i], globs: p[i + 1].split(';').map((g) => g.trim()) });
  return out;
}
const matches = (p, name) => !p || p.globs.some((g) => new RegExp('^' + g.replace(/[.+^${}()[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i').test(name));

export function fileDialog(ui, { mode, opt, title, patterns, dir }, done) {
  const fs = ui.fs, load = mode === 1, multi = opt & 1;
  const pats = patternsOf(patterns);
  if (opt & 2) pats.unshift({ name: 'Pictures', globs: ['*.png', '*.jpg', '*.jpeg', '*.gif', '*.webp', '*.svg', '*.bmp'] });
  const exists = (p) => fs.analyzePath(p).exists;
  const writable = (d) => d === HOME || d.startsWith(HOME + '/');
  dir = (dir || HOME).replace(/\/+$/, '') || HOME;
  let base = exists(dir) && fs.isDir(fs.stat(dir).mode) ? dir : dir.replace(/\/[^/]*$/, '');
  let place = exists(base) && (writable(base) || base.startsWith(LIB)) ? base : HOME;
  if (!load && !writable(place)) place = HOME;
  if (place.includes('/.xtrkcad')) place = HOME;
  const chosen = new Set();
  const close = { fn: null };

  const list = h('div', { class: 'xfiles', role: 'listbox', tabIndex: 0 });
  const crumbs = h('div', { class: 'xplaces' });
  const name = h('input', { type: 'text', class: 'xstr', autocomplete: 'off', autofocus: !load, 'aria-label': 'File name' });
  const filter = h('select', { 'aria-label': 'File type' }, ...pats.map((p, i) => h('option', { value: String(i) }, p.name.includes('*') ? p.name : `${p.name} (${p.globs.join(', ')})`)));
  const also = h('input', { type: 'checkbox', checked: localStorage.getItem('xtc.download') === '1' });
  const note = h('p', { class: 'xhint', role: 'status' });
  const pat = () => pats[filter.selectedIndex];
  filter.addEventListener('change', () => show());

  const pick = (p, add) => {
    if (!(multi && add)) chosen.clear();
    if (chosen.has(p)) chosen.delete(p); else chosen.add(p);
    if (!load) name.value = p.split('/').pop();
    for (const r of list.children) { const on = chosen.has(r.dataset.path); r.classList.toggle('sel', on); r.setAttribute('aria-selected', on); }
  };
  function show(d = place) {
    place = d;
    chosen.clear();
    crumbs.replaceChildren(...PLACES.filter(([p]) => (load || writable(p)) && exists(p)).map(([p, t]) => h('button', { type: 'button', class: 'xplace' + (place === p || place.startsWith(p + '/') ? ' on' : ''), onclick: () => show(p) }, t)));
    const all = fs.readdir(place).filter((n) => !n.startsWith('.')).map((n) => ({ n, path: `${place}/${n}` }))
      .map((f) => ({ ...f, st: fs.stat(f.path) })).map((f) => ({ ...f, dir: fs.isDir(f.st.mode) }))
      .filter((f) => f.dir || matches(pat(), f.n)).sort((a, b) => b.dir - a.dir || a.n.localeCompare(b.n));
    const rows = [];
    if (!PLACES.some(([p]) => p === place)) rows.push(h('div', { class: 'xfile', onclick: () => show(place.replace(/\/[^/]*$/, '')) }, h('span', { class: 'n' }, '← Back')));
    for (const f of all) {
      const row = h('div', { class: 'xfile', role: 'option', 'data-path': f.path }, h('span', { class: 'n' }, (f.dir ? '▸ ' : '') + f.n),
        f.dir ? null : h('span', { class: 'd' }, writable(place) ? new Date(f.st.mtime).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : ''));
      row.addEventListener('click', (e) => (f.dir ? show(f.path) : pick(f.path, e.ctrlKey || e.metaKey || e.shiftKey)));
      if (!f.dir) {
        row.addEventListener('dblclick', () => { pick(f.path); ok(); });
        row.append(h('button', { type: 'button', class: 'xsmall', title: 'Download to this computer', onclick: (e) => { e.stopPropagation(); download(fs, f.path); } }, 'Download'));
        if (writable(place)) {
          const del = h('button', { type: 'button', class: 'xsmall', onclick: (e) => {
            e.stopPropagation();
            if (!del.armed) { del.armed = true; del.textContent = 'Delete for good?'; setTimeout(() => { del.armed = false; del.textContent = 'Delete'; }, 4000); return; }
            fs.unlink(f.path); show();
          } }, 'Delete');
          row.append(del);
        }
      }
      rows.push(row);
    }
    if (!all.length) rows.push(h('p', { class: 'xhint' }, writable(place) ? 'No files here yet. Files are kept in this browser; download copies of the ones that matter.' : 'No matching files.'));
    list.replaceChildren(...rows);
  }

  const upload = h('input', { type: 'file', multiple: !!multi, hidden: true, onchange: async () => {
    const paths = [];
    for (const f of upload.files) {
      let n = f.name.replace(/[^\w.() \-]/g, '_'), p = `${HOME}/${n}`;
      for (let i = 2; exists(p); i++) p = `${HOME}/${n.replace(/(\.[^.]*)?$/, ` (${i})$1`)}`;
      fs.writeFile(p, new Uint8Array(await f.arrayBuffer()));
      paths.push(p);
    }
    if (paths.length) close.fn({ paths });
  } });

  let confirmed = null;
  function ok() { okButton()?.click(); }
  const okButton = () => list.closest('.xdialog').querySelector('.xbuttons .default');
  const accept = () => {
    if (load) { if (chosen.size) return { paths: [...chosen] }; note.textContent = 'Select a file first, or open one from this computer.'; return undefined; }
    let n = name.value.trim().replace(/[/\\]/g, '_');
    if (!n) { note.textContent = 'Enter a file name.'; return undefined; }
    const ext = pat()?.globs[0]?.replace(/^\*/, '');
    if (ext && ext.startsWith('.') && !ext.includes('*') && !n.toLowerCase().endsWith(ext.toLowerCase())) n += ext;
    const p = `${place}/${n}`;
    if (exists(p) && confirmed !== p) { confirmed = p; note.textContent = `“${n}” already exists. Press ${okLabel} again to replace it.`; return undefined; }
    localStorage.setItem('xtc.download', also.checked ? '1' : '0');
    return { paths: [p], download: also.checked };
  };
  const okLabel = load ? 'Open' : 'Save';
  const body = h('div', { class: 'xfiledlg' }, crumbs, list, load ? null : h('label', { class: 'xrowlabel' }, 'Name ', name),
    h('div', { class: 'xrowlabel' }, pats.length ? filter : null,
      load ? h('button', { type: 'button', class: 'xbtn', onclick: () => upload.click() }, 'Open from this computer…') : h('label', {}, also, ' Also download a copy')), upload, note);
  close.fn = ui.modal(title || 'Files', body, [['Cancel', null], [okLabel, accept, true]], done);
  if (!load && dir !== base) name.value = dir.split('/').pop();
  show();
  if (!load) name.focus();
}
