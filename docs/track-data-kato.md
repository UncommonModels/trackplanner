# Kato track geometry data

Replaces section 3 of `track-data.md` completely. Same conventions: mm and degrees; L = length of the straight route; R = centre-line radius; θ = angle turned; turnouts follow `spec.md` 4.3. Lead a and tail t are 0 unless given in the L column. Retrieved 2026-12-25.

**Status.** Every row is `pub` (stated by Kato) unless a cell says otherwise. `der` = derived here, reason given. `mir` = Kato document on a dealer mirror. `ret` = retailer only. Do not load rows marked **omit**.

**Colours.** Where several numbers share a row they differ only in colour, ties or function. Load each number as its own part.

**Sources.**
- [K1] Kato USA track catalogue, October 2026, https://katousa.com/wp-content/uploads/2026/11/USA_unitrack_01-48-pages-seperate.pdf . Page numbers below are its printed pages. Pages 8, 9 and 34 are dimensioned geometry drawings; where noted, distances were also measured from their vector outlines (about ±1.5 mm).
- [K2] Kato USA plan sheets, https://katousa.com/wp-content/uploads/2025/11/ : `N-plan-6-turnouts-1.pdf`, `N-plan-4-turnouts.pdf`, `N-plan-15-crossings-1.pdf`, `N-plan-90-crossing.pdf`, `N-plan-double-crossover-with-6.pdf`.
- [K3] Kato HO track reference, January 2013, dealer mirror: https://www.pwrs.ca/new_announcement_images/products/Kato/PDFs/Kato-HO-TrackReference-2013-Jan.pdf .
- [K4] NTRAK sheet, https://www.nrail.org/resources/Documents/tNt/T-TRAK%20TipsNTechniques/TNT%20Unitrack%20Turnouts.pdf .

## 1. N Unitrack, single track (gauge 9, code 80)

Track spacing 33. Roadbed 25 wide at the base, 18.3 at the top; rail top 7.2 above the base (K1 p. 8).

### 1.1 Straights

Source: K1 pp. 10-12, 16-17, lengths confirmed by the p. 8 drawing.

| Number | Name | Kind | L | R | θ |
|---|---|---|---|---|---|
| 20-000 | S248 | straight | 248 |  |  |
| 20-007 | S248PC concrete tie | straight | 248 |  |  |
| 20-875 | S248PC concrete tie | straight | 248 |  |  |
| 20-010 | S186 | straight | 186 |  |  |
| 20-017 | S186PC concrete tie | straight | 186 |  |  |
| 20-015 | S186P ash pit | straight | 186 |  |  |
| 20-016 | S186P open pit | straight | 186 |  |  |
| 20-020 | S124 | straight | 124 |  |  |
| 20-028 | S124PC concrete tie | straight | 124 |  |  |
| 20-026 | S124C rerailer | straight | 124 |  |  |
| 20-027-1 | S124C road crossing (69 wide) | straight | 124 |  |  |
| 20-606-1 | S124SGL automatic signal | straight | 124 |  |  |
| 20-652-1 | S124EC automatic crossing gate, main piece | straight | 124 |  |  |
| 20-030 | S64 | straight | 64 |  |  |
| 20-032 | S64U magnetic uncoupler | straight | 64 (p. 8 draws it at 62 as "S62U"; p. 11 says S64U, 2½ in, and draws it like S64) |  |  |
| 20-040 | S62 | straight | 62 |  |  |
| 20-054 | S62PC concrete tie | straight | 62 |  |  |
| 20-041 | S62F feeder | straight | 62 |  |  |
| 20-055 | S62FPC concrete tie feeder | straight | 62 |  |  |
| 20-045 | S62J conversion to other makers' joiners | straight | 62 |  |  |
| 20-091/S45 | S45, assortment 20-091 (2 in pack) | straight | 45.5 |  |  |
| 20-091/S29 | S29, assortment 20-091 (8 in pack) | straight | 29 |  |  |
| 20-092/S38 | S38, assortment 20-092 (4 in pack) | straight | 38 |  |  |
| 20-092/S33 | S33, assortment 20-092 (4 in pack) | straight | 33 |  |  |
| 20-050 | S78S expansion | adjustable straight | 78 to 108 |  |  |

S45, S29, S38 and S33 have no order numbers of their own; the ids above combine the pack number and Kato's abbreviation. The two 62 mm sensor tracks inside 20-652-1 have none either. S60L and S60R (60 mm, one side cut away to clear the branch) come in the box with the #4 turnouts (section 3) and are not sold under a number: offer them as ids `20-220/S60R` and `20-221/S60L`. For concrete-tie rows where the catalogue prints no abbreviation, the "...PC" names here follow Kato's own pattern. "S60R" belongs to the left turnout and "S60L" to the right one, as drawn on pp. 8-9.

### 1.2 End pieces and joiners

Source: K1 pp. 12, 16, 25. One track end. "Overall" includes the roadbed behind the stop. For A and B, L is the nominal length and position of the stop; the roadbed continues to 95.

| Number | Name | Kind | L | R | θ |
|---|---|---|---|---|---|
| 20-046 | S62B-A bumper, concrete block | buffer stop | 62 (95 overall) |  |  |
| 20-047 | S62B-B bumper, ballast | buffer stop | 62 (95 overall) |  |  |
| 20-066 | PC bumper A, concrete tie | buffer stop | 62 (95 overall `der`, as 20-046) |  |  |
| 20-067 | PC bumper B, concrete tie | buffer stop | 62 (95 overall `der`, as 20-047) |  |  |
| 20-048 | S50B-C bumper, frame | buffer stop | 50 overall |  |  |
| 20-060 | S35B-D bumper, bent rail | buffer stop | 35 overall |  |  |
| 20-063 | S66B-ALT bumper A, lit | buffer stop | 66 overall |  |  |
| 20-064 | S66B-CLT bumper C, lit | buffer stop | 66 overall |  |  |
| 20-099 | roadbed joiner to flex | adapter | **omit**: length not published |  |  |
| 21-000 | flex, wood ties | flex | max 808 |  |  |
| 21-001 | flex, concrete ties | flex | max 808 |  |  |

No minimum radius is published for the flex.

### 1.3 Curves

Source: K1 pp. 14-17; every radius and angle also dimensioned on p. 8.

| Number | Name | Kind | L | R | θ |
|---|---|---|---|---|---|
| 20-150 | R718-15 | curve |  | 718 | 15 |
| 20-152 | R718-15PC concrete tie | curve |  | 718 | 15 |
| 20-160 | R481-15 | curve |  | 481 | 15 |
| 20-140 | R381-30 | curve |  | 381 | 30 |
| 20-130 | R348-30 | curve |  | 348 | 30 |
| 20-132 | R348-45 | curve |  | 348 | 45 |
| 20-121 | R315-15 | curve |  | 315 | 15 |
| 20-120 | R315-45 | curve |  | 315 | 45 |
| 20-124 | R315-45PC concrete tie | curve |  | 315 | 45 |
| 20-111 | R282-15 | curve |  | 282 | 15 |
| 20-110 | R282-45 | curve |  | 282 | 45 |
| 20-114 | R282-45PC concrete tie | curve |  | 282 | 45 |
| 20-101 | R249-15 | curve |  | 249 | 15 |
| 20-100 | R249-45 | curve |  | 249 | 45 |
| 20-171 | R216-15 | curve |  | 216 | 15 |
| 20-170 | R216-45 | curve |  | 216 | 45 |
| 20-172 | R183-45 (Compact) | curve |  | 183 | 45 |
| 20-174 | R150-45 (Compact) | curve |  | 150 | 45 |
| 20-176 | R117-45 (Compact) | curve |  | 117 | 45 |

20-132: one name on p. 15 says 15°. The abbreviation (R348-45), the text on p. 14 and the p. 8 drawing all say 45°.

### 1.4 Viaducts and bridges, single track

Plain straights and curves for layout purposes; build style "bridge" or "viaduct". Source: K1 pp. 10-11, 15-17 and the p. 8 drawing.

| Number | Name | Kind | L | R | θ |
|---|---|---|---|---|---|
| 20-400 | S248V viaduct | straight | 248 |  |  |
| 20-403 | viaduct, concrete tie | straight | 248 |  |  |
| 20-410 | S186V viaduct | straight | 186 |  |  |
| 20-413 | viaduct, concrete tie | straight | 186 |  |  |
| 20-420 | S124V viaduct | straight | 124 |  |  |
| 20-424 | viaduct, concrete tie | straight | 124 |  |  |
| 20-440 | S62V viaduct | straight | 62 |  |  |
| 20-441 | viaduct, concrete tie | straight | 62 |  |  |
| 20-429 to -434 | S248T truss bridge | straight | 248 |  |  |
| 20-450 to -454 | S186T plate girder bridge | straight | 186 |  |  |
| 20-460, 20-461, 20-462, 20-464 | S124T deck girder bridge | straight | 124 |  |  |
| 20-505 | R249V-45 viaduct | curve |  | 249 | 45 |
| 20-510 | R282V-45 viaduct | curve |  | 282 | 45 |
| 20-511 | viaduct, concrete tie | curve |  | 282 | 45 |
| 20-520 | R315V-45 viaduct | curve |  | 315 | 45 |
| 20-521 | viaduct, concrete tie | curve |  | 315 | 45 |
| 20-530 | R348V-45 viaduct | curve |  | 348 | 45 |
| 20-532 | viaduct, concrete tie | curve |  | 348 | 45 |
| 20-531 | R348V-30 viaduct | curve |  | 348 | 30 |
| 20-540 | R381V-30 viaduct | curve |  | 381 | 30 |
| 20-465 to -468 | R448-15 curved deck girder bridge | curve |  | 448 | 15 |
| 20-470 to -473 | R481-15 curved deck girder bridge | curve |  | 481 | 15 |
| 20-421 | S124SGLV signal viaduct base | no track | **omit**: carries no rails |  |  |

Colours: 20-429 red-brown; 430/450/460 red; 431/451/461 green; 432/452/462 grey; 433/453 silver; 434/454/464 black; 465/470 red; 466/471 green; 467/472 grey; 468/473 light green.

### 1.5 Turntable

Source: K1 pp. 9, 19. 20-283: turntable diameter 160 (bridge), housing diameter 217, tracks every 10°. Page 9 dimensions 248 from the centre to the outer end of a straight extension track, "S140D" (217/2 + 140 = 248.5). Model it as ends at radius 248 every 10°, with a 160 bridge. The extension sets 20-284, 20-285, 20-286 stay inside that model. The curved extension (labelled R678-10 on p. 9) is **omitted**: its ends are not dimensioned. The R381-10° curves in set 20-286 are ordinary curves without a number.

| Number | Name | Kind | L | R | θ |
|---|---|---|---|---|---|
| 20-283 | electric turntable, 36 positions at 10° `der` | turntable | end radius 248 |  | 10 pitch |

## 2. N Unitrack, double track

Two parallel tracks 33 apart (K1 pp. 8, 20). Local frame: right-hand track from (0, 0), left-hand track from (0, 33). A double piece has four ends and two routes; joining one end normally joins its neighbour.

### 2.1 Double straights

Source: K1 pp. 20, 22-23. End positions follow from length and spacing.

| Number | Name | Kind | L | R | θ |
|---|---|---|---|---|---|
| 20-004 | WS248PC | double straight | 248 |  |  |
| 20-012 | WS186PC | double straight | 186 |  |  |
| 20-023 | WS124PC | double straight | 124 |  |  |
| 20-042 | WS62PC | double straight | 62 |  |  |
| 20-043 | WS62FPC feeder + WS62PC (two pieces) | double straight | 62 each |  |  |
| 20-006 | WS248S slab | double straight | 248 |  |  |
| 20-014 | WS186S slab | double straight | 186 |  |  |
| 20-025 | WS124S slab | double straight | 124 |  |  |
| 20-044 | WS62S slab | double straight | 62 |  |  |
| 20-049 | WS62FS feeder + WS62S (two pieces) | double straight | 62 each |  |  |
| 20-401 | WS248VS viaduct | double straight | 248 |  |  |
| 20-411 | WS186VS viaduct | double straight | 186 |  |  |
| 20-422 | WS124VS viaduct | double straight | 124 |  |  |
| 20-436 to -439 | WS248T truss bridge | double straight | 248 |  |  |
| 20-455 to -458 | WS186T girder bridge | double straight | 186 |  |  |

### 2.2 Double curves

Concentric arcs. Source: K1 pp. 21-23; radii and angles dimensioned on p. 8. In the frame above, the outer arc is the right-hand track when the piece curves left.

| Number | Name | Kind | L | R | θ |
|---|---|---|---|---|---|
| 20-185 | WR480/447-45PC | double curve |  | 480 / 447 | 45 |
| 20-181 | WR414/381-45PC | double curve |  | 414 / 381 | 45 |
| 20-183 | WR315/282-45PC | double curve |  | 315 / 282 | 45 |
| 20-187 | WR414/381-45S slab | double curve |  | 414 / 381 | 45 |
| 20-544 | WR414/381-45VS viaduct | double curve |  | 414 / 381 | 45 |
| 20-186 | WR480/447-22.5PCAL + AR easement pair | double curve |  | 480 / 447 `der` | 22.5 |
| 20-182 | WR414/381-22.5PCAL + AR easement pair | double curve |  | 414 / 381 `der` | 22.5 |
| 20-184 | WR315/282-22.5PCAL + AR easement pair | double curve |  | 315 / 282 `der` | 22.5 |
| 20-188 | WR414/381-22.5SAL + SAR slab easement pair | double curve |  | 414 / 381 `der` | 22.5 |
| 20-545 | WR414/381-22.5VSAL + VSAR viaduct easement pair | double curve |  | 414 / 381 `der` | 22.5 |

**Easement pairs.** "Easement" here means superelevation ramping up, not a plan transition. Page 8 draws AL (22.5°), a 45° piece and AR (22.5°) as one unbroken pair of concentric arcs filling 90° about one centre. So each piece is a plain 22.5° double arc in plan. Whether the rails deviate slightly between the ends is not published. Load AL and AR as two separate parts (`20-182/AL`, `20-182/AR`); they differ only in which end is level: AL is entered from the level end when curving left, AR when curving right.

### 2.3 Widening sections and crossovers

Frame: narrow end first, x along the piece, y to the left. All four end positions are certain, as length and spacings are published; the shape between them is derived.

| Number | Name | Kind | L | R | θ |
|---|---|---|---|---|---|
| 20-051 | WA310PC-L widening, 33 to 66 | widening | 310; straight track (0,0)-(310,0); other (0,33)-(310,66) | 718 `der` | 10.50 `der` |
| 20-052 | WA310PC-R widening, 33 to 66 | widening | 310; straight track (0,0)-(310,0); other (0,−33)-(310,−66) | 718 `der` | 10.50 `der` |
| 20-210 | WX310 double crossover | double crossover | 310; tracks at 0 and 33; two diagonals | 718 `der` | 10.50 `der` |
| 20-230 | SX248L single crossover, left | single crossover | 248; tracks at 0 and 33; diagonal (0,0)-(248,33) | 474.2 `der` (nominal 481) | 15.16 `der` (nominal 15) |
| 20-231 | SX248R single crossover, right | single crossover | 248; tracks at 0 and 33; diagonal (0,33)-(248,0) | 474.2 `der` (nominal 481) | 15.16 `der` (nominal 15) |

- **310 mm S-curve** (both widening pieces and both crossover diagonals): arc R 718 / 10.5004°, straight 49.12, opposite arc R 718 / 10.5004°. It satisfies 310 and 33 exactly. The p. 9 outlines were measured at R 718-738, 10.2-10.3° and a 52 mm middle straight. Earlier plan sheets and section 3 implied a 15° crossing or R 228 arcs; both are wrong. The diagonals cross at 21.0° in the middle of the piece.
- **248 mm single crossover**: Kato calls it #4. Two R481-15° arcs give 248.98 by 32.78, not exactly 248 by 33. To keep exact ends use two equal arcs with R = (248² + 33²)/(4 · 33) = 474.19 and θ = 2 arctan(33/248) = 15.16°. The outlines measure R 468-489 and 14.8-15.1°.
- **Handedness**: 20-230 crosses from the right-hand to the left-hand track in the direction of travel (p. 18 photograph), 20-231 the reverse. For 20-052, seen from the narrow end, the right-hand track moves out.

## 3. N turnouts and crossings

Source: K1 pp. 18, 31 and drawings pp. 8-9; K2.

| Number | Name | Kind | L | R | θ |
|---|---|---|---|---|---|
| 20-202 / 20-203 | EP718-15L / R, #6 | turnout left / right | 186 | 718 | 15 |
| 20-214 / 20-215 | EP718-15L / R, #6 synthetic tie | turnout left / right | 186 | 718 | 15 |
| 20-220 / 20-221 | EP481-15L / R, #4 | turnout left / right | 126 `der` | 481 | 15 |
| 20-222 | EP481-15Y, #2 wye | wye | 124 | 481 | 2 × 15 |
| 20-240 / 20-241 | EP150-45L / R (Compact) | turnout left / right | 124 | 150 | 45 |
| 20-300 / 20-301 | X15L / X15R | crossing left / right | 186; second route 192.56 `der` |  | 15 |
| 20-320 | X90 with four S45 | crossing | 124 both |  | 90 |
| 20-320/X90 | X90 core alone | crossing | 33 both |  | 90 |

**#4 is 126 long: settled.** K1 p. 8 prints one dimension, 248, across EP481-15R + S60L + S62, so the turnout is 248 − 60 − 62 = 126. The outline of the turnout in that drawing measures 125.9. Page 9 repeats the same chain many times. It stays `der` only because Kato never prints "126" itself. Retailers' 124 is a rounding; their 186 is turnout plus S60 (126 + 60), which is how p. 18 photographs it.

**#2 wye is 15° each side: settled.** K1 p. 8 dimensions it at 15° on the R 481 circle between the #4 and R481-15, and p. 9 shows it with R481-15 both sides giving 66 spacing and with R249-15 giving 49.5. Computed: 65.56 and 49.75. With 19° the first would be about 105. The "19" on the NTRAK sheet [K4] is an error (19 in is the radius). Each branch ends at (124.49, ±16.39), so the 124 on p. 18 is the along-track length. There is no through route: L is overall length.

**15° crossing.** 186 is the straight route. The other route's ends lie level with those of the first, so it is 186/cos 15° = 192.56 long, crossing at mid-length. The p. 8 outline measures 191.9 at 14.8°. Section 3 had 186 for both; that is replaced.

**90° crossing.** 20-320 is a 33 core plus four S45 (45.5): 45.5 + 33 + 45.5 = 124.

**Checks for sections 1-3** (computed):

| Combination | Computed | Kato |
|---|---|---|
| 8 × 45°, 12 × 30°, 24 × 15°, 16 × 22.5° | closes, error < 0.001 | circle |
| Radii 117, 150, 183 ... 381, 414, 447, 480 | steps 33 | 33 |
| 20-852 oval, R315: 682 + 630 + 25 | 1337 long | 1337 |
| Same, width 630 + 25 + (69 − 25)/2 | 677 | 677 |
| 20-864 oval, R282 | 1271 × 611 | 1271 × 611 |
| 20-865 oval, R348 | 1403 × 743 | 1403 × 743 |
| 20-890 Compact oval, R150 | 573 × 325 | 573 × 325 |
| Same with R183 / R117 | 639 × 391 / 507 × 259 | same |
| 20-877 slab oval, R414 outer: 620 + 828 + 25 | 1473 long | 1473 |
| #6 + R718-15 | 48.93 | 49.5 |
| #6 + S64 + R718-15 | 65.49 | 66 |
| #4 + R481-15: along, across | 248.98, 32.78 | 248, 33 |
| #4 + S64 + R481-15 | 49.34 | 49.5 |
| #4 + 2 × S64 + R481-15: along, across | 372.62, 65.91 | 372, 66 |
| #6 + X15 + #6, passing one track: along, across | 557.66, 98.77 | 558, 99 |
| R249-15 pair | 16.97 | 16.5 |
| X90 + X90 + 2 × S29 | 124.0 | 124 |

The oval widths explain the open question in section 3: the extra 22 mm is the road crossing 20-027-1, 69 wide, projecting past the 25 mm roadbed on one side. (The catalogue's 753 width for 20-877 does not match its own R414 circle, 853; probably a misprint.)

Kato's own plans carry misfits up to about 1.0 mm along and 0.6 mm across. Fit tolerance must be at least 1.0 mm for this library.

## 4. HO Unitrack (gauge 16.5, code 83)

Track spacing 60. Roadbed 42 wide. Source: K1 pp. 34-42; dimensioned drawing p. 34. Do not mix with N Unitrack.

### 4.1 Straights

| Number | Name | Kind | L | R | θ |
|---|---|---|---|---|---|
| 2-180 | S369 | straight | 369 |  |  |
| 2-181 | S369PC concrete tie | straight | 369 |  |  |
| 2-150 | S246 | straight | 246 |  |  |
| 2-152 | S246PC concrete tie | straight | 246 |  |  |
| 2-151 | S246F feeder | straight | 246 |  |  |
| 2-153 | S246FPC concrete tie feeder | straight | 246 |  |  |
| 2-160 | S227 | straight | 227 |  |  |
| 2-130 | S174 | straight | 174 |  |  |
| 2-193 | S149 | straight | 149 |  |  |
| 2-140 | S123 | straight | 123 |  |  |
| 2-141 | S123PC concrete tie | straight | 123 |  |  |
| 2-142 | S123RE rerailer | straight | 123 |  |  |
| 2-143 | S123U uncoupler | straight | 123 |  |  |
| 2-601 | S123SGL signal | straight | 123 |  |  |
| 2-120 | S114 | straight | 114 |  |  |
| 2-192 | S97, #6 auxiliary | straight | 97 |  |  |
| 2-111 | S94 | straight | 94 |  |  |
| 2-105 | S60 | straight | 60 |  |  |
| 2-194 | S212S expansion | adjustable straight | 212 to 252 |  |  |
| 2-170 | S109B bumper | buffer stop | 109 overall |  |  |
| 2-001 | flex, concrete ties | flex | max 900 |  |  |
| 2-099 | roadbed joiner to flex | adapter | **omit**: length not published |  |  |

### 4.2 Curves

| Number | Name | Kind | L | R | θ |
|---|---|---|---|---|---|
| 2-280 | R370-22.5 | curve |  | 370 | 22.5 |
| 2-260 | R430-22.5 | curve |  | 430 | 22.5 |
| 2-270 | R490-22.5 | curve |  | 490 | 22.5 |
| 2-210 | R550-22.5 | curve |  | 550 | 22.5 |
| 2-220 | R610-22.5 | curve |  | 610 | 22.5 |
| 2-230 | R670-22.5 | curve |  | 670 | 22.5 |
| 2-240 | R730-22.5 | curve |  | 730 | 22.5 |
| 2-241 | R730-22.5PC superelevated | curve |  | 730 | 22.5 |
| 2-242 | R730-22.5PCAL + AR easement | curve |  | 730 `der` | 22.5 |
| 2-250 | R790-22.5 | curve |  | 790 | 22.5 |
| 2-251 | R790-22.5PC superelevated | curve |  | 790 | 22.5 |
| 2-252 | R790-22.5PCAL + AR easement | curve |  | 790 `der` | 22.5 |
| 2-290 | R867-10 | curve |  | 867 | 10 |
| 2-321 | R1546-11.25PC | curve |  | 1546 | 11.25 |
| 2-331 | R1606-11.25PC | curve |  | 1606 | 11.25 |

Easement pieces are plain arcs in plan, for the reason given in 2.2: p. 34 draws them on the same circle. (The 2013 sheet prints 550 mm beside 2-240 and 2-290; the drawings and inch sizes show 730 and 867.)

### 4.3 Turnouts and crossing

| Number | Name | Kind | L | R | θ |
|---|---|---|---|---|---|
| 2-860 / 2-861 | EP867L / R, #6 electric, body only | turnout left / right | 249 `der` (tail 97 `der`) | 867 | 10 |
| 2-862 / 2-863 | HP867L / R, #6 manual | turnout left / right | 343 (tail 194 `der`) | 867 | 10 |
| 2-852 / 2-853 | HP550L / R, #4 manual, body only | turnout left / right | 185 (lead 0.94 `der`) | 550 | 19 `der` |
| 2-850 / 2-851 | EP550L / R, #4 electric, body only (superseded) `mir` | turnout left / right | 185 (lead 0.94 `der`) | 550 | 19 `der` |
| 2-840 / 2-841 | HP490L / R manual | turnout left / right | 246 (lead 3.0 `der`) | 490 | 22.5 `der` |
| 2-401 | X90 | crossing | 60 both |  | 90 |

**#6.** The electric turnout is sold as a 492 set: body, S94, S97, S149 and R867-10 (pp. 34, 42), so the body is 492 − 149 − 94 = 249. The branch is R 867 / 10° plus a straight tail. Kato's 60 spacing needs a total straight of 194 between the two 10° arcs; S97 supplies half, so the body's tail is 97. The manual turnout is one moulding with both auxiliary pieces built in: L 343 = 249 + 94, tail 194. Branch ends: body (246.08, 30.02), manual (341.61, 46.86).

**#4.** The top drawing on p. 34 prints the chain 185 | 175 | 246 | 114 | 61 | 185. The body is therefore 185, followed by the cut-side piece S61L or S61R and S114 (185 + 61 = 246; + 114 = 360). The branch is followed by R550-3.5 and R550-15.5, together 19°, back to parallel; hence 19°. Both give 59.93 spacing. The lead of 0.94 makes two turnouts back to back measure exactly 360, as set 3-113 states. K1 describes the manual 2-852/853; the electric 2-850/851 is absent from the 2026 catalogue but listed in [K3] at 246, i.e. with S61, and p. 34 still labels its drawings EP550. Treat them as the same geometry; do not offer 2-850/851 by default.

Pieces in the turnout boxes without order numbers: S61L, S61R (61, one side cut), R550-3.5 and R550-15.5. Offer them as ids `2-852/S61L`, `2-853/S61R`, `2-852/R550-3.5`, `2-852/R550-15.5`: without them a #4 cannot be returned to parallel. On p. 34 the left turnout takes S61L and the right one S61R, unlike the N naming.

**R 490.** Angle from the drawings that pair it with R490-22.5. The lead of 3.0 satisfies three separate dimensions (381, 492 and 606).

**Checks for section 4** (computed):

| Combination | Computed | Kato |
|---|---|---|
| 16 × 22.5°, 36 × 10°, 32 × 11.25° | closes, error < 0.001 | circle |
| Radii 370 ... 790, and 1546 to 1606 | steps 60 | 60 |
| S246 at 45°, 22.5°, 67.5° | 173.95, 227.27, 94.14 | 174, 227, 94 |
| R867-10, 2 × S97, R867-10: along, across | 492.16, 60.03 | 492, 60 |
| #6 to #6 crossover (same sum) | 492.16, 60.03 | 492, 60 |
| #6 with 2 × S174 inserted, R867-10 | 120.46 | 120 |
| #4 to #4 crossover | 360.00, 59.93 | 360, 60 |
| #4 + R550-3.5 + R550-15.5 | 359.06, 59.93 | 360, 60 |
| R490 turnout pair | 381.03, 74.60 | 381, 75 |
| R490 turnout + R490-22.5 + S114 | 492.03, 74.60 | 492, 75 |
| Same with S123 instead of S114, before the curve | 491.67, 121.67 | 492, 122 |
| R1546-11.25 + R1606-11.25 | 614.92, 60.56 | 615, 60 |
| 3-111 oval, R730: 984 + 1460 + 42 | 2486 × 1502 | 2486 × 1502 |
| 3-115 oval, R550 | 2126 × 1142 | 2126 × 1142 |
| 3-105 oval, R670 | 2366 × 1382 | 2366 × 1391 |

(The 1391 is probably a misprint; the other two ovals and its own length fit.)

## 5. Unitram N street track (gauge 9)

Track spacing 25; plates 62 wide. Source: K1 pp. 9, 28-30. Frame: right-hand track (0, 0), left-hand track (0, 25).

| Number | Name | Kind | L | R | θ |
|---|---|---|---|---|---|
| 40-014 / 40-014-E | TWS186 | double straight, spacing 25 | 186 |  |  |
| 40-024 / 40-024-E | TWS124 | double straight, spacing 25 | 124 |  |  |
| 40-033 / 40-033-E | TWS62 | double straight, spacing 25 | 62 |  |  |
| 40-025 | TWA124PC, to Unitrack | double straight, spacing 25 to 33 | 124 |  |  |
| 40-103 / 40-103-E | TWR180L | double curve left, spacing 25 to 33 | see below | 180 nominal; 182.85 / 177.15 `der` | 45 |
| 40-104 / 40-104-E | TWR180R | double curve right, spacing 25 to 33 | see below | 180 nominal; 182.85 / 177.15 `der` | 45 |
| 40-301 / 40-301-E | TW-X90 | double crossing, spacing 25 | 62 both `der` |  | 90 |
| 40-212 / 40-212-E | TWEP180L | double turnout left | **omit**: branch end positions not published | 180 | 45 |
| 40-213 / 40-213-E | TWEP180R | double turnout right | **omit**: as above | 180 | 45 |

**TWA124PC.** 25 spacing at one end, 33 at the other (p. 9). Drawn symmetrically: each track moves out 4 mm. Ends (0, 0), (0, 25), (124, −4), (124, 29). The path between is an S-curve; use two equal arcs with R = (124² + 4²)/(4 · 4) = 962 `der`.

**TWR180.** Published: R 180 nominal, 45°, spacing 25 at the straight end and 33 at the 45° end, where it mates with ordinary double Unitrack (p. 9). Two pieces, one left and one right, meet at their 45° ends to make a street corner.

Derivation. Put a corner in a 248 square (186 plate + 62 plate) with the tracks 18.5 and 43.5 from its outer edges. By symmetry each track is a straight a followed by an arc R with a + R = 229.5 (outer) or 204.5 (inner). Spacing at the diagonal is 25√2 − 0.4142(R_outer − R_inner) = 33, so the radii differ by 5.69. Centring them on the nominal 180 gives the table's values:

| Track | Lead a | R | End (f, inward offset), from its own start |
|---|---|---|---|
| Outer | 46.65 | 182.85 | (175.94, 53.56) |
| Inner | 27.35 | 177.15 | (152.61, 51.89) |

The p. 9 outlines measure leads 46.3 and 27.2 and radii 184 and 177.5, which confirms it. The end positions depend mainly on the published 25, 33 and 45°; splitting the radii differently by ± 1 mm moves an end by about 0.3 mm. For TWR180R the outer track is the left-hand one; mirror for TWR180L.

**TW-X90.** Two double tracks at right angles, all centred in a 62 square: ends at ±31 along and ±12.5 across. Length and spacing are published; the centring is derived from the equal plate widths.

**TWEP180.** The catalogue shows both tracks of the plate branching at 45°, but only in a small undimensioned pictogram whose proportions do not agree with the 33 spacing. The 186 straight routes alone would be misleading, so leave it out.

Road plates (41-101, 41-101-E, 41-102-E, 41-103-E) carry no track.

**Checks** (computed): TWR180 end spacing 33.00 and both ends on the same 45° line (error < 0.01); right + left mirror piece turn 90° and return to spacing 25; TWA124PC 25 + 2 · 4 = 33; TWS186 + TWS62 + TWS186 = 434, Kato's plate size for the sets.

## 6. Narrow gauge Unitrack (H0e / OO-9, gauge 9)

Source: K1 p. 32. Same joiners and gauge as N, but its own scale; allow joining to N Unitrack only as "mixed track".

| Number | Name | Kind | L | R | θ |
|---|---|---|---|---|---|
| 52-120 | NS124 | straight | 124 |  |  |
| 52-140 | NS62 | straight | 62 |  |  |
| 52-141 | NS62F feeder | straight | 62 |  |  |
| 52-220 | NR183-45 | curve |  | 183 | 45 |
| 52-250 | NR481-15 (the caption wrongly repeats "183, 45") | curve |  | 481 | 15 |
| 52-300 / 52-301 | NEP481-15L / R, #4 | turnout left / right | 126 `der`, assumed equal to N #4 | 481 | 15 |

The photograph shows the turnout with the same loose cut-side piece as the N #4, and the name gives the same radius and angle. The 126 is an assumption: show it as unverified. Check: 8 × NR183-45 closes.

## 7. Left out

- **Omitted for lack of published end positions**: 40-212, 40-213 and their E versions; curved turntable extension; roadbed joiners 20-099 and 2-099.
- **No rails**: 20-421, piers, road plates, catenary.
- **No order number found, so not listed as parts**: the double-track viaduct pieces with concrete ties drawn on p. 8 (WS248VPC, WS186VPC, WS124VPC, WR414/381-22.5VPC), which appear only inside set 20-871, and the ramp in pier set 23-048 (double, 186 long).
- **Old numbers not in the 2026 catalogue** were not collected, except 2-850/851.

## 8. Count

One count per order number or separately listed id. Status is that of the weakest value in the row.

| Group | pub | mir | der | omit | total |
|---|---|---|---|---|---|
| N straights | 25 | 0 | 0 | 0 | 25 |
| N end pieces | 8 | 0 | 2 | 1 | 11 |
| N curves | 19 | 0 | 0 | 0 | 19 |
| N single viaducts and bridges | 40 | 0 | 0 | 1 | 41 |
| N turntable | 0 | 0 | 1 | 0 | 1 |
| N double straights | 21 | 0 | 0 | 0 | 21 |
| N double curves | 5 | 0 | 5 | 0 | 10 |
| N widening and crossovers | 0 | 0 | 5 | 0 | 5 |
| N turnouts and crossings | 9 | 0 | 4 | 0 | 13 |
| HO straights | 21 | 0 | 0 | 1 | 22 |
| HO curves | 13 | 0 | 2 | 0 | 15 |
| HO turnouts and crossing | 1 | 2 | 8 | 0 | 11 |
| Unitram | 7 | 0 | 6 | 4 | 17 |
| Narrow gauge | 5 | 0 | 2 | 0 | 7 |
| **All** | 174 | 2 | 35 | 7 | 218 |
