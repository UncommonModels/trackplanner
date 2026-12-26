# Track geometry data

Dimensions in mm and degrees, taken from manufacturers' catalogues, product pages and plan sheets. No planner library was used. Sources are abbreviated [K1], [P1]... and listed under each system.

**Status.** `pub` = stated by the manufacturer in the source named. `mir` = manufacturer's document or page seen through a dealer mirror or search extract. `ret` = stated only by a retailer. `der` = derived here, with the reasoning given. Load `pub`, `mir` and `der` rows; show `der` and `ret` as unverified in the UI. Do not load rows marked **omit**.

**Reading the tables.** L = overall length of the straight route; R = centre-line radius; θ = angle turned. Turnouts use the model of `spec.md` 4.3 with lead a = 0 and tail t = 0 (curve starts at the toe, ends at the branch end) unless noted. This model is an inference: catalogues give L, R, θ but seldom say where the curve begins. The checks show that it reproduces the systems' own grids. Handed parts: L/R part numbers are mirrors.

## 1. Piko A-Track, H0 (gauge 16.5): complete, best data

Source [P1]: Piko A-Track brochure 99556, https://vasutmodell.com/pics/h0-piko-a-sinrendszer-geometriaja-338456.pdf (dealer mirror). Status `mir` unless noted. Track spacing 61.88. Grid length 470.

| Number | Name | Kind | L | R | θ |
|---|---|---|---|---|---|
| 55200 | G239 | straight | 239.07 | | |
| 55201 | G231 | straight | 230.93 | | |
| 55202 | G119 | straight | 119.54 | | |
| 55203 | G115 | straight | 115.46 | | |
| 55204 | G107 | straight | 107.32 | | |
| 55205 | G62 | straight | 61.88 | | |
| 55207, 55208 | adapter | straight | 61.88 | | |
| 55209 | G940 | flex | max 940 | min advised 358 | |
| 55211 | R1 | curve | | 360 | 30 |
| 55212 | R2 | curve | | 421.88 | 30 |
| 55213 | R3 | curve | | 483.75 | 30 |
| 55214 | R4 | curve | | 545.63 | 30 |
| 55219 | R9 | curve | | 907.97 | 15 |
| 55251 | R1 short | curve | | 360 | 7.5 |
| 55252 | R2 short | curve | | 421.88 | 7.5 |
| 55220 / 55221 | WL / WR | turnout left / right | 239.07 | 907.97 | 15 |
| 55226 | WY | wye | | 907.97 | 2 × 15 |
| 55225 | W3 | three-way | 239.07 | 907.97 | 15 left, 15 right |
| 55224 | DKW | double slip | 239.07 | 907.97 `der` | 15 |
| 55240 | K15 | crossing | 239.07 both | | 15 |
| 55241 | K30 | crossing | 119.54 both | | 30 |
| 55222 / 55223 | BWL / BWR | curved turnout, R2 to R3 | offset 61.88 `der` | 421.88 both | 30 `ret` |
| 55227 / 55228 | BWL-R3 / BWR-R3 | curved turnout, R3 to R4 | offset 61.88 `der` | 483.75 both | 30 `der` |

Derivations. Slip radius: (L/2)/tan 7.5° = 907.96, equal to R9. Curved turnouts: both routes have the stated radius; the outer route must end on the next larger concentric curve, which requires a straight of one track spacing before it (local frame: s = 61.88). The brochure drawings were not dimensioned for this.

**Checks (tolerance 0.02 mm).**
- 12 × 30° of any of R1-R4 closes a circle.
- R2 − R1 = 61.88; R3 − R2 = 61.87; R4 − R3 = 61.88.
- 55220 + 55219 (counter-curve): 470.00 along, 61.88 across; and 55200 + 55201 = 470.00.
- 239.07 · cos 15° = 230.92 (G231), · sin 15° = 61.88 (G62). 119.54 · cos 30° = 103.52.
- 2 · 907.97 · tan 7.5° = 239.07 = turnout length.

## 2. Märklin C-Track, H0 (gauge 16.5): solid, slim curved turnouts missing

Sources: [M1] part lists in Märklin Magazin plans, https://www.maerklin.de/fileadmin/media/journal/maerklin-magazin/2024/Gleisplaene_Maerklin-Magazin_02-2024.pdf (and the other 2023-2025 issues); [M2] https://maerklin.de/fileadmin/media/service/faq/Technik-Tipp-406.pdf; [M3] plan brochure https://static.maerklin.de/damcontent/61/a2/61a276495a4cc96ef1a036e8826a389e1768493727.pdf; [M4] product pages https://www.maerklin.de/en/products/details/article/NUMBER and https://www.maerklinshop.de/en/maerklin/gauge-h0/railtracks/c-gauge/51239/crossing. Status `pub` unless noted. Newer brochures show the same pieces with 62xxx numbers (e.g. 62188 for 24188).

Spacing: 77.5 for R1-R2-R3 and standard turnouts; 64.3 for R3-R4-R5 and slim turnouts. Grid length 360. Three-rail system: do not allow joining to two-rail H0 without "mixed track".

| Number | Kind | L | R | θ |
|---|---|---|---|---|
| 24064 | straight | 64.3 | | |
| 24071 | straight (removable ballast) | 70.8 | | |
| 24077 | straight | 77.5 | | |
| 24094 | straight | 94.2 | | |
| 24172 | straight | 171.7 | | |
| 24188 | straight | 188.3 | | |
| 24229 | straight | 229.3 | | |
| 24236 | straight | 236.1 | | |
| 24360 | straight | 360 | | |
| 24977, 24978 | buffer stop | 77.5 | | |
| 24997 | uncoupler `ret` | 94.2 | | |
| 24107 / 24115 / 24130 | curve R1 | | 360 | 7.5 / 15 / 30 |
| 24206 / 24207 / 24215 / 24224 / 24230 | curve R2 | | 437.5 | 5.7 / 7.5 / 15 / 24.3 / 30 |
| 24315 / 24330 | curve R3 | | 515 | 15 / 30 |
| 24430 | curve R4 | | 579.3 | 30 |
| 24530 | curve R5 | | 643.6 | 30 |
| 24912 | curve, slim | | 1114.6 | 12.1 `ret` |
| 24611 / 24612 | turnout left / right | 188.3 | 437.5 | 24.3 `ret` |
| 24711 / 24712 | slim turnout left / right | 236.1 | 1114.6 | 12.1 |
| 24671 / 24672 | curved turnout R1 to R2 | offset 77.5 `der` | 360 both | 30 `der` |
| 24630 | three-way | 188.3 | 437.5 `der` | 24.3 left, right `der` |
| 24624 | double slip | 188.3 | 437.3 `der` | 24.3 |
| 24720 | slim double slip | 236.1 | 1114 `der` | 12.1 `der` |
| 24640 | crossing | 188.3 both | | 24.3 |
| 24740 | slim crossing | 236.1 both | | 12.1 `der` |
| 24649 | crossing | 103.3 both | | 48.6 |
| 24771 / 24772 | slim curved turnout, R 515 | | | **omit**: offset and second route not sourced |

**Checks (tolerance 0.1 mm unless noted).**
- 12 × 30° closes. R steps 77.5, 77.5, 64.3, 64.3.
- 24224 + 24206 = 30.0°.
- 24611 + 24224: 360.08 along (24188 + 24172 = 360.0), 77.52 across (77.5).
- 24711 + 24071 + 24912: 536.5 along (24236 + 24229 + 24071 = 536.2, tolerance 0.4), 64.37 across (64.3).
- 2R tan(θ/2): 188.4 against 188.3; 236.3 against 236.1 (tolerance 0.2).
- 48.6 = 2 × 24.3.

## 3. Kato Unitrack, N (gauge 9): solid, two turnouts uncertain

Sources: [K1] official catalogue https://katousa.com/wp-content/uploads/2026/11/USA_unitrack_01-48-pages-seperate.pdf; [K2] geometry sheets https://katousa.com/wp-content/uploads/2025/11/ : `N-plan-6-turnouts-1.pdf`, `N-plan-4-turnouts.pdf`, `N-plan-15-crossings-1.pdf`, `N-plan-90-crossing.pdf`, `N-plan-double-crossover-with-6.pdf`; [K3] NTRAK sheet https://www.nrail.org/resources/Documents/tNt/T-TRAK%20TipsNTechniques/TNT%20Unitrack%20Turnouts.pdf. Status `pub` unless noted. Code 80. Track spacing 33. Roadbed width 25.

| Number | Name | Kind | L | R | θ |
|---|---|---|---|---|---|
| 20-000 | S248 | straight | 248 | | |
| 20-010 | S186 | straight | 186 | | |
| 20-020 | S124 | straight | 124 | | |
| 20-026 | rerailer | straight | 124 | | |
| 20-030 | S64 | straight | 64 | | |
| 20-040 | S62 | straight | 62 | | |
| 20-041 | S62F feeder | straight | 62 | | |
| 20-045 | S62J | straight | 62 | | |
| 20-050 | expansion | adjustable straight | 78-108 `der` from 3 to 4¼ in | | |
| 20-101 / 20-100 | R249 | curve | | 249 | 15 / 45 |
| 20-111 / 20-110 | R282 | curve | | 282 | 15 / 45 |
| 20-121 / 20-120 | R315 | curve | | 315 | 15 / 45 |
| 20-130 | R348-30 | curve | | 348 | 30 |
| 20-132 | R348-45 | curve | | 348 | 45 (one catalogue row says 15; the piece's abbreviation and text say 45) |
| 20-140 | R381-30 | curve | | 381 | 30 |
| 20-160 | R481-15 | curve | | 481 | 15 |
| 20-150 | R718-15 | curve | | 718 | 15 |
| 20-171 / 20-170 | R216 | curve | | 216 | 15 / 45 |
| 20-172 | R183-45 | curve | | 183 | 45 |
| 20-174 | R150-45 | curve | | 150 | 45 |
| 20-176 | R117-45 | curve | | 117 | 45 |
| 20-202 / 20-203 | #6 | turnout left / right | 186 | 718 | 15 |
| 20-220 / 20-221 | #4 | turnout left / right | **126** `der` | 481 | 15 |
| 20-300 / 20-301 | 15° crossing | crossing left / right | 186 both | | 15 |
| 20-320 | 90° crossing | crossing | 124 both | | 90 |
| 20-210 | WX310 | double crossover | 310, spacing 33 | | 15 |
| 20-222 | #2 wye | wye | 124 `ret` | 481 | **omit**: sources disagree on 15 or 19 |

Assorted short straights of 29 and 45.5 mm exist; individual numbers were not captured.

Double track (two parallel routes, 33 apart; optional): straights 20-004 248, 20-012 186, 20-023 124, 20-042 62; curves 20-181 R 414/381, 20-183 R 315/282, 20-185 R 480/447, each 45°. Superelevated easement sets 20-182/184/186 (22.5°), widening pieces 20-051/052 (310; 33 to 66) and crossovers 20-230/231 (248): **omit**, inner geometry not given.

**The #4 turnout.** Retailers say 124 (some 186). Kato's own sheets only work with 126: 126 + 60 + 62 = 248 against 2 · 481 · sin 15° = 248.98; the pack also contains a 60 mm straight and an R481-15 curve. Correct this value if a measured one becomes available.

**Double crossover.** Its end positions are certain (two parallel 310 straights, 33 apart), but the curve radius is not published, and R 718 with a full 15° turn does not fit (2 · 718 · (1 − cos 15°) = 48.9, more than 33). Until measured, draw each diagonal centred in the piece as straight, 15° arc, 67.5 straight at 15°, 15° arc back, straight, with arc tangent length 30 (R = 30/tan 7.5° = 227.9), status `der`. Only the drawn shape and the route length depend on this.

**Checks.**
- 8 × 45°, 12 × 30°, 24 × 15° close (0.01 mm).
- Radii 183, 216, 249, 282, 315, 348, 381 and 414, 447, 480 step by 33.
- Oval of 4 × S248, 2 × S124, 2 × S62 and 8 × R315-45: outline length 1337 including 25 roadbed, equal to Kato's figure. (Outline width computes to 655; Kato's text says 677; unexplained.)
- #6 + R718-15: 48.93 across; Kato's nominal 49.5. With S64 between: 65.49; nominal 66.
- #4 + R481-15: 32.78 across; nominal 33 (within Unitrack's play). This system needs fit tolerance ≥ 1.0 mm to close some of Kato's own plans.

## 4. Peco Setrack, OO/HO code 100 (gauge 16.5): good

Source: product pages on peco-uk.com, status `mir`: the site refuses automated access, so values come from search extracts of the pages. Paths below follow https://peco-uk.com . Spacing 67 (https://www.scalemodelscenery.co.uk/blogs/articles/how-far-apart-should-oo-gauge-double-tracks-be).

| Number | Kind | L | R | θ | Page |
|---|---|---|---|---|---|
| ST-200 | straight | 168 | | | /products/st200-peco-setrack-oo-ho-track-c100-standard-straight |
| ST-201 | straight | 335 | | | /products/st201-peco-setrack-oo-ho-track-c100-double-straight |
| ST-202 | straight | 79 | | | /en-us/products/short-straight-2 |
| ST-203 | straight | 41 | | | /en-us/collections/peco/products/special-short-straight |
| ST-220 | curve 1st | | 371 | 22.5 | /en-us/products/standard-curve-1st-radius |
| ST-221 | curve 1st | | 371 | 45 | /products/double-curve-1st-radius-2 |
| ST-222 | curve 1st | | 371 | 11.25 | /en-us/products/half-curve-1st-radius |
| ST-225 | curve 2nd | | 438 | 22.5 | /en-us/products/standard-curve-2nd-radius2 |
| ST-226 | curve 2nd | | 438 | 45 | https://railwaymodels.uk/product-peco-st-226-double-curve-2nd-radius `ret` |
| ST-227 | curve 2nd | | 438 | 11.25 | railwaymodels.uk listing `ret` |
| ST-230 | curve 3rd | | 505 | 22.5 | /en-us/products/standard-curve-3rd-radius-2 |
| ST-231 | curve 3rd | | 505 | 45 | peco-uk.com listing |
| ST-235 | curve 4th | | 571.5 | 22.5 | /en-us/products/standard-curve-4th-radius-2 |
| ST-238 | special curve | | 859.6 | 11.25 | /products/special-curve ; one extract said 571.5, see below |
| ST-240 / ST-241 | turnout right / left | 168 | 438 | 22.5 | /products/turnout-2nd-radius-right-hand ; /en-us/products/turnout-2nd-radius-left-hand |
| ST-247 | wye | 170 | 859.6 | 2 × 11.25 | /en-us/products/y-turnout-medium-radius3 |
| ST-250 | crossing | 168 (second route 168 `der`) | | 22.5 | /en-us/products/medium-crossing |
| ST-244 / ST-245 | curved turnout | | | | **omit**: length and outer route not sourced |

ST-238: 859.6 is chosen because ST-247 has the same radius and angle.

**Checks.**
- 16 × 22.5°, 8 × 45°, 32 × 11.25° close (0.01 mm).
- R steps 67, 67, 66.5.
- ST-240 + ST-225: 335.2 along (ST-201 = 335, tolerance 0.3), 66.7 across (67, tolerance 0.4).
- ST-240 branch: 167.6 along, against 168.
- ST-247 half: 859.6 · sin 11.25° = 167.7 along, 16.5 across. The stated length 170 suggests about 2 mm of straight at one end; model lead 0 and mark `der`.

## 5. Peco Setrack, N code 80 (gauge 9): usable, incomplete

Same source and caveat as section 4; status `mir`.

| Number | Kind | L | R | θ | Page |
|---|---|---|---|---|---|
| ST-1 | straight | 87 | | | /en-us/products/standard-straight |
| ST-11 | straight | 174 | | | /en-us/products/double-straight |
| ST-20 | level crossing (straight) | 87 | | | peco-uk.com listing |
| ST-3 | curve 1st | | 228 | 22.5 | number seen only as an 8-pack, ST-3003 `der` |
| ST-12 | curve 1st | | 228 | 45 | /en-us/products/double-curve-1st-radius |
| ST-14 | curve 2nd | | 263.5 | 22.5 | /en-us/products/standard-curve-2nd-radius |
| ST-15 | curve 2nd | | 263.5 | 45 | /en-us/products/double-curve-2nd-radius |
| ST-17 | curve 3rd | | 298.5 | 45 | /en-us/products/double-curve-3rd-radius |
| ST-5 | turnout right | 87 | 228 | 22.5 | /en-us/products/turnout-1st-radius-right-hand-2 |
| ST-6 | turnout left | 87 | 228 | 22.5 | mirror of ST-5 `der` |
| ST-50 | crossing right | 87 (second route `der`) | | 22.5 | /products/crossing-short-right-hand |
| ST-51 | crossing left | 87 | | 22.5 | mirror `der` |

4th radius curves exist but were not sourced: **omit**.

**Checks.** 8 × 45° closes. R steps 35.5 and 35. ST-5 + ST-3: 174.5 along (ST-11 = 174, tolerance 0.6), 34.7 across (tolerance 0.9 against 35.5).

## 6. Atlas code 80, N: thin, do not load yet

Replaced by section 3 of `track-data-more.md`.

Source: Atlas catalogue pages, https://princeton.edu/~mae412/HANDOUTS/atlas-n-code80%20(1).pdf . Published facts, for reference:

- 2501 straight 5 in (127.0). 2509 assortment 2½, 1¼, ⅝ in (63.5, 31.75, 15.9).
- Curves: 2510 (half: 2511) R 9¾ in (247.65); 2520 (half: 2521) R 11 in (279.4); 2526 R 19 in (482.6). **Arc angles are not stated.**
- Standard turnouts 2700-2703, 2750, 2751: 14.25°, replace a 5 in straight. #6 turnouts 2704-2707, 2752, 2753: 9.53°, 6¼ in (158.75). **Radius and branch length are not stated.**
- Crossings 2564 15°, 2565 20°, 2566 30°, 2567 45°, 2568 60°, 2569 90°. **Lengths are not stated.**

Only 2501 is loadable (`mir`). Check: 14.25° = 2 arctan(1/8) and 9.53° = 2 arctan(1/12), so the angles are those of true #4 and #6 frogs.

## 7. Peco Streamline code 55, N: thin, turnouts not buildable

Search extracts of peco-uk.com, status `mir`: SL-E391F small, length 123, R 305, 10°; SL-U395F medium, 137, R 457, 10°; SL-E388F large, 164, R 914, 10°. Positions of the branch ends are not published in the text (R sin 10° is only 53, 79 and 159, so there are straight leads and tails of unknown split). **Omit** the turnouts until Peco's printed templates are measured.

## 8. Generic flex track

For every gauge provide our own entry "Generic flex": gauge from `spec.md` section 9, stock length user-set (default 914 = 36 in, an ordinary retail length, not a manufacturer's figure), no minimum radius of its own. It has no manufacturer number. This makes every scale usable at once.

## 9. Not covered

Atlas code 83 H0, Roco, Fleischmann, Trix, Tillig, Bachmann, Hornby, Lionel and others: no adequate manufacturer data was gathered. Add systems later by the same method: official figures, source noted, and a closing check.
