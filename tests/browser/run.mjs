// Interactive checks in a real browser against the running preview (./preview.sh).
//   PLAYWRIGHT_DIR=/dir/with/node_modules node tests/browser/run.mjs [firefox|chromium] [filter]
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
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) problems.push(m.text()); });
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
  assert.match(await p.textContent('dialog .info'), /6 × 1 sheets at 1:1; 6 will be printed/);
  await p.locator('dialog g[role=checkbox]').first().click();
  assert.match(await p.textContent('dialog .info'), /5 will be printed/);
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
  assert.match(await p.locator('#inspector').textContent(), /O36, R 18\.0+ in/);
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
  assert.match(await p.textContent('dialog'), /Section 1|Length/);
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
      assert.equal(back, id === 'new' ? back : 5, `${kind} ${id}`);
      assert.deepEqual(p.problems, [], `${kind} ${id}`);
    }
  }
  console.log(`   ${runs} runs`);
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
for (const t of tests.filter((q) => q.title.toLowerCase().includes(filter.toLowerCase()))) {
  const s = Date.now();
  try { await Promise.race([t.fn(), new Promise((_, no) => { setTimeout(() => no(new Error('took too long')), 100000).unref(); })]); console.log(`ok   ${t.title} (${Date.now() - s} ms)`); } catch (e) { failed++; console.log(`FAIL ${t.title}\n     ${String(e.stack || e).split('\n').slice(0, 14).join('\n     ')}`); }
  for (const c of browser.contexts()) await c.close().catch(() => {});
}
console.log(`${name}: ${failed} failed`);
await browser.close();
process.exit(failed ? 1 : 0);
