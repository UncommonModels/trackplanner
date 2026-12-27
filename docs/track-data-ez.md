# Bachmann E-Z Track geometry data, HO and N

Same conventions as `track-data-kato.md`: mm and degrees; L = length of the straight route; R = centre-line radius; θ = angle turned; piece frame as in `spec.md` 4.3. Bachmann publishes in inches, so there is an Inches column; mm = inches × 25.4, rounded to 0.01. Retrieved 2026-12-26.

**Status.** Every row is `pub` (stated by Bachmann) unless a cell says otherwise. `der` = derived here, reason given. `ret` = measured by a hobbyist or stated by a retailer only. Do not load rows marked **omit**. Show ≈ for `der` and `ret`.

**Versions.** One geometry can have several numbers. NS = nickel silver rail on grey roadbed; ST = steel alloy rail on black roadbed; CT = nickel silver on grey roadbed with concrete ties. Load one shape and let the user pick the version; each number is still its own line in the parts list. Bulk numbers are cartons of the same piece: aliases, not parts.

**What is and is not published.** Bachmann states radii, angles (as pieces per circle), straight lengths, the geometry of the HO standard turnout, and set sizes. It does not state the length of its numbered turnouts and most crossings; users complain about this on its own forum. Those rest on hobbyist measurements and on scaled product photographs. They are the weak part of this file.

**Sources.**
- [B1] Bachmann catalogue 2024, https://resources.bachmanntrains.com/Bachmann2024/files/Bachmann_2024.pdf ; HO track on printed pages 141 to 145, N on 216 to 221. The 2022 catalogue has the same sections.
- [B2] Bachmann online store, all product pages of the HO and N E-Z Track sections, https://shop.bachmanntrains.com/ (for example `index.php?main_page=product_info&products_id=2477` for 44541).
- [B3] An early E-Z Track planning book (Robert Schleicher), scan on Bachmann's site, https://shop.bachmanntrains.com/documents/44594planningbook.pdf ; pages 12 and 14 describe the HO turnout.
- [B4] Bachmann track-plan magazine, https://resources.bachmanntrains.com/EZTrackPlans/files/data/search.html . It warns that its plans are not engineering drawings.
- [H1] Hobbyist list of HO pieces with measured lengths, on Bachmann's own forum, https://www.bachmanntrains.com/home-usa/board/index.php?msg=251783 . Its author used a planning program's part list as a checklist and measured many pieces by hand.
- [H2] Forum measurements of the HO #6 crossover, `...?msg=266081`; angles of #5 and wye, `...?msg=240031`; turnout pair spacings, `...?msg=55463`.
- [P] Product photographs on the B2 pages, taken straight down. Scaled here from the rail spacing and from a known piece in the same picture.
- [X] XTrackCAD 5.3.1 parameter files for E-Z Track, HO and N: end positions of turnouts and crossings only, added later at the project owner's request. See 2.7 for the comparison and 6 for the provenance.

**How good is [P]?** Test on the HO standard turnout, whose geometry B3 states: the photograph gives a branch end of 10.36", 2.39"; the true values are 10.50", 2.41". So allow about 0.15" lengthwise and 0.03" sideways in HO, and 0.1" and 0.03" in N.

## 1. HO (gauge 16.5, code 100)

Rail code: B1. Roadbed width 48 (1.9") `ret`: from H2, where two tracks 2 3/8" apart measure 4 1/4" over the roadbeds; the photographs give 1.9". Radius is to the track centre: an oval of 18" curves and two 9" straights is 45" × 36" on centre lines, plus roadbed 46.9" × 37.9", and Bachmann publishes 47" × 38".

Track spacing: no single value. 22" outside 18": 4" (101.6). 28" outside 26": 2" (50.8). 35.5" outside 33.25": 2.25" (57.15). Bachmann names all three as pairs for double track. #6 crossover: 2 3/8" (60.33) `ret` (H2).

CT pieces exist for a few shapes. NS, ST and CT are the same shape wherever Bachmann states a size. The only doubt is the 30° crossing, see 1.4.

### 1.1 Straights

Source: B1, B2.

| NS | ST | CT | Name | Kind | Inches | L | R | θ |
|---|---|---|---|---|---|---|---|---|
| 44584 | 44486 |  | 36" straight | straight | 36 | 914.4 |  |  |
| 44515 (bulk 44588) | 44416 (announced) |  | 18" straight | straight | 18 | 457.2 |  |  |
| 44511 (bulk 44581) | 44411 (bulk 44481) | 44711 | 9" straight | straight | 9 | 228.6 |  |  |
| 44510 | 44410 | 44710 | 9" terminal rerailer | straight | 9 | 228.6 |  |  |
| 44528 | 44428 |  | 9" rerailer | straight | 9 | 228.6 |  |  |
| 44597 |  |  | 9" power terminal, insulated gap | straight | 9 | 228.6 |  |  |
| 44548 |  |  | 9" straight, auto-reversing system | straight | 9 | 228.6 |  |  |
| 44514 |  |  | 4 1/2" straight | straight | 4.5 | 114.3 |  |  |
| 44512 | 44412 |  | 3" straight | straight | 3 | 76.2 |  |  |
| 44513 |  |  | 2 1/4" straight | straight | 2.25 | 57.15 |  |  |
| 44592/2 |  |  | 2" from assortment 44592 | straight | 2 | 50.8 |  |  |
| 44592/1.5 |  |  | 1 1/2" from assortment 44592 | straight | 1.5 | 38.1 |  |  |
| 44592/1.25 |  |  | 1 1/4" from assortment 44592 | straight | 1.25 | 31.75 |  |  |
| 44592/1 |  |  | 1" from assortment 44592 | straight | 1 | 25.4 |  |  |
| 44592/0.75 |  |  | 3/4" from assortment 44592 | straight | 0.75 | 19.05 |  |  |
| 44591 | 44491 | 44791 | Hayes bumper | buffer stop | 2.75 | 69.85 `ret`: H1 |  |  |
|  | 44474; decorated 44601 to 44607 (NS rail, black roadbed) |  | girder bridge | straight | 9 | 228.6 |  |  |
| 44593 | 44476 |  | LED bumper | buffer stop |  | **omit**: length not published |  |  |
| 44599 |  |  | sand bumper | buffer stop |  | **omit**: length not published |  |  |
|  | 44470 |  | European uncoupling track | straight |  | **omit**: length not published |  |  |
| 44579 | 44579 |  | crossing gate track | straight |  | **omit**: H1 gives 2" in one place and 9" in another post |  |  |
|  | 44473, 44478, 44479 |  | truss bridge, has its own track | straight |  | **omit**: length not published |  |  |

Two of each length come in 44592; no other source for 2" straights except the four packed with the 90° crossing. 44474: Bachmann says it has E-Z connections and spans 9", and says the same of the decorated ones. 44608 and 44609 are announced for the same series without a length. Flex: 44371, 36" (914.4) of code 100, is sold beside E-Z Track but Bachmann says it is not part of the system (no roadbed, no clips). Offer it as "Bachmann code 100 flex", not as E-Z Track.

### 1.2 Curves

Source: B1 and B2; the angle follows from the stated pieces per circle or is in the name.

| NS | ST | CT | Name | Kind | Inches | L | R | θ |
|---|---|---|---|---|---|---|---|---|
| 44505 |  |  | 15" | curve | R 15 |  | 381 | 30 |
| 44501 (bulk 44580) | 44401 (bulk 44480) | 44701 | 18" | curve | R 18 |  | 457.2 | 30 |
| 44502 | 44402 |  | 18" terminal rerailer | curve | R 18 |  | 457.2 | 30 |
| 44529 | 44429 |  | 18" rerailer | curve | R 18 |  | 457.2 | 30 |
| 44549 |  |  | 18" auto-reversing system | curve | R 18 |  | 457.2 | 30 |
| 44531 |  |  | 18" half | curve | R 18 |  | 457.2 | 15 |
| 44530 |  |  | 18" third | curve | R 18 |  | 457.2 | 10 |
| 44503 (bulk 44583) | 44403 (bulk 44483) | 44703 | 22" | curve | R 22 |  | 558.8 | 22.5 |
| 44532 |  |  | 22" half | curve | R 22 |  | 558.8 | 11.25 |
| 44519 |  |  | 26" | curve | R 26 |  | 660.4 | 18 |
| 44506 |  |  | 28" | curve | R 28 |  | 711.2 | 18 |
| 44504 |  |  | 33 1/4", 18° | curve | R 33.25 |  | 844.55 | 18 |
| 44509 |  |  | 33 1/4", 12° | curve | R 33.25 |  | 844.55 | 12 |
| 44508 |  |  | 33 1/4", 6° | curve | R 33.25 |  | 844.55 | 6 |
| 44507 |  |  | 35 1/2" | curve | R 35.5 |  | 901.7 | 18 |

### 1.3 Turnouts

All are remote-operated; there are no separate manual numbers. DCC numbers have the same shape as the plain ones. "Branch end x, y": y is positive toward the branch side; heading θ. "Drawing a, R": straight a, arc R through θ, straight to the end.

| NS | NS with decoder | Name | Kind | Inches | L | Branch end x, y | θ | Drawing a, R | Status |
|---|---|---|---|---|---|---|---|---|---|
| 44561 left, 44562 right; ST: 44461 left, 44462 right | 44130 left, 44131 right | standard, 18" | turnout | 9 | 228.6 | 266.7, 61.25 | 30 | 38.1, 457.2 | `pub` (B2, B3) |
| 44557 left, 44558 right; CT: 44757 left, 44758 right | 44139 left, 44140 right | #4 | turnout | 10 | 254 | 248.44, 40.49 | 14.25 | 37.10, 415.29 | L `ret` (H1); θ `der` from "#4"; branch end `ret` (X) |
| 44565 left, 44566 right | 44132 left, 44133 right | #5 | turnout | 11.5 | 292.1 | 288.04, 41.15 | 11.42 | 17.24, 671.07 | L `ret` (H1); θ `der` from "#5"; branch end `ret` (X) |
| 44559 left, 44560 right | 44135 left, 44136 right | #6 | turnout | 15.5 | 393.7 | 393.19, 51.31 | 9.53 | 5.18, 987.55 | L `ret` (H1); θ `der` from "#6"; branch end `der` (P) |
| 44569 | 44134 | #5 wye | wye | 11.375 | 288.93 | 288.93, ±20.57 | ±5.71 | 16.05, 1345.69 | L `ret` (H1); θ `der`: half of #5; ends `der` (P) |
| 44575 left, 44576 right | 44137 left, 44138 right | #6 single crossover, spacing 2 3/8" (60.33) | single crossover | 21.25 | 539.75 | 539.75, 60.33 | 0 | 7.86, 987.55 | L and spacing `ret` (H2); θ inside 9.53 `der` |

- **Standard turnout.** B3 says: the straight side replaces a 9" straight; the curved side replaces an 18", 30° curve plus 1 1/2" of straight. So lead 1.5", then exactly the plain curve. The branch end lies 1.5" beyond the straight end. This drawing curve is the real one, and B2 confirms the radius.
- **Angles of the numbered ones.** θ = 2 arctan(1/(2N)). H2 reports 12° for #5 and 6° each side for the wye, which agrees roughly. The angle error matters more than the length: at the end of a #6 1° is 0.2".
- **Branch lines cross the straight at** 3.56" (#4), 3.21" (#5), 3.44" (#6), 3.27" (wye), from the points end. For the #6 crossover the measured 2 3/8" and 21 1/4" give 3.55", an independent check of the #6 within 0.1".
- **Crossover length.** B2 says 21", H1 and H2 21 1/4". The longer is a direct measurement. One copy was measured at 2.28" to 2.34" spacing. The crossing track is one S; draw each half as a #6 meeting in the middle.
- **Fitter.** #4, #5 and wye are packed with one 2 1/4" straight (H1, P); the #6 also has one in its picture, length not confirmed. It is not needed for length: its roadbed can be trimmed so that two pieces fit side by side behind the frog. It goes on either leg. Do not add it automatically; show a hint "one leg needs the trimmed 2 1/4 inch piece supplied". Users also trim ordinary pieces.
- **The standard turnout is ready notched** and needs no fitter.
- **What replaces what:** standard = 9"; #4 = 9" + 1"; #5 = 9" + 1 1/2" + 1"; #6 = 9" + 4 1/2" + 2"; crossover = 18" + 2 1/4" + 1".

### 1.4 Crossings

Angles: B1. Legs cross at their middles.

| NS | ST | CT | Name | Kind | Inches | L | R | θ |
|---|---|---|---|---|---|---|---|---|
| 44540 | 44440 |  | 30° | crossing | 10 | 254, both legs `ret`: X; H1 has 11.92 |  | 30 |
| 44543 |  |  | 45° | crossing | 3 | 76.2, both legs `ret`: H1 |  | 45 |
| 44542 |  |  | 60° | crossing | 3 | 76.2, both legs `ret`: H1 |  | 60 |
| 44541 | 44441 |  | 90° | crossing | 2 | 50.8, both legs |  | 90 |

- 90°: B2 states 2" × 2", and 6" with the four 2" straights that come with it. Add those four as separate pieces.
- 45° and 60°: the photographs scale to 2.95" and 3.08".
- 30°: H1 gives 11 59/64" for NS. For ST the list has "11 15/16 or 11 1/4", so its author was unsure. Entered as equal; not proven. The photograph would give more, about 12.6", but its scale is poor.
- Older, longer 60° and 90° crossings were sold under the same two numbers (H1). Their lengths are unknown; omit.

### 1.5 Turntable and piers

| Number | Name | Kind | Values |
|---|---|---|---|
| 46298 | motorised turntable, DCC | turntable | bridge 10" (254), outside diameter 14" (355.6), 16 track positions (B2). Even spacing of 22.5° is `der` |
| 44471 | 14 graduated piers | pier set | 3 1/8" (79.4) clearance under the tallest |
| 44595 | 18 graduated piers | pier set | 3.875" (98.4) clearance under the tallest |
| 44472 | 8 tall piers | pier set | 3 1/8" (79.4) clearance |

Piers do not change the plan. The height of each step is not published, so do not fill in a height ladder; let the user set the top and spread the grade evenly.

### 1.6 Closing checks

| # | Check | Result |
|---|---|---|
| H-1 | 12 × 15"; 12 × 18"; 16 × 22"; 20 × 26", 28", 33 1/4" or 35 1/2" | closed |
| H-2 | Oval, 12 × 18" + 2 × 9" (Bachmann: 47" × 38") | closed; 46.9" × 37.9" over the roadbed |
| H-3 | Same with 4 × 9" (Bachmann: 56" × 38") | 55.9" × 37.9" |
| H-4 | Oval, 16 × 22" + 4 × 9", + 8 × 9" (Bachmann: 63" × 45", 81" × 45") | 63.9" × 45.9", 81.9" × 45.9". Bachmann rounds down here |
| H-5 | Standard turnout for a 9" straight | exact |
| H-6 | Standard turnout for one 18" curve | 1.5" too long; closes exactly with 1 1/2" (44592) in the opposite side |
| H-7 | Two standard turnouts for two adjacent 18" curves (B3) | closes exactly with 3" (44512) opposite, as B3 says |
| H-8 | Passing siding: standard turnout + 44501 the other way | spacing 4.823" (122.5), advance 19.5" (495.3), heading 0 |
| H-9 | Crossover from two standard turnouts | spacing 4.823" (122.5), length 21" (533.4) |
| H-10 | #4 + 44531 the other way (18", 15°); pair branch to branch | spacing 2.15" (54.5), heading left over -0.75°; pair spacing 3.19" (81.0) |
| H-11 | #5 + 44532 the other way (22", 11.25°); pair branch to branch | spacing 2.06" (52.2), heading left over 0.17°; pair spacing 3.24" (82.3) |
| H-12 | #6 + 44530 the other way (18", 10°); pair branch to branch | spacing 2.27" (57.6), heading left over -0.47°; pair spacing 4.04" (102.6) |
| H-13 | Figure eight, 30° crossing, 14 × 22" + 1 half in each loop (our recipe) | loops turn 326.25° where 330° are needed: 3.75° short in each. B4 states a small error of about 4 degrees for its own 22" plan |
| H-14 | Figure eight, 30° crossing + 22 × 18" (Bachmann: 76" × 39") | each loop misses by 0.34" (8.7) with X's 10"; with H1's 11.92" it would be 2.20" (55.8). The loop needs a leg of 9.65" |
| H-15 | Figure eight, 45° crossing, 10 × 18" + 1 half per loop, 6" of straight on each leg end | misses by 0.08" (2.1) |
| H-16 | Figure eight, 60° crossing, 10 × 18" per loop, 9" on each leg end | misses by 0.19" (4.7) |
| H-17 | Figure eight, 90° crossing with its 2" pieces, 9 × 18" per loop, and 15" on each leg end (9" + 4 1/2" + 1 1/2") | closed |

H-14 matters because Bachmann sells exactly this as a track pack (44487). X's length nearly closes it and H1's does not, so X is used. Against that, 11.92" fits 22" curves (they need a leg of 11.79"), and H1 gives it to 1/64". There may be two versions of the piece. Do not ship H-14 as an example plan. Measure it first.

**Fit tolerance.** 1.5 mm and 1° for published pieces. 4 mm and 1° where a numbered turnout or a 30° crossing is in the loop. In all cases show the gap.

## 2. N (gauge 9, code 80)

Rail code: B1. Roadbed width 26.5 (1.04") `der`: P, scaled by rail spacing in the #4 and crossover photographs. Check: 22.5" + 1.04" = 23.5", the width Bachmann gives for a figure eight of 11.25" curves. Radius is to the track centre, for the same reason as in HO.

Track spacing: no single value. Neighbouring radii differ by 1.25" (11.25/12.5), 1.5" (12.5/14, 14/15.5, 17.5/19) and 2" (15.5/17.5). #6 crossover: 1.25" (31.75) `der` (P).

There is no steel version in the 2022 and 2024 catalogues or the store. CT pieces are few.

### 2.1 Straights

Source: B1, B2.

| NS | CT | Name | Kind | Inches | L | R | θ |
|---|---|---|---|---|---|---|---|
| 44887 |  | 30" straight | straight | 30 | 762 |  |  |
| 44815 (bulk 44882) | 44015 | 10" straight | straight | 10 | 254 |  |  |
| 44820 | 44020 | 10" terminal rerailer | straight | 10 | 254 |  |  |
| 44897 |  | 10" with under-track terminal | straight | 10 | 254 |  |  |
| 44811 (bulk 44881) |  | 5" straight | straight | 5 | 127 |  |  |
| 44810 (announced) |  | 5" terminal rerailer | straight | 5 | 127 |  |  |
| 44848 |  | 5" straight, auto-reversing system | straight | 5 | 127 |  |  |
| 44829/4.5 |  | 4 1/2" from assortment 44829 | straight | 4.5 | 114.3 |  |  |
| 44829/2.25 |  | 2 1/4" from assortment 44829 | straight | 2.25 | 57.15 |  |  |
| 44829/1.125 |  | 1 1/8" from assortment 44829 | straight | 1.125 | 28.58 |  |  |
| 44899/1.5 |  | 1 1/2" from assortment 44899 | straight | 1.5 | 38.1 |  |  |
| 44899/0.875 |  | 7/8" from assortment 44899 | straight | 0.875 | 22.23 |  |  |
| 44899/0.75 |  | 3/4" from assortment 44899 | straight | 0.75 | 19.05 |  |  |
| 44891 |  | Hayes bumper | buffer stop |  | **omit**: length not published |  |  |
| 44858 |  | LED bumper | buffer stop |  | **omit**: length not published |  |  |
| 44870, 44873 (blinking), 44874 |  | truss bridge | straight |  | **omit**: length not published |  |  |
| 44879 |  | crossing gate | straight |  | **omit**: length not published |  |  |

44899 also holds the 1 1/8" piece. B4 tells the reader to "use 1.25"" from 44899, but the catalogue lists no 1.25" piece; it must mean 1 1/8". No N flex was found.

### 2.2 Curves

Source: B2, which states degrees per pack of six for every full and half section, and "6 pieces equal one and one-half sections" for every quarter section.

| NS | CT | Name | Kind | Inches | L | R | θ |
|---|---|---|---|---|---|---|---|
| 44801 (bulk 44880) | 44001 | 11 1/4" | curve | R 11.25 |  | 285.75 | 30 |
| 44802 |  | 11 1/4" terminal rerailer | curve | R 11.25 |  | 285.75 | 30 |
| 44849 |  | 11 1/4" auto-reversing system | curve | R 11.25 |  | 285.75 | 30 |
| 44821 |  | 11 1/4" half | curve | R 11.25 |  | 285.75 | 15 |
| 44831 |  | 11 1/4" quarter | curve | R 11.25 |  | 285.75 | 7.5 |
| 44852 |  | 12 1/2" | curve | R 12.5 |  | 317.5 | 30 |
| 44822 |  | 12 1/2" half | curve | R 12.5 |  | 317.5 | 15 |
| 44832 |  | 12 1/2" quarter | curve | R 12.5 |  | 317.5 | 7.5 |
| 44853 |  | 14" | curve | R 14 |  | 355.6 | 30 |
| 44833 |  | 14" quarter (2022 catalogue) | curve | R 14 |  | 355.6 | 7.5 `der`: a quarter of 30° |
| 44854 |  | 15 1/2" | curve | R 15.5 |  | 393.7 | 30 |
| 44834 |  | 15 1/2" quarter | curve | R 15.5 |  | 393.7 | 7.5 |
| 44855 |  | 17 1/2" | curve | R 17.5 |  | 444.5 | 15 |
| 44825 |  | 17 1/2" half | curve | R 17.5 |  | 444.5 | 7.5 |
| 44835 |  | 17 1/2" quarter | curve | R 17.5 |  | 444.5 | 3.75 |
| 44804 (bulk 44884) |  | 19" | curve | R 19 |  | 482.6 | 15 |
| 44856 |  | 19" half | curve | R 19 |  | 482.6 | 7.5 |
| 44836 |  | 19" quarter | curve | R 19 |  | 482.6 | 3.75 |

Note the change at 17 1/2": a full section is 15° there, 30° below. 44833 is in the 2022 catalogue only; mark it discontinued. No 14" or 15 1/2" half section was found.

### 2.3 Turnouts

Only the 11 1/4" radius of the standard turnout is published. Everything else is scaled from photographs.

| NS | CT | Name | Kind | Inches | L | Branch end x, y | θ | Drawing a, R | Status |
|---|---|---|---|---|---|---|---|---|---|
| 44861 left, 44862 right | 44061 left, 44062 right | standard, 11 1/4" | turnout | 6.1 | 154.94 | 151.77, 38.28 | 30 | 8.89, 285.75 | R `pub`; L, θ and lead `der` (P) |
| 44863 left, 44864 right |  | #4 | turnout | 6.25 | 158.75 | 155.96, 22.1 | 14.25 | 41.00, 223.52 | L and branch end `ret` (X); θ `der` from "#4" |
| 44859 left, 44860 right |  | #6 | turnout | 8.87 | 225.3 | 223.27, 26.67 | 9.53 | 20.04, 531.88 | L and branch end `ret` (X); θ `der` from "#6" |
| 44875 left, 44876 right |  | #6 single crossover, spacing 1 1/4" (31.75) | single crossover | 12.7 | 322.58 | 322.58, 31.75 | 0 | 22.38, 531.88 | L and spacing `ret` (X); θ inside 9.53 `der` |

- **Standard.** The photograph gives straight 6.07", branch end 6.03", 1.54" on one reading and about 5.9", 1.44" on an earlier one. The plain 11 1/4" curve of 30° ends 1.507" to the side, so the angle fits. A lead of 0.35" is the middle of 0.2" to 0.4". The true L is probably a round number near 6" to 6 1/8"; none is published.
- **#4.** Straight 6.18", branch end 6.06", 0.86". Packed with a straight of about 3".
- **#6.** Straight 8.68", branch end 8.61", 1.03". Packed with a straight of about 2.4".
- **Crossover.** Straight 12.55", spacing 1.24" and 1.23" at the two ends, taken as 1.25". Check: these put the crossing of the centre lines 2.55" from each end; the #6 photograph gives 2.47".
- Pixel error is about 1%, plus a tendency to read about 1% short (see the HO test). So lengths are good to about ±0.1", #6 and crossover ±0.15".
- The packed straight is assumed to work as in HO: on one leg, where its trimmed roadbed clears the other.

### 2.4 Crossings

Angles: B1. No length is published. All lengths are from P, scaled by the packed 1 1/8" pieces where present, else by rail spacing.

| NS | CT | Name | Kind | Inches | L | R | θ |
|---|---|---|---|---|---|---|---|
| 44840 |  | 30° | crossing | 2.625 | 66.68, both legs `der`: P |  | 30 |
| 44843 |  | 45° | crossing | 1.7 | 43.18, both legs `der`: P |  | 45 |
| 44842 |  | 60°, packed with four 1 1/8" straights | crossing | 1.5 | 38.1, both legs `der`: P |  | 60 |
| 44841 |  | 90°, packed with four 1 1/8" straights | crossing | 1.1875 | 30.16, both legs `der`: P |  | 90 |

The photographs give 2.63", 1.69", 1.51" and 1.19", error about ±0.05" (45°: ±0.08"). Entered as 2 5/8", 1.7", 1 1/2" and 1 3/16". The packed straights scale to 1.10" by rail spacing and are read as the catalogue's 1 1/8".

### 2.5 Turntable and piers

| Number | Name | Kind | Values |
|---|---|---|---|
| 46799 | motorised turntable | turntable | 12 track positions (B1). **omit**: bridge length and diameter not published |
| 44871 | 16 graduated piers | pier set | 1.875" (47.6) clearance under the tallest |
| 44872 | 8 tall piers | pier set | 1.875" (47.6) clearance |

### 2.6 Closing checks

| # | Check | Result |
|---|---|---|
| N-1 | 12 × 11 1/4", 12 1/2", 14" or 15 1/2"; 24 × 17 1/2" or 19" | closed |
| N-2 | Oval, 12 × 11 1/4" + 4 × 5" (Bachmann: 34" × 24") | closed; 33.5" × 23.5" over the roadbed |
| N-3 | Same with 8 × 5" (Bachmann: 44" × 24") | 43.5" × 23.5" |
| N-4 | Standard turnout for one 11 1/4" curve | about 0.35" too long (the lead). No piece that short is made; it closes when a second standard turnout stands opposite |
| N-5 | Standard turnout for straights | 6.1" is no E-Z length; nearest is 5" + 1 1/8" = 6.125" |
| N-6 | Passing siding: standard turnout + 44801 the other way | spacing 3.014" (76.6), advance 11.6" (294.6), heading 0 |
| N-7 | #4 + 44804 the other way (19", 15°); pair branch to branch | spacing 1.45" (36.9), heading left over -0.75°; pair spacing 1.74" (44.2) |
| N-8 | #6 + 44825 the other way (17 1/2", 7.5°); pair branch to branch | no E-Z curve matches: 2.03° left over; pair spacing 2.10" (53.3) |
| N-9 | Figure eight, 30° crossing, 22 × 11 1/4" + 4 × 2 1/4" (Bachmann: 46.5" × 24") | straights next to the crossing: each loop misses by 1.06" (26.9). With each 2 1/4" moved one curve away from the crossing: 0.11" (2.7), size 49.1" × 23.5" |
| N-10 | Figure eight, 60° crossing with its 1 1/8" pieces, 20 × 11 1/4" + 4 × 5" (B2) | each loop misses by 0.66" (16.7); without the 1 1/8" pieces by 1.29" (32.8) the other way |
| N-11 | Figure eight, 90° crossing with its 1 1/8" pieces, 18 × 11 1/4" + 4 × 10" (Bachmann: 54" × 23.5") | each loop misses by 0.66" (16.8), size 56" × 23.5"; without the 1 1/8" pieces by 0.93" (23.6) the other way, size 54.4" |
| N-12 | Figure eight, 45° crossing, 10 × 11 1/4" + 1 half per loop, 3 3/4" on each leg end (2 1/4" + 1 1/2") | misses by 0.11" (2.8) |

Bachmann's own recipes N-9 to N-11 do not close with these parts, as H-14 does not in HO. The product pages do not say whether the packed 1 1/8" pieces are used. Do not ship them as example plans, and do not alter parts to make them fit. In N-9 the pieces do close in another order.

**Fit tolerance.** 1 mm and 1° for published pieces; 4 mm where a turnout or crossing is in the loop.

### 2.7 Comparison with XTrackCAD

Lengths in inches. A published value always wins. Where X and the earlier value agree within the error, X replaces a value scaled from a photograph. Where they do not, the packs Bachmann sells decide if they can; otherwise the earlier value stays and the part says that the sources disagree.

| Piece | Earlier | X | Used | Why |
|---|---|---|---|---|
| HO standard, branch end | 10.5, 2.411 (published) | 10.375, 2.412 | earlier | published |
| HO #4, branch end | 9.82, 1.59 | 9.781, 1.594 | X | agree; the earlier one was from a photo |
| HO #5, branch end | 11.33, 1.64 | 11.34, 1.62 | X | same |
| HO #6, length | 15.5 | 11.5 | earlier | H1 and the photo agree. X gives the length of its #5 |
| HO wye, branch end | 11.375, ±0.81 | 11.34, ±0.762 | earlier | agree within the error |
| HO #6 crossover | 21.25, spacing 2.375 | the same | both | agree |
| HO 30° crossing | 11.92 | 10 | X | misses H-14 by 0.34" instead of 2.20" |
| HO 45°, 60° crossing | 3, 3 | 5, 4 | earlier | the photos agree with 3". X lists other part numbers, probably the older, longer pieces |
| HO 90° crossing | 2 (published) | 2 | both | agree |
| N standard, length | 6.1 | 5 | earlier | the photo error is about 0.1", not 1.1". X has no straight before the curve |
| N #4, length | 6.2 | 6.25 | X | agree |
| N #6, length | 8.7 | 8.87 | X | agree about as well as a photo allows |
| N #6 crossover, length | 12.55 | 12.7 | X | agree |
| N 30° crossing | 2.625 | 3.5 | earlier | X misses N-9 by 1.90", the earlier one by 1.06" |
| N 45° crossing | 1.7 | 2.5 | earlier | no pack to test it; the photo error is about 0.08" |
| N 60° crossing | 1.5 | 2.5 | earlier | with the packed straights X misses N-10 by 1.52", the earlier one by 0.66"; without them X is closer, 0.42" |
| N 90° crossing | 1.1875 | 1.25 | earlier | agree; X misses N-11 by slightly more |

X also has an N #6 wye (44869). It is not loaded, because no page of Bachmann's was found for it.

## 3. Omitted

- Rows marked **omit** above: length or size not in any source found.
- Control boxes, wires, rail joiners, the E-Z Railer: no plan geometry.
- Sets and track packs: they contain only the pieces above.
- HO manual turnouts, double crossover, three-way, slips, curved turnouts, crossings at other angles: not in the catalogues of 2022 and 2024 or in the store. Do not list them.
- Bachmann's track for other scales: outside the request. On30 trains run on the HO parts.
- Catalogues of 2025 and 2026 were seen as online page viewers and not read; the store was used for current numbers.
- The current planning book 99978 is a paid product. It may hold more dimensions.

## 4. Measure these

Lay the piece on graph paper, points end square to a line; read x along the straight track and y sideways at the middle of each branch end. Measure between roadbed ends, not over the plastic clips.

| Priority | Piece | Measure |
|---|---|---|
| 1 | HO 44540 | leg length: 10" (X), 11.92" (H1), or about 9.65" as the figure eight needs? |
| 1 | HO 44557, 44565, 44559 | L; x and y at the branch end (expected y 1.59", 1.62", 2.02"). For 44559: is L 15.5" (H1) or 11.5" (X)? |
| 1 | N 44861 | L: 6.1" (P) or 5" (X)? Branch end (expected 5.975", 1.507") |
| 1 | N 44863, 44859 | L; branch end (expected y 0.87", 1.05") |
| 1 | N 44840 to 44843 | leg lengths |
| 2 | N 44875 | L and track spacing (expected 12.7", 1.25") |
| 2 | HO 44569, 44575 | L; distance between the branch ends (expected 1.62"), track spacing |
| 3 | Bumpers, 44470, 44579, truss bridge | length |
| 3 | N roadbed; pier steps | width over the base; height of each pier |

## 5. Count

| Scale | Group | Rows to load | All `pub` | Weakest `der` | Weakest `ret` | Omitted |
|---|---|---|---|---|---|---|
| HO | Straights, bumpers, bridge | 17 | 16 | 0 | 1 | 5 |
| HO | Curves | 15 | 15 | 0 | 0 | 0 |
| HO | Turnouts, crossovers | 6 | 1 | 0 | 5 | 0 |
| HO | Crossings | 4 | 1 | 0 | 3 | 0 |
| HO | Turntables, pier sets | 4 | 3 | 1 | 0 | 0 |
| **HO** | **all** | **46** | **36** | **1** | **9** | **5** |
| N | Straights, bumpers, bridge | 13 | 13 | 0 | 0 | 4 |
| N | Curves | 18 | 17 | 1 | 0 | 0 |
| N | Turnouts, crossovers | 4 | 0 | 1 | 3 | 0 |
| N | Crossings | 4 | 0 | 4 | 0 | 0 |
| N | Turntables, pier sets | 2 | 2 | 0 | 0 | 1 |
| **N** | **all** | **41** | **32** | **6** | **3** | **5** |
| **Both** |  | **87** | **68** | **7** | **12** | **10** |

A row counts once: `ret` if any value needed for its shape is `ret`, else `der` if any is `der`. The drawing curve is not counted. Versions, hands and bulk numbers share a row.

## 6. Provenance

Dimensions were taken as facts and tabulated anew; no pictures or texts were copied. Product photographs were only measured. Everything marked `der` and all closing checks were computed here.

**Cleanroom log.** For the first edition of this file no source code, library or parameter file of any track planner was opened. Point 3 is a later exception. Points to record:

1. H1 and two forum threads mention AnyRail. The author of H1 says that program's list of part numbers was one starting point, and that lengths were measured or collected. Only H1's lengths marked `ret` here are used, and part numbers were checked against Bachmann's own pages.
2. One forum post advises buying a planning program for its Bachmann library. This was not followed up.
3. At the project owner's request, the end positions of E-Z turnouts and crossings in XTrackCAD's parameter files (GPL) were read afterwards and compared, see 2.7. Six sizes were taken over as measurements: HO #4 and #5 branch ends, HO 30° crossing, N #4, N #6 and N #6 crossover. No file, text, drawing or code was copied. So these six are not a cleanroom result. This applies to E-Z Track only.
