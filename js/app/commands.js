// Every command once: name, icon, tooltip, shortcut and when it applies. Ribbon, menus and
// keys all refer to these, so a command behaves the same wherever it is started.
import * as D from '../core/doc.js';
import { browseLibraries } from './library-browser.js';
import { heightsOf } from '../core/heights.js';

/** A set-up moves whole modules, so whatever works on single pieces is off there. */
const NOT_IN_SETUP = new Set(['customTurnout', 'insertTurnout', 'changeTurnout', 'hillRound', 'hillOval', 'hillDraw', 'ground', 'pond', 'lake', 'river', 'cut', 'copy', 'paste', 'flip', 'cutTool', 'cutLen', 'merge', 'divide', 'parallel', 'helix', 'flexStraight', 'flexCurve', 'flexEase', 'join', 'connect', 'reconnect', 'isolate', 'section', 'sections', 'height', 'raise', 'slope', 'smooth', 'clearHeight', 'lockHeight', 'profile', 'run', 'style-normal', 'style-hidden', 'style-bridge', 'style-embankment', 'turnLast']);

export function makeCommands(ctx) {
  const { app, view, act, ui, files, modules, turnouts } = ctx, C = {};
  const need = {
    any: () => app.sel.size > 0 || 'Select something first',
    track: () => app.pieceIds.length > 0 || 'Select track first',
    items: () => app.pieceIds.length + app.objectIds.length > 0 || 'Select track or objects first',
    one: () => app.pieceIds.length === 1 || 'Select exactly one piece',
    pair: () => app.pieceIds.length === 2 || 'Select two neighbouring pieces',
    ends2: () => app.ofKind('end').length === 2 || 'Select two open ends: click one, then Ctrl+click the other',
    joint: () => app.ofKind('joint').length > 0 || 'Select a joint first',
    joint1: () => app.ofKind('joint').length === 1 || 'Select one joint',
    point: () => app.ofKind('end').length + app.ofKind('joint').length > 0 || 'Select a joint or an open end first',
    point1: () => app.ofKind('end').length + app.ofKind('joint').length === 1 || 'Select one joint or one open end',
    pointOrTrack: () => app.ofKind('end').length + app.ofKind('joint').length + app.pieceIds.length > 0 || 'Select a joint, an end or track first',
    object: () => app.objectIds.length > 0 || 'Select an object first',
    flexOrEnd: () => (app.ofKind('end').length === 1 && !!app.targetEnd()) || (app.pieceIds.length === 1 && D.partOf(app.doc, app.pieces[0]).kind === 'flex' && !app.pieces[0].glued) || 'Select one flex piece, or one open end to continue from',
    cuttable: () => (app.pieceIds.length === 1 && D.canCut(app.doc, app.pieces[0])) || 'Select one plain straight, curve or flex piece',
    doc: () => app.flat.pieces.length > 0 || 'The plan has no track yet',
    module: () => app.planKind === 'module' || 'Open or make a module first',
    setup: () => app.planKind === 'setup' || 'This works in a set-up',
    placed: () => (app.planKind === 'setup' && app.pieceIds.length === 1) || 'Select one module of a set-up',
    image: () => (app.objects.length === 1 && app.objects[0].coll === 'images') || 'Select a picture first',
  };
  const edit = () => (app.readOnly ? 'This plan is open for viewing only' : app.mode !== 'edit' ? 'Leave the train mode or the 3D view first' : true);
  const plan = () => app.mode !== '3d' || 'Return to the plan first';
  /** changes: false for commands that do not edit the plan. */
  const add = (id, label, icon, run, { can, key, tip, changes = true, on } = {}) => {
    C[id] = {
      id, label, icon, key, on,
      tip: tip || label,
      run: (arg) => run(arg),
      can: () => {
        if (app.doc.setup && NOT_IN_SETUP.has(id)) return 'Open a module to change its track or scenery; a set-up only arranges modules';
        const e = changes ? edit() : true;
        return e === true ? (can ? can() : true) : e;
      },
    };
  };
  // File
  add('new', 'New', 'new', () => ui.newPlan(), { changes: false, tip: 'Start a new plan' });
  add('open', 'Open', 'open', () => files.open(), { changes: false, key: 'Ctrl+O', tip: 'Open a plan file from this computer' });
  add('save', 'Save', 'save', () => files.save(), { changes: false, key: 'Ctrl+S', tip: 'Save the plan as a file' });
  add('saveAs', 'Save as', 'save', () => files.save(true), { changes: false, tip: 'Save under another name' });
  add('versions', 'Recent', 'history', () => ui.versions(), { changes: false, tip: 'Plans and earlier versions kept in this browser' });
  add('examples', 'Examples', 'example', () => ui.examples(), { changes: false, tip: 'Open a finished example layout' });
  add('notes', 'Plan notes', 'notes', () => ui.notes(), { tip: 'Name and notes of this plan' });
  add('omrif', 'OMRIF', 'omrif', () => ui.exportOmrif(), { changes: false, can: need.doc, tip: 'Export for train control and simulation programs' });
  add('svg', 'SVG', 'vector', () => ui.exportSvg(), { changes: false, can: need.doc, tip: 'Export a vector drawing' });
  add('png', 'PNG', 'image', () => ui.exportPng(), { changes: false, tip: 'Export a picture' });
  add('dxf', 'DXF', 'dxf', () => ui.exportDxf(), { changes: false, can: need.doc, tip: 'Export for CAD programs' });
  add('print', 'Print', 'print', () => ui.print(), { changes: false, key: 'Ctrl+P', can: need.doc, tip: 'Print on one page or true to size on many' });
  // Home
  add('undo', 'Undo', 'undo', () => app.undo(), { key: 'Ctrl+Z', can: () => !!app.history.undoLabel || 'Nothing to undo' });
  add('redo', 'Redo', 'redo', () => app.redo(), { key: 'Ctrl+Y', can: () => !!app.history.redoLabel || 'Nothing to redo' });
  add('cut', 'Cut', 'cut', () => act.cut(), { key: 'Ctrl+X', can: need.items });
  add('copy', 'Copy', 'copy', () => act.copy(), { key: 'Ctrl+C', can: need.items, changes: false });
  add('paste', 'Paste', 'paste', (at) => act.paste(at), { key: 'Ctrl+V' });
  add('delete', 'Delete', 'trash', () => act.remove(), { key: 'Delete', can: need.any, tip: 'Delete the selection. With only a joint selected: disconnect it' });
  add('selectAll', 'Select all', 'all', () => act.selectAll(), { key: 'Ctrl+A', changes: false, can: plan });
  add('zoomIn', 'Zoom in', 'zoomin', () => view.zoomAt(1.15 ** 2), { key: 'Ctrl++', changes: false, can: plan });
  add('zoomOut', 'Zoom out', 'zoomout', () => view.zoomAt(1.15 ** -2), { key: 'Ctrl+-', changes: false, can: plan });
  add('actual', 'Life size', 'ruler', () => view.zoomAt(96 / 25.4 / view.scale), { key: 'Ctrl+0', changes: false, can: plan, tip: 'Show the plan at about its real size' });
  add('fit', 'Fit plan', 'fit', () => view.fitPlan(), { key: 'F', changes: false, can: plan, tip: 'Show the whole plan' });
  add('fitSel', 'Fit selection', 'fitsel', () => view.fitBox(view.selectionBox(), 80), { key: 'Shift+F', changes: false, can: () => (plan() === true ? need.any() : plan()) });
  add('parts', 'Parts list', 'list', () => ui.partsList(), { changes: false, can: need.doc, tip: 'What to buy for this plan' });
  add('sections', 'Sections', 'section', () => ui.sections(), { changes: false, tip: 'Electrical sections and their lengths' });
  add('warnings', 'Warnings', 'warn', () => ui.warningList(), { changes: false, tip: 'Problems found in this plan' });
  add('measure', 'Measure', 'measure', () => act.measure(), { changes: false, can: plan, tip: 'Measure between two points' });
  add('join', 'Join ends', 'join', () => ui.joinEnds(), { tip: 'Lay track between two open ends' });
  add('view3d', '3D view', 'cube', () => ui.toggle3d(), { changes: false, tip: 'See the layout in three dimensions', on: () => app.mode === '3d' });
  add('train', 'Run trains', 'train', () => ui.toggleTrain(), { changes: false, can: () => app.mode === 'train' || need.doc(), tip: 'Run a train over the plan', on: () => app.mode === 'train' });
  add('repeat', 'Repeat piece', 'plus', () => act.repeat(), { key: 'Space', tip: 'Attach the last used piece again at the selected end' });
  add('turnLast', 'Next end', 'swap', () => act.turnLast(), { key: 'T', tip: 'Attach the last added piece by its next end' });
  add('shiftLast', 'Other exit', 'net', () => act.shiftLast(), { key: 'M', tip: "Move the last added piece to its neighbour's next open end" });
  add('nextEnd', 'Next open end', 'right', () => act.nextOpenEnd(1), { key: 'Tab', changes: false, can: plan });
  // Insert
  add('tableRect', 'Rectangle', 'table', () => act.tableTop('rect'), { tip: 'Rectangular table top' });
  add('tableL', 'L shape', 'tableL', () => act.tableTop('L'), { tip: 'L-shaped table top' });
  add('tableU', 'U shape', 'tableU', () => act.tableTop('U'), { tip: 'U-shaped table top' });
  add('tableFree', 'Free form', 'free', () => act.drawPolyline('table'), { tip: 'Table top drawn corner by corner' });
  add('line', 'Line', 'line', () => act.drawPolyline('line'));
  add('surface', 'Surface', 'surface', () => act.drawPolyline('surface'), { tip: 'Area drawn corner by corner' });
  add('rect', 'Rectangle', 'rect', () => act.drawRect('rect'));
  add('circle', 'Circle', 'circle', () => act.drawCircle());
  add('text', 'Text', 'text', () => act.text());
  add('dimension', 'Dimension', 'dimension', () => act.dimension(), { tip: 'Distance shown permanently on the plan' });
  add('image', 'Picture', 'image', () => act.image(), { tip: 'Background picture, for example a scanned plan' });
  add('building', 'Building', 'house', () => act.drawRect('building'));
  add('platform', 'Platform', 'platform', () => act.drawRect('platform'));
  add('road', 'Road', 'road', () => act.drawPolyline('road'));
  add('hillRound', 'Round hill', 'hill', () => act.landTool('hill', 'round'), { tip: 'Click for a hill of the usual size, or drag from its centre' });
  add('hillOval', 'Oval hill', 'hilloval', () => act.landTool('hill', 'oval'), { tip: 'Click for a hill of the usual size, or drag from corner to corner' });
  add('hillDraw', 'Draw hill', 'hilldraw', () => act.drawPolyline('hill'), { tip: 'Outline of a hill or valley, point by point' });
  add('ground', 'Ground', 'ground', () => act.groundCover(), { tip: 'Cover a table top with grass, earth or sand' });
  add('pond', 'Pond', 'pond', () => act.landTool('lake', 'round'), { tip: 'Click for a pond, or drag from its centre' });
  add('lake', 'Lake', 'lake', () => act.drawPolyline('lake'), { tip: 'Shore of a lake, point by point' });
  add('river', 'River', 'river', () => act.drawPolyline('river'), { tip: 'River or stream, point by point, downstream' });
  add('tree', 'Trees', 'tree', () => act.tree());
  // Track
  add('rotL', 'Turn left', 'rotl', () => act.rotate(90), { key: 'R', can: need.items, tip: 'Rotate 90° counterclockwise' });
  add('rotR', 'Turn right', 'rotr', () => act.rotate(-90), { key: 'Shift+R', can: need.items, tip: 'Rotate 90° clockwise' });
  add('rotate', 'Rotate...', 'angle', () => act.rotateBy(), { can: need.items, tip: 'Rotate by any angle' });
  add('flip', 'Flip', 'flip', () => act.flip(), { can: need.items, tip: 'Mirror left to right; turnouts change hand' });
  add('disconnect', 'Disconnect', 'unlink', () => act.disconnect(), { can: () => app.ofKind('joint').length + app.pieceIds.length > 0 || 'Select a joint or track first', tip: 'Release the joints; nothing moves' });
  add('glue', 'Glue', 'glue', () => act.toggleGlue(), { can: need.track, tip: 'Hold track in place', on: () => app.pieceIds.length > 0 && app.pieces.every((p) => p.glued) });
  for (const [id, label, icon, tip] of [['normal', 'Normal', 'normal', 'Ordinary track'], ['hidden', 'Tunnel', 'tunnel', 'Hidden track'], ['bridge', 'Bridge', 'bridge', 'Track on a bridge'], ['embankment', 'Bank', 'bank', 'Track on an embankment']]) {
    add(`style-${id}`, label, icon, () => act.setStyle(id), { can: need.track, tip, on: () => app.pieceIds.length > 0 && app.pieces.every((p) => p.style === id) });
  }
  add('label', 'Label', 'label', () => act.setLabel(), { can: need.one, tip: 'Give this piece a name' });
  add('customTurnout', 'Custom turnout', 'turnoutadd', () => turnouts.open(), { tip: 'Make a turnout, crossing, slip or crossover from a frog number or from measured ends' });
  add('insertTurnout', 'Insert turnout', 'turnoutin', () => turnouts.insertTool(), { tip: 'Put a turnout into straight, curved or flex track that is already there' });
  add('changeTurnout', 'Change turnout', 'edit', () => turnouts.edit(app.pieces[0].part), { can: () => (app.pieceIds.length === 1 && !!D.partOf(app.doc, app.pieces[0]).input) || 'Select one generic or custom turnout', tip: 'Change the shape of a generic or custom turnout' });
  add('browseLibraries', 'Browse libraries', 'search', () => browseLibraries(app, '[data-cmd=browseLibraries]'), { changes: false, tip: 'All track libraries by scale: search, open and close' });
  add('exportParts', 'Export my parts', 'save', () => turnouts.exportParts(), { changes: false, tip: 'Save the parts of your own as a file' });
  add('importParts', 'Import parts', 'open', () => turnouts.importParts(), { changes: false, tip: 'Read parts of your own from a file' });
  add('cutTool', 'Cut at point', 'knife', () => act.cutTool(), { tip: 'Click plain track where it should be cut' });
  add('cutLen', 'Cut...', 'knife', () => act.cutDialog(), { can: need.cuttable, tip: 'Cut at an exact length' });
  add('merge', 'Join pieces', 'merge', () => act.merge(), { can: need.pair, tip: 'Make one piece of two flex pieces or two cut parts' });
  add('run', 'Select run', 'run', () => act.selectRun(), { can: need.track, changes: false, tip: 'Select up to the next turnout or open end' });
  add('connected', 'Select connected', 'net', () => act.selectConnected(), { can: need.track, changes: false, tip: 'Select everything joined to this' });
  add('flexStraight', 'Straight', 'straight', () => act.flexStraight(), { can: need.flexOrEnd, tip: 'Straight flex of a given length' });
  add('flexCurve', 'Curve', 'flexcurve', () => act.flexCurve(), { can: need.flexOrEnd, tip: 'Flex bent to a given radius and angle' });
  add('flexEase', 'Easement', 'easement', () => act.flexEasement(), { can: need.flexOrEnd, tip: 'Curve with gradual transitions' });
  add('divide', 'Divide', 'divide', () => act.divide(), { can: () => { const p = app.pieces[0]; if (app.pieceIds.length !== 1 || D.partOf(app.doc, p).kind !== 'flex' || p.helix) return 'Select one flex piece'; return D.geomOf(app.doc, p).len > D.maxLength(app.doc.settings, D.partOf(app.doc, p)) || 'This flex is not longer than one stock length'; }, tip: 'Split over-long flex into stock lengths' });
  add('parallel', 'Parallel', 'parallel', () => act.parallel(), { can: need.track, tip: 'Add track beside the selected run' });
  add('helix', 'Helix', 'helix', () => act.helix(), { can: () => (app.ofKind('end').length === 1 && !!app.targetEnd()) || (app.pieceIds.length === 1 && ['curve', 'flex'].includes(D.partOf(app.doc, app.pieces[0]).kind) && !D.usableEnds(app.doc, app.pieces[0]).some((e) => D.links(app.doc).has(D.endKey(app.pieceIds[0], e)))) || 'Select an open end, or one curve that is not connected', tip: 'Spiral track gaining height' });
  // Heights
  add('height', 'Set height', 'height', () => act.setHeight(), { can: need.pointOrTrack, tip: 'Fix the height of a joint, an end or whole pieces' });
  add('raise', 'Raise/lower', 'raise', () => act.raise(), { can: need.any, tip: 'Shift fixed heights and objects' });
  add('slope', 'Create slope', 'slope', () => act.slope(), { can: need.point1, tip: 'Even grade from here to the next turnout or fixed height' });
  add('smooth', 'Smooth slope', 'smooth', () => act.smooth(), { can: need.track, tip: 'One even grade over the selected run' });
  add('clearHeight', 'Clear height', 'clear', () => act.clearHeight(), { can: need.pointOrTrack, tip: 'Calculate the height again from its neighbours' });
  add('lockHeight', 'Lock height', 'lock', () => act.toggleHeightLock(), { can: () => { if (need.point1() !== true) return need.point1(); const s = act.points()[0]; return !!heightsOf(app.doc).fixed(s.id, s.end) || 'This height is calculated; set it first'; }, on: () => { const s = act.points()[0]; return !!s && !!heightsOf(app.doc).fixed(s.id, s.end)?.locked; }, tip: 'Keep group commands from changing this height' });
  add('profile', 'Profile', 'profile', () => ui.profile(), { can: need.track, changes: false, tip: 'Height along the selected run' });
  // Joints and ends
  add('connect', 'Connect', 'link', () => act.connectEnds(), { can: need.ends2, tip: 'Bring two nearby ends together' });
  add('reconnect', 'Reconnect', 'link', () => act.reconnect(), { can: need.joint1, tip: 'Close a misfit by moving the shorter side' });
  add('isolate', 'Isolate', 'section', () => act.isolate(), { can: need.joint, tip: 'Mark as an electrically isolated joint', on: () => { const j = app.ofKind('joint'); return j.length > 0 && j.every((s) => D.links(app.doc).get(D.endKey(s.id, s.end))?.joint.isolated); } });
  add('section', 'New section', 'section', () => act.createSection(), { can: need.track, tip: 'Make an electrical section of the selected track' });
  // Objects
  add('edit', 'Edit', 'edit', () => act.editObject(app.objectIds[0]), { can: () => (app.objects.length === 1 && app.objects[0].coll === 'texts') || 'Select one text' });
  add('front', 'To front', 'front', () => act.order(true), { can: need.object });
  add('back', 'To back', 'back', () => act.order(false), { can: need.object });
  add('calibrate', 'Calibrate', 'measure', () => act.calibrate(), { can: need.image, tip: 'Set the true size of a picture from a known distance' });
  add('toLayer', 'Move to layer', 'layers', (e) => ui.layerMenu(e), { can: need.items, tip: 'Move the selection to another layer' });
  // Modules
  add('newModule', 'New module', 'module', () => modules.newModule(), { changes: false, tip: 'Make a module for Free-Trak, T-TRAK, Free-mo or Free-moN' });
  add('newSetup', 'New set-up', 'setup', () => modules.newSetup(), { changes: false, tip: 'Arrange modules for a meeting or an exhibition' });
  add('faces', 'Edit end', 'face', () => modules.editFace(), { can: need.module, tip: 'Width, tracks and position of the module ends' });
  add('moduleInfo', 'Data sheet', 'notes', () => modules.dataSheet(), { can: need.module, changes: false, tip: 'Name, owner and number, accepted deviations and the sheet to print' });
  add('through', 'Through route', 'run', () => modules.markThrough(), { can: () => (need.module() === true ? need.track() : need.module()), tip: 'Check the selected track as the through route', on: () => app.planKind === 'module' && app.pieceIds.length > 0 && app.doc.module.throughRoutes.some((r) => app.pieceIds.every((id) => r.pieces.includes(id))) });
  add('mirrorModule', 'Mirror module', 'flip', () => modules.mirror(), { can: need.module, tip: 'Mirror image of the whole module' });
  add('reverseModule', 'Reverse module', 'swap', () => modules.reverse(), { can: need.module, tip: 'Turn the module end for end; A and B change names' });
  add('divideModule', 'Divide', 'divide', () => modules.divide(), { can: need.module, tip: 'Cut the board into sections that always stay together' });
  add('template', 'Templates', 'print', () => modules.templates(), { can: need.module, changes: false, tip: 'End plates and the module top at full size: print, SVG or DXF' });
  add('openModule', 'Open module', 'edit', () => modules.open(app.pieceIds[0]), { can: need.placed, tip: 'Change this module, then put it back' });
  add('addModuleFile', 'Add from file', 'open', () => modules.addFile(), { can: need.setup, tip: 'Put your own module files in the palette' });
  add('updateModule', 'Update from file', 'redo', () => modules.updateFromFile(), { can: need.setup, tip: 'Replace a module by a newer version of it' });
  add('saveModule', 'Save module', 'save', () => modules.saveModule(), { can: need.placed, changes: false, tip: 'Save the selected module as a file of its own' });
  add('table72', 'Table 30 × 72 in', 'table', () => modules.table(1828.8), { can: need.setup, tip: 'Folding table below the modules' });
  add('table96', 'Table 30 × 96 in', 'table', () => modules.table(2438.4), { can: need.setup, tip: 'Folding table below the modules' });
  add('moduleParts', 'Parts by module', 'list', () => modules.partsByModule(), { can: need.setup, changes: false, tip: 'One list for each module, and the total' });
  add('inventory', 'Inventory', 'table', () => modules.inventory(), { can: need.setup, changes: false, tip: 'Modules in this set-up, with owner, size and rule state' });
  // Settings
  add('settings', 'Plan settings', 'settings', () => ui.settings(), { tip: 'Units, work area, limits and tolerances' });
  add('help', 'Help', 'help', () => ui.help(), { changes: false, tip: 'Keys, guide and about' });
  return C;
}

const showToggle = (key, label, tip) => ({ toggle: key, label, tip });
export const TABS = [
  { id: 'file', label: 'File', groups: [
    ['Plan', ['new', 'open', 'save', 'saveAs']], ['In this browser', ['versions', 'examples']], ['Details', ['notes', 'settings']], ['Print', ['print']], ['Export', ['omrif', 'svg', 'png', 'dxf']],
  ] },
  { id: 'home', label: 'Home', groups: [
    ['Clipboard', ['cut', 'copy', 'paste', 'delete']], ['Add', ['repeat', 'turnLast', 'shiftLast']], ['Build', ['join', 'cutTool', 'measure']], ['View', ['fit', 'fitSel', 'actual', 'selectAll']], ['Check', ['parts', 'warnings', 'sections']], ['Try it', ['view3d', 'train']],
  ] },
  { id: 'show', label: 'Show', groups: [
    ['Track', [{ select: 'trackStyle', label: 'Track drawn as', options: [['detailed', 'Rails and sleepers'], ['rails', 'Two rails'], ['centre', 'Centre line']] }, showToggle('roadbed', 'Roadbed'), showToggle('hidden', 'Hidden track')]],
    ['Labels', [{ select: 'labels', label: 'On the track', options: [['none', 'Own labels only'], ['number', 'Part numbers'], ['name', 'Part names'], ['grade', 'Grades']] }, showToggle('heights', 'Heights'), showToggle('grades', 'Grades')]],
    ['Joints', [showToggle('ends', 'Open ends'), showToggle('joints', 'Joints'), showToggle('misfits', 'Misfit joints')]],
    ['Checks', [showToggle('warnings', 'Warnings'), showToggle('clearance', 'Low clearance'), showToggle('advice', 'Tight-curve advice', 'Also tint curves below the two more generous radius limits')]],
    ['Plan', [{ grid: true, label: 'Grid size' }, showToggle('grid', 'Grid'), showToggle('rulers', 'Rulers'), showToggle('tables', 'Table tops'), showToggle('objects', 'Objects'), showToggle('sections', 'Sections')]],
    ['Terrain', [showToggle('terrain', 'Hills and water'), showToggle('contours', 'Contour lines')]],
  ] },
  { id: 'insert', label: 'Insert', groups: [
    ['Turnouts', ['customTurnout', 'insertTurnout']], ['Table top', ['tableRect', 'tableL', 'tableU', 'tableFree']], ['Draw', ['line', 'surface', 'rect', 'circle']], ['Notes', ['text', 'dimension', 'image']], ['Terrain', ['hillRound', 'hillOval', 'hillDraw', 'ground']], ['Water', ['pond', 'lake', 'river']], ['Scenery', ['building', 'platform', 'road', 'tree']],
  ] },
  { id: 'modules', label: 'Modules', groups: [
    ['Start', ['newModule', 'newSetup']], ['This module', ['faces', 'through', 'mirrorModule', 'reverseModule', 'divideModule', 'moduleInfo', 'template']], ['This set-up', ['openModule', 'saveModule', 'addModuleFile', 'updateModule', 'table72', 'table96', 'moduleParts', 'inventory']],
  ] },
  { id: 'libraries', label: 'Libraries', groups: 'libraries' },
  { id: 'settings', label: 'Settings', groups: [
    ['Units', [{ unit: true, label: 'Lengths in', options: [['mm', 'Millimetres'], ['cm', 'Centimetres'], ['inch', 'Inches, decimal'], ['frac', 'Inches, fractions'], ['ft', 'Feet and inches']] }]],
    ['Joining', [{ settingToggle: 'autoConnect', label: 'Join automatically', tip: 'Dragged track jumps to open ends nearby' }, { settingToggle: 'mixedTrack', label: 'Allow mixed track', tip: 'Let different systems of the same gauge join' }]],
    ['Heights', [{ settingToggle: 'levelTurnouts', label: 'Keep turnouts level', tip: 'Give all ends of a turnout or crossing the same height' }]],
    ['Mouse', [showToggle('wheelZoom', 'Wheel zooms', 'Zoom with the wheel alone, without Ctrl')]],
    ['Plan', ['settings']],
  ] },
];
const HEIGHTS = ['Heights', ['height', 'slope', 'smooth', 'raise', 'clearHeight', 'profile']];
export const CONTEXT_TABS = [
  { id: 'placed', label: 'Module', when: (app) => !!app.doc.setup && app.pieceIds.length > 0, groups: [['Module', ['openModule', 'saveModule', 'label', 'toLayer']], ['Place', ['rotL', 'rotR', 'rotate', 'glue', 'disconnect', 'delete']], ['Select', ['connected']]] },
  { id: 'track', label: 'Track', when: (app) => !app.doc.setup && app.pieceIds.length > 0, groups: [
    ['Place', ['rotL', 'rotR', 'rotate', 'flip', 'glue', 'disconnect']], ['Build as', ['style-normal', 'style-hidden', 'style-bridge', 'style-embankment']], ['Cut and join', ['cutLen', 'merge', 'divide', 'changeTurnout']], ['Select', ['run', 'connected']], ['Mark', ['label', 'section', 'toLayer']],
  ] },
  { id: 'shape', label: 'Shape and height', when: (app) => !app.doc.setup && app.pieceIds.length > 0, groups: [['Shape', ['flexStraight', 'flexCurve', 'flexEase', 'parallel', 'helix']], HEIGHTS] },
  { id: 'joint', label: 'Joint', when: (app) => app.ofKind('joint').length > 0, groups: [['Joint', ['disconnect', 'reconnect', 'isolate']], ['Heights', ['height', 'slope', 'raise', 'clearHeight', 'lockHeight']]] },
  { id: 'end', label: 'End', when: (app) => app.ofKind('end').length > 0, groups: [['Continue with', ['repeat', 'flexStraight', 'flexCurve', 'flexEase', 'helix']], ['Two ends', ['join', 'connect']], ['Heights', ['height', 'slope', 'raise', 'clearHeight', 'lockHeight']], ['Go to', ['nextEnd']]] },
  { id: 'object', label: 'Object', when: (app) => app.objectIds.length > 0, groups: [['Place', ['rotL', 'rotR', 'rotate', 'flip']], ['Order', ['front', 'back', 'toLayer']], ['Change', ['edit', 'calibrate', 'raise', 'delete']]] },
];
