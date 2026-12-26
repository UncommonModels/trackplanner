# Functional specification: web-native model railroad track planner

Status: v1.0, 2026-12-25. Companion files: `track-data.md` (track dimensions), `omrif.md` (interchange export), `omrif-schema.v1.0.json`, `omrif-example.omrif`.

This document was written from public manuals, help pages, standards and manufacturers' catalogues only (section 11). It describes behaviour. Where it says "AnyRail does X", that is a statement about the documented behaviour of that product; where it says "we", it is a requirement. The builder needs nothing else and must not consult the source code, data files, icons or wording of any existing planner.

## 1. Product summary and recommendation

A free track planner that runs entirely in the browser. A user picks a track system, clicks or drags pieces from a palette, and they snap together with exact manufacturer geometry; flex track fills the rest. The plan has heights, layers, table tops and scenery, and produces a parts list, true-size prints, a 3D view and an OMRIF file.

### 1.1 What the three reference programs share

All three have: a scrolling palette of pieces per manufacturer; a scaled 2D canvas with rulers and grid; pieces whose open ends attract each other; flex track checked against a minimum radius; box, additive and "everything connected" selection; heights at the joints with grades derived from them; layers; tunnel and bridge marking; background image; parts list; multi-page printing to 1:1; undo/redo; zoom about the pointer.

### 1.2 Where they differ

| Topic | AnyRail 7 | SCARM | XTrackCAD 5.3 | Our choice |
|---|---|---|---|---|
| Command structure | Ribbon; extra tabs appear for whatever is selected; matching right-click menu | Menus, toolbar, small always-on-top precision window | Many menus and explicit modes (select, modify, join, split...) | AnyRail |
| Adding a piece | Click drops it on the work area; drag places it; Shift+click attaches to last piece | A selected "start point" receives each clicked piece; Space repeats | Choose, place, confirm with Space | AnyRail, plus SCARM's selected-end and repeat ideas |
| Moving track | Dragging a piece moves everything connected to it | Ctrl+drag moves only the selection, which detaches | Move mode/Shift+drag moves the selection | AnyRail |
| Snap | Automatic shift and rotate on release; Ctrl suppresses | Overlapping ends are marked with arrows and join on release | Magnetic anchors; Alt inverts | AnyRail |
| Flex | Drag visible control points; over-long or over-tight turns red | Drawn as a chain of clicked straight/curved segments | Free curves with easement shape and through-points; strong end-to-end join tools | AnyRail handles, plus an XTrackCAD-style "join two ends" command |
| Extending selection | Double-click logical run, triple-click all connected, Shift+click shortest route | Double-click selects the independent section | Shift+click selects connected | AnyRail |
| Heights | Set at point or piece, lock, create slope, smooth slope between two points | Wheel on a height marker of the selected track; colour bands | Fixed heights at chosen points, everything between computed; profile chart | AnyRail commands, XTrackCAD's computed interpolation and profile |
| Electrical sections | First-class: isolators, named coloured sections, list | None found | Blocks | AnyRail |
| Train running | None (exports to other software) | Separate extension, 2D and 3D | Built-in train mode with switchable turnouts | Simple XTrackCAD-style mode |
| Helix, easement, parallel | Dialogs on existing curve/flex | Dedicated tools from an end | Dedicated tools | AnyRail dialogs, SCARM's live warnings |

### 1.3 Recommendation

**AnyRail is the primary model.** Its core idea is that direct manipulation comes first and there are almost no modes: select a thing, and the ribbon and right-click menu show exactly what can be done to it. That is the easiest of the three to learn, and it suits the web. Default to its behaviour whenever this document is silent.

Deliberate deviations, with reasons:

1. **Attach to a chosen open end.** AnyRail's Shift+click attaches to the most recently added piece. We attach to the *selected open end* if there is one, otherwise to the last piece. This lets the user continue from anywhere.
2. **Persistent inspector panel** at the right for numeric properties, as well as contextual ribbon tabs. Wide screens have room for it, and it keeps the ribbon small.
3. **Join two ends** builds the connecting track automatically. AnyRail does this only by dragging a flex handle.
4. **Heights are computed** between fixed points, so users enter few numbers. AnyRail's explicit commands still exist and simply fix points.
5. **Overview map, elevation profile and train mode** are added from the other programs.
6. **Browser constraints**: files are downloaded or opened through the browser; autosave goes to IndexedDB; keys the browser reserves are avoided.
7. **No track-count limit, licensing, accounts or user-object sharing service.**

Our product must not be mistaken for AnyRail. Use an original name, logo, icons, colours, wording and ribbon arrangement; state "not affiliated with" any other product in the About box; mention other names only to describe interoperability.

### 1.4 Delivery constraints

The planner is a static Jekyll site deployed by plain GitHub Pages under the base path `/trackplanner`.

- Ordinary ES modules and CSS, no compile, bundle or transpile step. Any library (for example a WebGL library for the 3D view) is vendored into the repository as an ES module and loaded lazily; no CDN is needed at run time.
- Resolve all assets relatively (`import.meta.url`, relative `import`, Jekyll's `relative_url`). A root-absolute path such as `/js/...` breaks under the base path.
- Jekyll does not publish files or folders whose names begin with `_`, `.` or `#` or end in `~`, so do not name module folders that way. Only the page shell needs front matter; JS, CSS and JSON without front matter are copied untouched. Exclude `docs/` and tests from the build.
- Track libraries are JSON files fetched on demand. Everything works offline after first load (a service worker is a Could; its scope is `/trackplanner/`).
- No server, no telemetry. Rendering: Canvas 2D for the plan, SVG only for export. The geometry core must be free of DOM use so it can be tested under Node with no build.

## 2. Screen layout and look

```
+--------------------------------------------------------------------------+
| Quick bar: new open save undo redo |  plan name *          | 2D | 3D | ?  |
| Tabs: File  Home  Show  Insert  Libraries  Settings | <contextual tabs>   |
| Ribbon: groups of buttons for the active tab                             |
+-----------+--------------------------------------------------+-----------+
| Track     | ruler                                            | Inspector |
| palette   |r                                                 | (selected |
| (docked,  |u         canvas: work area on grey surround      |  object)  |
|  tabbed   |l                                                 +-----------+
|  per      |e                                                 | Layers    |
|  library) |r                                                 +-----------+
|           |                                                  | Overview  |
+-----------+--------------------------------------------------+-----------+
| x,y | piece/hint | length, radius, grade | glue/lock | warnings | zoom -o- |
+--------------------------------------------------------------------------+
```

**Look.** Light grey desktop CAD: panels #F0F0F0-#F6F6F6, 1 px #C8C8C8 borders, 12-13 px system font, compact 24-28 px controls, square or barely rounded corners, one restrained accent colour. White work area on mid-grey surround. Dark theme is a Could.

**Ribbon.** Fixed tabs:

- *File*: new, open, recent, save, export (OMRIF, SVG, PNG, DXF, 3D), print, plan notes.
- *Home*: cut/copy/paste, undo/redo, select all, zoom/fit, layers, parts list, sections list, measure, join ends, 3D, run trains.
- *Show*: track drawing style, and check boxes for endpoints, joints, part numbers, labels, heights, grades, clearance, sections, rulers, grid, warnings, hidden track, table tops, objects.
- *Insert*: table top (rectangle, L, U, free), line, surface, rectangle, circle, text, dimension/ruler, image, structure.
- *Libraries*: grouped by scale, then manufacturer. Choosing one opens it in the palette.
- *Settings*: units, decimals, work area, origin and y direction shown, grid, snap, fit tolerances, minimum radii, maximum grade, minimum clearance.

Contextual tabs (Track, Joint, End, Surface/Line, Text, Section, Selection) appear, tinted, only when such an object is selected. With a mixed selection show one tab per kind plus *Selection* for the operations common to all. Commands that cannot apply are disabled, not hidden, and their tooltip says why. Double-clicking a tab folds the ribbon. Below 1100 px width the ribbon folds to icons with menus.

**Track palette.** One tab per open library. Each entry is a to-scale outline drawn from the same geometry as the canvas, with part number and name; pieces are grouped straight, curve, turnout, crossing, flex, other. A search box filters by number, name, length or radius. Hover shows full details in the status bar. A badge shows how many are used. Panels can be collapsed and resized; floating them is a Could.

**Canvas.** Rulers along the top and left in the display unit, with a marker following the pointer and labels adapting to zoom. The grid has adaptive minor/major lines and is suppressed when lines would be closer than 6 px. Origin is top left, y down by default (the user may display y up; storage never changes).

**Track drawing styles**: centre line; two rails (at true gauge); detailed (rails and sleepers, sleepers indicative only); any of these with roadbed at true width. Below about 1.5 px gauge, always draw a single line. Joints are small rings, open ends a short bar with an arrowhead. Selected track is drawn thicker in the selection colour. Hidden track is dashed; bridges have parallel edge lines; embankments have small ticks.

**Status bar.** Pointer coordinates; the hovered or selected piece (library, number, name, length, radius/angle, end heights, grade); a step hint for the current tool; glue/lock state; number of warnings (click for the list); zoom slider.

**Warnings list.** Clickable rows that centre the problem: too-tight curve, over-long flex, misfit joint, too-steep grade, low clearance, overlapping track at equal height, track off the table top.

**Overview map.** Whole work area with a rectangle for the visible part; drag the rectangle to pan, click to centre.

## 3. Interaction

### 3.1 Conventions

"px" is CSS pixels. A press becomes a drag after 4 px (mouse) or 8 px (touch). Every completed gesture is one undo step. **Esc** cancels the gesture in progress and restores the exact prior state; with nothing in progress it clears the selection. On macOS, Cmd replaces Ctrl.

Hit-test order: handle, joint or open end (radius 8 px), track (within half the gauge or 6 px, whichever is larger), object, surface edge, table top edge. Higher objects win over lower; locked or hidden layers are ignored.

### 3.2 Adding track from the palette

1. **Click** a palette entry: the piece appears at the centre of the visible canvas (nudged if that would exactly cover another piece), unconnected and selected.
2. **Drag** an entry onto the canvas: a ghost follows the pointer, held at its middle, heading right. When one of its ends comes within capture range of a compatible open end, the ghost jumps to the joined position and both ends are marked. Release places it. Releasing outside the canvas cancels.
3. **Shift+click** an entry: attach it to the *target end*: the selected open end if any, otherwise an open end of the last-added piece (the main-route exit first). After placement the new piece's main exit becomes the selected open end, so repeated Shift+clicks build a line.
   - **Space** repeats the last added piece at the current target end.
   - **T** cycles which of the new piece's ends is attached (so a turnout can face either way, and a curve can turn left or right).
   - **M** moves the just-added piece to the next open end of the piece it was attached to.
   - T and M replace the placement in the same undo step while the piece is still the last one added.
   - If there is no usable open end, behave like a plain click.
   - If the new piece's other end falls within fit tolerance of another open end, connect that too (closing a loop).
4. **Double-clicking an open end** selects it and shows a small list of the library's most recently used pieces to attach (Should).
5. **Tab / Shift+Tab** on the canvas moves to the next/previous open end and scrolls it into view (Should).

New objects go on the active layer. New track takes the height of the end it joins.

### 3.3 Snapping and joining

Only open ends are candidates. Two ends are **compatible** if they have the same gauge and the same library family; with "Allow mixed track" on, the same gauge suffices.

**Capture (moving track onto fixed track).** For each open end *m* of the moving group and each compatible open end *f* not in the group:

- distance ≤ capture distance. Default: 1.2 × gauge in plan units, but never less than 10 px or more than 40 px on screen;
- heading error |wrap180(h_f + 180° − h_m)| ≤ 60°. The generous angle is intentional: the piece rotates to fit.

Choose the pair minimising distance/captureDistance + angleError/60°, preferring the end nearest the pointer in a tie. Preview it live. On release, transform the **whole moving group** so that *m* coincides exactly with *f* and faces it (section 4.2), and record the joint. The placement comes from the calculation, never from the pointer, so there is no accumulated error. Hysteresis: once captured, stay captured until the distance exceeds 1.25 × capture.

After placement, test all remaining open ends of the group against all others with the **fit tolerance**: default 1.0 mm and 1.0°, user-adjustable. Those that pass are connected without moving anything. The residual gap and angle are stored implicitly by the geometry; joints with a residual above 0.05 mm or 0.05° get a "misfit" marker (a small diamond), displayed if *Show misfit joints* is on.

**Suppressing.** Holding **Ctrl** while dragging disables capture. "Auto-connect" in Settings turns capture off generally; ends then connect only if they already meet the fit tolerance.

**Connect / Reconnect** (End or Joint tab). *Connect* joins two nearby ends within ten times fit tolerance by moving the side the user chooses, if that side has no other fixed connection. *Reconnect* removes a misfit the same way.

**Adjust joint** (Could): bend a joint by a small angle or slide it a small distance, with sliders, to spread a misfit; the joint keeps its misfit marker.

**Disconnect**: from the right-click menu or by pressing Delete with a *joint* selected. Nothing moves. Disconnecting a piece releases all its joints.

### 3.4 Moving, rotating, flipping

- **Drag a piece**: it and *everything connected to it* move together. If the piece was part of a multi-selection, every selected object moves, with all track connected to it.
- **Alt+drag** a selected piece or group: detach the selection from its neighbours and move only it. (Deviation: AnyRail requires disconnecting first.)
- **Glue**: glued pieces cannot be moved, rotated, flipped or deleted. If anything in a connected group is glued, dragging the group does nothing and the status bar says why. Exception: dragging a loose group *onto* a glued one is fine.
- **Arrow keys** nudge the selection by 1 mm (or 1/16 in), Shift+arrow by 10 mm (or 1/2 in). If nothing is selected they pan.
- **Rotate**: a selection shows a handle above its bounding box. Dragging it rotates about the box centre; the angle is shown; Shift steps by 15°. **R** rotates 90° counterclockwise, **Shift+R** clockwise. *Rotate...* accepts any angle, with live preview and reset. If exactly one open end or joint is selected as well, rotate about it. Capture works during handle rotation too. If something is glued the handle is shown disabled.
- **Flip**: mirrors the selection and all track connected to it about the vertical axis through its centre. Each handed piece is replaced by its mirror part (left turnout becomes right). Curves simply bend the other way. If any piece has no mirror part in its library, change nothing and list the offending pieces.
- **Inspector**: x, y, direction of the selected end or object, editable to full precision; editing moves the connected group.

### 3.5 Selecting

| Gesture | Result |
|---|---|
| Click | Select only this object, joint or end |
| Ctrl+click | Add or remove |
| Drag on empty canvas | Box select; objects wholly inside. With Ctrl, add to selection |
| Double-click track | Extend to the logical run: continue both ways until an open end, turnout or crossing |
| Triple-click track | Everything connected |
| Shift+click track | Shortest route (by length) from the selected track to the clicked piece |
| Double-click text or surface | Edit it |
| Ctrl+A / Esc | All on visible, unlocked layers / none |
| Right-click | Select if not already selected, then show the context menu |

A selection shows its count and total track length in the status bar.

### 3.6 Splitting and deleting

- **Cut here** (context menu, at the pointer) and **Cut...** (enter a length) divide a plain straight, plain curve or flex. The two parts stay connected and keep the original part number with a "cut" flag. They must each be ≥ 5 mm. Other pieces cannot be cut.
- **Join pieces** merges two adjacent flex pieces, or two cut parts of the same original, if the result is within the part's length (Should).
- **Delete** removes the selection; neighbours keep their positions and their ends become open. With a joint selected it disconnects instead. If the deleted run had exactly one neighbouring joint, that neighbour's end becomes the selected open end.

### 3.7 Clipboard and history

Copy, cut and paste keep internal joints, heights and layers. Paste places the copy offset by 20 px (or at the pointer when invoked from the context menu), selected, on the active layer, unconnected to the original. Clipboard data uses our JSON on the system clipboard so plans in two browser tabs can exchange pieces. Paste repeatedly to cascade.

Undo/redo: unlimited within memory, at least 200 steps; button tooltips name the action. View changes (zoom, visible layers) are not undoable; document changes always are.

### 3.8 Zoom, pan and keys

| Input | Action |
|---|---|
| Wheel | Scroll vertically; Shift: horizontally |
| Ctrl+wheel, trackpad pinch | Zoom about the pointer, factor 1.15 per notch |
| Right-drag or middle-drag, Space+left-drag | Pan (a right press without movement opens the menu) |
| Ctrl + / Ctrl − / Ctrl 0 | Zoom in / out / 1:1 nominal. The page must prevent browser zoom while the canvas has focus |
| F | Fit plan; Shift+F fit selection |
| Ctrl+Z, Ctrl+Y or Ctrl+Shift+Z | Undo, redo |
| Ctrl+X C V A S O | Usual meanings |
| R, Shift+R, T, M, Space, Tab, Delete, Esc | As above. Space alone repeats; Space held with a drag pans |
| H, G, L | Toggle heights, grid, cycle labels (name, number, grade, none) |

A setting makes the wheel zoom without Ctrl. Zoom range 1:100 to 5:1. The keyboard map is shown under "?". Single-letter keys are ignored while a text field has focus.

**Measure.** Drag between two points; shows distance, dx, dy and angle in the status bar and beside the line; snaps to ends and corners. Esc leaves. For distance *along* track, select it (3.5). Permanent dimensions are separate objects (section 6).

### 3.9 Touch

One finger on a piece drags it; one finger on empty canvas pans; two fingers pan and zoom. Long press (500 ms) opens the context menu. A "box select" toggle and an "add to selection" toggle replace modifiers. Handles have a 22 px radius for touch. A tapped palette entry attaches to the selected open end if there is one. Everything reachable by keyboard modifier is also reachable by a button.

### 3.10 Flex track

A flex piece has, at each end, an end handle (position) and a direction handle on the line ahead of it.

- Drag an **end handle** to move that end; the other stays put. Drag a **direction handle** to change the end's heading and the strength of the curve. **Shift** keeps the heading fixed; **Ctrl** disables snapping.
- An end that is *connected* keeps the position and heading of its neighbour; only its strength can change.
- Dropping an end handle on an open end connects it: position and heading are taken from that end and the curve is smoothed automatically (section 4.6).
- Dragging track connected to a flex end moves rigidly, as with any other piece. The flex does not stretch. (Could: hold Alt to stretch instead.)
- While dragging show length, remaining length and smallest radius.
- **Straight flex...**, **Curve flex...** (radius, angle, side), **Easement flex...** (radius, angle or length, side, direction) replace the shape, keeping the first end.
- **Add parallel...** see 4.7. **Glue** freezes the shape.
- *Over-long* (length > part maximum) and *too tight* (minimum radius below limit) are painted as warnings but not forbidden. A command "Divide into stock lengths" splits an over-long flex.

### 3.11 Join two ends

Select two open ends (click, Ctrl+click) and choose *Join ends*, or start the command and click them. A preview shows the best solution and a small panel offers: shape (arc and straights / S-curve / smooth flex), radius (default: largest that fits), and which flex part to use. It lists length, smallest radius and pieces needed. Enter accepts, Esc cancels. If the smallest radius is below the limit the preview is drawn as a warning but may still be accepted. If the ends are already within fit tolerance it just connects them.

## 4. Geometry

### 4.1 Coordinates

Plan coordinates are **millimetres**, x right, y **down**, z up. **Headings are degrees, 0 = up the screen (−y), increasing counterclockwise**: 90 = left, 180 = down, 270 = right. This is the OMRIF convention, so export needs no axis or angle conversion. Store IEEE doubles and never round in the model.

For heading h define forward and left unit vectors:

    u(h) = (−sin h, −cos h)        n(h) = (−cos h, sin h)

A piece's geometry is defined in a local frame (f forward, l left) at its first end A, travelling along f. With the piece placed at point p, heading h:

    world(f, l) = p + f·u(h) + l·n(h),   heading = h + turn (left positive)

Each **end** has a position and an **outward** heading, pointing away from the piece. For end A that is h + 180; for any exit it is the travel heading there. Two ends are joined when positions coincide and outward headings differ by 180°.

wrap180(a) = ((a + 180) mod 360 + 360) mod 360 − 180.

### 4.2 The join transform

To bring moving end (p_m, h_m) onto fixed end (p_f, h_f): rotate the group by Δ = wrap180(h_f + 180 − h_m) about p_m, then translate by p_f − p_m. Apply it to each piece's placement (p, h), not to stored polylines. Then set the joined end's coordinates by calculation from the fixed side.

Rotation by +Δ counterclockwise on screen (y down):

    x' = x cosΔ + y sinΔ,   y' = −x sinΔ + y cosΔ

### 4.3 Standard pieces (local frame)

Entry A is at (0, 0), outward turn 180. Angles are positive; σ = +1 for left, −1 for right.

| Piece | Exits (f, l, turn) |
|---|---|
| Straight L | (L, 0, 0) |
| Curve R, θ | (R sin θ, σR(1 − cos θ), σθ); length Rθ (radians) |
| Turnout L, R, θ, lead a, tail t | through (L, 0, 0); branch (a + R sin θ + t cos θ, σ[R(1 − cos θ) + t sin θ], σθ) |
| Wye | two branches, σ = ±1 |
| Three-way | through, plus left and right branches, each with its own lead a |
| Curved turnout | inner: curve R₁, θ; outer: straight s, then curve R₂, θ: (s + R₂ sin θ, σR₂(1 − cos θ), σθ). Commonly R₁ = R₂ |
| Crossing L₁, L₂, θ | route 1: (0,0) to (L₁,0). Route 2 passes through (L₁/2, 0) at angle θ; ends at (L₁/2, 0) ± (L₂/2)(cos θ, sin θ) |
| Double slip | as crossing, plus two arcs joining each pair of legs that meets at the obtuse side; for tangent length T ≤ L/2, slip radius = T / tan(θ/2) |
| Single slip | as double slip with one arc |
| Double crossover, spacing d | two parallel straights and two crossing diagonals, each an S-curve |
| Turntable | circle with ends at multiples of the pitch angle; the bridge is a straight across |
| Buffer stop | straight with one end |

Useful identities (they validate library data; see `track-data.md`):

- A turnout followed by a counter-curve of the same R and θ gives parallel tracks at spacing **2R(1 − cos θ)**, after a distance 2R sin θ. An intermediate straight of length s adds s sin θ to the spacing and s cos θ to the distance.
- Tangent length of a curve: **T = R tan(θ/2)**. Many systems make turnouts exactly 2T long.
- Frog number N relates to angle: θ = 2 arctan(1/(2N)); approximately θ° ≈ 57.3/N.
- A curve of spacing d outside a curve of radius R has radius R + d and the same angle.

A library piece is therefore just data: ends, plus **routes**, each an ordered list of line and arc segments between two ends. All drawing, hit-testing, length, train running and export use those routes; kinds matter only for naming and export type.

### 4.4 Flex shape

Represent flex as a cubic Bézier P0..P3, with P1 = P0 + k₁u(h₁) and P2 = P3 + k₂u(h₂), where h₁, h₂ point *into* the curve. This matches both the handles of 3.10 and OMRIF. Exact straights are k₁ = k₂ = chord/3. Exact circular arcs and easements cannot be Béziers, so a flex may alternatively hold an ordered list of line/arc/clothoid segments (from *Curve flex*, *Easement flex*, *Join ends* or *Parallel*). Dragging a handle converts it back to a Bézier.

- Length: adaptive Gauss-Legendre or Simpson integration of |B′(t)| to 0.01 mm.
- Curvature: κ(t) = (B′ × B″)/|B′|³. Sample at least 64 points, refine about the maximum. Minimum radius = 1/max|κ|.
- For drawing, flatten to 0.1 px error.

**Limits.** Three user-set radii as in AnyRail, drawn in three severities. Defaults from NEM 111's permitted minima for coach groups A, B and C: 21.5, 25 and 30 × gauge. For H0 that is 355, 413 and 495 mm; for N, 194, 225 and 270 mm. If the flex part itself states a minimum radius, going below that is always the severest level. The same check applies to sectional curves.

### 4.5 Joining with straights and arcs

Let end 1 be p₁ with outward unit vector t₁, and end 2 be p₂ with outward unit vector v₂; travel direction on arrival is t₂ = −v₂.

1. **Collinear.** If p₂ lies ahead of p₁ along t₁ and t₂ = t₁ (within fit tolerance): a straight.
2. **Single curve.** Solve p₁ + a·t₁ = p₂ + b·v₂. If a > 0 and b > 0, with turn φ = angle from t₁ to t₂: the largest radius is R = min(a, b)/tan(|φ|/2). For any chosen R up to that, use straight a − R tan(|φ|/2), arc (R, φ), straight b − R tan(|φ|/2).
3. **S-curve or general case: biarc.** Let v = p₂ − p₁, t = t₁ + t₂, c = t₁·t₂. Take equal handles d:

       d = [ −v·t + √((v·t)² + 2(1 − c)(v·v)) ] / (2(1 − c))      if c ≠ 1
       d = (v·v) / (4 v·t₂)                                      if c = 1

   The arcs meet at m = (p₁ + d t₁ + p₂ − d t₂)/2. Arc 1 turns by φ₁ = 2∠(t₁, m − p₁) and has R₁ = d/|tan(φ₁/2)|; arc 2 turns by φ₂ = 2∠(p₂ − m, t₂), with R₂ = d/|tan(φ₂/2)|. For parallel ends (c = 1) offset by y over distance x, both radii are (x² + y²)/(4y). Example: x = 400, y = 100 gives R = 425 mm.
4. Choose the solution with the largest minimum radius, then the shortest. Reject d ≤ 0 and arcs over 270°.

Output is flex holding these segments, or sectional pieces if they happen to match (Could: "suggest sectional pieces": a bounded search over the library's straights and curves).

### 4.6 Joining with a smooth curve

For a Bézier, search k₁, k₂ in [0.15, 1.5] × chord to maximise the minimum radius, starting from k = (4/3)tan(φ/4)·R for near-circular cases, or chord/3 otherwise (coarse 12 × 12 grid, then local refinement). If the curve must be longer than the part, divide it at equal arc length and report the number of pieces.

### 4.7 Parallel track

*Add parallel* takes a distance d and a side. Straight: shift by d. Arc: same angle, radius R ± d; refuse if ≤ 0 and warn if below limit. Bézier or clothoid: sample the offset curve p(s) + d·n(s) and refit with one or more Béziers to 0.05 mm. It applies to a run of plain track, producing connected flex pieces; turnouts in the run are refused with a message. Default d comes from the library's standard spacing. NEM 112 recommends for straight standard-gauge track on the open line at least 25 mm (N) and 46 mm (H0), 28 and 52 mm in stations, and more on curves.

### 4.8 Easements

A transition whose curvature grows linearly from 0 to 1/R over length L (clothoid). With s measured from the straight:

    turn(s) = s²/(2RL);  total turn = L/(2R)
    f ≈ L(1 − τ²/10 + τ⁴/216),  l ≈ L(τ/3 − τ³/42 + τ⁵/1320),  τ = L/(2R)
    small-angle: l(s) = s³/(6RL);  shift between straight and circle: L²/(24R)

Use numerical integration when τ > 0.5. NEM 113 recommends shift values of 3, 4, 6, 9, 13, 18, 25 and 36 mm for gauges 6.5, 9, 12, 16.5, 22.5, 32, 45 and 64 mm, giving L = √(24·shift·R), and says L should be at least the longest vehicle and preferably below 0.8R. Example: H0, R = 600, shift 9 gives L = 360 mm. *Easement flex* offers this value as its default. An eased curve is easement + arc + easement, with the arc turning φ − L/R in total.

### 4.9 Helix

From a selected unconnected curve or an open end: radius, direction, turns (whole plus quarter), total rise or rise per turn, supports. Show live, and colour if out of limits:

    length = 2πR·turns;   grade % = 100·rise/length;   clear height = rise per turn − deck thickness

Example: R = 600, 80 mm per turn gives 2.12 % and 3.77 m of track per turn. A helix is one object drawn as a circle with a label and two ends; its parts list gives the number of curves or flex pieces.

## 5. Heights and grades

**Model.** A joint, or an open end, has one height (rail top, mm above datum 0). It is either **fixed** (entered; shown with a lock) or **computed**.

**Computation.** Treat the track as a graph whose nodes are joints and open ends and whose edges are routes with length s. In each connected component with at least one fixed node, computed heights minimise Σ(Δz²/s), that is, each free node satisfies Σ(z_j − z_i)/s_ij = 0. On a simple line between two fixed points this gives one constant grade; at a turnout it gives the distance-weighted average; a branch without a fixed point is level. With no fixed node, all heights are 0. Solve by a sparse direct or conjugate-gradient method. Option *Level turnouts and crossings* (default off) merges all ends of such a piece into one node.

**Grade** of a route = 100·(z₂ − z₁)/s, using plan length. It is constant within a piece. Display with an uphill arrow, coloured: normal; caution above 2.5 %; violation above the maximum (default 4 %). Both adjustable; percent or per mille.

**Commands.**

- *Set height...* on a joint or end fixes it. On a selection of track, fixes all its ends at that height.
- *Raise/lower by...* shifts all selected fixed heights and objects.
- *Create slope...* from a joint, in a chosen direction: enter end height or grade; it applies along the route until the next open end, turnout or fixed point and fixes the far end.
- *Smooth slope* on a selected run A to B: clears fixed heights strictly between so one uniform grade results. Refused if the selection is not a single path.
- *Clear height* returns a point to computed.
- With heights shown, the wheel over a selected height label changes it by 1 mm (Shift 10 mm).
- *Lock* prevents a fixed height being changed by group commands.

**Clearance.** Wherever routes of two pieces cross in plan without being connected, compute both heights at the crossing point by interpolation. |Δz| is the rail-top to rail-top separation. If it is below 1 mm, report "tracks collide"; if below the minimum, report "low clearance". Minimum = clear height + deck thickness (default 10 mm). NEM 102 clear heights above rail for straight standard-gauge track: without overhead line N 33, H0 59, 0 109 mm; with overhead line N 37, H0 65, 0 120 mm. Also (Should) warn where parallel tracks at similar height are closer than NEM 112 spacing.

**Profile** (Should). For a selected run: chart of height against distance with joints, fixed points and grades; dragging a fixed point changes it on release.

## 6. Layers, table tops, scenery

**Layers.** Unlimited; panel with visibility, lock, colour, name, object count, drag to reorder. Exactly one active layer (highlighted), which receives new objects and cannot be hidden or locked. Clicking a name activates; double-click renames; names are unique. Deleting a layer deletes its contents after confirmation and is undoable. *Move to layer* works on selections. A joint may link pieces on different layers. Drawing order is by height, then by explicit forward/back order.

**Work area and table tops.** The work area is the drawing extent (default 2400 × 1200 mm), not the table. Table tops are polygons with a height, several allowed, created from templates (rectangle, L, U) with typed dimensions, or free-form. Dragging a table top's edge moves it with everything on it; with Ctrl, only the table top. Area and overall size are displayed. An object belongs to the topmost table top containing its centre. A room outline is a line or surface flagged "room" (walls with height in 3D).

**Lines and surfaces.** Click for each corner, double-click or Enter to finish; Backspace removes the last. Ctrl snaps to existing corners; Shift constrains to 45°. Afterwards: drag corners, add a corner (context menu or P over the edge), delete a corner, make a corner round (true arc with radius) or curved. Properties: outline and fill colour, width, opacity, dash, bottom height, extrusion height, background flag. Extruded surfaces are simple structures and platforms. Groups combine non-track objects.

**Structures.** A small original set: rectangular building with optional gable or hipped roof, platform (straight, or following a selected track at an offset), road, tree, signal symbol. No third-party model footprints.

**Text** (font size in plan mm, colour, angle; multi-line). **Dimensions**: line between two points with arrows and the measured length, following the points if attached to ends. **Labels** for any piece (such as turnout names).

**Track build style**: normal, hidden (tunnel), bridge, embankment. Per piece; use *Cut here* to place a portal exactly.

**Background image.** PNG, JPEG or WebP; position, rotation, opacity, lock. Calibrate by clicking two points and typing the real distance. Embedded as a data URL, downscaled to at most 4096 px, with a file-size warning above 10 MB.

**Sections.** Mark joints as isolated. *Create section* on a selected run, or on the area bounded by isolators and open ends around a piece. A section has a name, purpose, colour and computed length, and there is a list of all sections with lengths. A piece's *route* belongs to at most one section; assign whole pieces in the UI except for crossings, where each route may differ.

## 7. Lists, output and files

### 7.1 Parts list

Table by library: part number, name, count, length each, total length. Options: whole plan, visible layers or selection; group by layer. Flex counts stock pieces: for each flex part, ceil(total/stock length) and, separately, the number of placed pieces; show the larger as "buy". A cut sectional piece counts as a whole piece. Total track length and turnout count at the foot. Copy as tab-separated text; download CSV; print. Clicking a row highlights those pieces. Prices are a Could.

### 7.2 Printing

Dialog with live page preview over the plan: scale (1:1, 1:2, 1:5, 1:10, 1:20, custom, fit to one page), paper (A4, A3, Letter, Legal, custom), orientation, margins, overlap (default 10 mm), selection only, skip empty pages, click pages to include or exclude. Each page may show corner alignment crosses, page code (row letter and column number) with neighbour codes on the edges, scale, plan name and date, grid. Every 1:1 page carries a **100 mm calibration bar** and the instruction to print at 100 %.

Implementation: one inline SVG per page sized in mm, with `@page { size: ...; margin: 0 }` and forced page breaks, through the browser's print dialog. Number of columns = ceil((W − o)/(w − o)) for printable width w and overlap o; the same for rows. At 1:1 draw rails, centre line, joints and roadbed edges as vectors.

### 7.3 Export

- **OMRIF** (Must): see `omrif.md`.
- **SVG**: `width`/`height` in mm at the chosen scale, `viewBox` in plan mm, one `<g>` per layer.
- **PNG**: current view or whole plan at chosen pixels per mm, optional transparent background.
- **DXF**: ASCII R12 using LINE, ARC, POLYLINE and TEXT; units mm; y negated (DXF is y up); one DXF layer per plan layer plus suffixes for centre lines and rails. Remember DXF arcs run counterclockwise with angles from +x.
- **CSV** parts list. **glTF** of the 3D view (Could).

### 7.4 Our file format

UTF-8 JSON, extension `.trackplan.json`, versioned, documented, original. It stores intent (parts and placement), not derived drawings.

```json
{
  "format": "web-trackplan",
  "formatVersion": 1,
  "meta": { "title": "", "notes": "", "created": "2026-12-25T00:00:00Z", "app": "" },
  "settings": { "displayUnit": "mm", "workArea": [2400, 1200], "scale": "H0",
    "minRadii": [355, 413, 495], "maxGrade": 4, "minClearance": 69,
    "fitTolerance": { "distance": 1, "angle": 1 } },
  "layers": [ { "id": "L1", "name": "Track", "visible": true, "locked": false, "color": "#335577" } ],
  "activeLayer": "L1",
  "partDefs": { "piko-a/55220": { "...": "snapshot of the library entry used" } },
  "pieces": [
    { "id": "8f0c...uuid", "part": "piko-a/55220", "layer": "L1", "at": [330.93, 300], "heading": 270,
      "style": "normal", "glued": false, "label": "W1", "sections": { "main": "S1" } },
    { "id": "...", "part": "piko-a/55209", "layer": "L1",
      "shape": { "type": "bezier", "points": [[0,0],[1,0],[2,0],[3,0]] } }
  ],
  "joints": [ { "a": ["pieceId", "B"], "b": ["pieceId", "A"], "isolated": false } ],
  "heights": [ { "end": ["pieceId", "A"], "z": 0, "locked": false } ],
  "sections": [ { "id": "S1", "name": "Main", "purpose": "", "color": "#cc8800" } ],
  "tableTops": [], "shapes": [], "texts": [], "dimensions": [], "images": []
}
```

Rules: piece ids are UUIDs created once and never changed (OMRIF needs a stable GUID). Heights are stored only where fixed. A part snapshot lets a plan open even if a library changes. Unknown keys are preserved on round trip. Newer `formatVersion` opens read-only with a message. Loading validates everything and reports errors without losing the current plan; treat files as untrusted and insert text only as text, never as HTML.

**Library entry**: `{ id, number, name, kind, gauge, ends: {A: [f,l,turn], ...}, routes: [{id, from, to, leg, segments: [...]}], mirror, stockLength?, minRadius?, roadbedWidth?, source, status }`. `leg` is one of through, left, right, farLeft, farRight, which maps directly to OMRIF. `status` is `published` or `derived`, and the UI shows it.

**Saving.** Save downloads the file (or writes in place through the File System Access API where available). Autosave to IndexedDB 2 s after each change; keep the last 10 versions per plan; on start offer to resume. Warn before leaving with unsaved changes.

## 8. 3D preview and running trains

**How the others do it.** AnyRail has a 3D view with an orbit camera and a first-person camera, adjustable lights, snapshot, ground, tunnels, and bridges on pillars. SCARM builds terrain and supports from track heights and runs trains through an extension. XTrackCAD runs trains in 2D: place cars on track, set speed and direction, click turnouts to change route, trains couple on contact and stop at track ends.

**Our 3D view.** Same plan, loaded lazily in a WebGL view: table tops as slabs at their heights, track as roadbed, sleepers and two rails swept along routes with interpolated height, bridges as a deck with piers every 150-250 mm, embankments as sloped sides, hidden track optionally shown translucent, extruded shapes and simple buildings. Controls: left-drag orbit, right-drag pan, wheel zoom, reset, top view, snapshot to PNG. Walk camera with arrow keys is a Should; generated terrain is a Could. Leaving 3D keeps the 2D view as it was. Without WebGL show a message; the rest of the application still works.

**Train mode.** A toggle that disables editing.

1. Click track to place a train; choose a generic, original consist (one locomotive and 0-10 cars; lengths typical of the scale).
2. Speed slider in scale km/h, direction, stop. Model speed in mm/s = v/3.6 × 1000/ratio (100 km/h is 319 mm/s in H0, 174 mm/s in N).
3. The train follows routes by arc length: advance the leading bogie, place each other bogie at a fixed distance back along the *path actually travelled* (keep a history), and draw each body on the chord between its bogies.
4. Clicking a turnout cycles its position, drawn as a highlighted route. A trailing approach against the setting switches the turnout automatically (option: stop instead).
5. At an open end stop, or reverse if *auto-reverse* is on. At a crossing continue straight.
6. Several trains are a Should; stop them on overlap rather than simulating crashes. Coupling is a Could. *Follow train* camera in 2D and 3D is a Should.

Its planning value: checking that routes really connect, finding reverse loops, siding length (show train length) and running time around a loop.

## 9. Scales and units

Ratios and gauges from NEM 010 and NMRA S-1.2 (2004 table; since moved to S-3.2/S-4.2).

| Name | NEM ratio | NEM gauge mm | NMRA ratio | NMRA gauge mm |
|---|---|---|---|---|
| Z | 1:220 | 6.5 | 1:220 | 6.52 |
| N | 1:160 | 9 | 1:160 | 8.97 |
| TT | 1:120 | 12 | 1:120 | 12.0 |
| H0 / HO | 1:87 | 16.5 | 1:87.1 | 16.5 |
| 00 / OO | not listed | - | 1:76.2 | 19.1 (commercial OO track is 16.5) |
| S | 1:64 | 22.5 | 1:64 | 22.4 |
| 0 / O | 1:45 (1:43.5 in some countries) | 32 | 1:48 | 31.8 |
| 1 / #1 | 1:32 | 45 | 1:32 | 44.85 |
| II | 1:22.5 | 64 | not listed | - |
| H0m / H0e / H0i(f) | 1:87 | 12 / 9 / 6.5 | - | - |
| HOn2 | - | - | 1:87.1 | 7.0 |
| Nn3 | 1:160 (Nm) | 6.5 | 1:160 | 6.50 |

British N models are commonly 1:148 on 9 mm track (general knowledge, not from the two standards). Scale affects vehicle length, speed, clearances and defaults; **gauge** decides whether track can connect. A plan has a main scale but may hold several gauges.

**Units.** Store mm. Display mm, cm, inches decimal, inches fractional (to 1/32) or feet and inches. Inputs accept any of `12.5`, `12,5`, `4 7/8`, `4 7/8"`, `2' 3"`, `30 cm`, with a bare number in the display unit. Invalid input turns the field red, incomplete input amber, and nothing changes until it is valid. Exactly 25.4 mm per inch. Display rounding never alters stored values.

## 10. Priorities and acceptance

### Must

| # | Requirement | Acceptance |
|---|---|---|
| M1 | Runs as a static Jekyll site at `/trackplanner/` | `jekyll build` with the GitHub Pages gem set, served at that base path: no 404s, no console errors in current Chrome, Firefox and Safari; no compile step |
| M2 | Libraries of `track-data.md` with status `published` or `derived` | Every end position equals the 4.3 formula within 0.001 mm; the check rows of `track-data.md` pass at their stated tolerance |
| M3 | Exact chaining | 8 × R 45° curves, 12 × R 30° and 16 × R 22.5° each return to the start within 0.01 mm and 0.001°, and the last joint connects automatically |
| M4 | Add by click, drag and Shift+click; Space, T, M | Shift+clicking one 45° curve eight times makes a closed circle with 8 joints and no open end |
| M5 | Snap | A straight dropped with its end 10 mm and 20° from an open H0 end joins with residual < 1e-6 mm; with Ctrl held it stays where dropped; an end 45 px away never captures |
| M6 | Incompatible track | N and H0 ends never join; two libraries of equal gauge join only with mixed track allowed |
| M7 | Group drag and rotate | Dragging a member of a 50-piece connected group moves all 50; relative end positions change by < 1e-6 mm; R four times restores the start within 1e-6 mm |
| M8 | Flip | Flipping a left turnout yields the right-hand part number; flipping twice restores; an unmirrorable part changes nothing and is listed |
| M9 | Selection | All rows of 3.5 behave as listed on a plan with a loop and two turnouts |
| M10 | Flex | A flex end dropped on an open end joins with position error < 1e-6 mm and heading error < 1e-6°; reported length within 0.05 mm and minimum radius within 0.5 % of a 10,000-point reference; warnings toggle exactly at the limits |
| M11 | Join two ends | Ends at right angles with a = 400, b = 300 give arc R = 300 ± 0.01 plus a 100 mm straight. Parallel ends offset 400/100 give two arcs of R = 425 ± 0.01 |
| M12 | Cut | Cutting a 230 mm straight at 100 gives 100 and 130 ± 0.001, connected; parts list still counts 1 piece |
| M13 | Undo/redo | 200 random edits undone give a document deep-equal to the original; redone, equal to the final |
| M14 | Heights | Fixed 0 and 60 mm at the ends of a 2400 mm run give 2.50 % ± 0.005 on every piece and correct joint heights ± 0.01 mm |
| M15 | Clearance | Tracks crossing at heights 0 and 50 in H0 give one low-clearance warning; at 80, none |
| M16 | Layers | Active layer cannot be hidden; objects on locked layers cannot be selected or changed |
| M17 | Table tops, surfaces, text | Created, edited, saved; rectangle 2000 × 1000 reports 2.00 m² |
| M18 | Parts list | Counts equal the document for a 100-piece test plan; CSV opens in a spreadsheet |
| M19 | Print 1:1 tiled | On A4 a printed 1000 mm straight spans pages whose joined length, read from SVG coordinates, is 1000 ± 0.01 mm; page count follows 7.2; the calibration bar is 100 mm |
| M20 | SVG and PNG export | SVG is well-formed; a 239.07 mm straight measures 239.07 ± 0.01 user units |
| M21 | **OMRIF export** | All checks in `omrif.md` section 7: 0 schema errors; endpoint error ≤ 0.001 mm and ≤ 0.001°; route length error ≤ 0.01 mm; connections equal joints; GUIDs unchanged between two exports |
| M22 | Save/open/autosave | Save then open is deep-equal; a killed tab recovers to within the last 2 s of idle work |
| M23 | Performance | 1000 pieces: pan and zoom ≥ 50 fps, drag of a 200-piece group ≥ 30 fps, load < 1 s on a mid-range laptop |
| M24 | Units and input | `4 7/8"` parses to 123.825 mm; switching units never alters the saved file's geometry |
| M25 | Access | All commands have a visible label or tooltip and accessible name; dialogs work by keyboard; text contrast ≥ 4.5:1 |

### Should

3D view; train mode with one train; sections and isolators with list; background image with calibration; easement, parallel and helix tools; *Smooth slope* and profile; bridges, tunnels, embankments in 2D; DXF; overview map; touch; dimensions; merge pieces; warnings for parallel spacing; walk camera. (Sections come first of these because OMRIF uses them.)

### Could

OMRIF import; terrain; coupling and several trains; glTF export; prices; suggesting sectional pieces to fill a gap; joint adjustment; dark theme; offline service worker; user-defined parts; reverse-loop detection; translations.

### Out of scope

Reading or writing other planners' native files; manufacturers' artwork; electrical simulation; digital control.

### Suggested build order

Geometry core with tests; library loader; canvas, view and selection; add/snap/drag; save and undo; flex and join; heights; **OMRIF export**; layers and shapes; lists and print; then the Shoulds.

## 11. Provenance

All pages retrieved 2026-12-25. Facts and behaviour were noted and rewritten; no passages, images or icons were copied.

| Source | Used for |
|---|---|
| https://www.anyrail.com/downloads/Published/PDF/AR7DocsEN.pdf (official AnyRail 7 manual) | Primary model: sections 1-3, 5-8, defaults structure, mouse and key behaviour |
| https://www.anyrail.com/ , /documentation , /tutorials , /faq , /about , /omrif , /AR7Docs/en/ , /AR7Docs/en/gettingstarted | Orientation, positioning, manual location, OMRIF link |
| http://www.scarm.info/index.php?page=help and its topics (numbers 2-57) | SCARM behaviour: start point, flex, heights and colour bands, toolbox, helix, parallel, layers, keys, parts list |
| http://www.scarm.info/ , ?page=getting-started , ?page=extensions&ext=model_trains_simulator_se | Feature list; first-oval workflow; train simulation |
| https://www.oldergeeks.com/downloads/files/XTrackCAD_Users_Manual_V5.3.0GA.pdf (official user manual, mirrored) | XTrackCAD behaviour: joining, snapping, heights, profile, print, layers, train mode, zoom |
| https://www.rmweb.co.uk/forums/topic/168572-curved-track-on-a-double-track-railway/ (search extract) | User confirmation of parallel flex, freezing and radius colouring |
| https://www.omrif.com/ : home, /license/, /spec/ and its seven pages, /example/, /examplefile/, OMRIFSchema.v1.0.json | `omrif.md`; coordinate convention |
| https://www.morop.org/downloads/nem/de/ : nem010_d, nem102_d, nem103_d, nem111_d, nem112_d, nem113_d, nem114_d (.pdf) | Scales, clearances, minimum radii, spacing, easements (103 and 114 read, not relied on) |
| https://www.spyr.ch/ps/mrr/whyh0n30/S-1_2.pdf (copy of NMRA S-1.2, 2004) and https://www.nmra.org/sites/default/files/standards/sandrp/General/S/s-1.2_standard_scales.pdf | NMRA scale table; note that it has moved |
| Track manufacturers | Listed per piece in `track-data.md` |

Not from a source: the numeric UI defaults (capture distance, fit tolerance, pixel sizes, performance targets), the file format, the height-solving method, and the standard circle, Bézier, biarc and clothoid mathematics, which were derived here and checked numerically.

**Cleanroom log.** No source code, parameter or library file of any planner was opened, and none of the excluded local directories was read deliberately. Points to record:

1. The XTrackCAD manual mentions the program's parameter files and its easement curves by name. None was followed up or used; section 4.8 follows NEM 113 and textbook clothoids.
2. The SCARM site links to its track libraries. No library page or file was opened.
3. omrif.com also hosts two MIT-licensed converter scripts. The tool page `/omrif2svg/` was requested once to check that it existed and its content was discarded unseen. The converters were not read.
4. A few oversized command results (text of public documents) were spooled automatically by the research tool to files under the excluded `.claude` directory. Those files were not opened; the documents were fetched again instead.
5. Sample data in OMRIF's published example was analysed to settle conventions the text leaves open. It is part of the published specification and contains no planner code.
