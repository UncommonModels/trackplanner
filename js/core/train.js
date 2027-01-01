// A train following track. Its path is the list of route pieces under and behind it, so
// every bogie runs exactly where the first one ran, whatever the turnouts do later.
import { links, endKey, geomOf, pieceOf, partOf, SCALES } from './doc.js';
import { poseOnChain } from './path.js';
import { norm360, headingOf } from './geom.js';
import { heightAlong } from './heights.js';

/** Vehicle dimensions in metres on the prototype: [length, bogie spacing, width, height]. */
const LOCO = [18, 10, 2.9, 4.1], CAR = [24, 17, 2.9, 3.9], GAP = 0.9;

export const modelSpeed = (kmh, ratio) => (kmh / 3.6) * (1000 / ratio);

export function consist(doc, cars, gauge) {
  const [ratio, main] = SCALES[doc.settings.scale], k = 1000 / ratio / (gauge < main ? 1.5 : 1), list = [];
  let at = 0;
  for (let i = 0; i <= cars; i++) {
    const [len, base, w, t] = (i ? CAR : LOCO).map((v) => v * k);
    list.push({ loco: !i, front: at + (len - base) / 2, rear: at + (len + base) / 2, at, len, base, width: w, height: t });
    at += len + GAP * k;
  }
  return { vehicles: list, length: at - GAP * k };
}

/** Routes that can be chosen on a piece with moving parts. */
export const settable = (part) => part.routes.length > 1 && !part.separate && part.kind !== 'crossing' && part.kind !== 'turntable';

export class Train {
  /** settings: Map from piece id to the chosen route id, shared by all trains. */
  constructor(doc, { id, route, s, back = false, cars = 3, settings = new Map() }) {
    Object.assign(this, { doc, settings, cars, speed: 0, autoReverse: false, stopAtWrong: false, odometer: 0, message: '' });
    const r = geomOf(doc, pieceOf(doc, id)).routes.find((q) => q.id === route);
    this.gauge = partOf(doc, pieceOf(doc, id)).gauge;
    this.path = [back ? { id, route, from: r.to, to: r.from, len: r.len } : { id, route, from: r.from, to: r.to, len: r.len }];
    this.tail = 0; // distance of the start of the first path item
    this.head = back ? r.len - s : s;
    this.make(cars);
  }
  make(cars) {
    this.cars = cars;
    const c = consist(this.doc, cars, this.gauge);
    this.vehicles = c.vehicles;
    this.length = c.length;
    // Lay out the track behind the train, trailing through turnouts as they are set.
    const need = this.head - this.length;
    while (this.tail > need) {
      const first = this.path[0], n = this.next({ id: first.id, end: first.from }, true);
      if (!n) break;
      this.path.unshift({ id: n.id, route: n.route, from: n.to, to: n.from, len: n.len });
      this.tail -= n.len;
    }
    // Not enough room behind: move forward instead, as far as there is track.
    if (this.tail > need) this.advance(this.tail - need, true);
    this.fits = this.tail <= this.head - this.length + 1e-6;
  }
  end() { return this.tail + this.path.reduce((n, p) => n + p.len, 0); }
  /** Next route after leaving through an end. */
  next({ id, end }, quiet) {
    const o = links(this.doc).get(endKey(id, end));
    if (!o) return null;
    const p = pieceOf(this.doc, o.id), part = partOf(this.doc, p), all = geomOf(this.doc, p).routes.filter((r) => r.from === o.end || r.to === o.end);
    if (!all.length) return null;
    const want = this.settings.get(o.id) ?? part.routes[0].id;
    let r = all.find((q) => q.id === want);
    if (!r) {
      r = all.find((q) => q.leg === 'through') || all[0];
      if (settable(part) && !quiet) {
        if (this.stopAtWrong) { this.message = 'Stopped: a turnout is set against the train'; return null; }
        this.settings.set(o.id, r.id);
      }
    }
    return { id: o.id, route: r.id, from: o.end, to: r.from === o.end ? r.to : r.from, len: r.len };
  }
  /** Move forward. Returns false when the train had to stop. */
  advance(d, quiet) {
    this.head += d;
    let end = this.end();
    while (this.head > end) {
      const last = this.path.at(-1), n = this.next({ id: last.id, end: last.to }, quiet);
      if (!n) {
        this.odometer += d - (this.head - end);
        this.head = end;
        this.trim();
        return false;
      }
      this.path.push(n);
      end += n.len;
    }
    this.odometer += d;
    this.trim();
    return true;
  }
  trim() {
    while (this.path.length > 1 && this.tail + this.path[0].len < this.head - this.length - 1) this.tail += this.path.shift().len;
  }
  reverse() {
    const end = this.end();
    // The locomotive changes ends, so the rear of the train becomes its head.
    this.head = end - (this.head - this.length);
    this.path = this.path.map((p) => ({ ...p, from: p.to, to: p.from })).reverse();
    this.tail = 0;
    this.trim();
  }
  step(seconds) {
    this.message = '';
    if (!this.speed) return;
    if (!this.advance(this.speed * seconds)) {
      if (this.autoReverse && !this.message) this.reverse();
      else { this.speed = 0; this.message ||= 'Stopped: end of the track'; }
    }
  }
  /** {x, y, h, z} on the path, d mm behind the head. */
  at(d, H) {
    let s = Math.max(this.tail, this.head - d), n = this.tail;
    let item = this.path[0];
    for (const p of this.path) { item = p; if (s <= n + p.len) break; n += p.len; }
    s = Math.min(item.len, Math.max(0, s - n));
    const p = pieceOf(this.doc, item.id), g = geomOf(this.doc, p), r = g.routes.find((q) => q.id === item.route), back = r.from !== item.from;
    const d0 = back ? r.len - s : s, q = poseOnChain(r.segs, d0), z = H ? heightAlong(H, item.id, partOf(this.doc, p), g, r)(q, d0) : 0;
    return { x: q.x, y: q.y, h: back ? norm360(q.h + 180) : q.h, z, id: item.id };
  }
  /** Bodies on the chords between their bogies: {x, y, h, z, dz, ...vehicle}. */
  bodies(H) {
    return this.vehicles.map((v) => {
      const a = this.at(v.front, H), b = this.at(v.rear, H), h = Math.hypot(a.x - b.x, a.y - b.y) > 1e-6 ? headingOf(a.x - b.x, a.y - b.y) : a.h;
      return { ...v, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, h, z: (a.z + b.z) / 2, dz: a.z - b.z };
    });
  }
}
