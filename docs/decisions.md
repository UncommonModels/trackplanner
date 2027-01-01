# Decisions

Where the specification left a choice, contradicted itself or turned out to be impractical. Section numbers refer to `spec.md`.

## Document and geometry

- **Flex shape (7.4).** The specification stores world Bézier points. Pieces store `at`, `heading` and a list of segments relative to the start instead (`shape.segs`: line, arc, Bézier, clothoid). Moving a group then never touches the shape, curves made with a dialog stay exact arcs, and easements stay exact clothoids.
- **Library rows** are short descriptions (kind, length, radius, angle) that `js/core/parts.js` expands into ends and routes by the formulas of 4.3. Plan files hold the expanded part, so they open without the library.
- **Status.** `ret` and `der` rows of the track data are loaded as `derived` and marked ≈. `pub` and `mir` rows are `published`.
- **Families.** The three Kato N libraries share one family, so single track, double track and street track join. Kato HO and Kato narrow gauge are separate. Generic flex is its own family: it needs *Allow mixed track*. The Join and flex tools turn that setting on when they lay generic flex at another system's end.
- **Radius limits** of the plan apply to its main gauge and scale in proportion for others. Only the smallest limit gives a warning; the two more generous ones give advice, which is hidden until asked for.
- **Default clearance** for scales without a value in 5 is scaled from H0.
- **Grade advice** starts above 2.5 %, the warning above the maximum.

## Kato

- Widening and street pieces have two independent routes and four ends. They count as one piece, and each route joins, carries heights and belongs to a section by itself.
- HO superelevated easement curves exist as an entry (AL) and an exit (AR) part.
- 2-850 and 2-851 are superseded: they appear only when searched for.
- Pieces sold only in assortments (for example 20-091/S45) show the pack in the palette and parts list. The list adds up how many packs are needed.
- Palette entries with the same shape but other sleepers or colours are folded into one entry with a "+n" button.
- The curved turntable extension track, 20-099, 2-099, 20-421 and 40-212/213 (including E) are not loaded, as `track-data-kato.md` advises. Items without an order number are left out too.

## Lionel

- FasTrack O and American Flyer FasTrack S are two libraries that never join: gauge and number of rails differ. FasTrack O uses scale `O` (1:48, gauge 31.75 mm), which the specification's scale list does not have; it stands next to the NEM scale `0` (1:45).
- Opening a plan with FasTrack chosen sets the gap tolerance to 1.5 mm.
- O60 and O72 switches with their 1 3/8" extensions removed are separate entries, listed in a group of their own. They count as packs of the same product, and the details say what is left over.
- Radius limits for FasTrack O are 393.7, 457.2 and 609.6 mm (O31, O36, O48): our choice, because limits scaled from H0 would call every ordinary FasTrack curve too tight. The maker publishes minimum curves per locomotive, not per track.
- The far end of the transition pieces to tubular track is a dead end, as no tubular track is in the libraries.
- Earlier part numbers find the current part in the search.
- Not built: advice about colliding roadbeds beside large switches (it is in the notes of the parts), *Add with quarter curve*, and trestle presets for heights.
- Join ends does not work for FasTrack, since there is no flex track for it.

## OMRIF

- **Double track** becomes two parts, one per track. The second GUID is derived from the first, so it stays the same between exports.
- **Helix**: one flex part per half turn, with derived GUIDs, because an arc of more than a full circle cannot be expressed.
- **Single crossover**: type `crossover` with switch points at two ends. **TW-X90**: `crossing` with four crossing points.
- S-curves that a library spells out are of type `curve`.
- **Turntable**: 18 bridge positions exist in the plan; the export has the first.
- Easements are written as Béziers that follow the clothoid within 0.05 mm.
- Direction of travel is always `both`: the plan has no such information.
- Exactly fitting joints get identical coordinates on both sides after rounding.
- The part number option is off by default because the format has no field for it.

## Units

- The unit belongs to the visitor, not to the plan. It is kept in local storage; `displayUnit` stays in the file only as information. Switching therefore changes no document, marks nothing as unsaved and cannot be undone by accident.
- The first choice is inches where the browser's region is the United States, Liberia or Myanmar, otherwise millimetres. A library can suggest a unit for new plans; that counts only until the visitor has chosen one.
- The button *in* returns to decimal or fractional inches, whichever was used last under Settings.
- Catalogue names such as S248 or R315-45 stay as the maker writes them. Gauges in the list of scales stay in millimetres.
- Grid sizes are kept separately for metric and imperial units, so both stay round.
- CSV and copied parts lists use plain decimal numbers with the unit in the heading, so spreadsheets can add them up.
- Text fields show about a thousandth of a millimetre. A field that is not edited keeps its exact value.
- DXF and OMRIF are always in millimetres. The calibration bar on printed pages stays 100 mm long, with the inches next to it.

## Prepared for later

- **Unknown keys** in a plan file survive editing, undo and saving. A test holds this. It is how modules, set-ups and terrain could be added without changing the format version.
- **Three-rail track.** A library or part with `"rails": 3` draws a centre rail and never joins two-rail track, not even with *Allow mixed track*. `minRadii` replaces the plan's radius limits for systems built for tight curves. `nominal` holds the maker's size, such as a diameter in inches.
- Large scales start with a larger work area.

## Turnouts and crossings on a slope

- The routes of a turnout or crossing share ground, so they share one surface: the plane through the ends of the piece, or the closest one where there are four. Near each end a route eases over to the exact height there. Trains, terrain and clearance checks use the same line as the 3D view.
- Each track lies level across. Only the ground between two tracks slopes.
- The grade shown for a route stays its rise over its length.

## Blocks

- Blocks are the `sections` of the file format, with an optional key `block` for the ID. Older plans open unchanged and show the section's name until it gets an ID.
- IDs are free text, because every control system has its own pattern. They are unique in a plan without regard to case. Modules are numbered each for itself, so a set-up may hold the same ID twice; the block list names the module.
- A crossing can carry two blocks, a turnout or slip only one.

## Modules and set-ups

Section numbers refer to `spec-modules.md`.

- **Decided by the owner of the Free-Trak standard on 2026-12-25**, and published in Free-Trak 2026.12.25:
  - The 70 mm height is measured to the underside of the Unitrack (Endplates 2.2).
  - A single-track plate may meet a double-track plate when a track really connects, which takes a sideways offset of 16.5 mm. It is allowed but not advised, so it gives a warning that recommends a transition module. Without a connected track it is an error (Track 1.4).
  - An overhang of 1 mm also suits T-TRAK (Track 2.1).
  - 152 mm of straight track at the plate is recommended, not required (RP 7). 152 mm passes, 151.9 mm gives advice.
- The other open Free-Trak questions use the defaults of the specification. Each is one constant in `js/modules/questions.js` with its number.
- T-TRAK bodies come from the exact track geometry: corner 364.5 mm, end cap 731 x 364.5 mm, junction 595 mm. The T-TRAK corner with R 447/480 uses the Kato double curve 20-185. An inside corner has its front corner cut off.
- Free-Trak corners get 186 mm of straight (20-010) at both ends by default, which follows RP 7. Set it to 0 for the corner of section 4.1.
- A *T board* (type `junction`) is a 90 degree T without track on the branch. The types of `js/modules/many-ends.js` lay all of their track.
- **Free-Trak types with one, three and four ends** follow from the pieces: the #6 turnout (R 718, 15 degrees), curves in steps of 15 degrees and one adjustable 20-050 where a straight comes out odd. The double balloon loop goes out by 60, round by 300 and in by 60 degrees; with radii 33 mm apart it closes exactly. The third plate of a branch moves out in steps of 62 mm until it stands clear of the main board.
- The board of a balloon loop is the hull of the track with 50 mm to spare. The standard leaves the shape free.
- A Free-Trak plate takes the narrowest of 6, 8, 10 and 12 in that holds its tracks and their roadbed. The main line stays in the middle, so extra tracks on one side count twice.
- There is no double-crossover type: nobody publishes the frog number of Kato's 20-210, so the rule for #6 turnouts could not be checked.
- **Reversing loops** (`js/core/polarity.js`): the side of a rail changes along every piece and across every joint; a ring with an odd number of changes is a short circuit. One gap is not enough, because the train itself bridges it. The insulated stretch is the longest plain track on the ring. The test ignores three-rail track of every scale, Märklin C, K and M track, wooden and LEGO track, and turntables.
- Free-Trak feeds both main tracks from one bus with the same polarity (Wiring 1.2), so tracks at one end plate count as connected. T-TRAK does not. Nothing is assumed for the other standards.
- A transition module lays a #6 turnout to the second track where its length allows, otherwise one track. The default plate height is 69.85 mm.
- In a set-up, loose track is not joined to modules, and there is no work-area edge.
- Every edit of a module raises its revision. Ready-made modules and examples have fixed ids, so building them again changes nothing.
- A library's scale is adopted with the first piece only.

## Hills and water

- Heights are relative to the table top below. Without a table top the work area counts as one, at height 0. Track at height z rests on ground of height z.
- **Overlaps.** Where hills overlap the highest counts, where valleys overlap the deepest. Hill and valley are then added. Water is carved in after that, so a lake on a hill keeps its level.
- A hill of height 0 is flat ground cover.
- **Tunnel is the existing style "hidden".** A second style would have meant two names for the same thing. The height a tunnel needs is the plan's smallest clearance.
- Bridges only cut the ground where it is too high; they never fill below. Other track gets cuttings and embankments with the side slope from Settings (1.5 to 1 by default). Away from any terrain, raised track keeps its deck and posts.
- In 3D the ground directly behind a portal is raised at least to the top of its wall, because the lining would otherwise show from the side on a sloping hill. This is a matter of the 3D picture only: heights, contours and warnings do not know about it.
- Tunnel track is only see-through in 3D where there is ground above it. If all of it were, a piece half outside the hill would look unfinished.
- Terrain eases to each end plate over 60 mm. Free-Trak gives a profile, so its first 12.7 mm are level; the others ease to the track-bed height.
- A table top is 16 mm thick unless the inspector says otherwise. The bed warning uses that.
- Contour intervals are round in the shown unit, so they change with it. Contours are lighter towards the upper left and darker away from it, which shows hill or hollow without a legend.
- Rivers are not made to flow: a level that rises downstream is marked and warned about, never corrected.
- Terrain is edited in a plan or in a module. A set-up shows it but does not change it.

## Interface

- *Track* has two contextual tabs, *Track* and *Shape and height*, so that everything fits at 1366 pixels. There is no *Selection* tab; the common commands are on each tab.
- Keys that the specification calls "Should" (Tab, double-click on an open end) are included.
- A locked picture cannot be clicked. The context menu of the empty plan unlocks it.
- The clipboard goes through local storage as well as the system clipboard, because browsers restrict reading the latter.
- Autosaves within five minutes update one version, so that ten versions reach back further than twenty seconds.
- Changing the active layer, visibility and locks are document changes and can be undone, since the plan file stores them.
- Scales are listed by ratio. The plan starts in the scale of the library in front.
- Printed pages have a 12 mm strip for page code and calibration bar. A page needs 100 mm of printable width for that bar.
- Below 1100 pixels the ribbon shows icons with tooltips, not menus.

## 3D and trains

- The renderer is our own, so there is no third-party code and no `THIRD_PARTY_NOTICES.md`.
- Raised ordinary track stands on a plain deck with posts. Piers and posts are left out where they would stand on other track.
- Vehicles are generic: an 18 m locomotive and 24 m cars at the plan's scale, shorter on narrow gauge.
- One train at a time.

## Atlas, Micro-Trains, Micro Engineering

- `track-data-more.md` is loaded completely; its section 3 replaces section 6 of `track-data.md`. Atlas HO is three libraries (code 83, code 100, True-Track), because the rail height belongs to the library. True-Track is code 83 track, so it shares a family with the code 83 line. The other lines are families of their own and join each other only with *Allow mixed track*.
- Rail heights (`code`) are known only for these lines. A joint between two different ones gives an advice in the list of warnings, and one message when it is first made. Track without a known height gives no note.
- Rows marked `der` and `ret` carry the sign ≈. `mir` rows do not: they are the maker's own figures, read on another site.
- Atlas branch ends use the exact inch values (0.625, 0.645, 0.665), not the rounded millimetres. The curve is the drawing curve of the document. `checkRadius: null` keeps it out of the radius warnings; Micro Engineering uses its published 24.8 in.
- 2520 is loaded with 30°, as the document advises, but marked ≈ with the reason.
- The leading M of newer Atlas packing is only an alias where the document names the number (M0521).
- The minimum radius for Atlas flex is not published, so there is none.

## Bachmann E-Z Track

- One library for each scale. Nickel silver, steel, concrete-tie and decoder versions are rows of their own with the same shape, so the palette folds them into one entry and the parts list keeps them apart. Bulk numbers are aliases.
- The plan gets the tolerance for published pieces: 1.5 mm in HO, 1 mm in N. A part with an uncertain size carries `uncertain`: 4 mm where the document says so, 2.5 mm (0.1 in) for the 45° and 60° HO crossings, whose measurements differ by up to 0.08 in, and 9 mm for the 30° HO crossing, so that Bachmann's own figure eight (8.7 mm off) can be joined. Two open ends of one loop that miss by no more than that, and by at most 1°, are offered for joining (`js/core/near.js`). The joint keeps showing its gap.
- The angle of a numbered turnout is 2 arctan(1/2N) in full precision. Its drawn radius gives no warning, because the maker publishes none.
- The trimmed fitter is a note in the details of the turnout. It is never placed.
- Six turnout and crossing sizes come from XTrackCAD's parts list, at the project owner's request. `track-data-ez.md` 2.7 compares every value and section 6 records the exception to the cleanroom rule. Where sources disagree and nothing decides, the part keeps the earlier value and its note gives both.
- Code 100 flex 44371 is in the HO library under the maker's name, with a family of its own: it is not E-Z Track.
- Pier sets are listed as left out, because they do not change the plan and their steps are not published. So is everything the document marks **omit**.
- The document counts 41 rows for N with its two pier sets, and 46 for HO with three. Numbers and hands are counted singly here: 48 and 89.

## Lionel tubular

- O-27 and O are two families: their rails differ in height by 1/4", so they join only with *Allow mixed track*. The seven sizes that only XTrackCAD gives (`cmp`) are loaded and marked ≈, as the project owner allows.
- Numbers used for both hands (1122, 1022, 022, 042) carry /L and /R.

## XTrackCAD

- `libraries/xtrackcad/` is converted by `tools/xtrackcad/import.mjs` and stays under the GPL. Only shapes and part numbers are taken over; names are made from the shape.
- 126 pieces that our own libraries lacked were added to them with the size from XTrackCAD, at the project owner's request. They are marked ≈ with `sure: "Size from XTrackCAD"`. Only the measurements come from there; the names are ours. Rows marked **omit** in the `track-data` files for want of a length may therefore be loaded. Left out: pieces we had under another number, and cut-to-length placeholders.
- Atlas HO 0573 and 0574 are 25° and 30° as in Atlas's list; XTrackCAD has them the other way round. Atlas N 2720 is a right-hand turnout in Atlas's list and a left-hand one in XTrackCAD.
- All pieces of ours that XTrackCAD has as well were compared with it. Differences above 1 mm were looked up in the makers' documents: `track-check.md`. One error of ours was found, the FasTrack O72 wye.

## Generic and custom turnouts

- Generic and own parts belong to the family `*` and join all track of their gauge, with no need for *Allow mixed track*: they stand in for pieces of any maker. The gauge is the nominal one of the scale; NMRA's working gauge is used only inside the formulas.
- British OO (`00`) uses the HO rows. NMRA's OO rows are for the new scale "OO (US)" with 19.05 mm gauge. They never fit 16.5 mm track.
- HOn3 is not offered: the planner has no such scale, and the document keeps it out of the ready-made table.
- Frog numbers between two rows are interpolated and labelled as an estimate. Outside the tables, and for scales without one, the lead is 1.9 × gauge × frog number, toe and heel 0.2 and 0.25 of gauge × frog number: our own, in proportion to the published rows, and said so in the form. Without this the 22.5° Atlas wye would have no generic stand-in.
- A wye gets no closure radius from the tables, because its two branches share the turn. The drawn radius counts there.
- The arcs of a curved turnout end behind the frog heel, rounded up to half a degree. The offset is a straight before the outer curve; before the inner one the two tracks would first cross.
- Slips, crossovers and crossings are given by angle and lengths only, so the tab for measured ends is off for them.
- A crossover whose branches would overlap is drawn trimmed and says by how much (V-13).
- A part without a number is listed by its name.
- The id of an own part follows from its contents. A changed part is therefore a new one, and an old plan never picks up a newer shape by accident. *Update* exchanges it in the plan, keeps the joints and marks those that no longer fit.
- *Insert turnout*: the click marks the frog. The turnout slides along where it would not fit, and moves up to the joint rather than leave less than 5 mm. In a curve the radius of the second track follows from the frog number. Outside a curve a branch that would have to bend the other way is refused.
- Turnouts made by that tool live in the plan and appear under *Only in this plan* until they are kept.

## Ribbon and library list

- The Libraries tab has one way to add track, removable chips for what is in the palette, and own parts. Chips that do not fit are counted in a link to the picker, so the tab never scrolls.
- The picker (`library-browser.js`) starts at the scale of the plan and groups by maker. A row shows only what its headings do not say: `line`, `maker` and `look` in `libraries/index.json`. The full `name` stays unique, for palette tabs, parts list and screen readers.
- H0 and 00 share one chip, because they run on the same track. A search looks in every scale.
- The little pictures are drawn in code. They tell roadbed, plain, double, street and three-rail track apart and claim no colours.
- Any other tab wider than the window gets an arrow at each end, and the wheel scrolls it.
- A scale name in the search means the scale.
- Scales read HO and OO throughout, not by locale: makers' names and the generic parts already say HO. Files, ids and exports keep H0 and 00.
- "Generic, NMRA RP-12" is now "Generic turnouts"; the source stands in the details. Ids did not change. A plan saved earlier shows the old name in its parts list.
- Closing a library is now remembered, as opening one was.

## Panels

- While someone types, a rebuild of a panel carries text, cursor and selection over to the new field. Text meant for another selection is dropped.

## Left out

- Groups of non-track objects, curved surface edges, a signal symbol, platforms that follow a track, following a train in 3D while walking, room walls as a separate kind (a line with a height does it).
- Everything listed under "Could", including OMRIF import.
- Generic turntables and transfer tables: the track data has no dimensions for them.
- Märklin does not publish a roadbed width, so its roadbed is drawn at twice the gauge and is only indicative.
