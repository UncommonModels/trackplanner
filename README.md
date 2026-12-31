# Track Planner

A model railroad track planner that runs in the browser: real track pieces, generic and custom turnouts, snapping, flex track, heights, hills and water, module standards (Free-Trak with branches, wyes and balloon loops, T-TRAK, Free-mo, Free-moN), reversing-loop warnings, 3D view, trains, true-size printing and OMRIF export. It is a static Jekyll site with plain CSS and native ES modules. There is no build step, no third-party code and no server part.

The name is a working title. Change `title` in `_config.yml` and it changes everywhere.

## Preview

    ./preview.sh          # http://127.0.0.1:4001/trackplanner/
    ./preview.sh 4005     # another port
    ./preview.sh logs
    ./preview.sh stop

This needs podman or docker. It runs the same Jekyll that GitHub Pages uses, with the project mounted read-only. With Ruby installed, `bundle exec jekyll serve` works too.

GitHub Pages can publish the branch as it is. The site expects to live at `/trackplanner/`; for another path change `baseurl`.

## Tests

    node --test "tests/*.test.js"

They need Node 20 or later and nothing else. They cover the geometry, the document operations, the file format and the exports, with the tolerances of the specification.

The browser tests run against the preview. They need Playwright, which is not part of the project:

    mkdir /tmp/pw && cd /tmp/pw && npm init -y && npm i playwright && npx playwright install firefox chromium
    PLAYWRIGHT_DIR=/tmp/pw node tests/browser/run.mjs firefox
    PLAYWRIGHT_DIR=/tmp/pw node tests/browser/run.mjs chromium

A second word runs only the tests with that text in the name. `SHOTS=/some/dir` saves screenshots.

## Structure

| Folder | Content |
|---|---|
| `js/core/` | Geometry and the plan document. Pure functions without DOM access |
| `js/modules/` | Module standards: making modules, checking rules, joining modules into set-ups, templates |
| `js/export/` | OMRIF with its checks, SVG, DXF and print pages |
| `js/app/` | Canvas view, pointer tools, commands, ribbon, panels, dialogs, storage |
| `js/view3d/` | Mesh builder and a small WebGL 2 renderer, loaded when first used |
| `libraries/` | Track libraries, one JSON file each |
| `modules/` | The four module standards as data: sizes, rules with their clause, ready-made modules |
| `examples/` | Example layouts, written by `node tests/make-examples.mjs` |
| `guide/`, `_layouts/`, `_includes/`, `css/`, `assets/` | The site around it |
| `docs/` | Specification, track data with sources, and `decisions.md`. Not published |

A plan document is never changed in place: every operation returns a new one that shares what stayed the same. Undo is a list of documents, and derived data is cached per object. Coordinates are millimetres with y pointing down; headings are degrees, 0 is up, counterclockwise.

Terrain lives in `js/core/terrain.js`: hills, lakes and rivers are outlines and lines with heights, and every height, contour and warning is calculated from them. `js/view3d/land.js` turns them into a surface.

Turnouts from numbers live in `js/core/turnouts.js`: `design(input)` turns a short input (type, scale, frog number, or measured ends) into a library row, the checks and the origin of every value. `nmra.js` has the NMRA tables, `insert.js` puts a turnout into existing track. A part keeps its `input`, so it can be edited later, and the plan file stores the part itself in `partDefs`; the file format did not change for this.

`js/app/commands.js` holds every command once. Ribbon, menus and keys refer to it.

## Adding a track library

1. Create `libraries/my-track.json`:

       {
         "id": "my-track",
         "name": "My track",
         "scale": "H0",
         "gauge": 16.5,
         "manufacturer": "Maker",
         "source": "where the dimensions come from",
         "parts": [
           {"number": "100", "name": "Straight", "kind": "straight", "length": 230},
           {"number": "200", "name": "Curve", "kind": "curve", "radius": 360, "angle": 30},
           {"number": "301", "name": "Turnout left", "kind": "turnout", "side": "left", "length": 230, "radius": 870, "angle": 15, "mirror": "302"},
           {"number": "302", "name": "Turnout right", "kind": "turnout", "side": "right", "length": 230, "radius": 870, "angle": 15, "mirror": "301"},
           {"number": "900", "name": "Flex", "kind": "flex", "stockLength": 900, "minRadius": 360}
         ]
       }

2. Add a line for it to `libraries/index.json`, with the number of parts. `line` is its name below the maker in the track picker, and `look` picks the small picture: `plain`, `bed`, `double`, `street`, `three`, `studs`, `flex` or `turnout`. An optional `"unit": "inch"` suggests inches for new plans.
3. Run the tests. They load every library in the index.

No code changes are needed. `kind` is one of the names in `KIND_NAMES` in `js/core/parts.js`. Optional fields: `lead` and `tail` for turnouts whose curve does not start at the toe, `group` for a heading of its own in the palette, `family` to let several libraries join each other, `spacing` for double track, `roadbedWidth`, `pack` for pieces sold only in assortments, `"rails": 3` for three-rail track, `nominal` for a size as the maker names it, `minRadii` for a system with limits of its own, `note`, and `"status": "derived"` for values that the maker does not publish. A shape that no kind covers can spell out its routes with `tracks`; see the Unitram pieces.

For a turnout of which only the end of the branch is known, give `branch: [x, y]` with `angle` instead of `radius`; the curve is then drawn to fit. `checkRadius` is the published radius for warnings, or `null` when there is none. `code` is the rail height in thousandths of an inch. `sure` says in a few words where an uncertain size comes from, and `uncertain` is how many millimetres a loop through the piece may miss before it is wrong. `omitted` lists pieces left out, with an `input` for the generic piece that can stand in for each.

Use published dimensions and name the source. Leave out what you cannot confirm.

## Licence

MIT: see [LICENSE](LICENSE). The libraries in `libraries/xtrackcad/` are converted from the parameter files of XTrackCAD 5.3.1 and stay under its licence, the GNU GPL version 2 or later: see [libraries/xtrackcad/README.md](libraries/xtrackcad/README.md). Some pieces in the other libraries take their size from XTrackCAD too and say so in `sure`. The OMRIF schema in `docs/` has its own licence next to it. The Uncommon Models name and logo are not covered by the licence.

Track Planner is independent. It is not affiliated with or endorsed by any track manufacturer or by the makers of other planning software.

## WebTrackCAD

The earlier WebAssembly port of XTrackCAD, under the GPL version 2, is on the [`webtrackcad`](https://github.com/UncommonModels/trackplanner/tree/webtrackcad) branch. This planner shares no code with it.
