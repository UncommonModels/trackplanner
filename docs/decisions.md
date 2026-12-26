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
- A custom junction is a 90 degree T without track on the branch; the builder adds the turnout.
- A transition module lays one track. The default plate height is 69.85 mm.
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

## Left out

- Groups of non-track objects, curved surface edges, a signal symbol, platforms that follow a track, following a train in 3D while walking, room walls as a separate kind (a line with a height does it).
- Everything listed under "Could", including OMRIF import.
- Generic turntables and transfer tables: the track data has no dimensions for them.
- Märklin does not publish a roadbed width, so its roadbed is drawn at twice the gauge and is only indicative.
