// The 3D view: a small WebGL 2 renderer with an orbit and a walking camera.
import { buildScene, buildTrain } from './mesh.js';
import { SCALES } from '../core/doc.js';
import { contentBox } from '../export/print.js';
import { h, button, checkBox, download } from '../app/dom.js';
import { fileName } from '../core/file.js';
import { flatten } from '../modules/convert.js';

const VERT = `#version 300 es
in vec3 pos; in vec3 nor; in vec3 col; uniform mat4 mvp; out vec3 c; out vec3 n; out vec3 w;
void main() { gl_Position = mvp * vec4(pos, 1.0); c = col; n = nor; w = pos; }`;
const FRAG = `#version 300 es
precision highp float; in vec3 c; in vec3 n; in vec3 w; uniform vec3 eye; uniform float alpha; uniform float time; out vec4 o;
void main() { vec3 m = normalize(n); vec3 view = normalize(eye - w);
  if (time >= 0.0) {
    // Three slow, crossing waves tilt the surface a little; it mirrors the sky at flat angles.
    vec2 p = w.xy + 9.0 * vec2(sin(w.y * 0.083 + time * 0.31) + sin(w.y * 0.031), cos(w.x * 0.071 - time * 0.27) + cos(w.x * 0.027)); vec2 t = vec2(cos(p.x * 0.11 + p.y * 0.05 + time * 0.9), cos(p.y * 0.13 - p.x * 0.04 + time * 0.7)) * 0.045 + vec2(cos((p.x + p.y) * 0.31 - time * 1.3), sin((p.x - p.y) * 0.27 + time * 1.1)) * 0.03;
    m = normalize(vec3(t, 1.0)); float fres = pow(1.0 - max(dot(m, view), 0.0), 3.0), glint = pow(max(dot(reflect(-view, m), normalize(vec3(-0.45, -0.55, 0.9))), 0.0), 90.0);
    o = vec4(mix(c * (0.96 + 0.45 * t.x), vec3(0.80, 0.89, 0.94), 0.12 + 0.55 * fres) + vec3(0.7) * glint, 0.74 + 0.2 * fres); return; }
  if (dot(m, eye - w) < 0.0) m = -m;
  float sun = max(dot(m, normalize(vec3(-0.45, -0.55, 0.9))), 0.0), sky = 0.5 + 0.5 * m.z;
  o = vec4(c * (0.46 + 0.24 * sky + 0.42 * sun), alpha); }`;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const k = Math.hypot(...a) || 1; return a.map((v) => v / k); };
/** Combined projection and view matrix. The plan's y axis is mirrored so that it reads the right way round. */
function camera(eye, at, up, aspect, near, far, fov = 0.8) {
  const f = unit(sub(at, eye)), s = unit(cross(f, up)), u = cross(s, f), k = 1 / Math.tan(fov / 2), a = (far + near) / (near - far), b = (2 * far * near) / (near - far);
  const X = s.map((v) => (v * k) / aspect), Y = u.map((v) => v * k), Z = f.map((v) => -v * a), W = f;
  return new Float32Array([X[0], Y[0], Z[0], W[0], X[1], Y[1], Z[1], W[1], X[2], Y[2], Z[2], W[2], -dot(s, eye) * (k / aspect), -dot(u, eye) * k, dot(f, eye) * a + b, -dot(f, eye)]);
}
const flip = (p) => [p[0], -p[1], p[2]];

export class View3D {
  constructor(app, host, trainMode) {
    Object.assign(this, { app, host, trainMode, hidden: true, keys: new Set(), buffers: {} });
    this.canvas = h('canvas', { tabindex: '0', 'aria-label': '3D view of the layout. Drag to turn, right-drag to move, wheel to zoom' });
    this.gl = this.canvas.getContext('webgl2', { antialias: true, preserveDrawingBuffer: false });
    if (!this.gl) throw new Error('This browser or device has no WebGL 2, which the 3D view needs. Everything else still works.');
    this.bar = h('div', { class: 'bar3d' }, button({ label: 'Reset', icon: 'reset', onclick: () => this.reset() }), button({ label: 'From above', icon: 'top', onclick: () => { this.walking(false); this.pitch = 89.5; this.yaw = 0; this.draw(); } }), this.walkBtn = button({ label: 'Walk', icon: 'walk', tip: 'Walk through the layout with the arrow keys', onclick: () => this.walking(!this.walk) }), checkBox('Tunnel track', this.hidden, (v) => { this.hidden = v; this.stale = true; this.draw(); }), button({ label: 'Snapshot', icon: 'camera', onclick: () => this.snapshot() }), h('span', { class: 'grow note' }), button({ label: 'Back to plan', icon: 'close', cls: 'primary', onclick: () => this.leave() }));
    host.replaceChildren(this.canvas, this.bar);
    this.still = matchMedia('(prefers-reduced-motion: reduce)');
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.draw(); });
    this.setup();
    new ResizeObserver(() => this.draw()).observe(host);
    this.input();
    app.on('doc load', () => { this.stale = true; this.draw(); });
    app.on('trainmove', () => { this.draw(); });
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); });
    this.canvas.addEventListener('webglcontextrestored', () => { this.buffers = {}; this.setup(); this.stale = true; this.draw(); });
  }
  setup() {
    const { gl } = this, prog = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); }
    ['pos', 'nor', 'col'].forEach((n, i) => gl.bindAttribLocation(prog, i, n));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('The 3D view could not be started on this device.');
    gl.useProgram(prog);
    this.u = Object.fromEntries(['mvp', 'eye', 'alpha', 'time'].map((n) => [n, gl.getUniformLocation(prog, n)]));
    gl.enable(gl.DEPTH_TEST);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0.80, 0.86, 0.90, 1);
  }
  load(name, data, usage = this.gl.STATIC_DRAW) {
    const { gl } = this;
    let b = this.buffers[name];
    if (!b) {
      b = this.buffers[name] = { vao: gl.createVertexArray(), vbo: gl.createBuffer() };
      gl.bindVertexArray(b.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.vbo);
      for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, b.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    b.n = data.length / 9;
  }
  /** Tall stands would put the ground far below, so heights start at the lowest module. */
  get plan() { return flatten(this.app.doc, { floor: false }); }
  show() {
    this.host.hidden = false;
    this.stale = true;
    if (!this.at) this.reset(); else this.draw();
    this.canvas.focus();
  }
  leave() { this.onleave?.(); }
  walking(on) {
    if (on === !!this.walk) return;
    if (on) {
      const k = 1000 / SCALES[this.app.doc.settings.scale][0], b = contentBox(this.plan);
      this.walk = { x: (b.x1 + b.x2) / 2, y: b.y2 + (b.y2 - b.y1) * 0.15, h: 0, eye: 6 * k, k };
      this.bar.querySelector('.note').textContent = 'Arrow keys walk and turn, Page Up and Page Down change the height';
    } else { this.walk = null; this.bar.querySelector('.note').textContent = ''; }
    this.walkBtn.classList.toggle('on', !!this.walk);
    this.walkBtn.setAttribute('aria-pressed', String(!!this.walk));
    this.canvas.focus();
    this.draw();
  }
  reset() {
    this.walking(false);
    const b = contentBox(this.plan);
    this.at = [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2, 0];
    this.dist = Math.max(b.x2 - b.x1, (b.y2 - b.y1) * 1.6, 200) * 1.15;
    this.yaw = -25;
    this.pitch = 38;
    this.draw();
  }
  input() {
    const c = this.canvas, pts = new Map();
    let pinch = null;
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); c.focus(); pts.set(e.pointerId, [e.clientX, e.clientY, e.button]); pinch = null; });
    c.addEventListener('pointerup', (e) => { pts.delete(e.pointerId); pinch = null; });
    c.addEventListener('pointercancel', (e) => { pts.delete(e.pointerId); pinch = null; });
    c.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1];
      pts.set(e.pointerId, [e.clientX, e.clientY, p[2]]);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], q = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) };
        if (pinch && !this.walk) { this.dist *= pinch.d / q.d; this.pan(dx / 2, dy / 2); }
        pinch = q;
      } else if (this.walk) this.walk.h -= dx * 0.25;
      else if (p[2] === 2 || p[2] === 1 || e.shiftKey) this.pan(dx, dy);
      else { this.yaw -= dx * 0.35; this.pitch = Math.max(3, Math.min(89.5, this.pitch + dy * 0.3)); }
      this.draw();
    });
    c.addEventListener('wheel', (e) => { e.preventDefault(); if (this.walk) this.walk.eye = Math.max(this.walk.k, this.walk.eye * 1.08 ** Math.sign(e.deltaY)); else this.dist = Math.max(30, Math.min(60000, this.dist * 1.12 ** Math.sign(e.deltaY))); this.draw(); }, { passive: false });
    const moving = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown'];
    c.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { this.leave(); e.stopPropagation(); return; }
      if (!moving.includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      this.keys.add(e.key);
      if (!this.ticking) { this.ticking = true; this.tick(performance.now()); }
    });
    c.addEventListener('keyup', (e) => this.keys.delete(e.key));
    c.addEventListener('blur', () => this.keys.clear());
  }
  pan(dx, dy) {
    const k = this.dist / this.canvas.clientHeight, a = (this.yaw * Math.PI) / 180;
    this.at[0] -= (dx * Math.cos(a) + dy * Math.sin(a)) * k;
    this.at[1] -= (dy * Math.cos(a) - dx * Math.sin(a)) * k;
  }
  tick(last) {
    if (!this.keys.size || this.host.hidden) { this.ticking = false; return; }
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000), K = this.keys, w = this.walk, on = (k) => (K.has(k) ? 1 : 0);
    if (w) {
      const a = (w.h * Math.PI) / 180, v = (on('ArrowUp') - on('ArrowDown')) * 22 * w.k * dt;
      w.h += (on('ArrowLeft') - on('ArrowRight')) * 75 * dt;
      w.x -= Math.sin(a) * v;
      w.y -= Math.cos(a) * v;
      w.eye = Math.max(w.k, w.eye * 2 ** ((on('PageUp') - on('PageDown')) * dt));
    } else { this.yaw += (on('ArrowRight') - on('ArrowLeft')) * 60 * dt; this.pitch = Math.max(3, Math.min(89.5, this.pitch + (on('ArrowUp') - on('ArrowDown')) * 40 * dt)); this.dist *= 2 ** ((on('PageDown') - on('PageUp')) * dt); }
    this.draw();
    requestAnimationFrame(() => this.tick(now));
  }
  draw() { if (!this.host.hidden && !this.frame) this.frame = requestAnimationFrame(() => { this.frame = 0; this.paint(); }); }
  paint() {
    const { gl, canvas: c, app } = this, k = window.devicePixelRatio || 1, w = Math.round(c.clientWidth * k), t = Math.round(c.clientHeight * k);
    if (!w || !t || this.host.hidden || gl.isContextLost()) return;
    if (c.width !== w || c.height !== t) { c.width = w; c.height = t; }
    if (this.stale) { this.scene = buildScene(this.plan, { hidden: this.hidden }); this.stale = false; this.load('solid', this.scene.solid); this.load('glass', this.scene.glass); this.load('water', this.scene.water); this.scene.solid = this.scene.glass = this.scene.water = null; }
    const train = this.trainMode?.train;
    if (train) {
      const b = train.bodies(this.trainMode.heights());
      this.load('train', buildTrain(b, train.gauge), gl.DYNAMIC_DRAW);
      if (this.trainMode.follow && !this.walk) { this.at[0] = b[0].x; this.at[1] = b[0].y; this.at[2] = b[0].z; }
    } else if (this.buffers.train) this.buffers.train.n = 0;
    let eye, at, up = [0, 0, 1], near, far;
    if (this.walk) {
      const q = this.walk, a = (q.h * Math.PI) / 180;
      eye = [q.x, q.y, q.eye]; at = [q.x - Math.sin(a) * 100, q.y - Math.cos(a) * 100, q.eye - 8]; near = q.k * 0.3; far = 40000;
    } else {
      const a = (this.yaw * Math.PI) / 180, p = (this.pitch * Math.PI) / 180, r = this.dist * Math.cos(p);
      eye = [this.at[0] + r * Math.sin(a), this.at[1] + r * Math.cos(a), this.at[2] + this.dist * Math.sin(p)]; at = this.at; near = this.dist * 0.02; far = this.dist * 12 + 5000;
      up = [-Math.sin(a) * Math.sin(p), -Math.cos(a) * Math.sin(p), Math.cos(p)];
    }
    gl.viewport(0, 0, w, t);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const m = camera(flip(eye), flip(at), flip(up), w / t, near, far);
    for (let i = 4; i < 8; i++) m[i] = -m[i]; // y column: the mesh itself is not mirrored
    gl.uniformMatrix4fv(this.u.mvp, false, m);
    gl.uniform3fv(this.u.eye, eye);
    gl.uniform1f(this.u.time, -1);
    const run = (n, alpha) => { const b = this.buffers[n]; if (!b?.n) return; gl.uniform1f(this.u.alpha, alpha); gl.bindVertexArray(b.vao); gl.drawArrays(gl.TRIANGLES, 0, b.n); };
    run('solid', 1);
    run('train', 1);
    gl.enable(gl.BLEND);
    if (this.buffers.water?.n) { gl.uniform1f(this.u.time, this.still.matches ? 0 : (performance.now() / 1000) % 6000); gl.depthMask(false); run('water', 1); gl.depthMask(true); gl.uniform1f(this.u.time, -1); this.ripple(); }
    run('glass', 0.4);
    gl.disable(gl.BLEND);
  }
  /** Keep the water moving, at half the usual rate, while it is in view and motion is welcome. */
  ripple() {
    if (this.still.matches || this.rippling || document.hidden) return;
    this.rippling = setTimeout(() => { this.rippling = 0; this.draw(); }, 40);
  }
  snapshot() {
    this.paint();
    this.canvas.toBlob((b) => { if (b) download(`${fileName(this.app.doc.meta.title)} 3D.png`, b); });
  }
}
