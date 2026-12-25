// The browser side of port/weblib: windows, controls, menus and input for XTrackCAD.
// The C program calls the methods here through library_wlib.js and reads user input from a queue.
// Copyright (C) 2026 Uncommon Models. SPDX-License-Identifier: GPL-2.0-or-later
import { Draw } from './draw.js';
import { fileDialog, download } from './files.js';

const EV = { BUTTON: 1, CHOICE: 2, STRING_CHANGED: 3, STRING_DONE: 4, STRING_ENTER: 5, LIST: 6, MENU: 7, MOUSE: 8, KEY: 9,
  MODKEY: 10, WIN_CLOSE: 11, WIN_RESIZE: 12, ALARM: 13, COLOR: 14, RESULT: 15, FONT: 16, WIN_MOVED: 17 };
const A = { MOVE: 1, LDOWN: 2, LDRAG: 3, LUP: 4, RDOWN: 5, RDRAG: 6, RUP: 7, WHEELUP: 10, WHEELDOWN: 11, LDOUBLE: 12,
  SCROLLUP: 14, SCROLLDOWN: 15, SCROLLLEFT: 16, SCROLLRIGHT: 17, MDOWN: 18, MDRAG: 19, MUP: 20 };
const WALT = 1 << 10, WCTL = 1 << 11, WSHIFT = 1 << 13;
const SHIFTED = { '`': '~', 1: '!', 2: '@', 3: '#', 4: '$', 5: '%', 6: '^', 7: '&', 8: '*', 9: '(', 0: ')', '-': '_', '=': '+',
  '[': '{', ']': '}', '\\': '|', ';': ':', "'": '"', ',': '<', '.': '>', '/': '?' };
const FONT = { 0: '14px Jost, sans-serif', 1: '600 19px Jost, sans-serif', 2: '12px Jost, sans-serif' };
const ROW = 20;
const mods = (e) => (e.shiftKey ? 2 : 0) | (e.ctrlKey || e.metaKey ? 4 : 0) | (e.altKey ? 8 : 0);
const isText = (el) => el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(checkbox|radio|color|button)$/.test(el.type)));

export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.filter((k) => k != null));
  return el;
}

export class UI {
  constructor(root, opts) {
    this.root = root;
    this.opts = opts;
    this.queue = [];
    this.waiting = null;
    this.lastYield = 0;
    this.wins = new Map();
    this.ctls = new Map();
    this.menus = new Map();
    this.draw = new Draw(this);
    this.measure = document.createElement('canvas').getContext('2d');
    this.pointer = [0, 0];
    this.top = 10;
    this.menubar = h('div', { class: 'xmenubar', role: 'menubar' });
    this.client = h('div', { class: 'xclient' });
    this.tip = h('div', { class: 'xtip', hidden: true });
    this.root.append(this.menubar, this.client, this.tip);
    this.bindKeys();
    document.addEventListener('pointermove', (e) => { this.pointer = [e.clientX, e.clientY]; }, true);
    document.addEventListener('pointerdown', (e) => {
      this.pointer = [e.clientX, e.clientY];
      this.tip.hidden = true;
      if (!e.target.closest('.xmenu, .xmenubar')) this.closeMenus();
    }, true);
  }

  // ---------------------------------------------------------------- event queue
  push(ev) {
    const last = this.queue[this.queue.length - 1];
    const drag = ev.type === EV.MOUSE && [A.MOVE, A.LDRAG, A.RDRAG, A.MDRAG].includes(ev.code);
    if (last && last.type === ev.type && last.target === ev.target && (ev.type === EV.WIN_RESIZE || ev.type === EV.WIN_MOVED ||
        ev.type === EV.STRING_CHANGED || (drag && last.code === ev.code && last.mods === ev.mods))) {
      this.queue[this.queue.length - 1] = ev;
    } else {
      this.queue.push(ev);
    }
    if (this.waiting) { const w = this.waiting; this.waiting = null; this.lastYield = performance.now(); w(this.queue.shift()); }
  }
  next(block, cb) {
    const now = performance.now();
    // let the page paint and take input during long runs of events or calculations
    if (now - this.lastYield > 30) {
      setTimeout(() => { this.lastYield = performance.now(); this.next(block, cb); }, 0);
      return;
    }
    if (this.queue.length) cb(this.queue.shift());
    else if (!block) cb(null);
    else this.waiting = cb;
  }
  alarm(ms) { clearTimeout(this.timer); this.timer = setTimeout(() => this.push({ type: EV.ALARM }), ms); }
  status(msg) { this.opts.status(msg); }
  exit(rc) { this.opts.exit(rc); }
  beep() {
    try {
      const ac = this.audio ||= new AudioContext(), o = ac.createOscillator(), g = ac.createGain();
      g.gain.value = 0.08; o.frequency.value = 660; o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.12);
    } catch { /* no sound */ }
  }
  displaySize() { return [this.root.clientWidth, this.root.clientHeight]; }

  // ---------------------------------------------------------------- windows
  winCreate(id, main, title, name, resizable) {
    const w = { id, main, title, name, resizable, enabled: true, defaultButton: null, draws: [] };
    if (main) {
      w.el = this.root; w.body = this.client;
      this.mainWin = w;
      new ResizeObserver(() => {
        const [cw, ch] = this.winClient(id);
        if (cw > 100 && ch > 100) this.push({ type: EV.WIN_RESIZE, target: id, x: cw, y: ch });
      }).observe(this.client);
    } else {
      w.titleEl = h('span', { class: 'xtitle' }, title || '');
      const bar = h('div', { class: 'xbar' }, w.titleEl,
        h('button', { class: 'xclose', type: 'button', 'aria-label': 'Close', tabIndex: -1, onclick: () => this.push({ type: EV.WIN_CLOSE, target: id }) }, '×'));
      w.body = h('div', { class: 'xbody' });
      w.el = h('section', { class: 'xwin', hidden: true, role: 'dialog', 'aria-label': title || '' }, bar, w.body);
      if (resizable) w.el.append(h('div', { class: 'xgrip', onpointerdown: (e) => this.dragWin(e, w, true) }));
      bar.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) this.dragWin(e, w, false); });
      w.el.addEventListener('pointerdown', () => this.raise(w), true);
      this.root.append(w.el);
    }
    this.wins.set(id, w);
    if (main) this.winTitle(id, title);
  }
  raise(w) { if (!w.main) w.el.style.zIndex = ++this.top; }
  dragWin(e, w, resize) {
    e.preventDefault();
    const el = e.currentTarget, x0 = e.clientX, y0 = e.clientY, r = w.el.getBoundingClientRect(), p = this.root.getBoundingClientRect();
    const bw = w.body.offsetWidth, bh = w.body.offsetHeight;
    el.setPointerCapture(e.pointerId);
    const move = (m) => {
      if (resize) {
        const nw = Math.max(120, bw + m.clientX - x0), nh = Math.max(60, bh + m.clientY - y0);
        this.sizeBody(w, nw, nh - 4);
        this.push({ type: EV.WIN_RESIZE, target: w.id, x: nw, y: nh - 4 });
      } else {
        w.x = Math.min(Math.max(r.left - p.left + m.clientX - x0, 60 - r.width), p.width - 60);
        w.y = Math.min(Math.max(r.top - p.top + m.clientY - y0, 0), p.height - 30);
        w.el.style.left = w.x + 'px'; w.el.style.top = w.y + 'px';
      }
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      if (!resize && w.x != null) this.push({ type: EV.WIN_MOVED, target: w.id, str: `${Math.round(w.x)} ${Math.round(w.y)}` });
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up, { once: true });
    el.addEventListener('pointercancel', up, { once: true });
  }
  sizeBody(w, cw, ch) { w.body.style.width = cw + 'px'; w.body.style.height = ch + 4 + 'px'; }
  winShow(id, show, cw, ch, center, pos) {
    const w = this.wins.get(id);
    if (w.main) { if (show) this.status(null); return; }
    if (!show) {
      if (w.el.contains(document.activeElement)) document.activeElement.blur();
      w.el.hidden = true;
      this.focusTop();
      return;
    }
    this.sizeBody(w, cw, ch);
    this.raise(w);
    if (!w.el.hidden) return;
    w.el.hidden = false;
    const p = this.root.getBoundingClientRect(), ow = w.el.offsetWidth, oh = w.el.offsetHeight;
    if (w.x == null) {
      const m = pos && pos.match(/^(-?\d+) (-?\d+)/);
      if (m) { w.x = +m[1]; w.y = +m[2]; } else { w.x = (p.width - ow) / 2; w.y = Math.max(30, (p.height - oh) / 3); }
      if (!m && w.name === 'map') { w.x = p.width - ow - 40; w.y = 150; } // out of the way of the first dialogs
    }
    this.keepVisible(w);
    const first = w.body.querySelector('input:not([type=checkbox]):not([type=radio]):not([type=color]):not([readonly]):not(:disabled)');
    if (first && first.offsetParent) { first.focus({ preventScroll: true }); first.select?.(); } else { w.el.tabIndex = -1; w.el.focus({ preventScroll: true }); }
  }
  focusTop() {
    const t = this.topWin();
    if (t.main) t.draws.find((d) => !d.noFocus)?.el.focus({ preventScroll: true });
    else t.el.focus({ preventScroll: true });
  }
  topWin() { // the window that has the keyboard
    for (const w of this.wins.values()) if (!w.main && w.enabled && !w.el.hidden && w.el.contains(document.activeElement)) return w;
    if (this.mainWin.enabled) return this.mainWin;
    let best = this.mainWin, z = -1;
    for (const w of this.wins.values()) {
      if (!w.main && !w.el.hidden && w.enabled && +w.el.style.zIndex > z) { best = w; z = +w.el.style.zIndex; }
    }
    return best;
  }
  winSize(id, cw, ch) {
    const w = this.wins.get(id);
    if (w.main) return;
    this.sizeBody(w, cw, ch);
    if (!w.el.hidden) this.keepVisible(w);
  }
  keepVisible(w) {
    const p = this.root.getBoundingClientRect(), ow = w.el.offsetWidth, oh = w.el.offsetHeight;
    w.x = Math.max(0, Math.min(w.x, p.width - Math.min(ow, p.width)));
    w.y = Math.max(0, Math.min(w.y, p.height - Math.min(oh, p.height)));
    w.el.style.left = Math.round(w.x) + 'px'; w.el.style.top = Math.round(w.y) + 'px';
  }
  winClient(id) {
    const w = this.wins.get(id);
    return [w.body.clientWidth, w.body.clientHeight - 4];
  }
  winTitle(id, title) {
    const w = this.wins.get(id);
    if (w.main) this.opts.title(title); else { w.titleEl.textContent = title; w.el.setAttribute('aria-label', title); }
  }
  winEnable(id, on) {
    const w = this.wins.get(id);
    w.enabled = !!on;
    for (const el of w.main ? [this.menubar, this.client] : [w.el]) el.inert = !on;
  }
  winBusy(id, busy) { this.wins.get(id).body.classList.toggle('busy', !!busy); }

  // ---------------------------------------------------------------- controls
  textWidth(s, style) {
    this.measure.font = FONT[style] || FONT[0];
    return this.measure.measureText(s || '').width;
  }
  ctlCreate(id, win, kind, text, flags, w, hh) {
    const c = { id, win, kind, flags };
    const send = (type, o) => this.push({ type, target: id, ...o });
    switch (kind) {
      case 'button': case 'iconbutton': case 'menubutton':
        c.el = h('button', { type: 'button', class: kind === 'iconbutton' ? 'xicon' : 'xbtn' + (flags & 1 ? ' default' : '') }, text || '');
        if (flags & 1) this.wins.get(win).defaultButton = c;
        if (flags & 2) this.repeatButton(c);
        else c.el.addEventListener('click', () => (this.menus.get(id) ? this.openMenu(this.menus.get(id), c.el) : send(EV.BUTTON)));
        if (kind === 'iconbutton') c.el.addEventListener('pointerdown', (e) => e.preventDefault()); // keep the focus on the drawing
        break;
      case 'color':
        c.el = c.input = h('input', { type: 'color', class: 'xcolor' });
        c.input.addEventListener('change', () => send(EV.COLOR, { code: parseInt(c.input.value.slice(1), 16) }));
        break;
      case 'radio': case 'toggle':
        c.el = h('div', { class: 'xchoice' + (flags & 1 ? ' horz' : ''), role: 'group' });
        c.items = [];
        break;
      case 'string':
        c.el = c.input = h('input', { type: 'text', class: 'xstr', spellcheck: 'false', autocomplete: 'off', readOnly: !!(flags & 1) });
        c.input.addEventListener('input', () => { c.edited = true; send(EV.STRING_CHANGED); });
        c.input.addEventListener('blur', () => { if (c.edited) { c.edited = false; send(EV.STRING_DONE); } });
        c.input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.stopPropagation(); c.edited = false; send(EV.STRING_ENTER); } });
        break;
      case 'text':
        c.el = c.input = h('textarea', { class: 'xtext' + (flags & 2 ? ' fixed' : ''), readOnly: !!(flags & 1), spellcheck: 'false' });
        c.input.addEventListener('input', () => send(EV.STRING_CHANGED));
        break;
      case 'message': c.el = h('div', { class: `xmsg s${flags}` }, text || ''); break;
      case 'status': c.el = h('div', { class: 'xstatus' }, text || ''); break;
      case 'box': c.el = h('div', { class: `xbox b${flags}` }); break;
      case 'bitmap': c.el = h('div', { class: 'xbitmap' }); break;
      case 'droplist':
        c.el = c.input = h('select', { class: 'xdrop' });
        c.input.addEventListener('change', () => send(EV.LIST, { code: c.input.selectedIndex }));
        break;
      case 'combo': {
        const dl = h('datalist', { id: 'dl' + id });
        c.input = h('input', { type: 'text', class: 'xstr', autocomplete: 'off', list: 'dl' + id });
        c.input.setAttribute('list', 'dl' + id);
        c.el = h('div', { class: 'xcombo' }, c.input, dl);
        c.options = dl;
        c.input.addEventListener('input', () => {
          const i = [...dl.children].findIndex((o) => o.value === c.input.value);
          send(EV.LIST, { code: i, str: c.input.value });
        });
        break;
      }
      case 'list': this.listCreate(c); break;
      default: throw new Error('unknown control ' + kind);
    }
    c.el.classList.add('xc');
    c.el.style.width = w + 'px'; c.el.style.height = hh + 'px';
    this.ctls.set(id, c);
    if (win) this.wins.get(win).body.append(c.el);
  }
  repeatButton(c) {
    let t;
    const fire = () => this.push({ type: EV.BUTTON, target: c.id }), stop = () => clearTimeout(t);
    c.el.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      let n = 0;
      fire();
      const again = () => { if (this.queue.length < 3) fire(); t = setTimeout(again, ++n < 5 ? 150 : 100); };
      t = setTimeout(again, 500);
    });
    for (const n of ['pointerup', 'pointerleave', 'pointercancel']) c.el.addEventListener(n, stop);
    c.el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fire(); } });
  }
  addDraw(id, win, el, noFocus) {
    const w = this.wins.get(win);
    const c = { id, win, kind: 'draw', el, noFocus };
    this.ctls.set(id, c);
    w.draws.push(c);
    w.body.append(el);
    let button = -1, lastWheel = 0;
    const at = (e) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const send = (code, e) => this.push({ type: EV.MOUSE, target: id, code, mods: mods(e), ...at(e) });
    const down = [A.LDOWN, A.MDOWN, A.RDOWN], drag = [A.LDRAG, A.MDRAG, A.RDRAG], up = [A.LUP, A.MUP, A.RUP];
    el.addEventListener('pointerdown', (e) => {
      if (e.button > 2) return;
      e.preventDefault();
      if (!noFocus) el.focus({ preventScroll: true });
      if (button >= 0) return;
      button = e.button;
      el.setPointerCapture(e.pointerId);
      const now = performance.now(), p = at(e);
      if (button === 0 && c.click && now - c.click.t < 400 && Math.hypot(p.x - c.click.x, p.y - c.click.y) < 5) {
        c.click = null;
        send(A.LDOUBLE, e);
      } else {
        c.click = { t: now, ...p };
        send(down[button], e);
      }
    });
    el.addEventListener('pointermove', (e) => send(button >= 0 ? drag[button] : A.MOVE, e));
    const release = (e) => { if (button >= 0) { send(up[button], e); button = -1; } };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (e.timeStamp - lastWheel < 60 || this.queue.length > 4) return;
      lastWheel = e.timeStamp;
      const back = (e.deltaY || e.deltaX) < 0, side = Math.abs(e.deltaX) > Math.abs(e.deltaY);
      let code = back ? A.WHEELUP : A.WHEELDOWN;
      if (side || ((e.shiftKey || e.altKey) && e.ctrlKey)) code = back ? A.SCROLLLEFT : A.SCROLLRIGHT;
      else if (e.shiftKey || e.altKey) code = back ? A.SCROLLUP : A.SCROLLDOWN;
      send(code, e);
    }, { passive: false });
  }
  ctlPos(id, x, y) { const c = this.ctls.get(id); if (c) { c.el.style.left = x + 'px'; c.el.style.top = y + 'px'; } }
  ctlSize(id, w, hh) {
    const c = this.ctls.get(id);
    c.el.style.width = w + 'px'; c.el.style.height = hh + 'px';
    if (c.kind === 'list') this.listPaint(c);
  }
  ctlShow(id, show) {
    const c = this.ctls.get(id);
    if (!c) return;
    c.el.hidden = !show;
    if (c.label) c.label.hidden = !show;
  }
  ctlEnable(id, on) {
    const c = this.ctls.get(id);
    if (!c) return;
    c.el.classList.toggle('off', !on);
    for (const el of [c.el, ...c.el.querySelectorAll('input')]) if ('disabled' in el) el.disabled = !on;
    if (c.kind === 'list') c.el.inert = !on;
  }
  ctlText(id, text) { const c = this.ctls.get(id), s = text ?? ''; if (c.el.textContent !== s) c.el.textContent = s; }
  ctlLabel(id, text, x, y) {
    const c = this.ctls.get(id);
    if (!c) return;
    if (!c.label) { c.label = h('label', { class: 'xlabel' }); c.el.before(c.label); }
    c.label.textContent = text || '';
    c.label.style.left = x + 'px'; c.label.style.top = y + 'px';
    c.label.hidden = c.el.hidden;
    if (c.input) { c.input.id ||= 'c' + id; c.label.htmlFor = c.input.id; }
  }
  ctlTip(id, text) {
    const c = this.ctls.get(id);
    if (!c || !text) return;
    c.el.title = text;
    if (c.kind === 'iconbutton') c.el.setAttribute('aria-label', text);
  }
  ctlHilite(id, on) { this.ctls.get(id)?.el.classList.toggle('hilite', !!on); }
  ctlFocus(id) { const c = this.ctls.get(id); (c?.input || c?.el)?.focus({ preventScroll: true }); }
  ctlBalloon(id, dx, dy, text) {
    if (!text) { this.tip.hidden = true; return; }
    const r = this.ctls.get(id).el.getBoundingClientRect(), p = this.root.getBoundingClientRect();
    this.tip.textContent = text;
    this.tip.hidden = false;
    this.tip.style.left = Math.min(r.left - p.left + dx, p.width - this.tip.offsetWidth - 4) + 'px';
    this.tip.style.top = Math.max(0, r.bottom - p.top - dy + 4) + 'px';
  }
  ctlIcon(id, spec) { const c = this.ctls.get(id); c.el.replaceChildren(this.icon(spec)); }
  icon(spec) {
    const [kind, w, hh, a, b] = spec.split('|');
    if (kind === 'file') {
      return h('img', { src: this.opts.icons + a, width: +w, height: +hh, alt: '', draggable: false });
    }
    const cv = h('canvas', { width: +w, height: +hh }), ctx = cv.getContext('2d'), stride = (+w + 7) >> 3;
    ctx.fillStyle = '#' + a;
    for (let y = 0; y < +hh; y++) for (let x = 0; x < +w; x++) {
      const byte = parseInt(b.substr(2 * (y * stride + (x >> 3)), 2), 16);
      if (byte & (1 << (x & 7))) ctx.fillRect(x, y, 1, 1);
    }
    return cv;
  }
  ctlPressed(id, on) {
    const c = this.ctls.get(id);
    if (c.kind === 'text') { c.input.readOnly = !!on; return; }
    c.el.classList.toggle('pressed', !!on);
    c.el.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  ctlLines(win, x0, y0, x1, y1, width) {
    const el = h('div', { class: 'xline' });
    Object.assign(el.style, { left: Math.min(x0, x1) + 'px', top: Math.min(y0, y1) + 'px',
      width: Math.max(1, Math.abs(x1 - x0)) + 'px', height: Math.max(1, Math.abs(y1 - y0)) + 'px' });
    this.wins.get(win).body.append(el);
  }
  ctlGetText(id) { return this.ctls.get(id)?.input?.value ?? ''; }
  ctlSetText(id, text, append, top) {
    const c = this.ctls.get(id), el = c.input;
    text = text ?? '';
    if (append) {
      el.value += text;
      el.scrollTop = top ? 0 : el.scrollHeight;
    } else {
      // as the desktop version: do not overwrite what is being typed, unless the field asks for it
      if (c.kind === 'string' && c.edited && document.activeElement === el && !(c.flags & 2)) return;
      if (el.value !== text) el.value = text;
      c.edited = false;
    }
  }
  choiceItem(id, inx, label, icon, w) {
    const c = this.ctls.get(id), radio = c.kind === 'radio';
    const input = h('input', { type: radio ? 'radio' : 'checkbox', name: 'r' + id });
    input.addEventListener('change', () => {
      if (radio) c.value = inx; else c.value = input.checked ? c.value | (1 << inx) : c.value & ~(1 << inx);
      this.push({ type: EV.CHOICE, target: id, code: c.value });
    });
    c.items.push(input);
    c.el.append(h('label', { style: `width:${w}px` }, input, label));
  }
  choiceSet(id, v) {
    const c = this.ctls.get(id);
    c.value = v;
    c.items.forEach((el, i) => { el.checked = c.kind === 'radio' ? i === v : !!(v & (1 << i)); });
  }
  colorSet(id, rgb) { this.ctls.get(id).input.value = '#' + (rgb & 0xffffff).toString(16).padStart(6, '0'); }

  // ---------------------------------------------------------------- lists (only visible rows are in the page)
  listCreate(c) {
    c.rows = []; c.sel = new Set(); c.widths = [];
    c.head = h('div', { class: 'xhead', hidden: true });
    c.space = h('div', { class: 'xspace' });
    c.scroll = h('div', { class: 'xscroll', tabIndex: 0, role: 'listbox', 'aria-multiselectable': c.flags & 1 ? 'true' : 'false' }, c.space);
    c.el = h('div', { class: 'xlist' }, c.head, c.scroll);
    c.scroll.addEventListener('scroll', () => { c.head.scrollLeft = c.scroll.scrollLeft; this.listPaint(c); });
    c.scroll.addEventListener('click', (e) => {
      const r = e.target.closest('[data-i]');
      if (r) { c.cur = +r.dataset.i; this.push({ type: EV.LIST, target: c.id, code: c.cur, mods: mods(e) }); }
    });
    c.scroll.addEventListener('dblclick', () => this.pressDefault(c.win));
    c.scroll.addEventListener('keydown', (e) => {
      const d = { ArrowDown: 1, ArrowUp: -1, PageDown: 10, PageUp: -10 }[e.key];
      if (!d || !c.rows.length) return;
      e.preventDefault(); e.stopPropagation();
      c.cur = Math.max(0, Math.min(c.rows.length - 1, (c.cur ?? -1) + d));
      this.listReveal(c, c.cur);
      this.push({ type: EV.LIST, target: c.id, code: c.cur, mods: mods(e) });
    });
  }
  listColumns(id, titles, widths) {
    const c = this.ctls.get(id);
    c.widths = widths ? widths.split(',').map(Number) : [];
    if (titles) {
      c.head.hidden = false;
      c.head.replaceChildren(...titles.split('\t').map((t, i) => h('span', { style: this.colStyle(c, i) }, t)));
    }
  }
  colStyle(c, i) {
    const w = c.widths[i];
    return (w && i < c.widths.length - 1 ? `flex:0 0 ${Math.abs(w)}px;` : `flex:1 0 ${Math.abs(w || 0)}px;`) + (w < 0 ? 'text-align:right;' : '');
  }
  listPaint(c) {
    if (c.dirty) return;
    c.dirty = true;
    requestAnimationFrame(() => {
      c.dirty = false;
      c.space.style.height = c.rows.length * ROW + 'px';
      const from = Math.max(0, Math.floor(c.scroll.scrollTop / ROW) - 4), to = Math.min(c.rows.length, from + Math.ceil(c.scroll.clientHeight / ROW) + 10);
      const kids = [];
      for (let i = from; i < to; i++) {
        const r = c.rows[i];
        kids.push(h('div', { class: 'xrow' + (c.sel.has(i) ? ' sel' : ''), 'data-i': String(i), role: 'option', 'aria-selected': c.sel.has(i) ? 'true' : 'false', style: `top:${i * ROW}px` },
          r.icon ? this.icon(r.icon) : null, ...r.label.split('\t').map((t, k) => h('span', { style: this.colStyle(c, k) }, t))));
      }
      c.space.replaceChildren(...kids);
    });
  }
  listReveal(c, i) {
    const y = i * ROW, s = c.scroll;
    c.space.style.height = c.rows.length * ROW + 'px';
    if (y < s.scrollTop) s.scrollTop = y; else if (y + ROW > s.scrollTop + s.clientHeight) s.scrollTop = y + ROW - s.clientHeight;
  }
  listRow(id, inx, label, icon) {
    const c = this.ctls.get(id);
    label = label ?? '';
    if (c.kind === 'list') { c.rows[inx] = { label, icon }; this.listPaint(c); return; }
    const box = c.options || c.input;
    const text = label.replace(/\t/g, '  ');
    if (box.children[inx]) { box.children[inx].textContent = text; box.children[inx].value = text; } else {
      const none = !c.options && c.input.selectedIndex < 0;
      box.append(h('option', { value: text }, text));
      if (none) c.input.selectedIndex = -1;
    }
  }
  listRemove(id, inx) {
    const c = this.ctls.get(id);
    if (c.kind !== 'list') {
      const box = c.options || c.input;
      if (inx < 0) box.replaceChildren(); else box.children[inx]?.remove();
      return;
    }
    if (inx < 0) { c.rows = []; c.sel.clear(); c.cur = undefined; c.scroll.scrollTop = 0; } else {
      c.rows.splice(inx, 1);
      c.sel = new Set([...c.sel].filter((i) => i !== inx).map((i) => (i > inx ? i - 1 : i)));
    }
    this.listPaint(c);
  }
  listSelect(id, inx, on) {
    const c = this.ctls.get(id);
    if (c.kind === 'droplist') { c.input.selectedIndex = inx; return; }
    if (c.kind === 'combo') { if (c.options.children[inx]) c.input.value = c.options.children[inx].value; return; }
    if (on) { c.sel.add(inx); c.cur = inx; if (!c.el.contains(document.activeElement)) this.listReveal(c, inx); } else c.sel.delete(inx);
    this.listPaint(c);
  }
  pressDefault(win) {
    const b = this.wins.get(win)?.defaultButton;
    if (b && !b.el.disabled && !b.el.hidden) this.push({ type: EV.BUTTON, target: b.id });
  }

  // ---------------------------------------------------------------- menus
  menuCreate(id, parent, kind, label, accel, inx) {
    const m = { id, kind, label: (label || '').replace(/&/g, ''), accel, items: [], enabled: true, checked: false, parent };
    this.menus.set(id, m);
    if (kind === 'bar') {
      m.el = h('button', { type: 'button', class: 'xmenutitle', role: 'menuitem', 'aria-haspopup': 'true' }, m.label);
      m.el.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        const open = this.open?.root === m;
        this.closeMenus();
        if (!open) this.openMenu(m, m.el);
      });
      m.el.addEventListener('click', (e) => { if (e.detail === 0) this.openMenu(m, m.el); }); // keyboard
      m.el.addEventListener('pointerenter', () => { if (this.open && this.open.bar && this.open.root !== m) { this.closeMenus(); this.openMenu(m, m.el); } });
      this.menubar.append(m.el);
    } else if (kind !== 'popup' && kind !== 'button') {
      const p = this.menus.get(parent);
      if (inx >= 0) p.items.splice(inx, 0, m); else p.items.push(m);
      if (accel) this.accels.set(this.accelKey(accel), m);
    }
  }
  menuState(id, enable, checked) {
    const m = this.menus.get(id);
    if (enable >= 0) m.enabled = !!enable;
    if (checked >= 0) m.checked = !!checked;
  }
  menuRemove(id) {
    const m = this.menus.get(id), p = this.menus.get(m.parent);
    p.items = p.items.filter((i) => i !== m);
    this.menus.delete(id);
  }
  menuPopup(id) { this.openMenu(this.menus.get(id), null); }
  closeMenus() {
    if (!this.open) return;
    for (const el of this.open.els) el.remove();
    this.open.anchor?.classList.remove('open');
    this.open = null;
  }
  openMenu(m, anchor) {
    this.closeMenus();
    const back = document.activeElement;
    this.open = { root: m, els: [], anchor, bar: m.kind === 'bar', back };
    anchor?.classList.add('open');
    const r = anchor?.getBoundingClientRect();
    this.showMenu(m, r ? r.left : this.pointer[0], r ? r.bottom : this.pointer[1], 0);
  }
  showMenu(m, x, y, level) {
    for (const el of this.open.els.splice(level)) el.remove();
    const el = h('div', { class: 'xmenu', role: 'menu', tabIndex: -1 });
    const items = m.items.flatMap((i) => (i.kind === 'list' ? (i.items.length ? i.items : [{ ...i, enabled: false }]) : [i]));
    for (const i of items) {
      if (i.kind === 'separator') { el.append(h('hr')); continue; }
      const b = h('button', { type: 'button', role: i.kind === 'toggle' ? 'menuitemcheckbox' : i.kind === 'radio' ? 'menuitemradio' : 'menuitem', disabled: !i.enabled },
        h('span', { class: 'mark' }, i.kind === 'toggle' ? (i.checked ? '✓' : '') : i.kind === 'radio' ? (i.checked ? '●' : '') : ''),
        h('span', { class: 'text' }, i.label),
        h('span', { class: 'key' }, i.kind === 'menu' ? '▸' : i.accel ? this.accelName(i.accel) : ''));
      const sub = () => { const r = b.getBoundingClientRect(); this.showMenu(i, r.right - 2, r.top - 5, level + 1); };
      b.addEventListener('pointerenter', () => {
        b.focus({ preventScroll: true });
        if (i.kind === 'menu') sub(); else for (const e of this.open?.els.splice(level + 1) || []) e.remove();
      });
      b.addEventListener('click', () => {
        if (i.kind === 'menu') { sub(); this.open.els[level + 1].querySelector('button')?.focus(); return; }
        const back = this.open?.back;
        this.closeMenus();
        if (back?.isConnected && back !== document.body) back.focus({ preventScroll: true }); else this.focusTop();
        this.push({ type: EV.MENU, target: i.id });
      });
      el.append(b);
    }
    el.addEventListener('keydown', (e) => {
      const bs = [...el.querySelectorAll('button:not(:disabled)')], at = bs.indexOf(document.activeElement);
      e.stopPropagation();
      if (e.key === 'ArrowDown') bs[(at + 1) % bs.length]?.focus();
      else if (e.key === 'ArrowUp') bs[(at - 1 + bs.length) % bs.length]?.focus();
      else if (e.key === 'Escape') { const b = this.open?.back; this.closeMenus(); b?.focus?.({ preventScroll: true }); }
      else if (e.key === 'ArrowRight' && bs[at]?.querySelector('.key').textContent === '▸') bs[at].click();
      else if (e.key === 'ArrowLeft' && level) { el.remove(); this.open.els.pop(); this.open.els[level - 1].querySelector('button')?.focus(); }
      else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && this.open?.bar) {
        const all = [...this.menubar.children], n = all.indexOf(this.open.anchor) + (e.key === 'ArrowRight' ? 1 : -1);
        all[(n + all.length) % all.length].click();
      } else return;
      e.preventDefault();
    });
    document.body.append(el);
    this.open.els.push(el);
    el.style.left = Math.max(0, Math.min(x, innerWidth - el.offsetWidth - 4)) + 'px';
    el.style.top = Math.max(0, Math.min(y, innerHeight - el.offsetHeight - 4)) + 'px';
    if (!level) (el.querySelector('button:not(:disabled)') || el).focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- keyboard
  accels = new Map();
  accelKey(a) { // the key as KeyboardEvent.key reports it, with modifiers
    let k = String.fromCharCode(a & 0xff).toLowerCase();
    if (a & WSHIFT && SHIFTED[k]) k = SHIFTED[k];
    return (a & WCTL ? 'C' : '') + (a & WALT ? 'A' : '') + (a & WSHIFT ? 'S' : '') + k;
  }
  accelName(a) {
    const k = String.fromCharCode(a & 0xff).toUpperCase();
    return (a & WCTL ? 'Ctrl+' : '') + (a & WALT ? 'Alt+' : '') + (a & WSHIFT ? 'Shift+' : '') + k;
  }
  bindKeys() {
    const target = (win) => win.draws.find((d) => d.el === document.activeElement) || (win.main ? win.draws.find((d) => !d.noFocus) : null);
    const modkey = (e) => {
      const code = { Alt: 1, Shift: 2, Control: 3, Meta: 3 }[e.key];
      if (code && this.mainWin && !document.querySelector('.xmodal')) this.push({ type: EV.MODKEY, target: target(this.topWin())?.id, code, mods: mods(e) });
      return code;
    };
    document.addEventListener('keyup', modkey);
    document.addEventListener('keydown', (e) => {
      if (!this.mainWin || e.isComposing || document.querySelector('.xmodal') || this.open) return;
      if (modkey(e)) { if (e.key === 'Alt') e.preventDefault(); return; }
      const active = document.activeElement, m = mods(e), win = this.topWin();
      const text = isText(active) && this.root.contains(active);
      if (!this.root.contains(active) && active !== document.body) return;
      if (e.key === 'Escape') { e.preventDefault(); this.push({ type: EV.KEY, target: target(win)?.id, code2: win.id, str: 'Escape', mods: m }); return; }
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const item = this.accels.get((m & 4 ? 'C' : '') + (m & 8 ? 'A' : '') + (m & 2 ? 'S' : '') + key);
      if (item && this.mainWin.enabled && !(text && /^C[acvxz]$/.test('C' + key) && m === 4)) {
        e.preventDefault();
        if (item.enabled) this.push({ type: EV.MENU, target: item.id });
        return;
      }
      if (text) return;
      if (e.key === 'Enter' && !win.main) {
        if (active.tagName !== 'BUTTON') { e.preventDefault(); this.pressDefault(win.id); }
        return;
      }
      if (['BUTTON', 'SELECT', 'INPUT'].includes(active.tagName) && ['Tab', ' ', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      if (e.key === 'Tab') return;
      const t = target(win), pad = e.code === 'NumpadAdd' || e.code === 'NumpadSubtract';
      if (m & 4 && e.key.length === 1 && !pad) return; // leave other Ctrl keys to the browser
      if (/^F(5|11|12)$/.test(e.key) && !m) return;
      e.preventDefault();
      this.push({ type: EV.KEY, target: t?.id, code2: win.id, str: pad ? e.code : e.key, mods: m });
    });
  }

  // ---------------------------------------------------------------- dialogs of the page itself
  modal(title, body, buttons, done) {
    const back = document.activeElement;
    const el = h('div', { class: 'xmodal' });
    const close = (v) => { el.remove(); back?.focus?.({ preventScroll: true }); done(v); };
    const row = h('div', { class: 'xbuttons' });
    for (const [label, value, primary] of buttons) {
      row.append(h('button', { type: 'button', class: 'xbtn' + (primary ? ' default' : ''), onclick: () => { const v = typeof value === 'function' ? value() : value; if (v !== undefined) close(v); } }, label));
    }
    const box = h('div', { class: 'xdialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('h2', {}, title), body, row);
    el.append(box);
    el.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); close(null); }
      if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); row.querySelector('.default')?.click(); }
      if (e.key === 'Tab') {
        const f = [...box.querySelectorAll('button, input, select, a[href], [tabindex="0"]')].filter((x) => !x.disabled && x.offsetParent);
        const i = f.indexOf(document.activeElement), n = e.shiftKey ? i - 1 : i + 1;
        if (n < 0 || n >= f.length) { e.preventDefault(); f[(n + f.length) % f.length]?.focus(); }
      }
    });
    document.body.append(el);
    (box.querySelector('[autofocus]') || row.querySelector('.default') || row.firstChild).focus();
    return close;
  }
  result(code, str) { this.push({ type: EV.RESULT, code, str: str ?? undefined }); }
  notice(title, msg, b0, b1, b2) {
    const buttons = [];
    const label = (s) => s.replace(/&/g, '');
    if (b2) buttons.push([label(b2), -1]);
    if (b1) buttons.push([label(b1), 0]);
    buttons.push([label(b0 || 'Ok'), 1, true]);
    this.modal(title, h('p', { class: 'xnotice' }, msg), buttons, (v) => this.result(v ?? 0));
  }
  fileDialog(mode, opt, title, patterns, dir) { fileDialog(this, { mode, opt, title, patterns, dir }, (r) => this.result(r?.download ? 1 : 0, r?.paths.join('\n'))); }
  fileSaved(path) { download(this.fs, path); }
  fontDialog(title, cur) {
    if (title === '@print') { this.printSetup(cur); return; }
    const [style, fam] = cur.split('|');
    const f = h('select', {}, ...['helvetica|Sans (Arial, Helvetica)', 'times|Serif (Times)', 'Courier New|Typewriter (Courier New)', 'Georgia|Georgia', 'Verdana|Verdana', 'Jost|Jost']
      .map((o) => { const [v, t] = o.split('|'); return h('option', { value: v, selected: v === fam }, t); }));
    const b = h('input', { type: 'checkbox', checked: /bold/.test(style) }), i = h('input', { type: 'checkbox', checked: /italic/.test(style) });
    const spec = () => `${i.checked ? 'italic' : ''} ${b.checked ? 'bold' : ''}|${f.value}`;
    const sample = h('p', { class: 'xsample' }, 'Main Street Yard 123');
    const show = () => { sample.style.font = this.draw.font(spec(), 24); };
    for (const el of [f, b, i]) el.addEventListener('change', show);
    show();
    this.modal(title || 'Font', h('div', { class: 'xform' }, h('label', {}, 'Font ', f), h('label', {}, b, ' Bold'), h('label', {}, i, ' Italic'), sample),
      [['Cancel', null], ['Ok', spec, true]], (v) => this.result(v ? 1 : 0, v));
  }
  printSetup(cur) {
    const [w, hh, m] = cur.split(' ').map(Number), sizes = { 'Letter (8.5 × 11 in)': [8.5, 11], 'Legal (8.5 × 14 in)': [8.5, 14], 'Tabloid (11 × 17 in)': [11, 17], 'A4 (210 × 297 mm)': [8.2677, 11.6929], 'A3 (297 × 420 mm)': [11.6929, 16.5354] };
    const near = (a, b) => Math.abs(a - b) < 0.02;
    const land = h('input', { type: 'checkbox', checked: w > hh });
    const size = h('select', {}, ...Object.entries(sizes).map(([n, s]) => h('option', { value: s.join(' '), selected: near(s[0], Math.min(w, hh)) && near(s[1], Math.max(w, hh)) }, n)));
    const marg = h('input', { type: 'number', step: '0.05', min: '0', max: '2', value: String(m) });
    this.modal('Page setup', h('div', { class: 'xform' }, h('label', {}, 'Paper ', size), h('label', {}, land, ' Landscape'), h('label', {}, 'Margins (in) ', marg),
      h('p', { class: 'xhint' }, 'Choose the same paper in the browser’s print dialog, with scale 100% and no margins.')),
    [['Cancel', null], ['Ok', () => { const s = size.value.split(' '); if (land.checked) s.reverse(); return `${s.join(' ')} ${Math.min(2, Math.max(0, +marg.value || 0))}`; }, true]],
    (v) => this.result(v ? 1 : 0, v));
  }
  help(topic) { window.open(this.opts.guide + (topic ? '#' + encodeURIComponent(topic) : ''), '_blank', 'noopener'); }
  openExternal(url) {
    if (/^https?:\/\//i.test(url)) window.open(url, '_blank', 'noopener,noreferrer');
    else if (this.fs.analyzePath(url).exists) download(this.fs, url);
  }
  printText(title, text) { this.printHtml('<!DOCTYPE html><meta charset="utf-8"><title></title><pre></pre>', (d) => { d.title = title; d.querySelector('pre').textContent = text; }); }
  printHtml(html, fill) {
    document.getElementById('xprint')?.remove();
    const f = h('iframe', { id: 'xprint', srcdoc: html, 'aria-hidden': 'true', tabIndex: -1 });
    f.addEventListener('load', () => { fill?.(f.contentDocument); f.contentWindow.focus(); f.contentWindow.print(); });
    document.body.append(f);
  }
}
