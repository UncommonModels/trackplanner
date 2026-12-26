// Running a train on the plan. Editing is off while this is active.
import * as D from '../core/doc.js';
import { heightsOf } from '../core/heights.js';
import { Train, settable, modelSpeed, consist } from '../core/train.js';
import { compose } from '../core/geom.js';
import { h, $, checkBox, button } from './dom.js';
import { trackAt } from './tools.js';
import { pathsOf } from './draw.js';
import { icon } from './icons.js';
import { flatten } from '../modules/convert.js';

export class TrainMode {
  constructor(app, view, len) {
    Object.assign(this, { app, view, len, bar: $('#train-bar'), kmh: 60, cars: 3 });
    app.on('unit', () => { if (this.active) this.tell(); });
    app.trainClick = (pt, x, y) => this.click(x, y);
    this.settings = new Map();
  }
  start() {
    const { app } = this;
    app.clearSelection();
    app.mode = 'train';
    this.active = true;
    this.train = null;
    this.follow = false;
    this.settings.clear();
    for (const p of app.flat.pieces) { const q = D.partOf(app.flat, p); if (settable(q)) this.settings.set(p.id, q.routes[0].id); }
    app.trainPainter = (ctx, px, doc) => this.paint(ctx, px, doc);
    this.build();
    this.last = performance.now();
    this.loop = requestAnimationFrame((t) => this.tick(t));
    app.hint('Click the track to place the train. Click a turnout to switch it');
    app.emit('mode');
  }
  stop() {
    cancelAnimationFrame(this.loop);
    this.bar.hidden = true;
    this.train = null;
    this.app.trainPainter = null;
    if (this.app.mode === 'train') this.app.mode = 'edit';
    this.active = false;
    this.app.hint('');
    this.app.emit('mode');
    this.view.redraw();
  }
  build() {
    const text = (v) => { this.speedText.textContent = `${v} km/h`; };
    this.speedText = h('output', { class: 'num' });
    this.readout = h('span', { class: 'grow' });
    const speed = h('input', { type: 'range', min: '0', max: '200', step: '5', value: String(this.kmh), 'aria-label': 'Speed', oninput: () => { this.kmh = +speed.value; text(this.kmh); if (this.train?.speed) this.go(); } });
    const cars = h('input', { type: 'range', min: '0', max: '10', step: '1', value: String(this.cars), 'aria-label': 'Number of cars', oninput: () => { this.cars = +cars.value; carText.textContent = `${this.cars} cars`; this.train?.make(this.cars); this.tell(); } }), carText = h('output', { class: 'num' }, `${this.cars} cars`);
    this.goBtn = button({ label: 'Go', icon: 'play', onclick: () => { if (!this.train) { this.app.hint('Click the track to place the train first'); return; } if (this.train.speed) this.train.speed = 0; else this.go(); this.state(); } });
    const auto = checkBox('Reverse at the end', this.auto, (v) => { this.auto = v; if (this.train) this.train.autoReverse = v; }), wrong = checkBox('Stop at wrong turnouts', this.wrong, (v) => { this.wrong = v; if (this.train) this.train.stopAtWrong = v; }), follow = checkBox('Follow', this.follow, (v) => { this.follow = v; });
    text(this.kmh);
    this.bar.replaceChildren(icon('train', 20), this.goBtn, button({ label: 'Change direction', icon: 'swap', onclick: () => { this.train?.reverse(); this.view.redraw(); } }), h('label', null, 'Speed ', speed, this.speedText), h('label', null, 'Length ', cars, carText), auto, wrong, follow, this.readout, button({ label: 'Leave', icon: 'close', onclick: () => this.stop() }));
    this.bar.hidden = false;
    this.tell();
  }
  heights() { return heightsOf(flatten(this.app.doc, { floor: false })); }
  state() { const on = !!this.train?.speed; this.goBtn.replaceChildren(icon(on ? 'stop' : 'play', 20), h('span', null, on ? 'Stop' : 'Go')); }
  go() { this.train.speed = modelSpeed(this.kmh, D.SCALES[this.app.flat.settings.scale][0]); }
  click(px, py) {
    const { app } = this, t = trackAt(this.view, px, py);
    if (!t) return;
    const p = D.pieceOf(app.flat, t.id), part = D.partOf(app.flat, p);
    if (settable(part)) {
      if (this.train?.path.some((q) => q.id === p.id)) { app.hint('This turnout is under the train'); return; }
      const ids = part.routes.map((r) => r.id);
      this.settings.set(p.id, ids[(ids.indexOf(this.settings.get(p.id)) + 1) % ids.length]);
      this.view.redraw();
      return;
    }
    this.train = new Train(app.flat, { id: t.id, route: t.route || part.routes[0].id, s: t.s, cars: this.cars, settings: this.settings });
    this.train.autoReverse = !!this.auto;
    this.train.stopAtWrong = !!this.wrong;
    app.hint(this.train.fits ? '' : 'The train is longer than this piece of track');
    this.laps = null;
    this.go();
    this.state();
    this.view.redraw();
  }
  tick(now) {
    const dt = Math.min(0.1, (now - this.last) / 1000), t = this.train;
    this.last = now;
    if (t?.speed) {
      const was = t.at(0).id;
      t.step(dt);
      if (t.message) { this.app.hint(t.message); this.state(); }
      const here = t.at(0);
      // Time from one passage over the first piece to the next: a lap.
      this.clock = (this.clock || 0) + dt;
      if (!this.laps) this.laps = { id: here.id, at: this.clock, km: t.odometer, last: null };
      else if (here.id === this.laps.id && was !== here.id) { this.laps.last = [this.clock - this.laps.at, t.odometer - this.laps.km]; this.laps.at = this.clock; this.laps.km = t.odometer; }
      if (this.follow) this.view.centreOn(here.x, here.y);
      if (now - (this.told || 0) > 250) { this.told = now; this.tell(); }
      this.view.redraw();
      this.app.emit('trainmove');
    }
    this.loop = requestAnimationFrame((q) => this.tick(q));
  }
  tell() {
    const t = this.train, n = this.len(t ? t.length : consist(this.app.flat, this.cars, D.SCALES[this.app.flat.settings.scale][1]).length);
    this.readout.textContent = `Train ${n}${t ? `, driven ${(t.odometer / 1000).toFixed(1)} m` : ''}${this.laps?.last ? `, last lap ${this.laps.last[0].toFixed(1)} s, ${this.len(this.laps.last[1])}` : ''}`;
  }
  paint(ctx, px, doc) {
    for (const [id, route] of this.settings) {
      const p = D.pieceOf(doc, id);
      if (!p) continue;
      const g = D.geomOf(doc, p), r = g.routes.find((q) => q.id === route), gauge = D.partOf(doc, p).gauge;
      ctx.strokeStyle = '#0b7a3b'; ctx.globalAlpha = 0.45; ctx.lineWidth = Math.max(4 * px, gauge * 0.7); ctx.stroke(pathsOf(this.one(r), gauge).centre); ctx.globalAlpha = 1;
    }
    if (!this.train) return;
    for (const b of this.train.bodies()) {
      const L = b.len / 2, W = b.width / 2, pts = [[L, W * 0.8], [L * 0.94, W], [-L * 0.94, W], [-L, W * 0.8], [-L, -W * 0.8], [-L * 0.94, -W], [L * 0.94, -W], [L, -W * 0.8]].map(([f, l]) => compose(b, { f, l, turn: 0 }));
      ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath();
      ctx.fillStyle = b.loco ? '#b3261e' : '#2d5f8b'; ctx.fill(); ctx.strokeStyle = '#1c2733'; ctx.lineWidth = px; ctx.stroke();
      if (b.loco) { const q = [compose(b, { f: L * 0.8, l: W * 0.5, turn: 0 }), compose(b, { f: L * 0.8, l: -W * 0.5, turn: 0 })]; ctx.fillStyle = '#fff3b0'; for (const c of q) { ctx.beginPath(); ctx.arc(c.x, c.y, W * 0.18, 0, 7); ctx.fill(); } }
    }
  }
  one(r) { this.single ||= new WeakMap(); let g = this.single.get(r); if (!g) this.single.set(r, (g = { routes: [r] })); return g; }
}
