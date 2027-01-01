// Interactive checks in a real browser against the running preview (./preview.sh).
//   PLAYWRIGHT_DIR=/dir/with/node_modules node tests/browser/run.mjs [firefox|chromium] [filter]
// SHARD=1/3 runs the first third, so that parts can run side by side.
// SKIP=speed leaves tests out by title; the speed tests need the machine to themselves.
// Playwright is deliberately not a dependency of the project.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { validate } from '../lib/schema.js';

const { firefox, chromium } = createRequire(`${process.env.PLAYWRIGHT_DIR || process.cwd()}/`)('playwright');
const [, , name = 'firefox', filter = ''] = process.argv, URL0 = process.env.PLANNER_URL || 'http://127.0.0.1:4001/trackplanner/';
const browser = await { firefox, chromium }[name].launch(), tests = [], shots = process.env.SHOTS;
const test = (title, fn, opts = {}) => tests.push({ title, fn, opts });

async function open({ query = '', w = 1366, h = 768, touch = false, locale = 'en-GB', before } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, acceptDownloads: true, hasTouch: touch, locale });
  const p = await ctx.newPage(), problems = [];
  // Firefox's own note about the address of the preview says nothing about the page.
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !m.text().includes('classified as a bounce tracker')) problems.push(m.text()); });
  p.on('pageerror', (e) => problems.push(String(e.stack || e)));
  p.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
  p.problems = problems;
  // The browser offers a file dialog of its own where it can; the download path is tested here.
  await p.addInitScript(() => { delete window.showSaveFilePicker; delete window.showOpenFilePicker; });
  await before?.(p);
  await p.goto(URL0 + query);
  await p.waitForSelector('body.ready');
  if (query) await p.waitForFunction(() => document.querySelector('#app').planner.app.doc.pieces.length > 0);
  p.state = (fn, arg) => p.evaluate(`(${fn})(document.querySelector('#app').planner, ${JSON.stringify(arg ?? null)})`);
  p.counts = () => p.state(({ app, D }) => ({ pieces: app.doc.pieces.length, joints: app.doc.joints.length, open: D.openEnds(app.doc).length, sel: app.sel.size, undo: app.history.past.length }));
  p.at = async (x, y) => p.state(({ view }, [a, b]) => { const r = view.canvas.getBoundingClientRect(), q = view.toScreen(a, b); return [q[0] + r.left, q[1] + r.top]; }, [x, y]);
  p.drag = async (a, b, { mods = [], steps = 8, button = 'left', drop = true } = {}) => {
    for (const m of mods) await p.keyboard.down(m);
    await p.mouse.move(...a);
    await p.mouse.down({ button });
    for (let i = 1; i <= steps; i++) await p.mouse.move(a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps);
    if (drop) await p.mouse.up({ button });
    for (const m of mods) await p.keyboard.up(m);
  };
  p.part = async (id) => {
    const [lib, no] = [id.slice(0, id.indexOf('/')), id.slice(id.indexOf('/') + 1)];
    await p.state(({ app }, l) => app.openLibrary(l), lib);
    await p.fill('#lib-search', no);
    return p.locator(`[data-part="${id}"]`).first();
  };
  p.add = async (id, mods = []) => (await p.part(id)).click({ modifiers: mods, position: { x: 40, y: 15 } });
  /** Load a plan made in the page from [part, x, y, heading, extra]. */
  p.plan = (list, extra = {}) => p.state(async ({ app, D, view }, [items, more]) => {
    let d = D.newDoc({ scale: more.scale || 'H0', app: 'test' });
    Object.assign(d.settings, more.settings || {});
    const ids = [];
    for (const [id, x, y, hd, ex] of items) { await app.openLibrary(id.slice(0, id.indexOf('/'))); const r = D.addPiece(d, app.findPart(id), { x, y, h: hd }, ex || {}); d = r.doc; ids.push(r.piece.id); }
    app.load(D.autoConnect(d, ids));
    view.fitPlan();
    return ids;
  }, [list, extra]);
  p.key = async (k) => { await p.locator('#plan').focus(); await p.keyboard.press(k); };
  p.cmd = async (tab, id) => { await p.click(`#tab-${tab}`); await p.click(`[data-cmd="${id}"]`); };
  p.save = async (go) => { const [d] = await Promise.all([p.waitForEvent('download'), go()]); return { name: d.suggestedFilename(), text: readFileSync(await d.path(), 'utf8') }; };
  return p;
}
const S = 'piko-a/55200', C = 'piko-a/55212';

test('M1 no errors, no 404 on start, guide and examples', async () => {
  const p = await open();
  await p.waitForTimeout(500);
  assert.deepEqual(p.problems, []);
  const hosts = new Set();
  p.on('request', (r) => hosts.add(new URL(r.url()).host));
  await p.reload();
  await p.waitForSelector('body.ready');
  for (const h of hosts) assert.ok(['127.0.0.1:4001', 'www.uncommonmodels.com', 'fonts.googleapis.com', 'fonts.gstatic.com'].includes(h), h);
  for (const l of await (await p.request.get(`${URL0}libraries/index.json`)).json()) await p.state(({ app }, id) => app.openLibrary(id), l.id);
  await p.goto(`${URL0}guide/`);
  await p.waitForLoadState('networkidle');
  assert.deepEqual(p.problems, []);
});
test('M1 usable without the brand sheet and fonts', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } }), p = await ctx.newPage();
  await p.route(/uncommonmodels\.com|googleapis|gstatic/, (r) => r.abort());
  await p.goto(URL0);
  await p.waitForSelector('body.ready');
  await p.locator('.part').first().click();
  assert.equal(await p.evaluate(() => document.querySelector('#app').planner.app.doc.pieces.length), 1);
  await ctx.close();
});
test('M4 click, drag, Shift+click circle, Space, T, M', async () => {
  const p = await open(), e = await p.part('kato-n/20-120');
  for (let i = 0; i < 8; i++) await e.click({ modifiers: ['Shift'], position: { x: 40, y: 15 } });
  let c = await p.counts();
  assert.deepEqual([c.pieces, c.joints, c.open], [8, 8, 0]);
  await p.state(({ app, D }) => app.load(D.newDoc({ scale: 'N' })));
  await p.add('kato-n/20-000');
  assert.equal((await p.counts()).pieces, 1);
  // Straight after the click, without touching the plan first.
  await p.keyboard.press('Space');
  await p.keyboard.press('Space');
  c = await p.counts();
  assert.deepEqual([c.pieces, c.joints, c.undo], [3, 2, 3]);
  await p.add('kato-n/20-202', ['Shift']);
  const before = await p.state(({ app }) => app.doc.joints.at(-1).a[1]);
  await p.key('t');
  const after = await p.state(({ app }) => app.doc.joints.at(-1).a[1]);
  assert.notEqual(before, after);
  assert.equal((await p.counts()).undo, 4, 'T stays in the same undo step');
  await p.key('t'); await p.key('t');
  await p.add('kato-n/20-000', ['Shift']);
  const one = await p.state(({ app }) => app.doc.joints.at(-1).b[1]);
  await p.key('m');
  assert.notEqual(one, await p.state(({ app }) => app.doc.joints.at(-1).b[1]));
  // Two quick clicks on a palette entry are two pieces; dropping outside the plan adds none.
  const box = await (await p.part('kato-n/20-010')).boundingBox(), n = (await p.counts()).pieces;
  await p.drag([box.x + 40, box.y + 15], [box.x + 60, box.y + 60]);
  assert.equal((await p.counts()).pieces, n);
  await p.drag([box.x + 40, box.y + 15], [700, 600]);
  assert.equal((await p.counts()).pieces, n + 1);
  assert.deepEqual(p.problems, []);
});
test('M5 snap by drag: joined at 10 mm and 20 degrees, not with Ctrl, not from 45 px', async () => {
  for (const [mods, dx, joined] of [[[], 10, 1], [['Control'], 10, 0], [[], null, 0]]) {
    const p = await open(), ids = await p.plan([[S, 600, 600, 270], [S, 1200, 400, 290]]);
    await p.mouse.move(700, 700);
    const geo = await p.state(({ app, D, view }, id) => ({ a: D.endPose(app.doc, id, 'A'), scale: view.scale }), ids[1]);
    const target = [600 + 239.07 + (dx ?? 45 / geo.scale), 600], mid = await p.state(({ app, D }, id) => { const b = D.geomOf(app.doc, D.pieceOf(app.doc, id)).box; return [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2]; }, ids[1]);
    const from = await p.at(...mid), to = await p.at(mid[0] + target[0] - geo.a.x, mid[1] + target[1] - geo.a.y);
    await p.drag(from, to, { mods });
    const r = await p.state(({ app, D }, id) => ({ j: app.doc.joints.map((q) => D.residual(app.doc, q)), a: D.endPose(app.doc, id, 'A') }), ids[1]);
    assert.equal(r.j.length, joined, `${mods} ${dx}`);
    if (joined) assert.ok(r.j[0].distance < 1e-6 && r.j[0].angle < 1e-6); else assert.ok(Math.abs(r.a.x - target[0]) < 2 && Math.abs(r.a.h - 110) < 1e-9, JSON.stringify(r.a));
    await p.context().close();
  }
});
test('M6 incompatible track stays apart', async () => {
  const p = await open(), ids = await p.plan([[S, 600, 600, 270], ['kato-n/20-000', 1200, 400, 270]]);
  const drag = async () => { const m = await p.state(({ app, D }, id) => { const e = D.endPose(app.doc, id, 'A'); return [e.x, e.y]; }, ids[1]); await p.drag(await p.at(m[0] + 100, m[1]), await p.at(843 + 100, 600)); };
  await drag();
  assert.equal((await p.counts()).joints, 0);
});
test('M7 group drag of 50 and four quarter turns', async () => {
  const p = await open();
  const rows = Array.from({ length: 50 }, (_, i) => ['piko-a/55205', 100 + i * 61.88, 500, 270]), ids = await p.plan(rows, { settings: { workArea: [3400, 1200] } });
  const pose = () => p.state(({ app }) => app.doc.pieces.map((q) => [...q.at, q.heading]));
  const a = await pose();
  assert.equal((await p.counts()).joints, 49);
  await p.drag(await p.at(100 + 61.88 * 20.5, 500), await p.at(100 + 61.88 * 21.5, 700));
  const b = await pose(), dx = b[0][0] - a[0][0], dy = b[0][1] - a[0][1];
  assert.ok(Math.abs(dy - 200) < 3);
  for (let i = 0; i < 50; i++) assert.ok(Math.abs(b[i][0] - a[i][0] - dx) < 1e-6 && Math.abs(b[i][1] - a[i][1] - dy) < 1e-6);
  for (let i = 0; i < 4; i++) await p.key('r');
  (await pose()).forEach((q, i) => q.forEach((v, k) => assert.ok(Math.abs(v - b[i][k]) < 1e-6)));
  assert.equal(ids.length, 50);
});
test('M7 rotate handle, Esc restores, glue blocks, Alt detaches', async () => {
  const p = await open(), ids = await p.plan([[S, 600, 600, 270], [S, 839.07, 600, 270]]);
  await p.mouse.click(...await p.at(700, 600));
  const h = await p.state(({ view }) => { const q = view.handles().find((k) => k.type === 'rotate'); return [q.x, q.y]; });
  const c = await p.at(...h), before = await p.state(({ app }) => JSON.stringify(app.doc.pieces));
  await p.drag(c, [c[0] + 90, c[1] + 60], { drop: false });
  await p.keyboard.press('Escape');
  await p.mouse.up();
  assert.equal(await p.state(({ app }) => JSON.stringify(app.doc.pieces)), before);
  await p.drag(c, [c[0] + 90, c[1] + 60], { mods: ['Shift'] });
  const t = await p.state(({ app }) => app.doc.pieces[0].heading);
  assert.ok(Math.abs(t / 15 - Math.round(t / 15)) < 1e-9 && t !== 270);
  await p.key('Control+z');
  await p.cmd('track', 'glue');
  await p.drag(await p.at(950, 600), await p.at(950, 800));
  assert.equal(await p.state(({ app, D }, id) => D.pieceOf(app.doc, id).at[1], ids[1]), 600);
  assert.match(await p.textContent('#st-info'), /cannot be moved/);
  await p.mouse.click(...await p.at(700, 600));
  await p.cmd('track', 'glue');
  await p.mouse.click(...await p.at(950, 600));
  await p.drag(await p.at(950, 600), await p.at(950, 850), { mods: ['Alt'] });
  const r = await p.counts();
  assert.deepEqual([r.joints, r.open], [0, 4]);
});
test('M8 flip', async () => {
  const p = await open();
  await p.plan([['piko-a/55220', 600, 600, 270]]);
  await p.mouse.click(...await p.at(720, 600));
  await p.cmd('track', 'flip');
  assert.equal(await p.state(({ app }) => app.doc.pieces[0].part), 'piko-a/55221');
  await p.cmd('track', 'flip');
  assert.equal(await p.state(({ app }) => app.doc.pieces[0].part), 'piko-a/55220');
});
test('M9 selection gestures', async () => {
  const p = await open({ query: '?example=kato-n-passing-track' });
  const mid = (i) => p.state(({ app, D }, k) => { const g = D.geomOf(app.doc, app.doc.pieces[k]).routes[0].segs[0]; return [(g.x1 + g.x2) / 2, (g.y1 + g.y2) / 2]; }, i), n = () => p.state(({ app }) => [app.pieceIds.length, app.sel.size]);
  const at = async (i) => p.at(...await mid(i));
  await p.waitForTimeout(500);
  await p.mouse.click(...await at(3));
  assert.deepEqual(await n(), [1, 1]);
  await p.waitForTimeout(500);
  await p.mouse.dblclick(...await at(3));
  assert.deepEqual(await n(), [6, 6], 'run between the turnouts, without them');
  await p.waitForTimeout(500);
  await p.mouse.click(...await at(3), { clickCount: 3 });
  assert.deepEqual(await n(), [30, 30]);
  await p.waitForTimeout(500);
  await p.mouse.click(...await at(3));
  await p.waitForTimeout(500);
  await p.keyboard.down('Control');
  await p.mouse.click(...await at(12));
  await p.keyboard.up('Control');
  assert.deepEqual(await n(), [2, 2]);
  await p.waitForTimeout(500);
  await p.mouse.click(...await at(3));
  await p.waitForTimeout(500);
  await p.keyboard.down('Shift');
  await p.mouse.click(...await at(5));
  await p.keyboard.up('Shift');
  assert.deepEqual(await n(), [3, 3]);
  await p.key('Escape');
  assert.deepEqual(await n(), [0, 0]);
  await p.key('Control+a');
  assert.equal((await n())[0], 30);
  await p.key('Escape');
  await p.drag(await p.at(640, 60), await p.at(1010, 146));
  assert.ok((await n())[0] >= 3 && (await n())[0] < 9);
  await p.mouse.click(...await at(3), { button: 'right' });
  await p.waitForSelector('.menu');
  assert.match(await p.textContent('.menu'), /Cut here/);
  await p.keyboard.press('Escape');
  const j = await p.state(({ app, D }) => { const q = app.doc.joints[2].a, e = D.endPose(app.doc, ...q); return [e.x, e.y]; });
  await p.mouse.click(...await p.at(...j));
  assert.equal(await p.state(({ app }) => app.ofKind('joint').length), 1);
  await p.key('Delete');
  assert.equal((await p.counts()).joints, 30);
});
test('M10 flex: end handle onto an open end, handles, curve dialog', async () => {
  const p = await open(), ids = await p.plan([['piko-a/55209', 500, 500, 270, { shape: { segs: [{ t: 'line', len: 500 }] } }], [S, 1150, 700, 250]]);
  await p.mouse.click(...await p.at(700, 500));
  const target = await p.state(({ app, D }, id) => D.endPose(app.doc, id, 'A'), ids[1]);
  await p.drag(await p.at(1000, 500), await p.at(target.x - 4, target.y + 3), { steps: 14 });
  const r = await p.state(({ app, D }) => ({ j: app.doc.joints.map((q) => D.residual(app.doc, q)), g: (({ len, minR }) => ({ len, minR }))(D.geomOf(app.doc, app.doc.pieces[0])) }));
  assert.equal(r.j.length, 1);
  assert.ok(r.j[0].distance < 1e-6 && r.j[0].angle < 1e-6, JSON.stringify(r));
  assert.ok(r.g.len > 650 && r.g.minR > 100);
  await p.key('Control+z');
  await p.mouse.click(...await p.at(700, 500));
  await p.cmd('shape', 'flexCurve');
  await p.fill('dialog [aria-label="Radius"]', '500');
  await p.fill('dialog [aria-label="Angle"]', '60');
  await p.keyboard.press('Enter');
  assert.ok(Math.abs(await p.state(({ app, D }) => D.geomOf(app.doc, app.doc.pieces[0]).len) - (500 * Math.PI) / 3) < 1e-9);
  assert.deepEqual(p.problems, []);
});
test('M11 join two ends', async () => {
  const p = await open();
  await p.plan([[S, 160.93, 900, 270], [S, 800, 360.93, 180]]);
  await p.mouse.click(...await p.at(400, 900));
  const e2 = await p.at(800, 600);
  await p.keyboard.down('Control'); await p.mouse.click(...e2); await p.keyboard.up('Control');
  assert.equal(await p.state(({ app }) => app.ofKind('end').length), 2);
  await p.cmd('home', 'join');
  await p.waitForSelector('dialog.side');
  if (shots) await p.screenshot({ path: `${shots}/join-${name}.png` });
  await p.keyboard.press('Enter');
  const c = await p.counts();
  assert.deepEqual([c.pieces, c.joints, c.open], [3, 2, 2]);
  assert.ok(Math.abs(await p.state(({ app, D }) => D.geomOf(app.doc, app.doc.pieces[2]).minR) - 300) < 0.01);
});
test('M12 cut from the menu and by length', async () => {
  const p = await open();
  await p.plan([['piko-a/55201', 600, 600, 270]]);
  await p.mouse.click(...await p.at(700, 600));
  await p.cmd('track', 'cutLen');
  await p.fill('dialog input', '100');
  await p.keyboard.press('Enter');
  const l = await p.state(({ app, D }) => app.doc.pieces.map((q) => D.geomOf(app.doc, q).len));
  assert.ok(Math.abs(l[0] - 100) < 1e-3 && Math.abs(l[1] - 130.93) < 1e-3);
  assert.equal((await p.counts()).joints, 1);
  await p.cmd('home', 'parts');
  assert.equal(await p.textContent('dialog tbody .strong'), '1');
  await p.keyboard.press('Escape');
  await p.key('Control+z');
  await p.mouse.click(...await p.at(660, 600), { button: 'right' });
  await p.locator('.menu button', { hasText: 'Cut here' }).click();
  const m = await p.state(({ app, D }) => D.geomOf(app.doc, app.doc.pieces[0]).len);
  assert.ok(Math.abs(m - 60) < 3, m);
});
test('M13 undo and redo by keys and buttons', async () => {
  const p = await open();
  for (let i = 0; i < 4; i++) await p.add('kato-n/20-010', ['Shift']);
  const end = await p.state(({ app }) => JSON.stringify(app.doc));
  for (let i = 0; i < 4; i++) await p.key('Control+z');
  assert.equal((await p.counts()).pieces, 0);
  for (let i = 0; i < 3; i++) await p.key(i ? 'Control+Shift+z' : 'Control+y');
  await p.click('[data-quick="redo"]');
  assert.equal(await p.state(({ app }) => JSON.stringify(app.doc)), end);
});
test('M14 M15 heights by dialog, slope, clearance in the list', async () => {
  const p = await open();
  await p.plan([['kato-n/20-000', 300, 600, 270], ['kato-n/20-000', 548, 600, 270], ['kato-n/20-000', 500, 724, 0]], { scale: 'N' });
  await p.waitForTimeout(400);
  assert.match(await p.textContent('#st-warn'), /1 warning/);
  await p.click('#st-warn');
  assert.match(await p.textContent('#warnings'), /collide/);
  await p.mouse.click(...await p.at(500, 520));
  await p.cmd('shape', 'height');
  await p.fill('dialog [aria-label="Height"]', '50');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(400);
  assert.match(await p.textContent('#st-warn'), /0 warnings/);
  await p.click('#st-warn');
  await p.mouse.click(...await p.at(300, 600));
  assert.equal(await p.state(({ app }) => app.ofKind('end').length), 1);
  await p.cmd('end', 'slope');
  await p.fill('dialog [aria-label="Grade"]', '2.5');
  await p.keyboard.press('Enter');
  const z = await p.state(({ app }) => app.doc.heights.map((h) => h.z));
  assert.ok(Math.abs(Math.max(...z.filter((v) => v !== 50)) - 12.4) < 1e-6, z.join());
});
test('M16 layers', async () => {
  const p = await open();
  await p.plan([[S, 600, 600, 270]]);
  assert.ok(await p.locator('.layer.active .mini').first().isDisabled());
  await p.click('#layer-add');
  assert.equal(await p.locator('.layer').count(), 2);
  await p.locator('.layer').first().locator('.mini').nth(1).click();
  await p.mouse.click(...await p.at(700, 600));
  assert.equal((await p.counts()).sel, 0, 'locked');
  await p.locator('.layer').first().locator('.mini').nth(0).click();
  assert.equal(await p.state(({ app }) => app.doc.layers[0].visible), false);
  await p.locator('.lname').nth(1).dblclick();
  await p.keyboard.type('Upper');
  await p.keyboard.press('Enter');
  assert.equal(await p.state(({ app }) => app.doc.layers[1].name), 'Upper');
  assert.deepEqual(p.problems, []);
});
test('M17 table top 2000 × 1000 is 2.00 m², surface, text', async () => {
  const p = await open();
  await p.cmd('insert', 'tableRect');
  await p.fill('dialog [aria-label="Width"]', '2000');
  await p.fill('dialog [aria-label="Depth"]', '1000');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(100);
  assert.match(await p.textContent('#inspector'), /2\.00 m²/);
  await p.cmd('insert', 'surface');
  for (const q of [[500, 300], [900, 300], [900, 600]]) await p.mouse.click(...await p.at(...q));
  await p.keyboard.press('Enter');
  assert.equal(await p.state(({ app }) => app.doc.shapes[0].points.length), 3);
  await p.cmd('insert', 'text');
  await p.mouse.click(...await p.at(1300, 500));
  await p.waitForSelector('dialog textarea');
  await p.fill('dialog textarea', 'Depot <b>1</b>');
  await p.click('dialog footer .primary');
  assert.equal(await p.state(({ app }) => app.doc.texts[0].text), 'Depot <b>1</b>');
  // The inspector is rebuilt with the next frame.
  await p.waitForFunction(() => document.querySelector('#inspector').textContent.includes('Text'));
  assert.match(await p.textContent('#inspector'), /<b>1<\/b>/);
  // Drag a corner, then undo it.
  await p.key('Escape');
  await p.mouse.click(...await p.at(700, 300));
  await p.drag(await p.at(900, 600), await p.at(1000, 700));
  assert.ok(Math.abs(await p.state(({ app }) => app.doc.shapes[0].points[2][0]) - 1000) < 4);
});
test('M18 parts list and CSV', async () => {
  const p = await open({ query: '?example=kato-n-passing-track' });
  await p.cmd('home', 'parts');
  if (shots) await p.screenshot({ path: `${shots}/parts-${name}.png` });
  const n = (await p.locator('dialog tbody td.strong').allTextContents()).reduce((a, b) => a + +b, 0);
  assert.equal(n, 30);
  const f = await p.save(() => p.locator('dialog footer button', { hasText: 'CSV' }).click());
  assert.ok(f.name.endsWith('.csv') && f.text.includes('"20-120","R315-45","8"'));
});
test('M19 print pages', async () => {
  const p = await open();
  await p.plan([['piko-a/55209', 200, 600, 270, { shape: { segs: [{ t: 'line', len: 1000 }] } }]]);
  await p.evaluate(() => { window.print = () => { window.printed = document.querySelector('#print-root').innerHTML; }; });
  await p.key('Control+p');
  await p.waitForSelector('dialog.print');
  if (shots) await p.screenshot({ path: `${shots}/print-${name}.png` });
  assert.match(await p.textContent('dialog .info'), /6 × 1 sheets at 1:1; 6 to print/);
  await p.locator('dialog g[role=checkbox]').first().click();
  assert.match(await p.textContent('dialog .info'), /5 to print/);
  await p.locator('dialog g[role=checkbox]').first().click();
  await p.locator('dialog footer .primary').click();
  await p.waitForFunction(() => window.printed);
  const r = await p.evaluate(() => [...document.querySelectorAll('#print-root svg.page')].map((s) => { const v = s.querySelector('svg.plan'), b = v.getAttribute('viewBox').split(' ').map(Number); return { w: s.getAttribute('width'), k: +v.getAttribute('width') / b[2], x: b[0], bar: s.querySelector('.calibration').getAttribute('d') }; }));
  assert.equal(r.length, 6);
  assert.ok(r.every((q) => q.w === '210mm' && Math.abs(q.k - 1) < 1e-9));
  const bar = r[0].bar.match(/M([\d.]+) [\d.]+H([\d.]+)/);
  assert.ok(Math.abs(bar[2] - bar[1] - 100) < 1e-9);
  if (name === 'chromium') {
    const pdf = String(await p.pdf({ preferCSSPageSize: true })), boxes = [...pdf.matchAll(/\/MediaBox \[([^\]]+)\]/g)].map((m) => m[1].trim().split(/\s+/).map(Number));
    assert.equal(boxes.length, 6, 'one sheet for each page');
    assert.ok(boxes.every((b) => Math.abs(b[2] - 595.28) < 1.5 && Math.abs(b[3] - 841.89) < 1.5), JSON.stringify(boxes[0]));
  }
});
test('M20 SVG, PNG and DXF', async () => {
  const p = await open();
  await p.plan([[S, 600, 600, 270]]);
  const get = async (id) => { await p.click('#tab-file'); await p.click(`[data-cmd="${id}"]`); return p.save(() => p.locator('dialog footer .primary').click()); };
  const svg = await get('svg');
  const ok = await p.evaluate((t) => { const d = new DOMParser().parseFromString(t, 'image/svg+xml'); return !d.querySelector('parsererror') && [...d.querySelectorAll('path')].map((q) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'path'); e.setAttribute('d', q.getAttribute('d')); return e.getTotalLength(); }); }, svg.text);
  assert.ok(ok.some((v) => Math.abs(v - 239.07) < 0.01), JSON.stringify(ok));
  assert.ok((await get('png')).name.endsWith('.png'));
  assert.ok((await get('dxf')).text.includes('AC1009'));
});
test('M21 OMRIF export from the dialog', async () => {
  for (const ex of ['kato-n-passing-track', 'kato-n-figure-eight', 'piko-a-double-oval']) {
    const p = await open({ query: `?example=${ex}` });
    const get = async () => { await p.click('#tab-file'); await p.click('[data-cmd="omrif"]'); assert.match(await p.textContent('dialog'), /part numbers and manufacturers/); if (shots) await p.screenshot({ path: `${shots}/omrif-${name}.png` }); return p.save(() => p.locator('dialog footer .primary').click()); };
    const a = await get(), b = await get(), schema = JSON.parse(readFileSync(new URL('../../docs/omrif-schema.v1.0.json', import.meta.url), 'utf8').replace(/^\uFEFF/, ''));
    assert.ok(a.name.endsWith('.omrif'));
    assert.deepEqual(validate(schema, JSON.parse(a.text)), []);
    const ids = (t) => JSON.parse(t).layout.parts.map((q) => q.attributes.guid);
    assert.deepEqual(ids(a.text), ids(b.text));
    assert.equal(JSON.parse(a.text).layout.connections.length, (await p.counts()).joints);
    await p.context().close();
  }
});
test('M22 save, open, recover', async () => {
  const p = await open();
  await p.add('kato-n/20-120');
  await p.key('Space');
  const f = await p.save(() => p.key('Control+s')), doc = await p.state(({ app }) => app.doc);
  assert.ok(f.name.endsWith('.trackplan.json'));
  assert.deepEqual(JSON.parse(f.text), doc);
  await p.key('Space');
  const [ch] = await Promise.all([p.waitForEvent('filechooser'), (async () => { await p.key('Control+o'); await p.locator('dialog footer .primary').click(); })()]);
  await ch.setFiles({ name: 'a.trackplan.json', mimeType: 'application/json', buffer: Buffer.from(f.text) });
  await p.waitForFunction(() => document.querySelector('#app').planner.app.doc.pieces.length === 2);
  assert.deepEqual(await p.state(({ app }) => app.doc), doc);
  await p.state(({ app }) => app.input.app.emit('hint', ''));
  // Something broken must not replace the plan.
  await p.evaluate(() => { const t = new DataTransfer(); t.items.add(new File(['{"format":"web-trackplan"}'], 'x.json')); dispatchEvent(new DragEvent('drop', { dataTransfer: t })); });
  await p.waitForSelector('dialog');
  assert.match(await p.textContent('dialog'), /unchanged/);
  await p.keyboard.press('Escape');
  await p.key('Space');
  await p.waitForTimeout(2600);
  assert.equal((await p.counts()).pieces, 3);
  const q = await p.context().newPage();
  await q.goto(URL0);
  await q.locator('.resume .primary').click();
  await q.waitForFunction(() => document.querySelector('#app').planner.app.doc.pieces.length === 3);
  assert.deepEqual(p.problems, []);
});
test('M24 units keep the geometry', async () => {
  const p = await open({ query: '?example=kato-n-passing-track' }), strip = () => p.state(({ app }) => JSON.stringify({ ...app.doc, settings: { ...app.doc.settings, displayUnit: 0 } }));
  const a = await strip();
  await p.click('#tab-settings');
  for (const u of ['inch', 'frac', 'ft', 'cm', 'mm']) await p.selectOption('.rselect select', u);
  assert.equal(await strip(), a);
});
test('Units: always in sight, one click, everything follows, remembered', async () => {
  const p = await open({ query: '?example=kato-n-passing-track' }), doc = () => p.state(({ app }) => JSON.stringify(app.doc)), now = await doc(), undo = (await p.counts()).undo;
  const pressed = () => p.locator('#units [aria-pressed=true]').textContent();
  assert.equal(await pressed(), 'mm');
  await p.state(({ app }) => app.select({ kind: 'piece', id: app.doc.pieces[0].id }));
  const X = p.locator('#inspector [aria-label="X"]'), mm = Number(await X.inputValue());
  await p.mouse.move(...await p.at(508, 254));
  await p.locator('#units button', { hasText: /^in$/ }).focus();
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => /in$/.test(document.querySelector('#st-pos').textContent));
  await p.waitForFunction(([x, v]) => Math.abs(Number(document.querySelector(x).value) * 25.4 - v) < 2e-3, ['#inspector [aria-label="X"]', mm]);
  assert.match(await p.locator('#inspector').textContent(), / in/);
  assert.doesNotMatch(await p.locator('#inspector').textContent(), /\d mm/);
  assert.doesNotMatch(await p.locator('#lib-list, #palette').first().textContent(), /\d mm\b/);
  await p.click('#tab-show');
  assert.match(await p.locator('.rselect', { hasText: 'Grid size' }).textContent(), /1\/4"/);
  await p.locator('.rselect', { hasText: 'Grid size' }).locator('select').selectOption({ label: '1"' });
  assert.equal(await p.state(({ view }) => view.gridStep().minor), 25.4);
  assert.equal(await doc(), now);
  await p.cmd('file', 'print');
  await p.waitForSelector('dialog');
  assert.ok(Math.abs(Number(await p.locator('dialog [aria-label="Margin"]').inputValue()) * 25.4 - 10) < 2e-3);
  await p.keyboard.press('Escape');
  for (const u of ['ft in', 'mm', 'cm', 'in']) { await p.key('u'); assert.equal(await pressed(), u); }
  assert.equal(await doc(), now);
  assert.equal((await p.counts()).undo, undo);
  // Any unit is accepted and shown converted.
  for (const [t, v] of [['30cm', 300], [`3' 6"`, 1066.8], ['4 7/8"', 123.825], ['1.2m', 1200]]) {
    await X.fill(t);
    await p.keyboard.press('Enter');
    await p.waitForFunction(([x, w]) => Math.abs(Number(document.querySelector(x).value) * 25.4 - w) < 2e-3, ['#inspector [aria-label="X"]', v]);
  }
  await p.reload();
  await p.waitForSelector('body.ready');
  assert.equal(await pressed(), 'in');
  assert.deepEqual(p.problems, []);
  const us = await open({ locale: 'en-US' });
  assert.equal(await us.locator('#units [aria-pressed=true]').textContent(), 'in');
});
test('A three-rail library in inches: suggests the unit, joins only its own kind', async () => {
  const lib = { id: 't3', name: 'Test O', scale: '0', gauge: 32, rails: 3, unit: 'inch', source: 'made up for this test', parts: [{ number: 'S10', name: 'Straight', kind: 'straight', length: 254 }, { number: 'C36', name: 'Curve', kind: 'curve', radius: 457.2, angle: 45, nominal: 'O36' }] };
  const before = async (p) => {
    await p.route('**/libraries/index.json', async (r) => { const l = await (await r.fetch()).json(); await r.fulfill({ json: [{ id: 't3', file: 't3.json', name: 'Test O', scale: '0', unit: 'inch', parts: 2 }, ...l] }); });
    await p.route('**/libraries/t3.json', (r) => r.fulfill({ json: lib }));
  };
  const create = async (p) => {
    await p.click('[data-quick="new"]');
    if (await p.locator('dialog', { hasText: 'Unsaved' }).count()) await p.locator('dialog .primary').click();
    await p.locator('dialog select').first().selectOption('0');
    await p.locator('dialog footer .primary').click();
    await p.waitForFunction(() => document.querySelector('#app').planner.app.activeLib === 't3');
  };
  const p = await open({ before });
  await create(p);
  assert.equal(await p.locator('#units [aria-pressed=true]').textContent(), 'in');
  assert.deepEqual(await p.state(({ app }) => app.doc.settings.workArea), [4876.8, 3048]);
  for (let i = 0; i < 8; i++) await p.add('t3/C36', ['Shift']);
  assert.deepEqual([(await p.counts()).joints, (await p.counts()).open], [8, 0]);
  await p.fill('#lib-search', 'O36');
  assert.equal(await p.locator('[data-part]').count(), 1);
  await p.state(({ app }) => app.select({ kind: 'piece', id: app.doc.pieces[0].id }));
  await p.waitForFunction(() => /O36, R 18\.0+ in/.test(document.querySelector('#inspector').textContent), null, { timeout: 3000 });
  await p.state(({ view, app }) => { view.fitSelection?.(); app.clearSelection(); });
  await p.waitForTimeout(100);
  if (shots) await p.screenshot({ path: `${shots}/three-${name}.png` });
  assert.deepEqual(p.problems, []);
  // A unit chosen before stays.
  const q = await open({ before });
  await q.locator('#units button', { hasText: 'cm' }).click();
  await create(q);
  assert.equal(await q.locator('#units [aria-pressed=true]').textContent(), 'cm');
});
test('First piece of another scale: the empty plan follows, undo restores, tolerance is offered once', async () => {
  const p = await open(), toast = () => p.locator('#toast').evaluate((e) => ({ text: e.textContent, cls: e.className }));
  const set = () => p.state(({ app }) => { const s = app.doc.settings; return { scale: s.scale, tol: s.fitTolerance.distance, area: s.workArea, clear: s.minClearance, n: app.doc.pieces.length }; }), was = await set();
  assert.equal(was.scale, 'N');
  for (let i = 0; i < 8; i++) { await p.add('lionel-fastrack/6-12015', ['Shift']); if (!i) { const t = await toast(); assert.match(t.text, /now uses scale O/); assert.match(t.cls, /info/); } }
  const now = await set();
  assert.deepEqual([now.scale, now.tol, now.n, (await p.counts()).open], ['O', 1.5, 8, 0]);
  assert.ok(now.area[0] > 4000 && now.clear !== was.clear);
  const fits = await p.state(({ app, D, view }) => { const b = D.unionBox(app.doc, app.doc.pieces.map((q) => q.id)), [w, h] = app.doc.settings.workArea, v = view.visible; return b.x1 > 0 && b.y1 > 0 && b.x2 < w && b.y2 < h && v.x1 <= 0 && v.y2 >= h; });
  assert.ok(fits, 'the circle lies on the table and in view');
  for (let i = 0; i < 8; i++) await p.key('Control+z');
  assert.deepEqual(await set(), was);
  // Dragging the first piece does the same.
  const box = await (await p.part('lionel-fastrack/6-12014')).boundingBox();
  await p.drag([box.x + 40, box.y + 15], [700, 500]);
  assert.equal((await set()).scale, 'O');
  // A plan with track is not changed, but offers the tolerance once, also after a reload.
  await p.state(({ app, D }) => app.load(D.newDoc({ scale: 'O' })));
  await p.add('kato-n/20-000');
  await p.state(({ app }) => app.load({ ...app.doc, settings: { ...app.doc.settings, scale: 'O' } }));
  await p.add('lionel-fastrack/6-12014');
  assert.match((await toast()).text, /joining gaps up to 1\.5 mm/); assert.match((await toast()).cls, /info/);
  await p.click('#toast button');
  assert.equal((await set()).tol, 1.5);
  await p.key('Control+z');
  await p.add('lionel-fastrack/6-12014');
  await p.waitForTimeout(1500);
  await p.reload();
  await p.waitForSelector('.resume');
  await p.click('.resume .primary');
  await p.waitForTimeout(300);
  await p.add('lionel-fastrack/6-12014');
  assert.doesNotMatch((await toast()).text, /tolerance/);
  assert.deepEqual(p.problems, []);
});
test('The train bar takes a row of its own and hides nothing', async () => {
  for (const [w, h] of [[1366, 768], [1920, 1080]]) {
    const p = await open({ query: '?example=lionel-o36-siding', w, h });
    await p.state(({ view }) => view.fitPlan());
    await p.cmd('home', 'train');
    await p.waitForTimeout(200);
    const r = await p.state(({ app, D, view }) => { const c = view.canvas.getBoundingClientRect(), b = document.querySelector('#train-bar').getBoundingClientRect(), v = view.visible, q = D.unionBox(app.doc, app.doc.pieces.map((x) => x.id)); return { below: c.top >= b.bottom - 0.5, all: v.x1 < q.x1 && v.y1 < q.y1 && v.x2 > q.x2 && v.y2 > q.y2 }; });
    assert.deepEqual(r, { below: true, all: true });
    await p.context().close();
  }
});
test('M25 names, keyboard in dialogs, contrast', async () => {
  const p = await open({ query: '?example=kato-n-passing-track' });
  await p.key('Control+a');
  for (const t of await p.locator('.tab').evaluateAll((l) => l.map((e) => e.id))) {
    await p.click(`#${t}`);
    const bad = await p.evaluate(() => [...document.querySelectorAll('button, input, select, canvas, a')].filter((e) => e.offsetParent).filter((e) => !(e.textContent.trim() || e.title || e.getAttribute('aria-label') || e.alt || e.querySelector?.('img[alt]') || e.closest('label')?.textContent.trim())).map((e) => e.outerHTML.slice(0, 120)));
    assert.deepEqual(bad, [], t);
    const low = await p.evaluate(() => {
      const lum = (c) => c.map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
      const rgba = (t) => { const m = t.match(/[\d.]+/g).map(Number); return m.length === 3 ? [...m, 1] : m; };
      const ground = (e) => { for (let q = e; q; q = q.parentElement) { const c = rgba(getComputedStyle(q).backgroundColor); if (c[3] > 0.9) return c; } return [255, 255, 255, 1]; };
      const out = [];
      for (const e of document.querySelectorAll('#app *')) {
        if (!e.offsetParent || ![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) || e.closest('[aria-disabled=true], :disabled')) continue;
        const a = lum(rgba(getComputedStyle(e).color).slice(0, 3)), b = lum(ground(e).slice(0, 3)), k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        if (k < 4.5) out.push(`${e.className || e.tagName} ${e.textContent.slice(0, 20)} ${k.toFixed(2)}`);
      }
      return [...new Set(out)];
    });
    assert.deepEqual(low, [], t);
  }
  await p.cmd('file', 'settings');
  for (let i = 0; i < 6; i++) await p.keyboard.press('Tab');
  assert.ok(await p.evaluate(() => !!document.activeElement.closest('dialog')));
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('dialog').count(), 0);
});
test('Clipboard within and between tabs', async () => {
  const p = await open();
  await p.plan([[S, 600, 600, 270], [S, 839.07, 600, 270]]);
  await p.key('Control+a');
  await p.key('Control+c');
  await p.key('Control+v');
  await p.waitForTimeout(250);
  const c = await p.counts();
  assert.deepEqual([c.pieces, c.joints], [4, 2]);
  const q = await p.context().newPage();
  await q.goto(URL0);
  await q.waitForSelector('body.ready');
  await q.locator('#plan').focus();
  await q.keyboard.press('Control+v');
  await q.waitForTimeout(300);
  assert.equal(await q.evaluate(() => document.querySelector('#app').planner.app.doc.pieces.length), 2);
});
test('Shoulds: helix, parallel, easement, sections, profile, merge, dimension', async () => {
  const p = await open();
  await p.plan([['piko-a/55212', 900, 700, 270], ['piko-a/55212', 1500, 1000, 270]]);
  await p.state(({ app }) => app.select({ kind: 'piece', id: app.doc.pieces[0].id }));
  await p.cmd('shape', 'parallel');
  await p.waitForSelector('dialog');
  await p.keyboard.press('Enter');
  assert.equal((await p.counts()).pieces, 3);
  const r = await p.state(({ app, D }) => D.geomOf(app.doc, app.doc.pieces[2]).minR);
  assert.ok(Math.abs(r - 421.88) > 30);
  await p.state(({ app }) => app.select({ kind: 'piece', id: app.doc.pieces[1].id }));
  await p.cmd('shape', 'helix');
  await p.fill('dialog [aria-label="Turns"]', '2.25');
  await p.keyboard.press('Enter');
  const z = await p.state(({ app, D }) => ({ h: app.doc.pieces.find((q) => q.helix)?.helix, z: app.doc.heights.map((q) => q.z) }));
  assert.equal(z.h.turns, 2.25);
  assert.ok(Math.abs(Math.max(...z.z) - 2.25 * z.h.rise) < 1e-9);
  await p.state(({ app, D }) => { const f = app.findPart('piko-a/55209'); app.load(D.addPiece(D.newDoc(), f, { x: 400, y: 600, h: 270 }, { shape: { segs: [{ t: 'line', len: 300 }] } }).doc); app.select({ kind: 'piece', id: app.doc.pieces[0].id }); });
  await p.cmd('shape', 'flexEase');
  await p.fill('dialog [aria-label="Radius"]', '600');
  await p.fill('dialog [aria-label="Total angle"]', '45');
  await p.keyboard.press('Enter');
  assert.equal(await p.state(({ app }) => app.doc.pieces[0].shape.segs.length), 3);
  await p.cmd('track', 'section');
  await p.keyboard.press('Enter');
  assert.equal(await p.state(({ app }) => app.doc.sections.length), 1);
  await p.cmd('home', 'sections');
  assert.match(await p.textContent('dialog'), /Block ID.*Length/s);
  await p.keyboard.press('Escape');
  await p.cmd('track', 'cutLen'); await p.keyboard.press('Enter');
  assert.equal((await p.counts()).pieces, 2);
  await p.cmd('track', 'merge');
  assert.equal((await p.counts()).pieces, 1);
  await p.cmd('insert', 'dimension');
  await p.drag(await p.at(300, 300), await p.at(900, 300));
  assert.equal(await p.state(({ app }) => app.doc.dimensions.length), 1);
  await p.goto(`${URL0}?example=kato-n-figure-eight`);
  await p.waitForFunction(() => document.querySelector('#app')?.planner?.app.doc.pieces.length > 0);
  await p.key('Control+a');
  await p.cmd('shape', 'profile');
  await p.waitForSelector('dialog .profile svg');
  if (shots) await p.screenshot({ path: `${shots}/profile-${name}.png` });
  assert.deepEqual(p.problems, []);
});
test('Shoulds: train and 3D', async () => {
  const p = await open({ query: '?example=kato-n-figure-eight' });
  await p.cmd('home', 'train');
  await p.waitForTimeout(100);
  const e = await p.state(({ app, D }) => { const g = D.geomOf(app.doc, app.doc.pieces[7]).routes[0].segs[0]; return [g.x1, g.y1]; });
  await p.mouse.click(...await p.at(e[0] + 2, e[1] + 1));
  await p.waitForTimeout(1500);
  if (shots) await p.screenshot({ path: `${shots}/train-${name}.png` });
  assert.match(await p.textContent('#train-bar'), /driven 0\.[1-9]/);
  await p.click('#mode-3d');
  await p.waitForTimeout(1200);
  if (shots) await p.screenshot({ path: `${shots}/3d-${name}.png` });
  await p.locator('#view3d canvas').focus();
  await p.locator('.bar3d button', { hasText: 'Walk' }).click();
  await p.keyboard.down('ArrowUp'); await p.waitForTimeout(400); await p.keyboard.up('ArrowUp');
  if (shots) await p.screenshot({ path: `${shots}/walk-${name}.png` });
  await p.click('#mode-2d');
  await p.locator('#train-bar button', { hasText: 'Leave' }).click();
  assert.equal(await p.state(({ app }) => app.mode), 'edit');
  assert.deepEqual(p.problems.filter((t) => !/GPU stall|WEBGL|WebGL|GL Driver/i.test(t)), []);
});
test('Touch: drag a piece, pan, long press', async () => {
  const p = await open({ touch: true });
  await p.plan([[S, 600, 600, 270]]);
  const fire = (type, x, y, id = 1) => p.evaluate(([t, a, b, i]) => { const c = document.querySelector('#plan'); (t === 'pointerdown' ? c : window).dispatchEvent(new PointerEvent(t, { pointerId: i, pointerType: 'touch', clientX: a, clientY: b, button: t === 'pointermove' ? -1 : 0, buttons: t === 'pointerup' ? 0 : 1, bubbles: true, isPrimary: true })); }, [type, x, y, id]);
  const a = await p.at(700, 600), b = await p.at(700, 800);
  await fire('pointerdown', ...a); await fire('pointermove', a[0], a[1] + 12); await fire('pointermove', ...b); await fire('pointerup', ...b);
  assert.ok(Math.abs(await p.state(({ app }) => app.doc.pieces[0].at[1]) - 800) < 3);
  const o = await p.state(({ view }) => view.ox);
  await fire('pointerdown', 900, 250); await fire('pointermove', 860, 250); await fire('pointerup', 860, 250);
  assert.notEqual(await p.state(({ view }) => view.ox), o);
  const c = await p.at(700, 800);
  await fire('pointerdown', ...c); await p.waitForTimeout(650);
  assert.equal(await p.locator('.menu').count(), 1);
  await fire('pointerup', ...c);
});
test('Every enabled command runs without an error, for each kind of selection', async () => {
  const p = await open();
  await p.evaluate(() => { window.print = () => {}; });
  p.on('filechooser', (c) => c.setFiles([]));
  const make = () => p.state(async ({ app, D }) => {
    for (const l of ['piko-a', 'kato-n-double', 'generic']) await app.openLibrary(l);
    let d = D.newDoc({ scale: 'H0', app: 'test' }), r;
    const add = (id, x, y, h, e) => { r = D.addPiece(d, app.findPart(id), { x, y, h }, e || {}); d = r.doc; return r.piece.id; };
    const a = add('piko-a/55200', 300, 300, 270), b = add('piko-a/55220', 539.07, 300, 270), f = add('piko-a/55209', 300, 700, 270, { shape: { segs: [{ t: 'line', len: 1200 }] } }), c = add('piko-a/55212', 1500, 900, 270), w = add(app.libs.get('kato-n-double').parts.find((q) => q.separate).id, 1400, 300, 270);
    d = D.autoConnect(d, [a, b]);
    const obj = {};
    for (const [k, o] of [['shapes', { points: [[900, 100], [1000, 100], [1000, 200], [900, 200]], closed: true, fill: '#dfe7d5', stroke: '#6b7a55', width: 1, z: 0 }], ['texts', { at: [900, 300], text: 'A', size: 40, color: '#222222', angle: 0 }], ['images', { at: [900, 400], width: 100, height: 100, angle: 0, opacity: 1, data: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==' }]]) { const q = D.addObject(d, k, o); d = q.doc; obj[k] = q.obj.id; }
    app.load(d);
    return { none: [], piece: [{ kind: 'piece', id: a }], turnout: [{ kind: 'piece', id: b }], flex: [{ kind: 'piece', id: f }], curve: [{ kind: 'piece', id: c }], double: [{ kind: 'piece', id: w }], joint: [{ kind: 'joint', id: a, end: 'B' }], end: [{ kind: 'end', id: b, end: 'C' }], ends: [{ kind: 'end', id: b, end: 'B' }, { kind: 'end', id: c, end: 'A' }], shape: [{ kind: 'object', id: obj.shapes }], text: [{ kind: 'object', id: obj.texts }], picture: [{ kind: 'object', id: obj.images }] };
  });
  const skip = new Set(['open', 'save', 'saveAs', 'print', 'view3d', 'train', 'image', 'examples']);
  let runs = 0;
  for (const kind of Object.keys(await make())) {
    const ids = await p.state(({ commands }) => Object.keys(commands));
    for (const id of ids.filter((x) => !skip.has(x))) {
      const sel = (await make())[kind];
      const ran = await p.state(({ app, commands }, [s, c]) => { app.select(s); const q = commands[c]; if (q.can() !== true) return false; if (c === 'toLayer') return false; q.run(); return true; }, [sel, id]);
      if (!ran) continue;
      runs++;
      await p.waitForTimeout(15);
      for (let i = 0; i < 3 && await p.locator('dialog').count(); i++) await p.keyboard.press(i ? 'Escape' : 'Enter');
      await p.key('Escape');
      await p.key('Escape');
      assert.equal(await p.locator('dialog').count(), 0, `${kind} ${id} leaves a dialog`);
      const back = await p.state(({ app }) => { while (app.history.undoLabel) app.undo(); return app.doc.pieces.length; });
      assert.equal(back, ['new', 'newModule', 'newSetup'].includes(id) ? back : 5, `${kind} ${id}`);
      assert.deepEqual(p.problems, [], `${kind} ${id}`);
    }
  }
  console.log(`   ${runs} runs`);
});
/** Holds back animation frames and short timers, so that a test decides when a panel is rebuilt. */
const hold = (p) => p.evaluate(() => {
  const w = window, raf = w.requestAnimationFrame, st = w.setTimeout;
  w.held = [];
  w.requestAnimationFrame = (f) => w.held.push(f);
  w.setTimeout = (f, ms, ...a) => (ms === 60 ? w.held.push(f) : st.call(w, f, ms, ...a));
  w.release = () => { const all = w.held; w.held = []; for (const f of all) f(performance.now()); };
  w.unhold = () => { w.requestAnimationFrame = raf; w.setTimeout = st; w.release(); };
});
test('Text typed before a panel is rebuilt is kept', async () => {
  const p = await open();
  await p.plan([[S, 600, 600, 270]]);
  await p.mouse.click(...await p.at(720, 600));
  await p.waitForSelector('#inspector [aria-label="X"]');
  await p.waitForTimeout(100);
  await hold(p);
  const now = () => p.evaluate(() => { const e = document.activeElement; return [e.getAttribute('aria-label'), e.value, e.selectionStart, e.selectionEnd, e.classList.contains('bad')]; });
  const at = () => p.state(({ app }) => app.doc.pieces[0].at.map((v) => +v.toFixed(3))), rel = () => p.evaluate(() => window.release());
  const box = (l) => `#inspector [aria-label="${l}"]`;
  // Edit X, tab on, type into Y; only then does the frame run.
  await p.fill(box('X'), '300'); await p.keyboard.press('Tab');
  await p.keyboard.type('456'); await p.keyboard.press('ArrowLeft');
  const old = await p.$(box('Y'));
  await rel();
  assert.ok(!await old.evaluate((e) => e.isConnected), 'the panel was really rebuilt');
  assert.deepEqual(await now(), ['Y', '456', 2, 2, false]);
  assert.deepEqual(await at(), [300, 600], 'nothing is accepted before the field is left');
  // Leaving the field accepts it once, and does not undo the edit of X.
  const undo = (await p.counts()).undo;
  await p.keyboard.press('Tab');
  assert.deepEqual(await at(), [300, 456]);
  assert.equal((await p.counts()).undo, undo + 1);
  await rel();
  assert.deepEqual((await now()).slice(0, 2), ['Direction', '90']);
  // Enter accepts carried-over text too, once; more typing after the rebuild counts as well.
  await p.fill(box('X'), '310'); await p.keyboard.press('Tab'); await p.keyboard.type('50'); await rel(); await p.keyboard.type('0');
  await p.keyboard.press('Enter');
  assert.deepEqual(await at(), [310, 500]);
  assert.equal((await p.counts()).undo, undo + 3);
  await rel();
  // Edits in two fields before any rebuild: neither is lost.
  await p.fill(box('X'), '320'); await p.keyboard.press('Tab'); await p.keyboard.type('520'); await p.keyboard.press('Tab');
  assert.deepEqual(await at(), [320, 520]);
  await rel();
  // Wrong text stays, red; Escape brings the value back.
  await p.fill(box('X'), '330'); await p.keyboard.press('Tab'); await p.keyboard.type('abc'); await rel();
  assert.deepEqual(await now(), ['Y', 'abc', 3, 3, true]);
  await p.keyboard.press('Escape');
  assert.deepEqual((await now()).slice(0, 2), ['Y', '520']);
  // A part of the text stays selected.
  await p.locator(box('Y')).evaluate((e) => e.setSelectionRange(1, 2)); await p.state(({ app }) => app.emit('doc')); await rel();
  assert.deepEqual((await now()).slice(0, 4), ['Y', '520', 1, 2]);
  // The label is ordinary text.
  await p.fill(box('Label'), 'Main'); await p.state(({ app }) => app.emit('doc')); await rel();
  assert.equal((await now())[1], 'Main');
  const n = (await p.counts()).undo;
  await p.keyboard.press('Enter');
  assert.equal(await p.state(({ app }) => app.doc.pieces[0].label), 'Main');
  assert.equal((await p.counts()).undo, n + 1);
  await rel();
  // Text meant for one piece never lands in another.
  await p.locator(box('Y')).focus(); await p.keyboard.type('999');
  await p.state(({ app }) => app.clearSelection()); await rel();
  assert.deepEqual(await at(), [330, 520]);
  await p.evaluate(() => window.unhold());
  assert.deepEqual(p.problems, []);
});
test('Typing in the set-up and module panels survives a rebuild', async () => {
  const p = await open();
  await p.click('#tab-modules');
  await p.click('[data-cmd=newSetup]');
  await p.locator('dialog select').selectOption('t-trak');
  await p.click('dialog button.primary');
  await p.waitForSelector('.part[data-part^="module:"]');
  await p.locator('.part').first().click();
  await p.waitForSelector('#results [aria-label="Walkway"]');
  await p.waitForTimeout(150);
  await hold(p);
  const w = p.locator('#results [aria-label="Walkway"]');
  await w.click(); await p.keyboard.press('Control+a'); await p.keyboard.type('1 m');
  await p.state(({ app }) => app.emit('doc'));
  await p.evaluate(() => window.release());
  assert.equal(await w.inputValue(), '1 m');
  await p.keyboard.press('Tab');
  assert.equal(await p.state(({ app }) => app.doc.setup.walkway), 1000);
  await p.evaluate(() => window.unhold());
  assert.deepEqual(p.problems, []);
});
test('Inspector edits, table with contents, drawing, trees, layer menu', async () => {
  const p = await open();
  await p.plan([[S, 600, 600, 270]]);
  await p.mouse.click(...await p.at(720, 600));
  await p.fill('#inspector [aria-label="X"]', '30 cm');
  await p.keyboard.press('Enter');
  assert.equal(await p.state(({ app }) => app.doc.pieces[0].at[0]), 300);
  await p.fill('#inspector [aria-label="Direction"]', '300');
  await p.keyboard.press('Tab');
  assert.ok(Math.abs(await p.state(({ app, D }) => D.endPose(app.doc, app.doc.pieces[0].id, 'A').h) - 300) < 1e-9);
  await p.fill('#inspector [aria-label="X"]', 'abc');
  assert.ok(await p.locator('#inspector [aria-label="X"]').evaluate((e) => e.classList.contains('bad')));
  await p.keyboard.press('Escape');
  for (const [c, a, b] of [['building', [900, 200], [1100, 300]], ['platform', [900, 350], [1300, 400]], ['rect', [900, 450], [1000, 500]], ['circle', [1500, 500], [1600, 500]]]) { await p.cmd('insert', c); await p.drag(await p.at(...a), await p.at(...b)); }
  await p.cmd('insert', 'tree'); await p.mouse.click(...await p.at(1700, 300)); await p.mouse.click(...await p.at(1750, 350)); await p.key('Escape');
  await p.cmd('insert', 'road');
  for (const q of [[1400, 900], [1700, 900], [1800, 1000]]) await p.mouse.click(...await p.at(...q));
  await p.keyboard.press('Enter');
  assert.equal(await p.state(({ app }) => app.doc.shapes.length), 7);
  // A table top takes along what lies on it; with Ctrl it goes alone.
  await p.state(({ app, D }) => app.commit('t', D.addObject(app.doc, 'tableTops', { points: [[50, 50], [2300, 50], [2300, 1150], [50, 1150]], z: 0 }).doc));
  const x = () => p.state(({ app }) => [app.doc.pieces[0].at[1], app.doc.shapes[0].points[0][1], app.doc.tableTops[0].points[0][1]]), a = await x();
  await p.key('Escape');
  await p.drag(await p.at(1000, 50), await p.at(1000, 80));
  const b = await x();
  assert.ok(a.every((v, i) => Math.abs(b[i] - v - 30) < 4), `${a} ${b}`);
  await p.key('Control+z');
  await p.key('Escape');
  await p.drag(await p.at(1000, 50), await p.at(1000, 80), { mods: ['Control'] });
  const c = await x();
  assert.ok(c[0] === a[0] && c[1] === a[1] && c[2] > a[2]);
  // Layers: move, reorder by menu, delete with contents, undo.
  await p.click('#layer-add');
  await p.state(({ app }) => app.select({ kind: 'piece', id: app.doc.pieces[0].id }));
  await p.selectOption('#inspector [aria-label="Layer"]', { label: 'Layer 2' });
  assert.equal(await p.locator('.layer .n').nth(1).textContent(), '1');
  await p.locator('.layer').nth(1).locator('[aria-label^="More"]').click();
  await p.locator('.menu button', { hasText: 'Delete' }).click();
  await p.locator('dialog .primary').click();
  assert.equal((await p.counts()).pieces, 0);
  await p.key('Control+z');
  assert.equal((await p.counts()).pieces, 1);
  // A label is text, whatever it contains.
  await p.state(({ app }) => app.select({ kind: 'piece', id: app.doc.pieces[0].id }));
  await p.fill('#inspector [aria-label="Label"]', '<img src=x onerror=alert(1)>');
  await p.keyboard.press('Enter');
  assert.equal(await p.locator('img[src="x"]').count(), 0);
  assert.deepEqual(p.problems, []);
});
test('Picture: insert, calibrate, lock, unlock', async () => {
  const p = await open();
  const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 200; c.getContext('2d').fillRect(0, 0, 200, 100); return c.toDataURL().split(',')[1]; });
  await p.click('#tab-insert');
  const [ch] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-cmd="image"]')]);
  await ch.setFiles({ name: 'scan.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await p.waitForFunction(() => document.querySelector('#app').planner.app.doc.images.length === 1);
  assert.equal(await p.state(({ app }) => app.doc.images[0].width), 2400);
  await p.cmd('object', 'calibrate');
  await p.mouse.click(...await p.at(400, 400)); await p.mouse.click(...await p.at(1400, 400));
  await p.fill('dialog input', '500 mm'); await p.keyboard.press('Enter');
  assert.ok(Math.abs(await p.state(({ app }) => app.doc.images[0].width) - 1200) < 5);
  await p.locator('#inspector .check', { hasText: 'Locked' }).click();
  await p.key('Escape');
  await p.mouse.click(...await p.at(500, 500));
  assert.equal((await p.counts()).sel, 0);
  await p.mouse.click(...await p.at(500, 500), { button: 'right' });
  await p.locator('.menu button', { hasText: 'Unlock' }).click();
  assert.equal(await p.state(({ app }) => app.doc.images[0].locked), false);
});
test('New plan, versions, newer file is read-only', async () => {
  const p = await open();
  await p.add('kato-n/20-000');
  await p.waitForTimeout(2300);
  await p.click('[data-quick="new"]');
  await p.locator('dialog .primary').click();
  await p.locator('dialog select').first().selectOption('N');
  await p.locator('dialog footer .primary').click();
  await p.waitForFunction(() => { const a = document.querySelector('#app').planner.app; return a.doc.pieces.length === 0 && a.doc.tableTops.length === 1; });
  await p.cmd('file', 'versions');
  await p.locator('dialog td button', { hasText: 'Open' }).first().click();
  await p.waitForFunction(() => document.querySelector('#app').planner.app.doc.pieces.length === 1);
  const text = await p.state(({ app }) => JSON.stringify({ ...app.doc, formatVersion: 9 }));
  await p.evaluate((t) => { const d = new DataTransfer(); d.items.add(new File([t], 'x.json')); dispatchEvent(new DragEvent('drop', { dataTransfer: d })); }, text);
  await p.locator('dialog .primary').click();
  await p.waitForTimeout(100);
  await p.locator('dialog .primary').click();
  await p.waitForFunction(() => document.querySelector('#app').planner.app.readOnly);
  await p.key('Control+a'); await p.key('Delete');
  assert.equal((await p.counts()).pieces, 1);
  assert.match(await p.textContent('#st-lock'), /View only/);
});
test('Double track: drag from the palette, closes a circle, counts once', async () => {
  const p = await open(), id = await p.state(async ({ app }) => { const l = await app.openLibrary('kato-n-double'); return l.parts.find((q) => q.kind.startsWith('double') && q.angle === 45 && !/A[LR]/.test(q.number)).id; });
  for (let i = 0; i < 8; i++) await p.add(id, ['Shift']);
  const c = await p.counts();
  assert.deepEqual([c.pieces, c.joints, c.open], [8, 16, 0]);
  if (shots) await p.screenshot({ path: `${shots}/double-${name}.png` });
});

// ---- modules ----
const newModule = async (p, standard, type, title) => {
  await p.click('#tab-modules');
  await p.click('[data-cmd=newModule]');
  const sel = p.locator('dialog .opts select');
  await sel.first().selectOption(standard);
  await p.waitForTimeout(300);
  await p.locator('dialog .opts label', { hasText: 'Type' }).locator('xpath=ancestor-or-self::*[.//select][1]').locator('select').first().selectOption(type);
  if (title) await p.locator('dialog input[type=text]').first().fill(title);
  await p.waitForTimeout(150);
  await p.click('dialog button.primary');
  await p.waitForFunction(() => document.querySelector('#app').planner.app.planKind === 'module');
  await p.waitForTimeout(200);
};
const openText = async (p, text) => { const [c] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-cmd=addModuleFile]')]); await c.setFiles({ name: 'm.trackplan.json', mimeType: 'application/json', buffer: Buffer.from(text) }); };
const saved = async (p, act) => { const [d] = await Promise.all([p.waitForEvent('download'), act()]); return readFileSync(await d.path(), 'utf8'); };

test('MD2 new module of every standard and type from the dialog: no errors', async () => {
  const p = await open();
  const all = await p.state(async ({ app }) => { const r = await fetch(new URL('index.json', app.config.modules)); return Promise.all((await r.json()).map(async (s) => { const q = await (await fetch(new URL(s.file, app.config.modules))).json(); return [s.id, q.types.map((t) => t.id)]; })); });
  await p.click('#tab-modules');
  for (const [std, types] of all) {
    await p.click('[data-cmd=newModule]');
    const s = p.locator('dialog .opts select');
    await s.first().selectOption(std);
    await p.waitForTimeout(400);
    const type = s.nth(std === 'free-mo' ? 2 : 1);
    for (const t of types) {
      await type.selectOption(t);
      await p.waitForTimeout(30);
      const text = await p.locator('dialog .made').innerText();
      assert.ok(/^(Pass|Advice|\d+ (warning|advice)|Warning)/i.test(text) && !/error/i.test(text.split('\n')[0]), `${std} ${t}: ${text}`);
      assert.equal(await p.locator('dialog .preview.module svg').count(), 1);
    }
    await p.click('dialog button.primary');
    await p.waitForTimeout(250);
    assert.equal(await p.state(({ app }) => app.planKind), 'module');
    await p.state(({ app }) => { app.history.saved = app.doc; });
  }
  assert.deepEqual(p.problems, []);
});
test('MD3 track snaps to a module end; ends cannot be dragged, nudged or deleted', async () => {
  const p = await open();
  await p.click('#tab-modules');
  await p.click('[data-cmd=newModule]');
  await p.waitForTimeout(300);
  await p.click('dialog .check:has-text("starter")');
  await p.click('dialog button.primary');
  await p.waitForTimeout(400);
  const s = await p.state(({ app, D }) => { const e = D.openEnds(app.doc)[0], l = app.doc.pieces.filter((q) => q.id.startsWith('lane:')); const r = D.addPiece(app.doc, app.findPart('kato-n/20-000'), { x: 500, y: 60, h: 285 }); app.commit('x', r.doc, { select: { kind: 'piece', id: r.piece.id } }); return { id: r.piece.id, n: l.length, lane: D.endPose(app.doc, 'lane:A1', 'A') }; });
  assert.equal(s.n, 4);
  // Drag it so that its end lies 8 mm from the lane.
  const g = await p.state(({ app, D }, id) => { const b = D.geomOf(app.doc, D.pieceOf(app.doc, id)), r = b.routes[0].segs[0], a = b.ends.A; const e = b.ends.B; return { mid: [(a.x + e.x) / 2, (a.y + e.y) / 2], a: [a.x, a.y], b: [e.x, e.y] }; }, s.id);
  const near = [g.a, g.b].sort((q, r) => q[0] - r[0])[0], move = [s.lane.x + 5 - near[0], s.lane.y + 6 - near[1]];
  await p.drag(await p.at(...g.mid), await p.at(g.mid[0] + move[0], g.mid[1] + move[1]), { steps: 12 });
  const j = await p.state(({ app, D }) => app.doc.joints.map((q) => [q.a, q.b, D.residual(app.doc, q).distance, D.residual(app.doc, q).angle]));
  assert.equal(j.length, 1, JSON.stringify(j));
  assert.ok(j[0].flat().some((q) => String(q).startsWith('lane:A')) && j[0][2] < 1e-6 && j[0][3] < 1e-6);
  // Ends stay where they are.
  const faces = () => p.state(({ app }) => JSON.stringify([app.doc.module.interfaces, app.doc.pieces.filter((q) => q.id.startsWith('lane:')).map((q) => [q.id, q.at, q.angle])])), before = await faces();
  await p.keyboard.press('Control+a');
  for (const k of ['ArrowLeft', 'ArrowDown', 'r', 'Delete']) await p.keyboard.press(k);
  const free = await p.at(s.lane.x, s.lane.y);
  await p.drag(free, [free[0] + 80, free[1] + 50]);
  await p.keyboard.press('Delete');
  assert.equal(await faces(), before);
  assert.deepEqual(p.problems, []);
});
test('Free-Trak: loops, ends of different sizes and extra tracks from the dialog', async () => {
  const p = await open();
  await p.click('#tab-modules');
  await p.click('[data-cmd=newModule]');
  await p.waitForTimeout(300);
  await p.locator('dialog .opts select').first().selectOption('free-trak');
  await p.waitForTimeout(300);
  const type = p.locator('dialog .opts select').nth(1), made = p.locator('dialog .made'), widths = () => p.locator('dialog .preview.module svg').innerHTML();
  assert.deepEqual(await type.locator('optgroup').evaluateAll((g) => g.map((q) => q.label)), ['Two ends', 'Three and four ends', 'One end', 'Your own shape']);
  await type.selectOption('straight');
  await p.getByLabel('Extra tracks, left', { exact: true }).fill('2');
  await p.waitForTimeout(100);
  assert.match(await made.innerText(), /^Pass/);
  const before = await widths();
  await p.locator('dialog details.sub summary').click();
  await p.getByLabel('End B, width', { exact: true }).selectOption('304.8');
  await p.waitForTimeout(100);
  assert.notEqual(await widths(), before);
  assert.equal(await p.getByLabel('End B, extra right', { exact: true }).inputValue(), '2');
  await p.getByLabel('End-plate width', { exact: true }).selectOption('152.4');
  await p.waitForTimeout(100);
  assert.match(await made.innerText(), /fit on the end plates/);
  if (shots) await p.screenshot({ path: `${shots}/free-trak-ends.png` });
  await type.selectOption('balloon');
  await p.waitForTimeout(200);
  assert.match(await made.innerText(), /^Pass/);
  if (shots) await p.screenshot({ path: `${shots}/free-trak-balloon.png` });
  await p.click('dialog button.primary');
  await p.waitForFunction(() => document.querySelector('#app').planner.app.planKind === 'module');
  await p.waitForTimeout(300);
  assert.deepEqual(await p.state(({ app }) => [app.doc.module.interfaces.length, app.doc.joints.filter((j) => j.isolated).length]), [1, 2]);
  assert.match(await p.locator('#rules .rule.info[data-rule=polarity]').textContent(), /auto-reverser/);
  assert.deepEqual(p.problems, []);
});
test('Block IDs: one block by hand, the rest from insulated joints, rename, no doubles, labels', async () => {
  const p = await open();
  await p.state(({ app, D }) => {
    let d = D.newDoc({ scale: 'N' }), last = null;
    for (let i = 0; i < 6; i++) { const s = app.findPart('kato-n/20-000'), r = last ? D.attachPart(d, s, 'A', { id: last, end: 'B' }) : D.addPiece(d, s, { x: 200, y: 400, h: 270 }); d = r.doc; last = r.piece.id; }
    app.load({ ...d, joints: d.joints.map((j, i) => (i % 2 ? { ...j, isolated: true } : j)) });
    app.select({ kind: 'piece', id: d.pieces[0].id });
  });
  await p.cmd('track', 'section');
  const id = p.locator('dialog input[type=text]').first();
  assert.equal(await id.inputValue(), 'B1');
  await id.fill('');
  await p.click('dialog button.primary');
  assert.match(await p.locator('dialog .info').innerText(), /needs an ID/);
  await id.fill('IB101');
  await p.click('dialog button.primary');
  const blocks = () => p.state(({ app }) => app.doc.sections.map((s) => [s.block, app.doc.pieces.filter((q) => Object.values(q.sections || {}).includes(s.id)).length]));
  assert.deepEqual(await blocks(), [['IB101', 2]], 'as far as the insulated joint');
  await p.cmd('home', 'autoBlocks');
  assert.match(await p.locator('dialog .info').innerText(), /2 new blocks: IB102, IB103/);
  await p.click('dialog button.primary');
  assert.deepEqual(await blocks(), [['IB101', 2], ['IB102', 2], ['IB103', 2]]);
  if (shots) await p.screenshot({ path: `${shots}/blocks.png` });
  await p.cmd('home', 'sections');
  const box = p.locator('dialog .block-id').nth(1);
  await box.fill('ib103'); await box.press('Tab');
  assert.match(await p.locator('dialog .info.warn').innerText(), /IB103 already exists/);
  assert.equal(await box.inputValue(), 'IB102');
  await box.fill('Yard'); await box.press('Tab');
  assert.equal((await blocks())[1][0], 'Yard');
  if (shots) await p.screenshot({ path: `${shots}/blocks-list.png` });
  await p.keyboard.press('Escape');
  const look = () => p.state(({ view }) => { view.paint(); return view.canvas.toDataURL(); }), on = await look();
  await p.state(({ app }) => app.setShow('blockIds', false));
  assert.notEqual(await look(), on);
  assert.deepEqual(p.problems, []);
});
test('A reversing loop is a warning, and one click insulates both ends', async () => {
  const p = await open();
  await p.state(({ app, D }) => {
    let d = D.newDoc({ scale: 'N' }), t = D.addPiece(d, app.findPart('kato-n/20-202'), { x: 300, y: 300, h: 270 });
    d = t.doc;
    let last = { id: t.piece.id, end: 'B' };
    for (let i = 0; i < 3; i++) { const r = D.attachPart(d, app.findPart('kato-n/20-000'), 'A', last); d = r.doc; last = { id: r.piece.id, end: 'B' }; }
    app.commit('Loop', D.connect(d, [last.id, 'B'], [t.piece.id, 'C']));
  });
  await p.click('#st-warn');
  const row = p.locator('#warnings li', { hasText: 'Reversing loop' });
  await row.waitFor();
  await row.locator('.fix').click();
  assert.equal(await p.state(({ app }) => app.doc.joints.filter((j) => j.isolated).length), 2);
  await p.waitForFunction(() => !document.querySelector('#warnings').innerText.includes('Reversing loop'));
  await p.keyboard.press('Control+z');
  await row.waitFor();
  assert.deepEqual(p.problems, []);
});
test('Rules panel: failed rule, jump, hand check, accepted deviation, link', async () => {
  const p = await open();
  await newModule(p, 'free-trak', 'straight', 'Test');
  assert.match(await p.locator('#rules .verdict').innerText(), /Pass/);
  assert.match(await p.locator('#rules').innerText(), /planning aid. The published standard decides/);
  const t = await p.state(({ app }) => { const id = app.doc.pieces.find((q) => !q.id.startsWith('lane:')).id; app.select({ kind: 'piece', id }); return id; });
  await p.keyboard.press('Delete');
  await p.waitForFunction(() => document.querySelector('#rules .verdict').matches('.error, .warning'));
  const row = p.locator('#rules > ul .rule').filter({ has: p.locator('.link', { hasText: 'Accept' }) }).first();
  assert.ok(await p.locator('#rules > ul .rule .rmain').count() > 0);
  assert.ok(await p.locator('#rules a[href*="Free-Trak"]').count() > 0);
  if (await row.count()) {
    await row.locator('.link').click();
    await p.fill('dialog textarea', 'Agreed for this module');
    await p.click('dialog button.primary');
    await p.waitForFunction(() => document.querySelector('#rules .rule.waived'));
    assert.match(await p.locator('#rules .rule.waived').innerText(), /Agreed for this module/);
    await p.locator('#rules .rule.waived .link').click();
    await p.waitForFunction(() => !document.querySelector('#rules .rule.waived'));
  }
  await p.locator('#rules summary', { hasText: 'by hand' }).click();
  const n = await p.locator('#rules .rule.hand').count();
  await p.locator('#rules .rule.hand input').first().check();
  await p.waitForFunction((k) => document.querySelectorAll('#rules .rule.hand').length === k - 1, n);
  assert.ok(await p.state(() => performance.now() > 0) && t);
  assert.deepEqual(p.problems, []);
});
test('MD5 set-up by Shift+click: closes, results; R attaches by the other end', async () => {
  const p = await open();
  await p.click('#tab-modules');
  await p.click('[data-cmd=newSetup]');
  await p.locator('dialog select').selectOption('t-trak');
  await p.click('dialog button.primary');
  await p.waitForSelector('.part[data-part^="module:"]');
  await p.click('#units [data-unit=mm], #units [data-unit="mm"]');
  const names = await p.locator('.part').allInnerTexts(), add = async (re) => { const i = (await p.locator('.part').allInnerTexts()).findIndex((t) => re.test(t)); assert.ok(i >= 0, `${re} in ${names.join('|')}`); await p.locator('.part').nth(i).click({ modifiers: ['Shift'] }); await p.waitForTimeout(80); };
  for (const re of [/^(Straight|Double).*620/, /^Outside corner|^Corner/, /^Outside corner|^Corner/, /^(Straight|Double).*620/, /^Outside corner|^Corner/, /^Outside corner|^Corner/]) await add(re);
  await p.waitForTimeout(150);
  const r = await p.state(({ app, D }) => ({ n: app.doc.pieces.length, j: app.doc.joints.length, open: D.openEnds(app.doc).length }));
  assert.deepEqual(r, { n: 6, j: 6, open: 0 });
  const text = await p.locator('#results').innerText();
  assert.match(text, /1351 × 731 mm|731 × 1351 mm/);
  assert.match(text, /Loops\s+2/);
  await p.keyboard.press('Control+z');
  await p.waitForTimeout(100);
  assert.deepEqual(p.problems, []);
});
test('MD5 closure gap is told with the filler; MD6 refusals while dragging', async () => {
  const p = await open();
  const load = (items, standard) => p.state(async ({ app, D }, [list, std]) => {
    const C = await import('/trackplanner/js/modules/create.js'), P = await import('/trackplanner/js/modules/profile.js'), V = await import('/trackplanner/js/modules/convert.js');
    await app.openLibrary('kato-n');
    let d = D.newDoc({ scale: 'N', workArea: [3000, 2500] }), last = null;
    d.setup = { version: 1, standard: std, walkway: 914.4 };
    for (const [s, type, params, apart] of list) { const m = V.modulePart(C.createModule(P.profileOf(s), type, params, (id) => app.findPart(id), { title: type }).doc), r = last && !apart ? D.attachPart(d, m, 'A', last) : D.addPiece(d, m, D.poseAtEnd(m, 'A', { x: 700 + (apart || 0), y: 1800, h: 270 })); d = r.doc; last = { id: r.piece.id, end: 'B' }; }
    app.load(d);
    document.querySelector('#app').planner.view.fitPlan();
  }, [items, standard]);
  const T = (type, params = {}) => ['t-trak', type, params], one = T('straight', { length: 310 });
  await p.click('#units [data-unit="mm"]');
  const medium = await p.state(async ({ app }) => (await (await fetch(new URL('t-trak.json', app.config.modules))).json()).types.find((t) => t.id === 'large').quick.radius);
  await load([one, T('corner'), one, T('corner'), one, T('large', { radius: medium[0] }), one, T('large', { radius: medium[0] })], 't-trak');
  await p.waitForSelector('#results .gap');
  const gap = await p.locator('#results .gap').innerText();
  assert.match(gap, /132\.0/);
  assert.match(gap, /4 × S33/);
  // A double end next to a single one, 30 mm away: they do not join, and the reason is shown.
  const F = (tracks, apart) => ['free-trak', 'straight', { length: 310, tracks }, apart];
  const drop = async (dy) => { const m = await p.state(({ app, D }) => { const [a, b] = app.doc.pieces.map((q) => D.geomOf(app.doc, q)), c = b.box; return { from: [(c.x1 + c.x2) / 2, c.y2 - 20], dx: a.ends.B.x - b.ends.A.x + 6, dy: a.ends.B.y - b.ends.A.y }; }); await p.drag(await p.at(...m.from), await p.at(m.from[0] + m.dx, m.from[1] + m.dy + dy), { steps: 14 }); await p.waitForTimeout(120); return p.state(({ app, D }) => ({ joints: app.doc.joints.length, off: +(D.geomOf(app.doc, app.doc.pieces[0]).ends.B.y - D.geomOf(app.doc, app.doc.pieces[1]).ends.A.y).toFixed(2), issues: document.querySelector('#results').innerText })); };
  for (const [dy, off] of [[14, -16.5], [-14, 16.5]]) {
    await load([F(2), F(1, 450)], 'free-trak');
    const r = await drop(dy);
    assert.equal(r.joints, 1, JSON.stringify(r));
    assert.equal(r.off, off);
    assert.match(r.issues, /not advised/);
    assert.match(r.issues, /nothing connects to it/);
  }
  await load([['t-trak', 'straight', { length: 310 }], ['free-mon', 'straight', { length: 310, tracks: 2 }, 450]], 't-trak');
  assert.equal((await drop(0)).joints, 0);
  assert.deepEqual(p.problems, []);
});
test('MD7 open a module from its set-up, change it in one place or in all, save and add again', async () => {
  const p = await open({ query: '?example=t-trak-table' });
  const mods = () => p.state(({ app }) => ({ kind: app.planKind, parts: [...new Set(app.doc.pieces.map((q) => q.part))].length, joints: app.doc.joints.length, undo: app.history.past.length }));
  assert.deepEqual(await mods(), { kind: 'setup', parts: 2, joints: 6, undo: 0 });
  const at = await p.state(({ app, D }) => { const b = D.unionBox(app.doc, [app.doc.pieces[0].id]); return [(b.x1 + b.x2) / 2, b.y2 - 25]; });
  await p.mouse.dblclick(...await p.at(...at));
  await p.waitForSelector('#module-bar:not([hidden])');
  assert.equal((await mods()).kind, 'module');
  const edit = () => p.state(({ app, D }) => { const q = app.doc.tableTops[0]; app.commit('Name', { ...app.doc, module: { ...app.doc.module, owner: 'Club' } }); return q.id; });
  await edit();
  await p.click('#module-bar button:has-text("this place")');
  assert.deepEqual(await mods(), { kind: 'setup', parts: 3, joints: 6, undo: 1 });
  await p.keyboard.press('Control+z');
  assert.equal((await mods()).parts, 2);
  await p.mouse.dblclick(...await p.at(...at));
  await p.waitForSelector('#module-bar:not([hidden])');
  await edit();
  await p.click('#module-bar button:has-text("all 2 places")');
  assert.deepEqual(await mods(), { kind: 'setup', parts: 2, joints: 6, undo: 1 });
  assert.equal(await p.state(({ app }) => app.doc.pieces[0].part === app.doc.pieces[3].part && app.doc.partDefs[app.doc.pieces[0].part].plan.module.owner), 'Club');
  // The module as a file of its own, into a new set-up, twice.
  await p.state(({ app }) => app.select({ kind: 'piece', id: app.doc.pieces[0].id }));
  await p.click('#tab-modules');
  const file = await saved(p, () => p.click('[data-cmd=saveModule]'));
  assert.ok(JSON.parse(file).module);
  const whole = await saved(p, () => p.keyboard.press('Control+s'));
  await p.state(({ app }) => { app.history.markSaved?.(); });
  await p.click('[data-cmd=newSetup]');
  if (await p.locator('dialog button:has-text("Continue"), dialog button:has-text("Discard")').count()) await p.locator('dialog button:has-text("Continue"), dialog button:has-text("Discard")').click();
  await p.locator('dialog select').selectOption('t-trak');
  await p.click('dialog button.primary');
  await openText(p, file);
  await p.waitForSelector('.phead:has-text("From your files")');
  for (let i = 0; i < 2; i++) await p.locator('.pgroup').first().locator('.part').first().click({ modifiers: ['Shift'] });
  assert.deepEqual(await p.state(({ app }) => [app.doc.pieces.length, app.doc.joints.length, Object.keys(app.doc.partDefs).length]), [2, 1, 1]);
  assert.ok(JSON.parse(whole).setup);
  assert.deepEqual(p.problems, []);
});
test('MD8 MD10 lists and OMRIF of a set-up', async () => {
  const p = await open({ query: '?example=t-trak-table' });
  await p.click('#tab-modules');
  await p.click('[data-cmd=moduleParts]');
  assert.match(await p.locator('dialog').innerText(), /28 pieces of track in 6 modules/);
  const csv = await saved(p, () => p.click('dialog button:has-text("CSV")'));
  assert.match(csv.slice(1), /^"Module","Count","Number","Name","Quantity"/);
  await p.keyboard.press('Escape');
  await p.click('[data-cmd=inventory]');
  assert.equal(await p.locator('dialog tbody tr').count(), 2);
  await p.keyboard.press('Escape');
  await p.click('#tab-file');
  await p.click('[data-cmd=omrif]');
  assert.match(await p.locator('dialog').innerText(), /module/i);
  const text = await saved(p, () => p.click('dialog button.primary')), o = JSON.parse(text.replace(/^\ufeff/, ''));
  assert.deepEqual(validate(JSON.parse(readFileSync(new URL('../../docs/omrif-schema.v1.0.json', import.meta.url), 'utf8').replace(/^\ufeff/, '')), o), []);
  assert.deepEqual(p.problems, []);
});
test('MD9 templates: preview, SVG, DXF, print; data sheet', async () => {
  const p = await open();
  await newModule(p, 'free-trak', 'straight', 'Test');
  await p.evaluate(() => { window.print = () => { window.printed = document.querySelector('#print-root').innerHTML; }; });
  await p.click('[data-cmd=template]');
  assert.ok(await p.locator('dialog .preview svg').count());
  await p.click('dialog button:has-text("Add hole")');
  const svg = await saved(p, () => p.click('dialog button:has-text("SVG")')), dxf = await saved(p, () => p.click('dialog button:has-text("DXF")'));
  assert.ok(svg.startsWith('<') && /100 mm/.test(svg) && /circle/.test(svg) && dxf.includes('ENTITIES'));
  await p.click('dialog button:has-text("Print")');
  assert.match(await p.evaluate(() => window.printed), /class="page"/);
  await p.click('dialog button:has-text("Close")');
  assert.equal(await p.state(({ app }) => app.doc.module.holes.length), 1);
  await p.click('[data-cmd=moduleInfo]');
  await p.locator('dialog input').nth(2).fill('Club');
  await p.click('dialog button:has-text("Print sheet")');
  assert.match(await p.evaluate(() => window.printed), /Free-Trak 2026.12.25/);
  assert.equal(await p.state(({ app }) => app.doc.module.owner), 'Club');
  assert.deepEqual(p.problems, []);
});
// ---- generic and custom turnouts ----
const dlg = (l) => `dialog [aria-label="${l}"]`;
const openForm = async (p) => { await p.cmd('insert', 'customTurnout'); await p.waitForSelector('dialog .tview svg'); };
test('CT1 custom turnout: number and angle follow each other, refusals name the field', async () => {
  const p = await open();
  await openForm(p);
  assert.equal(await p.inputValue(dlg('Angle')), '9.527');
  await p.fill(dlg('Angle'), '9.5');
  assert.equal(await p.inputValue(dlg('Frog number')), '6.02');
  await p.fill(dlg('Frog number'), '4');
  assert.equal(await p.inputValue(dlg('Angle')), '14.25');
  // Published values and our defaults are told apart.
  const src = await p.locator('dialog .sources').innerText();
  assert.match(src, /NMRA RP-12\.36:.*lead, closure radius/); assert.match(src, /Our defaults: front tail, track spacing/);
  await p.click('dialog .more-sizes summary');
  await p.fill(dlg('Overall length'), '1 in');
  assert.ok(await p.locator(dlg('Overall length')).evaluate((e) => e.classList.contains('flag')));
  assert.match(await p.locator('dialog .checks-list').innerText(), /Not possible: The branch would leave the track outside/);
  assert.ok(await p.locator('dialog footer .primary').isDisabled());
  await p.click('dialog button[aria-label="Default for Overall length"]');
  assert.ok(await p.locator('dialog footer .primary').isEnabled());
  // Every type gives a shape, or says what is still missing.
  for (const t of ['right', 'wye', 'threeway', 'crossing', 'singleSlip', 'doubleSlip', 'singleCrossover', 'doubleCrossover', 'left']) { await p.selectOption(dlg('Type'), t); assert.equal(await p.locator('dialog .tview .preview svg').count(), 1, t); }
  await p.selectOption(dlg('Type'), 'curved');
  assert.match(await p.locator('dialog .checks-list').innerText(), /Type the inner radius/);
  await p.fill(dlg('Outer radius'), '21.25 in'); await p.fill(dlg('Inner radius'), '15 in');
  assert.match(await p.locator('dialog .facts').innerText(), /#8\.62, 6\.638°/);
  await p.fill(dlg('Inner radius'), '22 in');
  assert.match(await p.locator('dialog .checks-list').innerText(), /inner radius must be smaller/);
  await p.keyboard.press('Escape');
  assert.deepEqual(p.problems, []);
});
test('CT2 a part from measured ends is placed, kept, reloaded, changed and flipped', async () => {
  const p = await open();
  await p.plan([['atlas-n-55/2002', 400, 600, 270]], { scale: 'N' });
  await p.state(({ app }) => app.select({ kind: 'end', id: app.doc.pieces[0].id, end: 'B' }));
  await openForm(p);
  await p.click('#tt-ends');
  for (const [l, v] of [['Straight end, along', '6"'], ['Branch end, along', '6"'], ['Branch end, sideways', '5/8 in'], ['Branch end, angle', '11.42']]) await p.fill(dlg(l), v);
  assert.match(await p.locator('dialog .checks-list').innerText(), /looks like a #5\.0/);
  await p.fill(dlg('Name'), 'Yard ladder left'); await p.fill(dlg('Maker'), 'Workbench'); await p.fill(dlg('Part number'), 'W-5L');
  await p.click('dialog footer .primary');
  await p.waitForFunction(() => document.querySelector('#app').planner.app.doc.pieces.length === 2);
  let s = await p.state(({ app, D }) => { const q = app.doc.pieces[1], part = D.partOf(app.doc, q); return { joints: app.doc.joints.length, id: q.part, name: part.name, number: part.number, system: part.system, status: part.status, C: part.ends.C, input: part.input.mode, mirror: part.mirror }; });
  assert.deepEqual([s.joints, s.name, s.number, s.system, s.status, s.input], [1, 'Yard ladder left', 'W-5L', 'Workbench', 'user', 'ends']);
  assert.ok(Math.abs(s.C[0] - 152.4) < 1e-6 && Math.abs(s.C[1] - 15.875) < 1e-6 && Math.abs(s.C[2] - 11.42) < 1e-9);
  // Both hands are on the shelf; flipping uses the other one.
  assert.deepEqual(await p.locator('#lib-list .part .nm').allInnerTexts(), ['Yard ladder left', 'Yard ladder right']);
  await p.state(({ app }) => app.select({ kind: 'piece', id: app.doc.pieces[1].id }));
  await p.click('#tab-track'); await p.click('[data-cmd=flip]');
  assert.equal(await p.state(({ app, D }) => D.partOf(app.doc, app.doc.pieces[1]).name), 'Yard ladder right');
  await p.key('Control+z');
  // The plan carries the part: a clean browser gets it back, joined and editable (T-23).
  const file = await p.save(() => p.key('Control+s'));
  const q = await open();
  assert.equal(await q.state(({ app }) => app.libs.get('my').parts.length), 0);
  const [chooser] = await Promise.all([q.waitForEvent('filechooser'), q.key('Control+o')]);
  await chooser.setFiles({ name: file.name, mimeType: 'application/json', buffer: Buffer.from(file.text) });
  await q.waitForFunction(() => document.querySelector('#app').planner.app.doc.pieces.length === 2);
  assert.equal((await q.counts()).joints, 1);
  await q.state(({ app }) => app.select({ kind: 'piece', id: app.doc.pieces[1].id }));
  await q.click('#tab-track'); await q.click('[data-cmd=flip]');
  assert.equal(await q.state(({ app, D }) => D.partOf(app.doc, app.doc.pieces[1]).input.type), 'right');
  await q.key('Control+z');
  await q.state(({ app }) => app.select({ kind: 'piece', id: app.doc.pieces[1].id }));
  await q.click('#inspector button:has-text("Change turnout")');
  assert.equal(await q.inputValue(dlg('Name')), 'Yard ladder left');
  await q.fill(dlg('Straight end, along'), '170 mm');
  await q.click('dialog footer .primary');
  await q.waitForFunction(() => { const { app, D } = document.querySelector('#app').planner; return Math.abs(D.partOf(app.doc, app.doc.pieces[1]).length - 170) < 1e-9; });
  assert.equal((await q.counts()).joints, 1, 'nothing joined to the moved end, so no question');
  // Kept in the first browser after a reload.
  await p.reload(); await p.waitForSelector('body.ready');
  assert.equal(await p.state(({ app }) => app.libs.get('my').parts.length), 2);
  assert.deepEqual([...p.problems, ...q.problems], []);
});
test('CT3 changing a joined part warns and marks the joint; parts go out and in as a file', async () => {
  const p = await open();
  await p.plan([['generic-nmra/N #6 L', 600, 600, 270]], { scale: 'N' });
  await p.state(({ app, D }) => { const t = app.doc.pieces[0]; app.commit('t', D.attachPart(app.doc, app.findPart('generic-nmra/N #6 L'), 'A', { id: t.id, end: 'B' }).doc); app.select({ kind: 'piece', id: t.id }); });
  await p.state(({ app, D }) => { const [t] = app.doc.pieces; app.commit('one kind', { ...app.doc, pieces: app.doc.pieces.map((q) => (q.id === t.id ? q : { ...q })) }); return D.openEnds(app.doc).length; });
  await p.click('#inspector button:has-text("Change turnout")');
  await p.fill(dlg('Frog number'), '8');
  assert.match(await p.locator('dialog footer .primary').innerText(), /Update 2 placed/);
  await p.click('dialog footer .primary');
  await p.waitForSelector('dialog:has-text("no longer fit")');
  await p.click('dialog footer .primary');
  await p.waitForFunction(() => { const { app, D } = document.querySelector('#app').planner; return D.partOf(app.doc, app.doc.pieces[0]).id.startsWith('my/'); });
  assert.ok(await p.state(({ app, D }) => app.doc.joints.length === 1 && D.isMisfit(D.residual(app.doc, app.doc.joints[0]))));
  await p.click('#tab-libraries');
  const file = await p.save(() => p.click('[data-cmd=exportParts]'));
  assert.equal(JSON.parse(file.text).parts.length, 1);
  const q = await open();
  await q.click('#tab-libraries');
  for (const [text, want] of [[file.text, 1], ['{"format":"track-planner-parts","parts":[{"input":{"type":"left","scale":"N","lead":"<b>"}}]}', 0]]) {
    const [c] = await Promise.all([q.waitForEvent('filechooser'), q.click('[data-cmd=importParts]')]);
    await c.setFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await q.waitForFunction((n) => document.querySelector('#toast').textContent.startsWith(`${n} part`), want);
  }
  assert.equal(await q.locator('#lib-list .part').count(), 1);
  // Delete it again from the shelf.
  await q.click('#lib-list .pwrap .more'); await q.click('.menu button:has-text("Delete")'); await q.click('dialog footer .primary');
  await q.waitForFunction(() => document.querySelectorAll('#lib-list .part').length === 0);
  assert.deepEqual([...p.problems, ...q.problems], []);
});
test('CT4 insert a turnout into flex and curves with the pointer; refusal gives the reason (T-24)', async () => {
  const p = await open();
  await p.plan([['atlas-n-55/2002', 300, 300, 270]], { scale: 'N' });
  await p.state(({ app, D, view }) => {
    const f = app.findPart('atlas-n-55/2000'), put = (d, y, segs) => D.addPiece(d, f, { x: 300, y, h: 270 }, { shape: { segs } }).doc;
    app.commit('t', put(put(app.doc, 500, [{ t: 'line', len: 700 }]), 1000, [{ t: 'arc', r: 500, a: 80 }])); view.fitPlan();
  });
  await p.cmd('insert', 'insertTurnout');
  await p.waitForSelector('#tool-bar input');
  await p.fill('#tool-bar input', '8');
  await p.mouse.click(...await p.at(370, 299));
  assert.match(await p.locator('#toast').innerText(), /needs 7\.965 in|needs 202\.3/);
  await p.fill('#tool-bar input', '6');
  const h = await p.at(650, 488);
  await p.mouse.move(h[0] - 5, h[1]); await p.mouse.move(...h);
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/insert-${name}.png` });
  await p.mouse.click(...h);
  let s = await p.state(({ app, D }) => ({ n: app.doc.pieces.length, j: app.doc.joints.length, part: app.pieces[0].part, bad: app.doc.joints.filter((j) => D.isMisfit(D.residual(app.doc, j))).length }));
  assert.deepEqual(s, { n: 5, j: 2, part: 'generic-nmra/N #6 L', bad: 0 });
  await p.key('Control+z');
  assert.equal((await p.counts()).pieces, 3);
  // The other direction, on the other side.
  await p.key('r');
  await p.mouse.click(...await p.at(650, 512));
  assert.equal(await p.state(({ app }) => app.pieces[0].part), 'generic-nmra/N #6 L', 'left again, seen from the other end');
  const inside = await p.state(({ app, D }) => { const c = app.doc.pieces.find((q) => q.shape?.segs[0].t === 'arc'), g = D.geomOf(app.doc, c).routes[0], w = g.segs[0], a = Math.atan2(w.y1 - w.cy, w.x1 - w.cx) - 0.7; return [w.cx + (w.r - 3) * Math.cos(a), w.cy + (w.r - 3) * Math.sin(a)]; });
  await p.mouse.click(...await p.at(...inside));
  s = await p.state(({ app, D }) => ({ kind: D.partOf(app.doc, app.pieces[0]).kind, id: app.pieces[0].part, open: D.openEnds(app.doc).length, tight: Math.min(...D.partOf(app.doc, app.pieces[0]).routes.map((r) => r.segs[0].r)) }));
  assert.equal(s.kind, 'curvedTurnout'); assert.match(s.id, /^my\//); assert.ok(s.tight < 500);
  await p.key('Escape');
  assert.ok(await p.locator('#tool-bar').isHidden());
  assert.deepEqual(p.problems, []);
});
test('CT5 a search for a piece the maker left out offers a generic one', async () => {
  const p = await open(), find = async (l, q) => { await p.state(({ app }, i) => app.openLibrary(i), l); await p.fill('#lib-search', q); };
  await find('atlas-ho-100', '25° crossing');
  assert.match(await p.locator('.stand-ins').innerText(), /0172.*25° crossing/s);
  await p.click('.stand-in button');
  assert.equal(await p.inputValue(dlg('Angle')), '25');
  assert.match(await p.locator('dialog .info').first().innerText(), /Stands in for Atlas HO code 100 0172/);
  assert.match(await p.inputValue(dlg('Name')), /^Generic/);
  await p.click('dialog footer .primary');
  await p.waitForFunction(() => document.querySelector('#app').planner.app.doc.pieces.length === 1);
  await find('atlas-n-80', '2719'); await p.click('.stand-in button');
  assert.match(await p.locator('dialog .facts').innerText(), /7\.15/);
  await p.keyboard.press('Escape');
  await find('atlas-ho-true', 'snap-switch'); assert.equal(await p.locator('.stand-in').count(), 2);
  // Pieces with a size from XTrackCAD are in the library itself.
  await find('atlas-n-55', '30° crossing'); assert.equal(await p.locator('#lib-list .part[data-part="atlas-n-55/2042"]').count(), 1); assert.equal(await p.locator('.stand-in').count(), 0);
  await find('atlas-n-55', '#5'); assert.equal(await p.locator('.stand-in').count(), 0);
  // A maker without such a piece, and without a list of what is missing.
  await find('micro-trains-z', 'wye'); await p.click('.stand-in button');
  assert.equal(await p.inputValue(dlg('Scale')), 'Z');
  await p.keyboard.press('Escape');
  // Kato has crossings, so none is suggested there.
  await find('kato-n', 'crossing'); assert.equal(await p.locator('.stand-in').count(), 0);
  // 'micro' finds both makers on the Libraries tab.
  await p.click('#tab-libraries');
  await p.click('[data-cmd=browseLibraries]'); await p.fill('dialog input[type=search]', 'micro');
  for (const id of ['micro-trains-z', 'micro-engineering-n-55', 'micro-engineering-n-70']) assert.ok(await p.locator(`dialog input[value=${id}]`).count(), id);
  await p.click('dialog footer .primary');
  // Generic turnouts follow the scale of the plan; American OO is never offered for British OO.
  await p.fill('#lib-search', '');
  for (const [scale, re] of [['N', /^N #/], ['00', /^HO #/], ['OO (US)', /^American OO #/]]) {
    await p.plan([], { scale }); await p.state(({ app }) => app.openLibrary('generic-nmra'));
    const all = await p.locator('#lib-list .part .num').allInnerTexts();
    assert.equal(all.length, 14); assert.ok(all.every((t) => re.test(t)), all[0]);
  }
  assert.deepEqual(p.problems, []);
});
test('CT6 parts from numbers draw in the plan, in 3D, on paper and in SVG', async () => {
  const p = await open({ w: 1920, h: 1080 });
  await p.state(async ({ app, D, view }) => {
    const { rowToPart, makeRow } = await import(new URL('js/app/own-parts.js', document.baseURI).href).catch(() => import('/trackplanner/js/app/own-parts.js'));
    let d = D.newDoc({ scale: 'N', workArea: [1200, 900] }), i = 0;
    await app.openLibrary('atlas-n-55');
    for (const type of ['left', 'right', 'wye', 'curved', 'threeway', 'crossing', 'singleSlip', 'doubleSlip', 'singleCrossover', 'doubleCrossover']) {
      const part = rowToPart(makeRow({ input: { type, scale: 'N', mode: 'frog', switch: 'curved', ...(type === 'curved' ? { innerRadius: 381, outerRadius: 539.75 } : { frogNumber: 6 }) } }));
      const r = D.addPiece(d, part, { x: 180 + (i % 2) * 560, y: 120 + (i >> 1) * 165, h: 270 }); d = r.doc; i++;
      for (const e of Object.keys(part.ends)) d = D.attachPart(d, app.findPart('atlas-n-55/2004'), 'A', { id: r.piece.id, end: e }).doc;
    }
    app.load(d); view.fitPlan();
  });
  const n = await p.state(({ app }) => app.doc.pieces.length);
  assert.equal(n, 10 + 6 * 3 - 0 - 6 * 3 + (3 + 3 + 3 + 3 + 4 + 4 + 4 + 4 + 4 + 4));
  await p.waitForTimeout(150);
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/types-2d-${name}.png` });
  await p.click('#tab-file');
  const svg = await p.save(async () => { await p.click('[data-cmd=svg]'); await p.click('dialog footer .primary'); });
  assert.equal((svg.text.match(/data-part=/g) || []).length, n); assert.ok(!/NaN|undefined/.test(svg.text));
  if (process.env.SHOTS) (await import('node:fs')).writeFileSync(`${process.env.SHOTS}/types.svg`, svg.text);
  await p.evaluate(() => { window.print = () => { window.printed = document.querySelector('#print-root').querySelectorAll('[data-part]').length; }; });
  await p.click('[data-cmd=print]'); await p.selectOption('dialog select', 'fit'); await p.click('dialog footer .primary');
  await p.waitForFunction(() => window.printed > 0);
  assert.equal(await p.evaluate(() => window.printed), n);
  if (process.env.SHOTS) (await import('node:fs')).writeFileSync(`${process.env.SHOTS}/types-print.html`, await p.evaluate(() => document.querySelector('#print-root').innerHTML));
  await p.evaluate(() => dispatchEvent(new Event('afterprint')));
  await p.click('#mode-3d'); await p.waitForSelector('#view3d canvas'); await p.waitForTimeout(700);
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/types-3d-${name}.png` });
  assert.deepEqual(p.problems.filter((t) => !/GPU stall|WEBGL|WebGL|GL Driver/i.test(t)), []);
});
test('CT7 a single part prints full size', async () => {
  const p = await open();
  await openForm(p);
  await p.evaluate(() => { window.print = () => { window.printed = [...document.querySelectorAll('#print-root svg.plan')].map((s) => [s.getAttribute('width'), s.getAttribute('viewBox')]); }; });
  await p.click('dialog footer button:has-text("Print full size")');
  await p.waitForSelector('dialog.print');
  await p.click('dialog.print footer .primary');
  await p.waitForFunction(() => window.printed);
  const [w, box] = (await p.evaluate(() => window.printed))[0];
  assert.ok(Math.abs(parseFloat(w) - parseFloat(box.split(' ')[2])) < 0.01, `${w} for ${box}`);
  assert.equal(await p.state(({ app }) => app.doc.pieces.length), 0, 'the plan itself is untouched');
  await p.keyboard.press('Escape');
  assert.deepEqual(p.problems, []);
});
test('Rails of different height join with a note', async () => {
  const p = await open();
  await p.plan([['atlas-n-55/2002', 600, 600, 270]], { scale: 'N', settings: { mixedTrack: true } });
  await p.state(async ({ app }) => { await app.openLibrary('atlas-n-80'); app.select({ kind: 'end', id: app.doc.pieces[0].id, end: 'B' }); });
  await p.add('atlas-n-80/2501', ['Shift']);
  await p.waitForFunction(() => /Code 55 and code 80 rail.*transition joiner.*joining gaps/.test(document.querySelector('#toast').textContent));
  assert.equal((await p.counts()).joints, 1);
  assert.deepEqual(p.problems, []);
});
// ---- everything within reach at every width ----
const WIDTHS = [1100, 1366, 1920];
const onScreen = (loc) => loc.evaluate((el) => { const e = el.closest('label') || el, r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && (t === e || e.contains(t)); });
test('LB1 every library can be found and added at 1100, 1366 and 1920 px', async () => {
  for (const w of WIDTHS) {
    const p = await open({ w, h: 768 }), all = await p.state(({ app }) => app.libraryIndex.map((l) => l.id));
    // All are looked at. Our own and a sample of the others are added as well.
    const ids = all.filter((id, i) => !id.startsWith('x-') || i % 20 === 0);
    const fits = () => p.$eval('#ribbon', (r) => r.scrollWidth <= r.clientWidth + 1);
    await p.click('#tab-libraries');
    for (const id of ['[data-cmd=browseLibraries]', '[data-cmd=genericTurnouts]', '[data-cmd=customTurnout]', '#lib-add']) assert.ok(await onScreen(p.locator(id).first()), id);
    await p.click('#lib-add');
    const box = p.locator('dialog .lib-all'), seen = new Set();
    await p.click('dialog .chip-more');
    assert.equal(await p.locator('dialog .chip input:checked').inputValue(), 'N', 'the scale of the plan is chosen');
    assert.equal(await p.locator('dialog .chip').nth(1).innerText(), 'N');
    // The chips alone lead to everything.
    for (const chip of await p.locator('dialog .chip input').evaluateAll((l) => l.map((e) => e.value).filter(Boolean))) {
      await p.click(`dialog .chip input[value="${chip}"]`);
      assert.ok(await box.evaluate((e) => e.scrollWidth <= e.clientWidth), `${chip} needs no scrolling sideways`);
      for (const id of await p.locator('dialog .lib-row input').evaluateAll((l) => l.map((e) => e.value))) {
        const t = p.locator(`dialog input[value="${id}"]`);
        await t.scrollIntoViewIfNeeded();
        assert.ok(await onScreen(t), `${id} at ${w}`);
        seen.add(id);
        if (!ids.includes(id)) continue;
        if (!await t.isChecked()) await t.click();
        await p.waitForFunction((x) => document.querySelector('#app').planner.app.openLibs.includes(x), id);
        assert.match(await p.locator(`dialog .lib-row:has(input[value="${id}"])`).innerText(), /Added/);
        assert.ok(await fits(), `${id} at ${w}`);
      }
    }
    assert.deepEqual([...seen].sort(), [...all].sort());
    await p.click('dialog .chip input[value=""]');
    assert.equal(await p.locator('dialog .lib-row').count(), all.length);
    await p.click('dialog footer .primary');
    // All added: the tab still fits, and the rest is one click away.
    assert.ok(await fits()); assert.ok(await p.locator('#ribbon-on').isHidden());
    const shown = await p.locator('.libchip:visible').count(), more = p.locator('.libmore');
    if (shown < ids.length) { assert.equal(await more.innerText(), `+${ids.length - shown}`); assert.ok(await onScreen(more)); }
    assert.ok(await onScreen(p.locator('.lib-tab.on button').first()), 'the tab in front is in sight');
    // Chips bring a library to the front and remove it; that is remembered.
    const first = p.locator('.libchip:visible').first(), id = await first.locator('button').first().getAttribute('data-lib');
    await first.locator('button').first().click();
    assert.equal(await p.state(({ app }) => app.activeLib), id);
    await p.locator('.libchip:visible').first().locator('.x').click();
    await p.reload(); await p.waitForSelector('body.ready');
    assert.equal(await p.state(({ app }) => app.openLibs.includes('kato-n')), id !== 'kato-n');
    assert.equal(await p.state(({ app }) => app.openLibs.length), ids.length - 1);
    assert.deepEqual(p.problems, []);
    await p.close();
  }
});
test('LB2 the track picker works by keyboard and finds maker, scale and code', async () => {
  const p = await open(), names = () => p.locator('dialog .lib-row input').evaluateAll((l) => l.map((e) => e.getAttribute('aria-label')));
  await p.focus('#lib-add'); await p.keyboard.press('Enter');
  await p.waitForSelector('dialog');
  assert.equal(await p.evaluate(() => document.activeElement.type), 'search');
  // Rows say only what their headings do not.
  const text = await p.locator('dialog .lib-all').innerText();
  assert.match(text, /Atlas\s+Code 55/); assert.doesNotMatch(text, /Atlas N|\bscale\b|pieces|NMRA|as this plan/i);
  for (const [q, n, re] of [['marklin', 5, /Märklin/], ['code 55', 5, /code 55/i], ['micro', 5, /Micro/], ['atlas ho', 4, /Atlas.*HO/], ['atlas n', 4, /Atlas.*N/], ['O lionel', 2, /Lionel.*O/], ['H0 peco', 4, /Peco/]]) {
    await p.fill('dialog input[type=search]', q);
    const got = await names(); assert.ok(got.length >= n, `${q}: ${got}`); assert.ok(got.every((t) => re.test(t)), q);
    assert.equal(await p.locator('dialog .chip input:checked').inputValue(), '', 'a search looks in every scale');
  }
  await p.fill('dialog input[type=search]', 'zzz');
  assert.match(await p.locator('dialog .lib-all').innerText(), /Nothing found/);
  await p.fill('dialog input[type=search]', '');
  assert.equal(await p.locator('dialog .chip input:checked').inputValue(), 'N');
  // The chips are one group for the arrow keys.
  await p.focus('dialog .chip input:checked'); await p.keyboard.press('ArrowRight');
  const z = await names();
  assert.equal(await p.locator('dialog .chip input:checked').inputValue(), 'Z');
  assert.ok(['Micro-Trains Micro-Track Z', 'Atlas Z code 55'].every((n) => z.includes(n)));
  // Enter adds a single match, arrows and Space work in the list, Escape leaves.
  await p.fill('dialog input[type=search]', 'tomix'); await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.querySelector('#app').planner.app.activeLib === 'x-tomix');
  assert.match(await p.locator('dialog [role=status]').textContent(), /Tomix Fine Track N added/);
  await p.fill('dialog input[type=search]', 'micro engineering code 55');
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('Space');
  await p.waitForFunction(() => document.querySelector('#app').planner.app.activeLib === 'micro-engineering-n-55');
  await p.keyboard.press('Space');
  assert.equal(await p.state(({ app }) => app.openLibs.includes('micro-engineering-n-55')), false);
  await p.keyboard.press('Escape');
  assert.equal(await p.locator('dialog').count(), 0);
  assert.equal(await p.evaluate(() => document.activeElement.id), 'lib-add');
  // From the ribbon, which is redrawn meanwhile, focus comes back as well.
  await p.click('#tab-libraries'); await p.focus('[data-cmd=browseLibraries]'); await p.keyboard.press('Enter');
  await p.fill('dialog input[type=search]', 'unitram street'); await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.querySelector('#app').planner.app.activeLib === 'kato-unitram');
  // In a search field Escape clears the text first, as in the palette.
  await p.keyboard.press('Escape');
  if (await p.locator('dialog').count()) await p.keyboard.press('Escape');
  assert.equal(await p.evaluate(() => document.activeElement.dataset.cmd), 'browseLibraries');
  // With nothing added the palette itself offers the picker.
  await p.state(({ app }) => { for (const id of [...app.openLibs]) app.closeLibrary(id); });
  await p.click('#lib-list button:has-text("Add track")');
  assert.equal(await p.locator('dialog .lib-row input:checked').count(), 0);
  await p.keyboard.press('Escape');
  // British OO shares the track of HO; own parts appear once there are any.
  await p.plan([], { scale: '00' });
  await p.click('#lib-add');
  assert.equal(await p.locator('dialog .chip:has(:checked)').innerText(), 'OO');
  assert.ok((await names()).includes('Peco Setrack OO/HO code 100') && (await names()).includes('Piko A-Track') && !(await names()).includes('My parts'));
  await p.keyboard.press('Escape');
  await openForm(p); await p.click('dialog footer button:has-text("Save to my parts")');
  await p.waitForFunction(() => document.querySelector('#app').planner.app.activeLib === 'my');
  await p.click('#lib-add'); assert.ok((await names()).includes('My parts'));
  await p.keyboard.press('Escape');
  assert.deepEqual(p.problems, []);
});
test('A plan saved before the libraries were renamed opens and joins as before', async () => {
  const p = await open();
  await p.plan([['generic-nmra/N #6 L', 600, 600, 270]], { scale: 'N' });
  const r = await p.state(async ({ app, D }) => {
    const F = await import('/trackplanner/js/core/file.js'), C = await import('/trackplanner/js/modules/convert.js'), id = 'generic-nmra/N #6 L', old = JSON.parse(F.serialise(C.toFile(app.doc)));
    old.partDefs[id].system = 'Generic, NMRA RP-12';
    const back = F.parsePlan(JSON.stringify(old));
    app.load(C.fromFile(back.doc).doc);
    app.commit('t', D.attachPart(app.doc, app.findPart(id), 'A', { id: app.doc.pieces[0].id, end: 'B' }).doc);
    return { errors: back.errors, joints: app.doc.joints.length, parts: Object.keys(app.doc.partDefs) };
  });
  assert.deepEqual(r, { errors: [], joints: 1, parts: ['generic-nmra/N #6 L'] });
  assert.deepEqual(p.problems, []);
});
test('SH1 buildings have a roof to choose, platforms do not', async () => {
  const p = await open(), roof = p.locator('#inspector [aria-label="Roof"]');
  const drawn = () => p.waitForTimeout(250); // the inspector follows in the next frames
  const pick = async (i) => { await p.state(({ app }, n) => app.select({ kind: 'object', id: app.doc.shapes[n].id }), i); await drawn(); };
  for (const [c, a, b] of [['building', [900, 200], [1100, 300]], ['platform', [900, 350], [1300, 400]]]) { await p.cmd('insert', c); await p.drag(await p.at(...a), await p.at(...b)); }
  await pick(0); assert.equal(await roof.count(), 1);
  await p.selectOption('#inspector [aria-label="Roof"]', ''); await drawn(); assert.equal(await roof.count(), 1, 'a flat roof can be changed back');
  await pick(1); assert.equal(await p.locator('#inspector [aria-label="Name"]').inputValue(), 'Platform'); assert.equal(await roof.count(), 0);
  // Renamed, and as saved by an earlier version.
  await p.state(({ app, D }) => app.commit('t', D.updateObject(app.doc, app.doc.shapes[1].id, { name: 'Track 1' }))); await drawn(); assert.equal(await roof.count(), 0);
  await p.state(({ app, D }) => app.commit('t', D.updateObject(app.doc, app.doc.shapes[1].id, { name: 'Platform', symbol: undefined }))); await drawn(); assert.equal(await roof.count(), 0);
});
test('LB5 rare scales wait behind More, and a library from XTrackCAD opens with its source', async () => {
  const p = await open();
  await p.click('#tab-libraries'); await p.click('#lib-add');
  const chips = p.locator('dialog .chip:visible'), few = await chips.count();
  assert.ok(few <= 9, String(few)); assert.equal(await p.locator('dialog .chip input[value=T]').isVisible(), false);
  await p.click('dialog .chip-more'); assert.ok(await chips.count() > 20);
  await p.click('dialog .chip input[value=T]'); assert.match(await p.locator('dialog .lib-all').innerText(), /Eishindo/);
  await p.click('dialog .chip-more'); assert.equal(await p.locator('dialog .chip input[value=T]').isVisible(), true, 'the chosen scale stays');
  await p.fill('dialog input[type=search]', 'tomix'); await p.click('dialog input[value=x-tomix]');
  await p.waitForFunction(() => document.querySelector('#app').planner.app.activeLib === 'x-tomix');
  await p.keyboard.press('Escape');
  assert.ok(await p.locator('#lib-list .part').count() > 40);
  assert.match(await p.locator('#lib-list').innerText(), /Source: XTrackCAD/);
});
test('LB3 every ribbon command is on screen or behind a visible arrow', async () => {
  for (const w of [800, ...WIDTHS]) {
    const p = await open({ w, h: 768 });
    let arrows = 0;
    const sweep = async (where) => {
      for (const id of await p.$$eval('#tabs .tab', (l) => l.map((t) => t.id))) {
        await p.click(`#${id}`);
        const all = p.locator('#ribbon .rgroup :is(button, input, select):visible'), n = await all.count(), left = new Set(Array.from({ length: n }, (_, i) => i)), on = p.locator('#ribbon-on');
        assert.ok(n > 0);
        for (let turn = 0; turn < 8; turn++) {
          for (const i of [...left]) if (await onScreen(all.nth(i))) left.delete(i);
          if (!left.size) break;
          assert.ok(await onScreen(on) && await on.isEnabled(), `${where} ${id} at ${w}: ${left.size} out of reach`);
          const x = await p.$eval('#ribbon', (r) => r.scrollLeft);
          await on.click(); arrows++;
          await p.waitForFunction((was) => { const r = document.querySelector('#ribbon'), same = window.lastX === r.scrollLeft; window.lastX = r.scrollLeft; return same && r.scrollLeft > was; }, x, { polling: 80 });
        }
        assert.equal(left.size, 0, `${where} ${id} at ${w}`);
        if (id === 'tab-insert' && w >= 1366) assert.ok(await on.isHidden(), 'Insert fits');
        if (await on.isVisible()) {
          // The wheel works as well, both ways.
          const r = await p.locator('#ribbon').boundingBox();
          await p.mouse.move(r.x + r.width / 2, r.y + 20);
          await p.mouse.wheel(0, -5000); await p.waitForFunction(() => document.querySelector('#ribbon').scrollLeft === 0 && document.querySelector('#ribbon-back').disabled);
          await p.mouse.wheel(0, 60); await p.waitForFunction(() => document.querySelector('#ribbon').scrollLeft > 0);
          await p.waitForFunction(() => !document.querySelector('#ribbon-back').disabled);
        }
      }
    };
    await sweep('plan');
    await p.plan([['kato-n/20-000', 600, 600, 270]], { scale: 'N' });
    await p.state(({ app }) => app.select({ kind: 'piece', id: app.doc.pieces[0].id }));
    await sweep('track selected');
    if (w <= 1100) assert.ok(arrows > 0, 'arrows were needed');
    assert.deepEqual(p.problems, []);
    await p.close();
  }
});
test('EZ a gap within the uncertainty of a piece is offered for joining, not joined silently', async () => {
  const p = await open();
  await p.click('#lib-add'); await p.click('dialog .chip input[value=H0]'); await p.click('dialog input[value=bachmann-ez-ho]');
  assert.match(await p.locator('dialog .lib-all').innerText(), /Bachmann\s+E-Z Track/);
  await p.waitForFunction(() => document.querySelector('#app').planner.app.activeLib === 'bachmann-ez-ho');
  await p.click('dialog footer .primary');
  // Versions of a shape share one entry; the details say how sure the size is.
  assert.equal(await p.locator('#lib-list .part[data-part="bachmann-ez-ho/44411"]').count(), 0);
  assert.match(await p.locator('#lib-list .part[data-part="bachmann-ez-ho/44557"]').getAttribute('title'), /, 14\.25°\. One leg needs the trimmed.*Length measured by hobbyists, branch from XTrackCAD.*±0\.15 in/s);
  // A figure eight with the 45° crossing misses by 2.1 mm; the plan allows 1.5 mm.
  const build = () => p.state(({ app, D }) => {
    const f = (n) => app.findPart(`bachmann-ez-ho/${n}`);
    let d = D.newDoc({ scale: 'H0', workArea: [3000, 2000] }), last;
    d.settings.fitTolerance = { distance: 1.5, angle: 1 };
    const x = D.addPiece(d, f('44543'), { x: 1500, y: 900, h: 270 }); d = x.doc; last = { id: x.piece.id, end: 'B' };
    const put = (n, e = 'A') => { const r = D.attachPart(d, f(n), e, last); d = r.doc; last = { id: r.piece.id, end: e === 'A' ? 'B' : 'A' }; };
    put('44512'); put('44512'); for (let i = 0; i < 10; i++) put('44501', 'B'); put('44531', 'B'); put('44512');
    app.load(d); app.select({ kind: 'end', ...last });
  });
  await build();
  await p.add('bachmann-ez-ho/44512', ['Shift']);
  await p.waitForSelector('#toast button:has-text("Join")');
  assert.match(await p.locator('#toast').innerText(), /Gap of 2\.\d+ mm\. The size of 44543 is not certain/);
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/gap-${name}.png` });
  let s = await p.counts(); const n = s.joints;
  assert.equal(n, s.pieces - 1, 'still open');
  assert.equal(await p.state(({ app }) => app.doc.settings.fitTolerance.distance), 1.5, 'the plan keeps its own limit');
  await p.click('#toast button:has-text("Join")');
  assert.equal((await p.counts()).joints, n + 1);
  await p.key('Control+z');
  assert.equal((await p.counts()).joints, n);
  // The same offer stands in the inspector of the open end.
  await p.state(({ app }) => { const id = app.doc.pieces.at(-1).id; app.select({ kind: 'end', id, end: 'B' }); });
  await p.click('#inspector button:has-text("Join")');
  assert.equal((await p.counts()).joints, n + 1);
  await p.waitForFunction(() => /Gap\s+2\.\d+ mm, 0/.test(document.querySelector('#inspector').innerText));
  assert.deepEqual(p.problems, []);
});
test('Every enabled command runs in a module and in a set-up', async () => {
  const p = await open();
  await p.evaluate(() => { window.print = () => {}; });
  p.on('filechooser', (c) => c.setFiles([]));
  const skip = new Set(['open', 'save', 'saveAs', 'print', 'view3d', 'train', 'image', 'examples', 'toLayer', 'saveModule', 'openModule']);
  let runs = 0;
  for (const kind of ['module', 'setup']) for (const what of ['none', 'piece', 'end']) for (const id of await p.state(({ commands }) => Object.keys(commands))) {
    if (skip.has(id)) continue;
    const n = await p.state(async ({ app, D }, [k, w]) => {
      window.texts ||= {};
      const f = await import('/trackplanner/js/modules/convert.js'), F = await import('/trackplanner/js/core/file.js');
      window.texts.s ||= await (await fetch('/trackplanner/examples/t-trak-table.trackplan.json')).text();
      let d = f.fromFile(F.parsePlan(window.texts.s).doc).doc;
      if (k === 'module') d = d.partDefs[d.pieces[1].part].plan;
      app.load(d);
      const q = d.pieces.find((o) => !o.id.startsWith('lane:'));
      if (w === 'piece') app.select({ kind: 'piece', id: q.id });
      if (w === 'end') {
        // An end is only there to select while nothing is joined to it.
        const one = D.detach(d, new Set([q.id]));
        app.load(one.doc || one);
        const e = D.openEnds(app.doc).find((o) => o.id === q.id);
        app.select({ kind: 'end', id: e.id, end: e.end });
      }
      return d.pieces.length;
    }, [kind, what]);
    if (!await p.state(({ commands }, c) => { const q = commands[c]; if (q.can() !== true) return false; q.run(); return true; }, id)) continue;
    runs++;
    // Its exporter is loaded on first use, so the dialog comes a little later.
    if (id === 'omrif') await p.waitForSelector('dialog'); else await p.waitForTimeout(15);
    for (let i = 0; i < 3 && await p.locator('dialog').count(); i++) { await p.keyboard.press(i ? 'Escape' : 'Enter'); await p.waitForTimeout(15); }
    await p.key('Escape');
    await p.key('Escape');
    assert.equal(await p.locator('dialog').count(), 0, `${kind} ${what} ${id} leaves a dialog`);
    if (!['new', 'newModule', 'newSetup'].includes(id)) assert.equal(await p.state(({ app }) => { while (app.history.undoLabel) app.undo(); return app.doc.pieces.length; }), n, `${kind} ${what} ${id}`);
    assert.deepEqual(p.problems, [], `${kind} ${what} ${id}`);
  }
  console.log(`   ${runs} runs`);
});
test('Hills and water: insert, fields, height points, handles, undo', async () => {
  const p = await open();
  const at = p.at;
  const terrain = () => p.state(({ app }) => app.doc.terrain);
  await p.click('#units [data-unit="mm"]');
  await p.click('#tab-insert');
  await p.click('[data-cmd="hillRound"]');
  await p.mouse.click(...await at(600, 400));
  let t = await terrain();
  assert.equal(t.length, 1);
  assert.equal(t[0].kind, 'hill');
  await p.fill('#inspector input[aria-label="Height"]', '80');
  await p.keyboard.press('Tab');
  assert.equal((await terrain())[0].z, 80);
  await p.selectOption('#inspector select[aria-label="Slope"]', 'cliff');
  await p.selectOption('#inspector select[aria-label="Surface"]', 'snow');
  await p.click('#inspector button:has-text("Add height point")');
  await p.fill('#inspector input[aria-label="Height of point 1"]', '95');
  await p.keyboard.press('Tab');
  t = (await terrain())[0];
  assert.deepEqual([t.profile, t.ground, t.marks.length, t.marks[0][2]], ['cliff', 'snow', 1, 95]);
  const m = await at(t.marks[0][0], t.marks[0][1]);
  await p.drag(m, [m[0] + 30, m[1] + 10]);
  const moved = (await terrain())[0].marks[0];
  assert.ok(moved[0] > t.marks[0][0] && moved[2] === 95);
  await p.click('[data-cmd="river"]');
  for (const [x, y] of [[1100, 100], [1200, 300], [1150, 500]]) await p.mouse.click(...await at(x, y));
  await p.keyboard.press('Enter');
  t = await terrain();
  assert.equal(t.length, 2);
  assert.equal(t[1].points.length, 3);
  assert.ok(t[1].points.every((q) => q.length === 4));
  // A level that rises downstream is marked and listed.
  await p.fill('#inspector input[aria-label="Level at point 3"]', '30');
  await p.keyboard.press('Tab');
  await p.waitForFunction(() => document.querySelectorAll('#inspector .river .bad').length === 1);
  assert.ok(await p.state(async ({ app }) => (await import('/trackplanner/js/core/checks.js')).warningsOf(app.doc).some((w) => /river|uphill|downstream/i.test(w.text))));
  await p.click('#inspector button:has-text("Turn the river round")');
  const c = await at(1200, 300);
  await p.drag(c, [c[0] + 40, c[1]]);
  t = await terrain();
  assert.ok(t[1].points[1][0] > 1210 && t[1].points[1].length === 4, 'a dragged point keeps its width and level');
  await p.click('[data-cmd="pond"]');
  await p.drag(await at(300, 650), await at(380, 650));
  assert.equal((await terrain())[2].kind, 'lake');
  await p.keyboard.press('Delete');
  assert.equal((await terrain()).length, 2);
  for (let i = 0; i < 20; i++) await p.keyboard.press('Control+z');
  assert.equal((await terrain()).length, 0);
});

test('Hills and water: make tunnel and make bridge from the warnings', async () => {
  const p = await open({ query: '?example=kato-n-valley' });
  await p.state(({ app, D }) => { app.commit('Plain', D.updatePieces(app.doc, app.doc.pieces.map((q) => q.id), { style: 'normal' })); });
  await p.click('#tab-home');
  await p.click('[data-cmd="warnings"]');
  await p.waitForFunction(() => document.querySelectorAll('#warnings button.fix').length === 2);
  await p.click('#warnings button.fix:has-text("Make tunnel")');
  await p.click('#warnings button.fix:has-text("Make bridge")');
  await p.waitForFunction(() => document.querySelectorAll('#warnings button.fix').length === 0);
  assert.deepEqual(await p.state(({ app }) => ['hidden', 'bridge'].map((s) => app.doc.pieces.filter((q) => q.style === s).length > 0)), [true, true]);
  await p.keyboard.press('Control+z');
  await p.keyboard.press('Control+z');
  await p.waitForFunction(() => document.querySelectorAll('#warnings button.fix').length === 2);
});

test('Hills and water in 3D: rebuild time, moving water, reduced motion', async () => {
  for (const reduced of [false, true]) {
    const p = await open({ query: '?example=kato-n-valley' });
    await p.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await p.click('button:has-text("3D")');
    await p.waitForTimeout(1500);
    const shot = () => p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => { const c = document.querySelector('canvas[aria-label^="3D"]'), g = c.getContext('webgl2'); const n = window.__draws || 0; ok([n, !!g]); })));
    await p.evaluate(() => { const c = document.querySelector('canvas[aria-label^="3D"]').getContext('webgl2'), o = c.drawArrays.bind(c); window.__draws = 0; c.drawArrays = (...a) => { window.__draws++; return o(...a); }; });
    // Count only after the first picture, which takes longer on a slow machine.
    await p.waitForTimeout(2000);
    await p.evaluate(() => { window.__draws = 0; });
    await p.waitForTimeout(700);
    const [n] = await shot();
    assert.ok(reduced ? n === 0 : n > 6, `${reduced ? 'still' : 'moving'}: ${n} draws`);
    if (!reduced) {
      const ms = await p.state(async ({ app }) => { const { buildScene } = await import('/trackplanner/js/view3d/mesh.js'); buildScene({ ...app.doc }); const t = performance.now(); buildScene({ ...app.doc }); return performance.now() - t; });
      console.log(`   3D rebuild ${Math.round(ms)} ms`);
      assert.ok(ms < 1300);
    }
    await p.click('button:has-text("Back to plan")');
    await p.waitForTimeout(200);
    await p.evaluate(() => { window.__draws = 0; });
    await p.waitForTimeout(400);
    assert.ok((await p.evaluate(() => window.__draws)) <= 4, 'no drawing while the plan is shown');
  }
});

test('Hills and water: SVG, print switch, Show switches', async () => {
  const p = await open({ query: '?example=kato-n-valley' });
  const n = await p.state(async ({ app }) => { const { planSvg } = await import('/trackplanner/js/export/svg.js'); return [planSvg(app.doc, {}).body.length, planSvg(app.doc, { terrain: false }).body.length]; });
  assert.ok(n[0] > n[1] + 5000, n.join());
  const colour = () => p.state(({ view }) => { const c = view.canvas, q = view.toScreen(815, 640), k = c.width / c.clientWidth; return [...c.getContext('2d').getImageData(Math.round(q[0] * k), Math.round(q[1] * k), 1, 1).data]; });
  const wet = await colour();
  assert.ok(wet[2] > wet[0] + 25, `water is blue: ${wet}`);
  await p.click('#tab-show');
  await p.locator('label:has-text("Hills and water") input').first().click();
  await p.waitForTimeout(150);
  const dry = await colour();
  assert.ok(dry[2] <= dry[0] + 25, `hidden: ${dry}`);
  await p.locator('label:has-text("Hills and water") input').first().click();
  await p.keyboard.press('Control+p');
  await p.waitForSelector('dialog');
  const sheet = () => p.locator('dialog .side-by svg').first().innerHTML();
  const box = p.locator('dialog label:has-text("Hills and water") input');
  const a = (await sheet()).length;
  await box.uncheck();
  await p.waitForTimeout(200);
  assert.ok((await sheet()).length < a, 'the preview leaves the terrain out');
});

test('M23 speed with 1000 pieces and 20 terrain objects', async () => {
  const p = await open({ w: 1920, h: 1080 });
  await p.state(async ({ app, D }) => {
    await app.openLibrary('kato-n');
    let d = D.newDoc({ scale: 'N', workArea: [6000, 3000] });
    const s = app.findPart('kato-n/20-040'), ring = (x, y, r) => Array.from({ length: 10 }, (_, i) => [x + r * Math.cos(i * 0.628), y + r * Math.sin(i * 0.628)]);
    for (let i = 0; i < 1000; i++) d = D.addPiece(d, s, { x: 300 + (i % 50) * 62, y: 200 + Math.floor(i / 50) * 120, h: 270 }).doc;
    d = D.autoConnect(d, d.pieces.map((q) => q.id));
    for (let i = 0; i < 20; i++) d = D.addObject(d, 'terrain', i % 3 ? { kind: 'hill', points: ring(400 + (i % 7) * 800, 400 + (i % 4) * 700, 300), smooth: true, z: 40 + i * 4, flat: 80, profile: 'gentle', ground: 'grass' } : { kind: 'lake', points: ring(600 + i * 250, 1500, 150), smooth: true, level: -2, depth: 6, bank: 20 }).doc;
    app.load(d);
  });
  await p.state(({ view }) => view.fitPlan());
  await p.waitForTimeout(700);
  const from = await p.state(({ app, view, D }) => { app.select(D.connected(app.doc, [app.doc.pieces[70].id]).size ? [...D.connected(app.doc, [app.doc.pieces[70].id])].map((id) => ({ kind: 'piece', id })) : []); const b = D.unionBox(app.doc, [app.doc.pieces[70].id]), r = view.canvas.getBoundingClientRect(), q = view.toScreen((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2); return [q[0] + r.left, q[1] + r.top]; });
  await p.evaluate(() => { window.f = []; let l = performance.now(); const t = (q) => { window.f.push(q - l); l = q; if (window.f.length < 400) requestAnimationFrame(t); }; requestAnimationFrame(t); });
  await p.drag(from, [from[0] + 60, from[1] - 40], { steps: 60 });
  const f = await p.evaluate(() => { const q = window.f.slice(2).sort((a, b) => a - b); return { frames: q.length, median: q[Math.floor(q.length / 2)], p90: q[Math.floor(q.length * 0.9)], max: q.at(-1) }; });
  const undo = await p.state(({ app }) => { const t = performance.now(); app.undo(); return performance.now() - t; });
  console.log(`   drag ${JSON.stringify(f)} undo ${Math.round(undo)} ms`);
  assert.ok(f.median <= 34);
});

test('MD11 speed: 40 modules with 1000 pieces, rules under 100 ms', async () => {
  const p = await open({ w: 1920, h: 1080 });
  const n = await p.state(async ({ app, D }) => {
    const C = await import('/trackplanner/js/modules/create.js'), P = await import('/trackplanner/js/modules/profile.js'), V = await import('/trackplanner/js/modules/convert.js'), R = await import('/trackplanner/js/modules/rules.js');
    await app.openLibrary('kato-n');
    const m = C.createModule(P.profileOf('free-trak'), 'straight', { length: 1550, tracks: 2 }, (id) => app.findPart(id), { title: 'Long' }).doc;
    let plan = m;
    const s = app.findPart('kato-n/20-040');
    for (let i = 0; plan.pieces.filter((q) => !q.id.startsWith('lane:')).length < 25; i++) plan = D.addPiece(plan, s, { x: 300 + i * 70, y: plan.tableTops[0].points[0][1] + 20, h: 270 }).doc;
    const t = performance.now(); R.checkModule({ ...plan }, 'mm'); window.ruleTime = performance.now() - t;
    const part = V.modulePart(plan);
    let d = D.newDoc({ scale: 'N', workArea: [16000, 9000] });
    d.setup = { version: 1, standard: 'free-trak', walkway: 914.4 };
    for (let i = 0; i < 40; i++) d = D.addPiece(d, part, { x: 300 + (i % 8) * 1550, y: 500 + Math.floor(i / 8) * 400, h: 0 }).doc;
    d = D.autoConnect(d, d.pieces.map((q) => q.id));
    app.load(d);
    return { flat: app.flat.pieces.length, joints: d.joints.length, rule: window.ruleTime };
  });
  assert.equal(n.flat, 1000);
  assert.equal(n.joints, 35);
  await p.state(({ view }) => view.fitPlan());
  await p.waitForTimeout(400);
  const from = await p.state(({ app, view, D }) => { app.select(app.doc.pieces.slice(0, 8).map((q) => ({ kind: 'piece', id: q.id }))); const b = D.unionBox(app.doc, [app.doc.pieces[3].id]), r = view.canvas.getBoundingClientRect(), q = view.toScreen((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2); return [q[0] + r.left, q[1] + r.top]; });
  await p.evaluate(() => { window.f = []; let l = performance.now(); const t = (q) => { window.f.push(q - l); l = q; if (window.f.length < 400) requestAnimationFrame(t); }; requestAnimationFrame(t); });
  await p.drag(from, [from[0] + 60, from[1] - 40], { steps: 60 });
  const f = await p.evaluate(() => { const q = window.f.slice(2).sort((a, b) => a - b); return { frames: q.length, median: q[Math.floor(q.length / 2)], p90: q[Math.floor(q.length * 0.9)] }; });
  console.log(`   ${JSON.stringify(n)} drag ${JSON.stringify(f)}`);
  assert.ok(f.median <= 34 && n.rule < 100);
});
test('M23 speed with 1000 pieces', async () => {
  const p = await open({ w: 1920, h: 1080 });
  await p.state(async ({ app, D }) => {
    await app.openLibrary('piko-a');
    let d = D.newDoc({ scale: 'H0', workArea: [8000, 6000] });
    const s = app.findPart('piko-a/55200'), c = app.findPart('piko-a/55212'), pieces = [], ids = [];
    d = D.withPart(D.withPart(d, s), c);
    for (let r = 0; r < 25; r++) for (let i = 0; i < 28; i++) { const q = D.makePiece(d, s, { x: 200 + i * 239.07, y: 200 + r * 160, h: 270 }); pieces.push(q); if (r > 17) ids.push(q.id); }
    for (let k = 0; k < 25; k++) for (let i = 0; i < 12; i++) { const a = (i * 30 * Math.PI) / 180, R = 421.88; pieces.push(D.makePiece(d, c, { x: 700 + (k % 9) * 700 + R * Math.sin(a), y: 4700 + Math.floor(k / 9) * 300 + R * Math.cos(a), h: 270 + i * 30 })); }
    d = { ...d, pieces };
    const t0 = performance.now();
    d = D.autoConnect(d, pieces.map((q) => q.id));
    app.load(d);
    window.t0 = t0;
  });
  const n = await p.counts();
  assert.equal(n.pieces, 1000);
  const fps = async (act) => { await p.evaluate(() => { window.f = []; let l = performance.now(); const t = (q) => { window.f.push(q - l); l = q; if (window.f.length < 400) requestAnimationFrame(t); }; requestAnimationFrame(t); }); await act(); return p.state(({ view }) => { const f = window.f.slice(2).sort((a, b) => a - b); window.f.length = 400; return { frames: f.length, median: f[Math.floor(f.length / 2)], p90: f[Math.floor(f.length * 0.9)], paint: view.lastPaint }; }); };
  await p.state(({ view }) => view.fitPlan());
  const pan = await fps(() => p.drag([1000, 600], [700, 400], { button: 'right', steps: 60 }));
  const zoom = await fps(async () => { await p.keyboard.down('Control'); for (let i = 0; i < 40; i++) await p.mouse.wheel(0, i < 20 ? -100 : 100); await p.keyboard.up('Control'); });
  await p.state(({ view }) => view.fitPlan());
  const row = await p.state(({ app, D }) => { const ids = app.doc.pieces.filter((q) => q.at[1] > 200 + 17 * 160 && q.at[1] < 4100).map((q) => ({ kind: 'piece', id: q.id })); app.select(ids); return ids.length; });
  const from = await p.at(3000, 200 + 20 * 160), drag = await fps(() => p.drag(from, [from[0] + 60, from[1] + 40], { steps: 60 }));
  const load = await p.state(({ app, view, D }) => { const t = performance.now(), s = JSON.stringify(app.doc); return import('/trackplanner/js/core/file.js').then((F) => { const r = F.parsePlan(s); app.load(r.doc); view.paint(); return performance.now() - t; }); });
  console.log(`   group of ${row}; frame times in ms: pan ${JSON.stringify(pan)} zoom ${JSON.stringify(zoom)} drag ${JSON.stringify(drag)} load ${load.toFixed(0)} ms`);
  assert.ok(row >= 196 && pan.median <= 20.5 && zoom.median <= 20.5 && drag.median <= 34 && load < 1000);
});

let failed = 0;
const [part, parts] = (process.env.SHARD || '1/1').split('/').map(Number);
for (const t of tests.filter((q) => q.title.toLowerCase().includes(filter.toLowerCase())).filter((q) => !process.env.SKIP || !q.title.includes(process.env.SKIP)).filter((_, i) => i % parts === part - 1)) {
  const s = Date.now();
  try { await Promise.race([t.fn(), new Promise((_, no) => { setTimeout(() => no(new Error('took too long')), 170000).unref(); })]); console.log(`ok   ${t.title} (${Date.now() - s} ms)`); } catch (e) { failed++; console.log(`FAIL ${t.title}\n     ${String(e.stack || e).split('\n').slice(0, 14).join('\n     ')}`); }
  for (const c of browser.contexts()) await c.close().catch(() => {});
}
console.log(`${name}: ${failed} failed`);
await browser.close();
process.exit(failed ? 1 : 0);
