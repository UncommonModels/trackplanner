# OMRIF export

Source: https://www.omrif.com/ (specification dated 24 December 2026, read 25 December 2026). Field names below are quoted exactly from the published schema. Items marked **[observed]** are not stated in the specification; they were measured in its published example file. Items marked **[our choice]** are decisions for our exporter where the specification is silent.

## 1. What it is

OMRIF, the *Open Model Railroad Interchange Format*, is a JSON format for passing a finished track plan from a planner to other programs: train control, simulation, viewers. It carries end points, connections, drawable geometry, routes through each piece, electrical sections and clearances. It is an intermediate format, not a planner's own save format.

- **Author**: DRail Software, makers of AnyRail.
- **Version**: 1.0. Schema `OMRIFSchema.v1.0.json`, JSON Schema draft 2020-12.
- **Maturity**: very new. According to the site, AnyRail is the only exporter, and JMRI, Rocrail, iTrain and TrainPlayer cannot import it yet. AnyRail's site lists one compatible program, Wadloper. Expect changes, and keep the exporter in one small module.
- **Licence**: MIT, "Copyright (c) DRail Software", covering the format, the schema and the example scripts. Redistribution is allowed with the notice. Our copy is `omrif-schema.v1.0.json` (byte-identical), with the notice in `omrif-schema.LICENSE.txt`; keep both together. The file starts with a UTF-8 byte order mark: strip it before `JSON.parse`.
- **File**: UTF-8 JSON. The published example is named `ExamplePlan1.omrif`, so use extension `.omrif`. No media type is specified; use `application/json` **[our choice]**. Write no byte order mark **[our choice]**.

## 2. Conventions

| Topic | Rule |
|---|---|
| Units | `layout.attributes.units`: one of `mm`, `cm`, `m`, `inch`, `foot`. Applies to every measurement, including z, radius, `width` and `length`. Decimal separator is `.`. We always write `mm`. |
| Scale | Model size, not prototype size **[observed]**. There is no scale or gauge field. |
| Axes | x to the right. **y downward**: the text describes the work area as left to right and top to bottom, and the specification's `parts` example (start (1000,2000), direction 0 = up, end (2000,1000)) works only with y down. The sample file agrees. |
| z | Optional third coordinate; absent means 0. Reference surface (rail top or base) is not stated. We write rail top **[our choice]**. |
| Angles | Degrees; 0 is up, increasing counterclockwise. So 90 = left, 180 = down, 270 = right. Unit vector: (−sin d, −cos d). |
| Endpoint `direction` | Points **out of** the piece **[observed]**: in all 152 connections of the sample the two directions differ by exactly 180. |
| Arc `direction` | Travel direction at `p1`, going from `p1` to `p2`. It therefore differs by 180 from the `direction` of the endpoint at `p1`. |
| Arc side | Determined by `center`. Drawing `angle` is 0-360, never negative. Route `angle` has no stated sign rule: the specification's own example uses +90 for a right-hand curve, while in the sample right-hand flex arcs are negative and right-hand turnout arcs positive. We write a **positive** value always **[our choice]**. An importer must use the absolute value and take the side from `center`. |
| Ranges | `direction` of an endpoint and of a drawing arc is 0-360; normalise to [0, 360). |

Our plan coordinates (`spec.md` 4.1) use the same axes, angles and outward directions. Export is translation at most.

## 3. Structure

R = required, o = optional.

**Top level**: `version` string o; `layout` object R.

**`layout`**: `attributes` R, `connections` R, `endpoints` R, `parts` R, `sections` R (may be an empty array), `stretches` o, `vclearancepoints` o.

**`attributes`**: `units` R; `length` number ≥ 1 R (left to right); `width` number ≥ 1 R (top to bottom).

**`connections[]`**: array of exactly two endpoint ids.

**`endpoints[]`**: `id` integer ≥ 0 R; `coord` array of 2 or 3 numbers R; `direction` 0-360 R. Each piece has its own endpoints, so a joint is two endpoints at the same place plus a connection; no endpoint belongs to two pieces **[observed]**.

**`parts[]`**

| Field | | Content |
|---|---|---|
| `attributes` | R | `id` integer R; `type` R; `bridge` boolean R; `hidden` boolean R (tunnel or under the baseboard); `guid` UUID string o, constant between exports; `label` string o |
| `drawing` | R | object or `null`; may contain `lines`, `arcs`, `beziers` |
| `endpoint-ids` | R | integers |
| `routes` | R | array, see below |
| `switchpoints` | o | `{from, to, leg}`; `leg` is `N`, `L`, `R`, `LL` or `RR` |
| `crossingpoints` | o | `{from1, to1, from2, to2}` |

`type` is one of: `straight`, `curve`, `flex`, `turnout-left`, `turnout-right`, `turnout`, `threeway`, `fourway`, `crossing`, `slipswitch`, `crossover`, `buffer`, `stubs`, `turntable`, `transfertable`, `unknown`.

**`drawing` items** (all fields required unless noted):

- `lines[]`: `p1`, `p2` (2-3 numbers), `width`.
- `arcs[]`: `p1`, `p2` (2-3), `center` (exactly 2), `radius` ≥ 0, `angle` 0-360, `direction` 0-360, `width` ≥ 0.
- `beziers[]`: `cp1`, `cp4` (2-3), `cp2`, `cp3` (exactly 2), `width`, `approximation` o (array of 2-3 number points).

`width` is a line width in plan units. The sample uses one constant (0.9 cm) for all pieces. We write the gauge **[our choice]**.

**`routes[]`**: `from` R, `to` R (endpoint ids), `direction-of-travel` R (`forth`, `back`, `both`), `length` ≥ 0 R, `section` integer ≥ 0 o, `route` o: ordered segments from `from` to `to`, each exactly one of

- `{type: "line" | "gap", p1, p2}`
- `{type: "arc", p1, p2, angle, direction, radius, center}`
- `{type: "bezier", cp1, cp2, cp3, cp4, approximation?}`

Here `type` is required on every segment and there is no `width`.

**`sections[]`**: `id` ≥ 0 R, `name` string R (may be empty), `length` ≥ 0 R.

**`stretches[]`**: endpoint ids of a chain with no switchpoints; always an even count: outer end, connected pairs, outer end. Turnouts, crossovers, three-ways and turntables do not appear in the sample's stretches **[observed]**.

**`vclearancepoints[]`**: `part1`, `part2` (part ids), `pos` (exactly 2), `clearance`: all R. The text says "excluding part thickness"; in the sample the value equals the height difference of the two tracks **[observed]**.

The schema does not forbid extra properties, but the specification gives no extension rule. Do not add any.

## 4. Mapping from our model

| Our object | OMRIF |
|---|---|
| Work area w × h | `length` = w, `width` = h, `units` = `mm`. If track lies outside, enlarge the area; if any coordinate is negative, translate the whole plan |
| Piece | One `parts` entry. `id` = running number from 0; `guid` = the piece's stored UUID; `label` = user label, omitted if empty |
| Piece end | One `endpoints` entry, numbered from 0; position with z; outward heading |
| Joint | One `connections` pair |
| Straight, cut straight, expansion piece | `straight`, one `line` |
| Curve, cut curve | `curve`, one `arc` |
| Flex | `flex`; Bézier as `bezier`; joined shapes as `line` and `arc` segments; clothoid as one or more `bezier`, fitted within 0.05 mm |
| Turnout | `turnout-left` / `turnout-right`; two routes from the toe; `switchpoints`: through `N`, branch `L` or `R` |
| Wye | `turnout`; legs `L` and `R`, no `N` **[our choice]** |
| Curved turnout | `turnout-left` / `turnout-right`; outer (straighter) route `N`, inner route `L` or `R` **[our choice]** |
| Three-way | `threeway`; `N`, `L`, `R`. If two branches are on one side: `L` and `LL`, or `R` and `RR` for the sharper one |
| Crossing | `crossing`; two routes, one `crossingpoints` entry, no `switchpoints` |
| Double slip | `slipswitch`; four routes, one `crossingpoints` entry for the two straight routes; `switchpoints` from **all four** ends, each with `N` and `L` or `R`, like the sample's crossovers **[our choice]** |
| Single slip | As above with three routes; only the two ends joined by the slip curve have `switchpoints` **[our choice]** |
| Double crossover | `crossover`; four routes, one `crossingpoints` entry for the two diagonals; `switchpoints` from **all four** ends, `N` for the straight and `L` or `R` for the diagonal, as seen by a train entering at `from` **[observed]**. Entries from the far side have `from`/`to` reversed relative to the `routes` entry, which is written once |
| Buffer stop | `buffer`; one real end. The sample gives it a second, unconnected endpoint at the stop, so do the same |
| Turntable, transfer table | `turntable`, `transfertable`; all track ends in `endpoint-ids`; one route for the current bridge position |
| Helix | One `flex` per half turn at most, connected in sequence, so that arcs stay ≤ 180° **[our choice]** |
| Height | Third coordinate of `coord`, `p1`, `p2`, `cp1`, `cp4`, linear along the route. We always write it, including 0 **[our choice]** |
| Bridge / hidden style | `bridge` / `hidden`. Embankment has no equivalent: both false |
| Section | `sections` entry; `section` on each of its routes; `length` = sum of its route lengths (true for three of the sample's four sections, within 0.01). Pieces in no section omit `section` |
| Direction of travel | `both`, unless the user marks a one-way track |
| Clearance check | One `vclearancepoints` entry per crossing of unconnected routes; `clearance` = absolute height difference, rail top to rail top |
| Logical runs | `stretches`: walk joints through pieces that have exactly two ends. A closed loop is started at any piece |

`length` of a route is the plan length; the sample ignores grade **[observed]**. For `drawing`, emit the union of all route segments without duplicates, adding `width`. Reverse an arc by swapping `p1`/`p2` and setting `direction` to travel direction at the new `p1`.

**Not representable**: part number, manufacturer, scale, gauge, layers, table tops and baseboard shape, room, structures, scenery, text, dimensions, background image, colours, fixed versus computed heights, isolator positions (only implied where `section` changes), embankments, glue, turnout position, minimum-radius settings. The export dialog should list the categories that this plan will lose. Do not put part numbers in `label` silently; offer an option "use part number as label where no label is set", default off.

Coordinates: round to 0.001 mm on output, and directions to 0.001°, computing each value from full precision. Joined endpoints must be given identical coordinates.

## 5. Worked example

`omrif-example.omrif` is our own file: a Piko A-Track G231 straight, a left turnout (239.07 mm, R 907.97, 15°) and an R 907.97 counter-curve climbing at 2 %. The turnout toe is at (330.93, 300) and points right (270). The branch end comes out at (565.93, 269.062), direction 285, and the counter-curve ends at (800.93, 238.123, 4.754), direction 270: parallel to the main line at 61.877 mm spacing. Its content:

```json
{
 "version": "1.0",
 "layout": {
  "attributes": { "units": "mm", "length": 1200, "width": 600 },
  "endpoints": [
   { "id": 0, "coord": [100.0, 300.0, 0.0], "direction": 90.0 },
   { "id": 1, "coord": [330.93, 300.0, 0.0], "direction": 270.0 },
   { "id": 2, "coord": [330.93, 300.0, 0.0], "direction": 90.0 },
   { "id": 3, "coord": [570.0, 300.0, 0.0], "direction": 270.0 },
   { "id": 4, "coord": [565.93, 269.062, 0.0], "direction": 285.0 },
   { "id": 5, "coord": [565.93, 269.062, 0.0], "direction": 105.0 },
   { "id": 6, "coord": [800.93, 238.123, 4.754], "direction": 270.0 }
  ],
  "connections": [
   [1, 2],
   [4, 5]
  ],
  "parts": [
   {
    "attributes": { "id": 0, "guid": "00000000-0000-4000-8000-000000000001", "type": "straight", "bridge": false, "hidden": false },
    "drawing": {
     "lines": [
      { "p1": [100.0, 300.0, 0.0], "p2": [330.93, 300.0, 0.0], "width": 16.5 }
     ]
    },
    "endpoint-ids": [0, 1],
    "routes": [
     {
      "from": 0,
      "to": 1,
      "direction-of-travel": "both",
      "length": 230.93,
      "section": 0,
      "route": [
       { "type": "line", "p1": [100.0, 300.0, 0.0], "p2": [330.93, 300.0, 0.0] }
      ]
     }
    ]
   },
   {
    "attributes": { "id": 1, "guid": "00000000-0000-4000-8000-000000000002", "type": "turnout-left", "bridge": false, "hidden": false },
    "drawing": {
     "lines": [
      { "p1": [330.93, 300.0, 0.0], "p2": [570.0, 300.0, 0.0], "width": 16.5 }
     ],
     "arcs": [
      { "p1": [330.93, 300.0, 0.0], "p2": [565.93, 269.062, 0.0], "center": [330.93, -607.97], "radius": 907.97, "angle": 15, "direction": 270, "width": 16.5 }
     ]
    },
    "endpoint-ids": [2, 3, 4],
    "routes": [
     {
      "from": 2,
      "to": 3,
      "direction-of-travel": "both",
      "length": 239.07,
      "section": 0,
      "route": [
       { "type": "line", "p1": [330.93, 300.0, 0.0], "p2": [570.0, 300.0, 0.0] }
      ]
     },
     {
      "from": 2,
      "to": 4,
      "direction-of-travel": "both",
      "length": 237.706,
      "section": 0,
      "route": [
       { "type": "arc", "p1": [330.93, 300.0, 0.0], "p2": [565.93, 269.062, 0.0], "center": [330.93, -607.97], "radius": 907.97, "angle": 15, "direction": 270 }
      ]
     }
    ],
    "switchpoints": [
     { "from": 2, "to": 3, "leg": "N" },
     { "from": 2, "to": 4, "leg": "L" }
    ]
   },
   {
    "attributes": { "id": 2, "guid": "00000000-0000-4000-8000-000000000003", "type": "curve", "bridge": false, "hidden": false },
    "drawing": {
     "arcs": [
      { "p1": [800.93, 238.123, 4.754], "p2": [565.93, 269.062, 0.0], "center": [800.93, 1146.093], "radius": 907.97, "angle": 15, "direction": 90, "width": 16.5 }
     ]
    },
    "endpoint-ids": [5, 6],
    "routes": [
     {
      "from": 5,
      "to": 6,
      "direction-of-travel": "both",
      "length": 237.706,
      "section": 0,
      "route": [
       { "type": "arc", "p1": [565.93, 269.062, 0.0], "p2": [800.93, 238.123, 4.754], "center": [800.93, 1146.093], "radius": 907.97, "angle": 15, "direction": 285 }
      ]
     }
    ]
   }
  ],
  "sections": [
   { "id": 0, "name": "Example", "length": 945.412 }
  ],
  "stretches": [
   [0, 1],
   [5, 6]
  ]
 }
}
```

Note that the last curve's `drawing` arc is written from the opposite end to its `route` arc; both describe the same arc. It passes the schema and the checks below.

## 6. Export steps

1. Compute all heights (`spec.md` section 5).
2. Sort pieces by UUID; assign part and endpoint ids, so that equal plans give equal files.
3. Write endpoints, parts, connections, sections, stretches, clearance points.
4. Run the checks of section 7. If one fails, do not download; show the failing piece.
5. Offer the file as a browser download named after the plan.

Everything runs in the browser and suits a static site. `{{` does not occur in this JSON; the example has no front matter, so Jekyll leaves it alone.

## 7. Validation and acceptance

**Schema.** A schema validator is a development-time test only: use any JSON Schema 2020-12 validator in the test suite, or a small one supporting the keywords this schema uses (`type`, `properties`, `required`, `items`, `minItems`, `maxItems`, `minimum`, `maximum`, `enum`, `pattern`, `oneOf`). Keep it out of the page. The schema does not check references or geometry, so also test:

| # | Check | Limit |
|---|---|---|
| O1 | Schema errors, for a plan containing every piece kind | 0 |
| O2 | Every id in `connections`, `endpoint-ids`, `routes`, `switchpoints`, `crossingpoints`, `stretches` exists; ids unique; each endpoint belongs to exactly one part | 100 % |
| O3 | Connected endpoints: position difference | 0 for exact joints; ≤ fit tolerance for misfit joints |
| O4 | Connected endpoints: directions differ by 180° | ≤ 0.002° (exact joints) |
| O5 | Endpoints against the model | ≤ 0.001 mm, ≤ 0.001° |
| O6 | Route continuity: `from` coordinate = first point; each segment starts where the previous ended; last point = `to` | ≤ 0.002 mm |
| O7 | Arcs: distance of `p1` and `p2` from `center` = `radius`; sweep from `p1` to `p2` on the side of `center` = `angle` | ≤ 0.002 mm, ≤ 0.01° |
| O8 | First segment direction = endpoint `direction` + 180 | ≤ 0.01° |
| O9 | `length` = sum of its segment lengths | ≤ 0.01 mm |
| O10 | Number of `connections` = number of joints; number of `parts` = number of pieces (a helix or a split clothoid counts its pieces) | equal |
| O11 | Export twice, and after save and reopen: every `guid` unchanged; files byte-identical if the plan is unchanged | equal |
| O12 | `stretches`: even count, inner pairs are connections, no piece with `switchpoints` | 100 % |
| O13 | Example of section 5 rebuilt in the planner and exported | same coordinates ± 0.001 |
| O14 | 1000 pieces exported | < 1 s |

Manual check: the site offers converters to SVG and glTF; a user can run them on an export. The builder must not read or copy their code.

## 8. Import (Could)

Feasible, with limits. Geometry, joints, heights, sections, labels, bridge and hidden flags can be restored. Since no part number, gauge or scale is given, ask the user for scale and gauge, then create generic pieces with the given geometry, optionally matching library pieces by type, length, radius and angle within 0.1 mm and 0.1°. Accept all five units, missing z, either sign of `angle`, routes without `route` geometry (fall back to `drawing`), and `null` drawings. Treat the file as untrusted.

## 9. Gaps in the published material

The specification does not define: the sign of route `angle`; whether endpoint directions point outward (shown only by the sample); the meaning of `width`; whether z is rail top; whether `length` includes grade; the string expected in `version` (the sample has `1.0`); how wyes, curved turnouts, slips or `fourway` assign `leg`; whether `switchpoints` are required from every end of a slip (the sample does so for crossovers); the meaning of `forth` relative to `from` and `to` (presumably from → to); extensions or versioning policy; media type. The sample contains no `crossing`, `slipswitch`, `curve`, `turnout`, `fourway` or `transfertable`, no bridge and no label. Our choices above should be re-checked when a second program supports the format.
