// Small helpers for building the interface. Text always goes in as text nodes.
import { icon } from './icons.js';
import { parseLength, parseNumber, editLength, UNITS } from '../core/units.js';

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'style') Object.assign(el.style, v);
    else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(3).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}
export const $ = (s, root = document) => root.querySelector(s);
export const isMac = /Mac|iPhone|iPad/.test(navigator.platform || '');
export const keyText = (k) => (isMac ? k.replace(/Ctrl\+/g, '⌘').replace(/Shift\+/g, '⇧').replace(/Alt\+/g, '⌥') : k);

export function button({ label, icon: name, tip, onclick, cls = '', iconOnly, disabled }) {
  return h('button', { type: 'button', class: `btn-tp ${cls}`, title: tip || label, 'aria-label': iconOnly ? label : undefined, onclick, disabled },
    name && icon(name), !iconOnly && h('span', null, label));
}

// ---- messages -------------------------------------------------------------

let toastTimer;
/** action: {label, run} adds a button to the message. */
export function toast(text, kind = 'info', ms = 5000, action = null) {
  const box = $('#toast');
  box.replaceChildren(text, ...(action ? [h('button', { type: 'button', onclick: () => { box.className = ''; action.run(); } }, action.label)] : []));
  box.className = `show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { box.className = ''; }, ms);
}

// ---- dialogs --------------------------------------------------------------

/**
 * A modal dialog. body: elements; buttons: [{label, value, primary, run}].
 * `run` may return false to keep the dialog open. Resolves with the chosen value.
 */
export function dialog({ title, body, buttons = [{ label: 'Close', value: null }], cls = '', onopen, onclose }) {
  return new Promise((resolve) => {
    const d = h('dialog', { class: `tp-dialog ${cls}`, 'aria-labelledby': 'dlg-title' });
    let open = true;
    const finish = (v) => { if (!open) return; open = false; d.close(); d.remove(); onclose?.(); resolve(v); };
    const act = (b) => { if (!b.run || b.run() !== false) finish(b.value === undefined ? true : b.value); };
    const form = h('form', { method: 'dialog', onsubmit: (e) => { e.preventDefault(); const p = buttons.find((b) => b.primary); if (p) act(p); } },
      h('header', null, h('h2', { id: 'dlg-title' }, title), button({ label: 'Close', icon: 'close', iconOnly: true, cls: 'flat', onclick: () => finish(null) })),
      h('div', { class: 'dlg-body' }, body),
      buttons.length ? h('footer', null, buttons.map((b) => h('button', { type: b.primary ? 'submit' : 'button', class: `btn-tp ${b.primary ? 'primary' : ''}`, onclick: b.primary ? undefined : () => act(b) }, b.label))) : null);
    d.append(form);
    d.addEventListener('cancel', (e) => { e.preventDefault(); finish(null); });
    d.addEventListener('close', () => finish(null));
    // Enter accepts from every kind of field, not only from text boxes.
    d.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing || /^(BUTTON|TEXTAREA|A)$/.test(e.target.tagName) || e.target.closest('[role=checkbox]')) return;
      e.preventDefault();
      e.target.dispatchEvent(new Event('change', { bubbles: true }));
      form.requestSubmit();
    });
    document.body.append(d);
    d.showModal();
    d.finish = finish;
    const first = form.querySelector('.dlg-body input:not([type=checkbox]):not([type=radio]), .dlg-body select, .dlg-body textarea, .dlg-body button');
    (first || form.querySelector('footer button'))?.focus();
    if (first?.select) first.select();
    onopen?.(d);
  });
}
export const confirmBox = (title, text, yes = 'Continue') =>
  dialog({ title, body: h('p', null, text), buttons: [{ label: 'Cancel', value: false }, { label: yes, value: true, primary: true }] });
export const alertBox = (title, lines) =>
  dialog({ title, body: [].concat(lines).map((t) => (typeof t === 'string' ? h('p', null, t) : t)), buttons: [{ label: 'OK', value: true, primary: true }] });

// ---- fields ---------------------------------------------------------------

/** Labelled row. */
export const field = (label, control, hint) => h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), control, hint ? h('span', { class: 'hint' }, hint) : null);

/** Text box that only reports valid values; red when wrong, amber while incomplete. */
function valueBox(reader, writer, value, onchange, { live = false, disabled = false, label, blank = false } = {}) {
  // An empty field may stand for "not given".
  const read = (t) => (blank && !t.trim() ? { ok: true, value: null } : reader(t)), write = (v) => (blank && (v === null || v === undefined) ? '' : writer(v));
  // The text is rounded, so an untouched field must not feed its own rounding back.
  let good = value;
  const el = h('input', { type: 'text', class: 'num', value: write(value), disabled, 'aria-label': label, autocomplete: 'off', spellcheck: 'false' });
  const seen = () => (el.value === write(good) ? { ok: true, value: good } : read(el.value));
  const check = () => {
    const r = seen();
    el.classList.toggle('bad', !r.ok && !r.partial);
    el.classList.toggle('partial', !r.ok && !!r.partial);
    el.setAttribute('aria-invalid', String(!r.ok));
    return r;
  };
  const take = (r) => { const v = r.mm ?? r.value ?? null; if (v !== good) { good = v; onchange?.(v); } };
  el.addEventListener('input', () => { const r = check(); if (r.ok && live) take(r); });
  // What was typed in another unit is shown converted once the field is left.
  el.addEventListener('change', () => { const r = check(); if (r.ok) { el.value = write(r.mm ?? r.value ?? null); take(r); } });
  el.addEventListener('blur', () => { if (!check().ok) { el.value = write(good); check(); } });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && el.value !== write(good)) { el.value = write(good); check(); e.stopPropagation(); e.preventDefault(); }
  });
  Object.defineProperty(el, 'current', { get: () => { const r = seen(); return r.ok ? r.mm ?? r.value : null; } });
  el.set = (v) => { good = v; el.value = write(v); check(); };
  return el;
}
export const lengthBox = (value, unit, onchange, opts = {}) => {
  const ok = (r) => (r.ok && ((opts.min !== undefined && r.mm < opts.min - 1e-9) || (opts.max !== undefined && r.mm > opts.max + 1e-9)) ? { ok: false } : r);
  const el = valueBox((t) => ok(parseLength(t, unit)), (v) => editLength(v, unit), value, onchange, opts);
  el.title = `Accepts for example 12.5, 4 7/8", 2' 3" or 30 cm. A plain number is in ${UNITS[unit].label.toLowerCase()}.`;
  return el;
};
export const numberBox = (value, onchange, opts = {}) => {
  const ok = (r) => (r.ok && ((opts.min !== undefined && r.value < opts.min) || (opts.max !== undefined && r.value > opts.max) || (opts.int && !Number.isInteger(r.value))) ? { ok: false } : r);
  return valueBox((t) => ok(parseNumber(t)), (v) => String(+(+v).toFixed(opts.places ?? 4)), value, onchange, opts);
};
export function selectBox(options, value, onchange, attrs = {}) {
  const el = h('select', { ...attrs, onchange: () => onchange?.(el.value) }, options.map(([v, t]) => h('option', { value: v }, t)));
  el.value = value;
  return el;
}
export function checkBox(label, value, onchange, attrs = {}) {
  const el = h('input', { type: 'checkbox', checked: !!value, onchange: () => onchange?.(el.checked), ...attrs });
  const row = h('label', { class: 'check' }, el, h('span', null, label));
  row.input = el;
  return row;
}

/**
 * Lets a panel be rebuilt while someone types in it. The returned function replaces the contents
 * and hands focus, cursor, selection and text not yet accepted to the field of the same name.
 * `subject` says what the panel is about; text meant for another subject is dropped.
 */
export function steadyPanel(root, subject = () => '') {
  let unsaved = null, about = null, composing = false, waiting = null;
  const isText = (el) => /^(INPUT|TEXTAREA)$/.test(el.tagName) && !/^(checkbox|radio|color|range|file)$/.test(el.type);
  const alike = (el) => { const label = el.getAttribute('aria-label'); return label ? [...root.querySelectorAll(`[aria-label="${CSS.escape(label)}"]`)] : []; };
  const accept = (el) => { if (unsaved === el) el.dispatchEvent(new Event('change', { bubbles: true })); };
  root.addEventListener('input', (e) => { if (isText(e.target)) unsaved = e.target; });
  root.addEventListener('change', (e) => { if (unsaved === e.target && e.target.getAttribute('aria-invalid') !== 'true') unsaved = null; });
  root.addEventListener('focusout', (e) => { if (unsaved === e.target) unsaved = null; });
  root.addEventListener('compositionstart', () => { composing = true; });
  root.addEventListener('compositionend', () => { composing = false; const run = waiting; waiting = null; if (run) queueMicrotask(run); });
  const replace = (...kids) => {
    if (composing) { waiting = () => replace(...kids); return; }
    const old = root.contains(document.activeElement) ? document.activeElement : null, now = subject(), same = now === about;
    const nth = old ? alike(old).indexOf(old) : -1, draft = old && old === unsaved && same ? old.value : null, was = old && isText(old) ? { text: old.value, a: old.selectionStart, b: old.selectionEnd, dir: old.selectionDirection } : null;
    // A field that is taken away reports a change or a blur in some browsers; it no longer counts.
    if (old) for (const type of ['change', 'blur', 'focusout']) old.addEventListener(type, (e) => e.stopImmediatePropagation(), true);
    unsaved = null;
    about = now;
    root.replaceChildren(...kids);
    const el = nth < 0 ? null : alike(old)[nth];
    if (!el || el.disabled) return;
    el.focus({ preventScroll: true });
    if (!was || !isText(el)) return;
    if (draft !== null && !el.readOnly) {
      el.value = draft;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      // Text set by a script gives no change event of its own when the field is left.
      el.addEventListener('blur', () => accept(el));
      let sent = null;
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && unsaved === el) { sent = el.value; accept(el); } });
      el.addEventListener('change', (e) => { if (e.isTrusted && el.value === sent) e.stopImmediatePropagation(); else if (e.isTrusted) sent = null; }, true);
    }
    if (was.a === 0 && was.b === was.text.length && was.b) el.select(); else el.setSelectionRange(Math.min(was.a, el.value.length), Math.min(was.b, el.value.length), was.dir);
  };
  return replace;
}

// ---- menus ----------------------------------------------------------------

let openMenu = null;
export function closeMenu() { openMenu?.remove(); openMenu = null; }
/** items: [{label, icon, key, run, disabled, tip, checked}] or '-' for a line. */
export function showMenu(x, y, items, from) {
  closeMenu();
  const m = h('div', { class: 'menu', role: 'menu' }, items.map((it) => (it === '-' ? h('hr') : h('button', {
    type: 'button', role: it.checked === undefined ? 'menuitem' : 'menuitemcheckbox', 'aria-checked': it.checked === undefined ? undefined : String(it.checked),
    disabled: !!it.disabled, title: it.tip || '', onclick: () => { closeMenu(); it.run(); },
  }, it.icon ? icon(it.icon) : h('span', { class: 'noicon' }, it.checked ? '✓' : ''), h('span', { class: 'grow' }, it.label), it.key ? h('kbd', null, keyText(it.key)) : null))));
  document.body.append(m);
  const r = m.getBoundingClientRect();
  m.style.left = `${Math.max(4, Math.min(x, innerWidth - r.width - 4))}px`;
  m.style.top = `${Math.max(4, Math.min(y, innerHeight - r.height - 4))}px`;
  const list = [...m.querySelectorAll('button:not(:disabled)')];
  m.addEventListener('keydown', (e) => {
    const i = list.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') list[(i + 1) % list.length]?.focus();
    else if (e.key === 'ArrowUp') list[(i - 1 + list.length) % list.length]?.focus();
    else if (e.key === 'Escape' || e.key === 'Tab') { closeMenu(); from?.focus?.(); } else return;
    e.preventDefault();
    e.stopPropagation();
  });
  m.addEventListener('contextmenu', (e) => e.preventDefault());
  openMenu = m;
  list[0]?.focus({ preventScroll: true });
}
addEventListener('pointerdown', (e) => { if (openMenu && !openMenu.contains(e.target)) closeMenu(); }, true);
addEventListener('blur', closeMenu);

export function download(name, data, type) {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export async function pickFile(accept) {
  return new Promise((resolve) => {
    const i = h('input', { type: 'file', accept, style: { display: 'none' } });
    i.addEventListener('change', () => { resolve(i.files[0] || null); i.remove(); });
    i.addEventListener('cancel', () => { resolve(null); i.remove(); });
    document.body.append(i);
    i.click();
  });
}
