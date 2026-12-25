// Drawing areas: a canvas for the drawing, one above it for temporary (rubber-band) graphics,
// and the same primitives as SVG for printing.
// Copyright (C) 2026 Uncommon Models. SPDX-License-Identifier: GPL-2.0-or-later

const DASH = [null, [5, 3], [1, 2], [5, 2, 1, 2], [5, 2, 1, 2, 1, 2], [8, 3, 5, 3], [8, 3, 5, 3, 5, 3]];
const CURSORS = ['default', 'none', 'progress', 'grab', 'not-allowed', 'move', 'nesw-resize', 'ns-resize', 'nwse-resize',
  'ew-resize', 'wait', 'text', 'crosshair', 'help'];
const css = (rgb) => '#' + (rgb & 0xffffff).toString(16).padStart(6, '0');
const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const FAMILY = {
  times: '"Liberation Serif", "Times New Roman", Tinos, serif',
  helvetica: '"Liberation Sans", Arial, Helvetica, Arimo, sans-serif',
};
const family = (f) => FAMILY[f] || `"${f.replace(/["\\]/g, '')}", sans-serif`;

// The part of the canvas API used below, writing SVG. Colours, line and font are per call, as on a canvas.
class SvgContext {
  constructor() { this.out = []; this.p = ''; this.tf = ''; this.stack = []; this.dash = []; this.globalAlpha = 1; this.lineWidth = 1; }
  save() { this.stack.push([this.tf, this.globalAlpha]); }
  restore() { [this.tf, this.globalAlpha] = this.stack.pop(); }
  translate(x, y) { this.tf += `translate(${x} ${y})`; }
  rotate(a) { this.tf += `rotate(${a * 180 / Math.PI})`; }
  setLineDash(d) { this.dash = d; }
  beginPath() { this.p = ''; }
  moveTo(x, y) { this.p += `M${x.toFixed(2)} ${y.toFixed(2)}`; }
  lineTo(x, y) { this.p += `L${x.toFixed(2)} ${y.toFixed(2)}`; }
  quadraticCurveTo(a, b, x, y) { this.p += `Q${a.toFixed(2)} ${b.toFixed(2)} ${x.toFixed(2)} ${y.toFixed(2)}`; }
  closePath() { this.p += 'Z'; }
  arc(x, y, r, a0, a1) {
    // split, so that full circles work too
    const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / 2));
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * i / n, px = (x + r * Math.cos(a)).toFixed(2), py = (y + r * Math.sin(a)).toFixed(2);
      this.p += i ? `A${r.toFixed(2)} ${r.toFixed(2)} 0 0 ${a1 > a0 ? 1 : 0} ${px} ${py}` : `M${px} ${py}`;
    }
  }
  attrs() { return (this.tf ? ` transform="${this.tf}"` : '') + (this.globalAlpha < 1 ? ` opacity="${this.globalAlpha}"` : ''); }
  stroke() {
    this.out.push(`<path d="${this.p}" fill="none" stroke="${this.strokeStyle}" stroke-width="${this.lineWidth.toFixed(2)}"` +
      (this.dash.length ? ` stroke-dasharray="${this.dash.join(' ')}"` : '') + this.attrs() + '/>');
  }
  fill() { this.out.push(`<path d="${this.p}" fill="${this.fillStyle}"${this.attrs()}/>`); }
  text(s, paint) { this.out.push(`<text xml:space="preserve" style="font:${esc(this.font)}" ${paint}${this.attrs()}>${esc(s)}</text>`); }
  fillText(s) { this.text(s, `fill="${this.fillStyle}"`); }
  strokeText(s) { this.text(s, `fill="none" stroke="${this.strokeStyle}" stroke-width="${this.lineWidth}"`); }
  drawImage(img, x, y, w, h) { this.out.push(`<image href="${img.dataUrl}" x="${x}" y="${y}" width="${w}" height="${h}"${this.attrs()}/>`); }
}

export class Draw {
  constructor(ui) {
    this.ui = ui;
    this.surfaces = new Map();
    this.images = new Map();
    this.measure = document.createElement('canvas').getContext('2d');
    this.job = null;
  }

  // ---- surfaces
  create(d, win, w, h, noFocus) {
    const el = document.createElement('div');
    el.className = 'xc xc-draw';
    const s = { el, w, h, dpr: win ? Math.max(1, Math.min(3, window.devicePixelRatio || 1)) : 1 };
    s.main = document.createElement('canvas');
    s.temp = document.createElement('canvas');
    s.temp.className = 'temp';
    el.append(s.main, s.temp);
    if (!noFocus) el.tabIndex = 0;
    this.surfaces.set(d, s);
    this.resize(d, w, h);
    if (win) this.ui.addDraw(d, win, el, noFocus);
  }
  resize(d, w, h) {
    const s = this.surfaces.get(d);
    s.w = w; s.h = h;
    s.el.style.width = w + 'px'; s.el.style.height = h + 'px';
    for (const c of [s.main, s.temp]) {
      c.width = Math.round(w * s.dpr); c.height = Math.round(h * s.dpr);
      c.style.width = w + 'px'; c.style.height = h + 'px';
      const ctx = c.getContext('2d');
      ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    }
    s.ctx = [s.main.getContext('2d'), s.temp.getContext('2d')];
    s.tempDirty = true;
  }
  delete(d) { this.surfaces.get(d)?.el.remove(); this.surfaces.delete(d); this.images.delete(d); }
  clear(d, temp) {
    const s = this.surfaces.get(d);
    if (!s) return;
    if (temp) {
      if (s.tempDirty) s.ctx[1].clearRect(0, 0, s.w, s.h);
      s.tempDirty = false;
    } else {
      s.ctx[0].fillStyle = '#fff';
      s.ctx[0].fillRect(0, 0, s.w, s.h);
    }
  }
  cursor(d, c) { const s = this.surfaces.get(d); if (s) s.el.style.cursor = CURSORS[c] || 'default'; }
  save(d, restore) {
    const s = this.surfaces.get(d);
    if (!restore) {
      s.saved = document.createElement('canvas');
      s.saved.width = s.main.width; s.saved.height = s.main.height;
      s.saved.getContext('2d').drawImage(s.main, 0, 0);
    } else if (s.saved) {
      s.ctx[0].drawImage(s.saved, 0, 0, s.w, s.h);
    }
  }

  // context to draw on; anything that is not a drawing area is the page being printed
  target(d, temp) {
    const s = this.surfaces.get(d);
    if (s) {
      if (temp) s.tempDirty = true;
      return s.ctx[temp ? 1 : 0];
    }
    return this.job?.ctx;
  }
  fy(d, y) { return this.surfaces.has(d) ? y : this.job.h - y; }

  // ---- primitives
  pen(c, width, dash, rgb) {
    c.strokeStyle = css(rgb);
    c.lineWidth = width;
    const k = this.job && c === this.job.ctx ? this.job.dpi / 72 : Math.max(1, width);
    c.setLineDash(dash && DASH[dash] ? DASH[dash].map((v) => v * k) : []);
  }
  line(d, temp, x0, y0, x1, y1, width, dash, rgb) {
    const c = this.target(d, temp);
    if (!c) return;
    this.pen(c, width, dash, rgb);
    c.beginPath(); c.moveTo(x0, this.fy(d, y0)); c.lineTo(x1, this.fy(d, y1)); c.stroke();
  }
  arc(d, temp, x, y, r, a0, a1, center, width, dash, rgb) {
    const c = this.target(d, temp);
    if (!c) return;
    y = this.fy(d, y);
    this.pen(c, width, dash, rgb);
    c.beginPath();
    c.arc(x, y, r, (a0 - 90) * Math.PI / 180, (a0 + a1 - 90) * Math.PI / 180);
    c.stroke();
    if (center) {
      const m = this.job && c === this.job.ctx ? 30 : 3;
      c.beginPath(); c.moveTo(x - m, y); c.lineTo(x + m, y); c.moveTo(x, y - m); c.lineTo(x, y + m); c.stroke();
    }
  }
  paint(c, rgb, transparent) {
    c.fillStyle = css(rgb);
    if (!transparent) { c.fill(); return; }
    c.save(); c.globalAlpha = 0.3; c.fill(); c.restore();
    this.pen(c, 1, 0, rgb); c.stroke();
  }
  circle(d, temp, x, y, r, rgb, transparent) {
    const c = this.target(d, temp);
    if (!c || !(r > 0)) return;
    c.beginPath(); c.arc(x, this.fy(d, y), r, 0, 2 * Math.PI); c.closePath();
    this.paint(c, rgb, transparent);
  }
  poly(d, temp, pts, types, width, dash, rgb, fill, open, transparent) {
    const c = this.target(d, temp);
    if (!c) return;
    const n = pts.length / 2, P = (i) => { i = (i + n) % n; return [pts[2 * i], this.fy(d, pts[2 * i + 1])]; };
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    // start and end of the corner at i: the midpoints for smooth corners, near it for rounded ones
    const toward = (p, q, type) => {
      if (type === 1) return mid(p, q);
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]), k = len ? Math.min(0.5, 20 / len) : 0;
      return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    };
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const p = P(i), type = types ? types[i] : 0, corner = type && !(open && (i === 0 || i === n - 1));
      const a = corner ? toward(p, P(i - 1), type) : p;
      if (i === 0) c.moveTo(...a); else c.lineTo(...a);
      if (corner) c.quadraticCurveTo(...p, ...toward(p, P(i + 1), type));
    }
    if (!open || fill) c.closePath();
    if (fill) this.paint(c, rgb, transparent);
    else { this.pen(c, width, dash, rgb); c.stroke(); }
  }

  // ---- text. font is "italic bold|family"
  font(spec, px) {
    const [style, fam] = (spec || '|helvetica').split('|');
    return `${style.trim()} ${Math.max(0.1, px)}px ${family(fam)}`.trim();
  }
  textSize(s, font, px) {
    // measured at a readable size: browsers clamp or round tiny fonts
    const k = px / 100;
    this.measure.font = this.font(font, 100);
    const lines = s.split('\n'), m = this.measure.measureText('Ag');
    const asc = m.fontBoundingBoxAscent * k, desc = m.fontBoundingBoxDescent * k;
    return [Math.max(...lines.map((l) => this.measure.measureText(l).width)) * k, asc, desc];
  }
  text(d, temp, x, y, angle, s, font, px, rgb, outline) {
    const c = this.target(d, temp);
    if (!c || px < 0.5) return;
    c.save();
    c.translate(x, this.fy(d, y));
    c.rotate(-angle * Math.PI / 180);
    c.font = this.font(font, px);
    if (outline) { this.pen(c, 1, 0, rgb); c.strokeText(s, 0, 0); }
    else { c.fillStyle = css(rgb); c.fillText(s, 0, 0); }
    c.restore();
  }

  // ---- bitmaps
  bits(d, temp, x, y, w, h, bits, rgb) {
    const c = this.target(d, temp);
    if (!c) return;
    const stride = (w + 7) >> 3;
    c.fillStyle = css(rgb);
    x = Math.round(x); y = Math.round(y);
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) if (bits[j * stride + (i >> 3)] & (1 << (i & 7))) c.fillRect(x + i, y + j, 1, 1);
    }
  }
  writePng(d, path) {
    try {
      const b64 = this.surfaces.get(d).main.toDataURL('image/png').split(',')[1];
      this.ui.fs.writeFile(path, Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0)));
      return 1;
    } catch (e) { console.error(e); return 0; }
  }
  async imageLoad(d, path) {
    try {
      const data = this.ui.fs.readFile(path);
      const type = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp' }[path.split('.').pop().toLowerCase()] || '';
      const dataUrl = await new Promise((ok) => {
        const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(new Blob([data], { type: type || 'image/*' }));
      });
      const img = new Image();
      img.src = URL.createObjectURL(new Blob([data], { type }));
      await img.decode();
      img.dataUrl = dataUrl;
      this.images.set(d, img);
      return true;
    } catch (e) { console.warn('background image', path, e); return false; }
  }
  imageShare(from, to) { const i = this.images.get(from); if (i) this.images.set(to, i); else this.images.delete(to); }
  imageDraw(d, temp, x, y, size, angle, alpha) {
    const c = this.target(d, temp), img = this.images.get(this.surfaces.has(d) ? d : this.images.has(d) ? d : [...this.images.keys()][0]);
    if (!c || !img) return;
    // bottom left corner of the rotated image's bounding box is at x,y; size is its width
    const w = size || img.naturalWidth, h = w * img.naturalHeight / img.naturalWidth, a = angle * Math.PI / 180;
    const bw = Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a)), bh = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a));
    c.save();
    c.globalAlpha = alpha;
    c.translate(x + bw / 2, this.fy(d, y) - bh / 2);
    c.rotate(a);
    c.drawImage(img, -w / 2, -h / 2, w, h);
    c.restore();
  }

  // ---- printing: one SVG per page, shown by the browser's own print dialog
  printStart(title, w, h, margin, dpi) {
    this.job = { title, w, hPaper: h, margin, dpi, h: (h - 2 * margin) * dpi, pages: [], ctx: null };
  }
  printPage() { const j = this.job; j.ctx = new SvgContext(); j.pages.push(j.ctx); }
  printClip(x, y, w, h) {
    const j = this.job, id = 'c' + j.pages.length;
    if (!j.ctx || j.ctx.clip) return;
    j.ctx.clip = id;
    j.ctx.out.unshift(`<clipPath id="${id}"><rect x="${x}" y="${j.h - y - h}" width="${w}" height="${h}"/></clipPath><g clip-path="url(#${id})">`);
    j.ctx.closeClip = true;
  }
  printEnd() {
    const j = this.job;
    this.job = null;
    if (!j || !j.pages.length) return;
    const m = j.margin * j.dpi;
    const html = `<!DOCTYPE html><meta charset="utf-8"><title>${esc(j.title || 'Layout')}</title>
<style>@page{size:${j.w}in ${j.hPaper}in;margin:0}body{margin:0}svg{display:block;break-after:page;width:${j.w}in;height:${j.hPaper - 0.01}in}</style>` +
      j.pages.map((p) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${j.w * j.dpi} ${j.hPaper * j.dpi}"><g transform="translate(${m} ${m})">${p.out.join('')}${p.closeClip ? '</g>' : ''}</g></svg>`).join('');
    this.lastPrint = html;
    this.ui.printHtml(html);
  }
}
