# More track geometry: Atlas, Micro-Trains, Micro Engineering

Adds to `track-data.md`; section 3 here replaces the Atlas N code 80 data in section 6 there. Same conventions: mm and degrees; L = length of the straight route; R = centre-line radius; θ = angle turned; piece frame as in `spec.md` 4.3 (joint end at 0,0; forward = x). These makers mostly publish in inches, so there is an Inches column; mm = inches × 25.4, rounded to 0.01. Retrieved 2026-12-25.

**Status.** Every row is `pub` (stated by the maker on its own site) unless a cell says otherwise. `der` = derived here, reason given. `mir` = maker's document on another site, including the maker's own old web pages in the Internet Archive. `ret` = retailer or hobbyist only. Do not load rows marked **omit**.

**Turnout columns.** "Branch end x, y" is the end of the diverging centre line, y taken positive toward the branch side; its heading is θ. These are what matters for joining. "Drawing a, R" is only a curve that looks right and meets both ends: straight a, arc R through θ, then straight to the branch end. It is always `der`, and must not be used for radius warnings.

**The answer to "Micro-Trains code 55 and 70".**
- **Micro-Trains Line** makes one track system: **Micro-Track, Z scale (6.5 mm gauge), code 55**, on roadbed. Section 5. No code 70 track and no N scale track by Micro-Trains was found in its 2017, 2020 and 2021 product guides or by search.
- **Micro Engineering**, a different company with a similar name, makes **N scale (9 mm) flex track and #6 turnouts in exactly code 55 and code 70**, without roadbed. Section 6. This is most probably what was meant, since it is the pair of codes sold side by side in N.
- Ship both, under their full names, so that a search for "micro" shows both.
- Atlas bought the tooling of Micro-Trains in late 2025 and sells the brand as "Micro-Trains by Atlas" [A6]. Whether Micro-Track stays in production is not stated.

**Sources.**
- [A1] Atlas catalogue, first half of 2016, N track section, mirror: https://trovestardata.com/Assets/Collections/4/Catalogs/Atlas/Atlas+2016-H1-NTrack.pdf ; the 2010 and 2015 editions beside it agree on the angles.
- [A2] Atlas track and accessories order form, November 2024, https://download.atlasrr.com/2024ConsumerTrackOF.pdf . Item numbers, lengths, radii, pieces per circle.
- [A3] Atlas shop product pages, https://shop.atlasrr.com/ (for example `p-1000-n-code-55-30609-radius-full-section-6-pcs.aspx`).
- [A4] Atlas's former web pages in the Internet Archive: https://web.archive.org/web/2010/http://www.atlasrr.com/layoutfaq.htm (pieces per circle), `.../Trackmisc/hono8turnout.htm`, `.../Trackmisc/hocode83.htm`. They state that radius is measured to the centre between the rails.
- [A5] Forum report, seen only as a search extract, of an Atlas HO code 83 #6.
- [A6] https://shop.atlasrr.com/b-micro-trains-by-atlas-transition-update.aspx
- [M1] Micro-Trains product guide 2021, page 9, https://www.micro-trains.com/publicfiles/monthly/PG21.pdf ; the same table is in `PG_2020.pdf` and `MTLPG2017.pdf`.
- [M2] Magazine staff review of the Micro-Track turnouts, 2007, https://www.trains.com/?p=38964 (the site refuses automated reading; search extract only).
- [E1] Micro Engineering template sheet for its N #6 turnouts, version 1.0, April 2014, https://store.microengineering.com/content/Turnout_Templates_Micro_Engineering_N_scale_no_6.pdf
- [E2] Micro Engineering shop pages and price list effective 6-1-26, https://store.microengineering.com/trak-rail/flex-trak/n-scale/ and `/content/Price List 2026 6-1-26.pdf`.

## 1. Atlas N code 55 (gauge 9, no roadbed)

Track spacing 1.25" (31.75) `der`: the sectional radii step by 1.25", and two turnouts joined by their branches give this spacing (1.4). No spacing is printed by Atlas in the documents read.

### 1.1 Straights, flex and small parts

Source: A2, A3.

| Number | Name | Kind | Inches | L | R | θ |
|---|---|---|---|---|---|---|
| 2000 | Super-Flex | flex | 30 | 762 max |  |  |
| 2002 | 6" straight | straight | 6 | 152.4 |  |  |
| 2003 | 4 1/4" straight | straight | 4.25 | 107.95 |  |  |
| 2004 | 3" straight | straight | 3 | 76.2 |  |  |
| 2005 | 2" straight | straight | 2 | 50.8 |  |  |
| 2006 | 1 1/4" straight | straight | 1.25 | 31.75 |  |  |
| 2007 | 1" straight | straight | 1 | 25.4 |  |  |
| 2008 | 3/4" straight | straight | 0.75 | 19.05 |  |  |
| 2001 | rerailer | straight | 6 | 152.4 |  |  |

No minimum radius is published for the flex. Rail joiners 2090, insulated joiners 2091, terminal joiners 2092 and the switch machine 2065 have no plan length: parts list only. Two truss bridge kits (2070, 2071) exist; length not found. There is no code 55 bumper in A2.

### 1.2 Curves

Source: A2 and A3 for numbers and radii. A full section is 16 to a circle, so 22.5°; "half" sections are half of that.

| Number | Name | Kind | Inches | L | R | θ |
|---|---|---|---|---|---|---|
| 2010 | 10" full | curve | R 10 |  | 254 | 22.5 |
| 2011 | 10" half | curve | R 10 |  | 254 | 11.25 `der`: half of the full section |
| 2012 | 11.25" full | curve | R 11.25 |  | 285.75 | 22.5 |
| 2013 | 11.25" half | curve | R 11.25 |  | 285.75 | 11.25 `der`: half of the full section |
| 2014 | 12.5" full | curve | R 12.5 |  | 317.5 | 22.5 |
| 2015 | 12.5" half | curve | R 12.5 |  | 317.5 | 11.25 `der`: half of the full section |
| 2016 | 13.75" full | curve | R 13.75 |  | 349.25 | 22.5 |
| 2017 | 13.75" half | curve | R 13.75 |  | 349.25 | 11.25 `der`: half of the full section |
| 2018 | 15" full | curve | R 15 |  | 381 | 22.5 |
| 2019 | 15" half | curve | R 15 |  | 381 | 11.25 `der`: half of the full section |
| 2020 | 16.25" full | curve | R 16.25 |  | 412.75 | 22.5 |
| 2021 | 16.25" half | curve | R 16.25 |  | 412.75 | 11.25 `der`: half of the full section |
| 2022 | 17.5" full | curve | R 17.5 |  | 444.5 | 22.5 |
| 2023 | 17.5" half | curve | R 17.5 |  | 444.5 | 11.25 `der`: half of the full section |
| 2024 | 18.75" full | curve | R 18.75 |  | 476.25 | 22.5 |
| 2025 | 18.75" half | curve | R 18.75 |  | 476.25 | 11.25 `der`: half of the full section |
| 2026 | 20" full | curve | R 20 |  | 508 | 22.5 |
| 2027 | 20" half | curve | R 20 |  | 508 | 11.25 `der`: half of the full section |
| 2028 | 21.25" full | curve | R 21.25 |  | 539.75 | 22.5 |
| 2029 | 21.25" half | curve | R 21.25 |  | 539.75 | 11.25 `der`: half of the full section |
| 2030 | 30.609", return curve for #5 | curve | R 30.609 |  | 777.47 | 11.25 `mir`: 32 to a circle, A4 |
| 2031 | 71", return curve for #7 | curve | R 71 |  | 1803.4 | 8.17 `der` |

2031: Atlas calls it the return curve for the #7 turnout, whose angle is 8.17°, and gives "44 pieces and one 4 1/4 straight" for a circle; 44 × 8.17° = 359.5°. A plain 360/44 would be 8.18°.

### 1.3 Turnouts

Angles: A1, `mir`, repeated in the 2010 and 2015 catalogues. Lengths of #5, #7 and #10: dimension lines in A1, `mir`. Atlas does not publish where the branch ends.

| Number | Name | Kind | Inches | L | Branch end x, y | θ | Drawing a, R | Status |
|---|---|---|---|---|---|---|---|---|
| 2050 left, 2051 right | #5 | turnout | 6 | 152.4 | 152.4, 15.88 | 11.42 | 37.67, 361.48 | L, θ `mir`; branch end `der` |
| 2052 left, 2053 right | #7 | turnout | 6 | 152.4 | 152.4, 15.88 | 8.17 | 0, 585.64 | L, θ `mir`; branch end `der` |
| 2054 left, 2055 right | #10 | turnout | 8 | 203.2 | 203.2, 15.88 | 5.72 | 0, 895.01 | L, θ `mir`; branch end `der` |
| 2056 | #2.5 wye | wye |  | **omit**: length not published |  | 22.5 between branches `mir` (±11.25) |  |  |
| 2057 | #3.5 wye | wye |  | **omit**: length not published |  | 16.26 between branches `mir` (±8.13) |  |  |
| 2058 left, 2059 right | curved, outside R 21.25", inside R 15" | curved turnout |  | **omit**: neither arc length is published |  | radii `pub` (A2): 539.75 and 381 |  |  |

**How the branch end was derived.** Assume the branch ends level with the straight end, and that its offset is half the 1.25" spacing, 0.625". Check: the straight-down product photographs in A1 were scaled by the printed lengths. They give offsets of 0.61 and 0.625 (#7), 0.61 and 0.635 (#5), 0.615 and 0.617 (#10), about ±0.03. All six agree with 0.625. This is good enough to plan with, but it is an inference: show ≈ and see section 8.

The three omitted kinds can be placed as generic turnouts (`spec-turnouts.md`) with the published angle or radii until they are measured.

### 1.4 Crossings

Angles: A2. No leg length is published for any of them, so none can be loaded as a fixed part.

| Number | Name | Kind | Inches | L | R | θ |
|---|---|---|---|---|---|---|
| 2040 | 11.25° crossing | crossing |  | **omit**: length not published |  | 11.25 |
| 2041 | 22.5° crossing | crossing |  | **omit**: length not published |  | 22.5 |
| 2042 | 30° crossing | crossing |  | **omit**: length not published |  | 30 |
| 2043 | 45° crossing | crossing |  | **omit**: length not published |  | 45 |
| 2044 | 60° crossing | crossing |  | **omit**: length not published |  | 60 |
| 2045 | 90° crossing | crossing |  | **omit**: length not published |  | 90 |

### 1.5 Closing checks

| # | Check | Result |
|---|---|---|
| A-1 | 16 full sections of any radius | closed |
| A-2 | 32 × 2030 | closed |
| A-3 | Crossover: two #5, or two #7, branch to branch | spacing 1.250" (31.75) by construction; 12.00" (304.8) long |
| A-4 | Crossover of two #10 | spacing 1.250"; 16.00" (406.4) long |
| A-5 | #5 then 2030 the other way | spacing 1.231" (31.28) after 11.97"; heading left over 0.17° |
| A-6 | #7 then 2031 the other way | spacing 1.346" (34.2) after 16.09"; heading 0. This is 0.1" more than 1.25" |
| A-7 | Concentric curves, neighbours in the list | spacing 1.25" |

A-6 is the weak point: either the 71" piece is shorter than 8.17°, or it was not meant to give 1.25". Fit tolerance: 0.06" (1.5 mm) and 0.5° between code 55 parts; allow 3 mm where a turnout branch is in the loop.

## 2. Atlas N True-Track (gauge 9, code 65, with roadbed)

Track spacing 1.5" (38.1) `der`: the radii step by 1.5". Roadbed width is not published. All numbers also exist with prefix G in grey ballast (A2): same geometry.

Source: A2, A3. Curves are 16 to a circle.

| Number | Name | Kind | Inches | L | R | θ |
|---|---|---|---|---|---|---|
| 2403 | 10" straight | straight | 10 | 254 |  |  |
| 2401 | 6" straight | straight | 6 | 152.4 |  |  |
| 2404 | 2" straight | straight | 2 | 50.8 |  |  |
| 2405 | 1" straight | straight | 1 | 25.4 |  |  |
| 2402 | 6" rerailer | straight | 6 | 152.4 |  |  |
| 2406 | 6" terminal track with equipment shed | straight | 6 | 152.4 |  |  |
| 2425, 2426 | 2" straight with bumper, yellow, brown | buffer stop | 2 | 50.8 |  |  |
| 2410 | 11" | curve | R 11 |  | 279.4 | 22.5 |
| 2411 | 11" half | curve | R 11 |  | 279.4 | 11.25 `der`: half |
| 2412 | 12.5" | curve | R 12.5 |  | 317.5 | 22.5 |
| 2413 | 12.5" half (A2 prints 12", an evident slip; A1 has 12.5") | curve | R 12.5 |  | 317.5 | 11.25 `der`: half |
| 2414 | 14" | curve | R 14 |  | 355.6 | 22.5 |
| 2416 | 15.5" | curve | R 15.5 |  | 393.7 | 22.5 |
| 2495 | 17" (16 to a circle from the G2495 page) | curve | R 17 |  | 431.8 | 22.5 |
| 2420 | 90° crossing; four 2" straights come with it | crossing |  | **omit**: own length not published |  | 90 |
| 2432, 2433 | return curves for #5, left, right | curve |  | **omit**: not published |  |  |
| 2498 | 2" bevelled sections for #5 | straight | 2 | **omit**: cut-away straights; the plan geometry is just 2", but how they are used is not published |  |  |

| Number | Name | Kind | Inches | L | Branch end x, y | θ | Drawing a, R | Status |
|---|---|---|---|---|---|---|---|---|
| 2430 left, 2431 right | 12.5" turnout | turnout | 6 | 152.4 | 146.9, 24.17 | 22.5 | 25.4, 317.5 | L `mir` (A1); R `pub`; lead 1" and θ `der` |
| 2493 left, 2494 right | #5 turnout | turnout |  | **omit**: length not published |  | 11.42 `der` from "#5" |  |  |

2430: the scaled photograph in A1 puts the branch end at 5.79", 0.96". A 1" lead and a 12.5" arc through 22.5° give 5.784", 0.951". Here the drawing curve is the real one.

| # | Check | Result |
|---|---|---|
| T-1 | 16 × any full curve | closed |
| T-2 | 2430 + 2412 the other way | spacing 1.903" (48.33), advance 10.567" (268.40), heading 0 |
| T-3 | 2430 in place of a 2412 in an oval, with 2405 (1") added on the opposite side | closed: the lead of 1" is compensated exactly |

Fit tolerance 1.5 mm.

## 3. Atlas N code 80 (gauge 9, no roadbed)

Track spacing: not published. Two Standard turnouts branch to branch give 1.29" (32.8), see below.

Source: A2, A3; pieces per circle also A4.

| Number | Name | Kind | Inches | L | R | θ |
|---|---|---|---|---|---|---|
| 2500 | Super-Flex | flex | 29.5 | 749.3 max |  |  |
| 2501, 2513 | 5" straight (2513 single) | straight | 5 | 127 |  |  |
| 2509/2.5 | 2 1/2" from assortment 2509 | straight | 2.5 | 63.5 `mir` |  |  |
| 2509/1.25 | 1 1/4" from assortment 2509 | straight | 1.25 | 31.75 `mir` |  |  |
| 2509/0.625 | 5/8" from assortment 2509 | straight | 0.625 | 15.88 `mir` |  |  |
| 2532, 2517 | rerailer | straight |  | **omit**: length not published |  |  |
| 2536 | bumper | buffer stop |  | **omit**: length not published |  |  |
| 2510, 2514 | 9 3/4" (2514 single) | curve | R 9.75 |  | 247.65 | 30 |
| 2511 | 9 3/4" half | curve | R 9.75 |  | 247.65 | 15 `der`: half |
| 2520, 2515 | 11" (2515 single) | curve | R 11 |  | 279.4 | 30 see below |
| 2521 | 11" half | curve | R 11 |  | 279.4 | 15 `der`: half |
| 2525 | 17" | curve | R 17 |  | 431.8 | 22.5 |
| 2526, 2516 | 19" (2516 single) | curve | R 19 |  | 482.6 | 15 |
| 2564 | 15° crossing | crossing |  | **omit**: length not published |  | 15 |
| 2565 | 20° crossing | crossing |  | **omit**: length not published |  | 20 |
| 2566 | 30° crossing | crossing |  | **omit**: length not published |  | 30 |
| 2567 | 45° crossing | crossing |  | **omit**: length not published |  | 45 |
| 2568 | 60° crossing | crossing |  | **omit**: length not published |  | 60 |
| 2569 | 90° crossing | crossing |  | **omit**: length not published |  | 90 |

**2520 conflict.** The product page, the 2016 catalogue and the old Atlas pages say 12 to a circle (30°); the 2024 order form says 16. Three against one, and the 9 3/4" neighbour is 30°: use 30°, and measure if in doubt. Bridges 2546, 2547, 2548, 2570, 2571: length not found.

| Number | Name | Kind | Inches | L | Branch end x, y | θ | Drawing a, R | Status |
|---|---|---|---|---|---|---|---|---|
| 2700, 2702, 2750 left; 2701, 2703, 2751 right | Standard (remote, manual, Custom Line) | turnout | 5 | 127 | 127, 16.38 | 14.25 | 34.55, 223.52 | L, θ `mir`; branch end `der` |
| 2704, 2706, 2752 left; 2705, 2707, 2753 right | #6 (remote, manual, Custom Line) | turnout | 6.25 | 158.75 | 158.75, 16.89 | 9.53 | 13.81, 531.72 | L, θ `mir`; branch end `der` |
| 2717, 2719, 2755 left; 2718, 2720, 2756 right | #8 | turnout |  | **omit**: length not published |  | 7.153 `der` from "#8" |  |  |
| 2708, 2709, 2754 | Standard wye | wye |  | **omit**: neither length nor angle published |  |  |  |  |

**Branch ends**, scaled from the straight-down photographs in A1 as in 1.3. Standard: 0.643 to 0.645, taken as 0.645. #6: 0.671 and 0.662, taken as 0.665. Uncertainty about ±0.03". A 19" curve of 15°, the piece packed with every Standard turnout, ends at 4.918", 0.647": so the Standard branch lands where a 5" × 19" curve lands, which supports the figure.

| # | Check | Result |
|---|---|---|
| E-1 | 12 × 2510, 12 × 2520, 16 × 2525, 24 × 2526 | closed |
| E-2 | Standard + 2526 the other way | spacing 1.228" (31.2) after 9.93"; heading left over -0.75° |
| E-3 | Crossover, two Standard | spacing 1.29" (32.8), length 10" |
| E-4 | Crossover, two #6 | spacing 1.33" (33.8), length 12.5" |

Fit tolerance: 2 mm and 1°, because the mismatch of 14.25° and 15° is built into the system.

## 4. Atlas HO

Code 83 and code 100 share their geometry: Atlas says its Custom-Line code 83 turnouts have the same geometry as the current code 100 ones (A3). Gauge 16.5, no roadbed. True-Track is code 83 track on a removable roadbed. A leading M on some numbers in A2 (M0521) is a newer packaging code for the same item. Bulk numbers are aliases.

Track spacing 2" (50.8) `der`: only the #6 branch end supports it, see below.

### 4.1 Plain track

Source: A2. Pieces per circle: 15" and 18" 12; 22" and 24" 16.

| Code 83 | Code 100 | True-Track | Name | Kind | Inches | L | R | θ |
|---|---|---|---|---|---|---|---|---|
| 0500 | 0168 |  | Super-Flex | flex | 36 | 914.4 max |  |  |
| 0502 |  |  | Super-Flex, concrete ties | flex | 36 | 914.4 max |  |  |
| 0520 (0510) | 0821 (0150) | 0450 (0410) | 9" straight | straight | 9 | 228.6 |  |  |
| 0521 | 0822 | 0451 | 6" straight | straight | 6 | 152.4 |  |  |
| 0522 | 0823 | 0452 | 3" straight | straight | 3 | 76.2 |  |  |
| 0525 |  | 0454 | 2" straight | straight | 2 | 50.8 |  |  |
| 0523 | 0825 | 0453 | 1 1/2" straight | straight | 1.5 | 38.1 |  |  |
|  |  | 0466 | 9" terminal track | straight | 9 | 228.6 |  |  |
| 0524/2.5 |  |  | 2 1/2" from assortment 0524 | straight | 2.5 | 63.5 |  |  |
| 0524/1.25 |  |  | 1 1/4" from assortment 0524 | straight | 1.25 | 31.75 |  |  |
| 0524/1 |  |  | 1" from assortment 0524 | straight | 1 | 25.4 |  |  |
| 0524/0.75 |  |  | 3/4" from assortment 0524 | straight | 0.75 | 19.05 |  |  |
| 0530 (0511) | 0831 (0151) |  | 15" | curve | R 15 |  | 381 | 30 |
| 0531 | 0832 |  | 15" half | curve | R 15 |  | 381 | 15 `der`: half |
| 0532 (0512) | 0833 (0152) | 0460 (0411) | 18" | curve | R 18 |  | 457.2 | 30 |
| 0533 | 0834 | 0461 | 18" half | curve | R 18 |  | 457.2 | 15 `der`: half |
| 0534 | 0835 |  | 18" third | curve | R 18 |  | 457.2 | 10 `der`: third |
| 0535 (0513) | 0836 (0153) | 0463 (0412) | 22" | curve | R 22 |  | 558.8 | 22.5 |
| 0537 |  | 0464 | 22" third | curve | R 22 |  | 558.8 | 7.5 `der`: third |
| 0536 | 0837 | 0468 | 24" | curve | R 24 |  | 609.6 | 22.5 |
|  | 0845 |  | 18" terminal section | curve | R 18 |  | 457.2 | **omit**: angle not stated |
| 0519 | 0844 (0155) | 0471 | rerailer | straight |  | **omit**: length not stated |  |  |
| 0554 | 0840 |  | terminal track | straight |  | **omit**: length not stated in A2 |  |  |
| 0518 | 0843 | 0470 | bumper | buffer stop |  | **omit**: length not published |  |  |

The assortment 0524 also holds 1 1/2" and 2" pieces (0523, 0525). The code 100 assortment 0847 is not itemised.

### 4.2 Turnouts

| Number | Name | Kind | Inches | L | Branch end x, y | θ | Drawing a, R | Status |
|---|---|---|---|---|---|---|---|---|
| Code 83: 0540, 0542 left; 0541, 0543 right. Code 100: 0850, 0860 left; 0851, 0861 right. True-Track: 0480, 0478 left; 0481, 0479 right | 18" Snap-Switch | turnout | 9 | 228.6 | 194.47, 27.57 | 20 | 38.1, 457.2 | L and R `pub`; lead 1.5" and θ `der` |
| Code 83: 0563, 0505 left; 0564, 0506 right. Code 100: 0393 left; 0394 right | #6 Custom-Line | turnout | 12 | 304.8 | 251.92, 25.02 | 9.5 | 20.1, 990.4 | θ `pub` (page of 0505); lengths `ret` (A5) |
| Code 83: 0565 left; 0566 right. Code 100: 0285 left; 0286 right | #8 Mark IV | turnout | 13.5 | 342.9 `mir` (A4); **omit**: branch end not published |  | 7.153 `der` from "#8" |  |  |
| Code 83: 0561 left; 0562 right. Code 100: 0391 left; 0392 right | #4 Custom-Line | turnout |  | **omit**: length not published |  | 12.5 `der`, see below |  |  |
| Code 83: 0544, 0546 left; 0545, 0547 right. True-Track: 0482, 0484 left; 0483, 0485 right | 22" Snap-Switch | turnout |  | **omit**: only R 22" is published |  |  |  |  |
| Code 83: 0595 left; 0596 right. Code 100: 0287 left; 0288 right | curved, outside R 30", inside R 22" | curved turnout |  | **omit**: arc lengths not published |  | radii `pub`: 762 and 558.8 |  |  |
| Code 83: 0560. Code 100: 0390 | wye | wye |  | **omit**: not published |  |  |  |  |

- **18" Snap-Switch.** Atlas (A3) says: it replaces a 9" straight; with the packed 10° piece the curved leg equals a full 18" section of 30°, so the switch itself turns 20°; and when it replaces a curve in an oval, a 1 1/2" straight must be added opposite. That straight compensates the lead, so the lead is 1.5". The drawing curve is the real one.
- **#6.** A5 gives angle 9.5°, straight leg 12", branch route 10" along the centre line, and 4 1/32" from the points end to the intersection of the centre lines. The branch end then lies 0.985" to the side, so a crossover of two gives 1.97", in effect Atlas's 2". Atlas confirms only the angle, printed as 9° 30'.
- **#4.** Atlas recommends its 25° crossing for a double crossover with #4 turnouts and its 19° crossing with #6 turnouts. In a double crossover the crossing angle is twice the turnout angle: 12.5° and 9.5°. So "#4" is really close to #4.5.
- A Snap-Switch and a #4 are not interchangeable (Atlas's own note).

### 4.3 Crossings

Angles from A2; leg lengths not published.

| Code 83 | Code 100 | True-Track | Name | Kind | Inches | L | R | θ |
|---|---|---|---|---|---|---|---|---|
| 0571 | 0177 |  | 12.5° crossing | crossing |  | **omit**: length not published |  | 12.5 |
| 0572 | 0171 |  | 19° crossing | crossing |  | **omit**: length not published |  | 19 |
| 0573 | 0172 |  | 25° crossing | crossing |  | **omit**: length not published |  | 25 |
| 0574 | 0173 |  | 30° crossing | crossing |  | **omit**: length not published |  | 30 |
| 0575 | 0174 |  | 45° crossing | crossing |  | **omit**: length not published |  | 45 |
| 0576 | 0175 |  | 60° crossing | crossing |  | **omit**: length not published |  | 60 |
| 0577 | 0176 | 0476 | 90° crossing | crossing |  | **omit**: length not published |  | 90 |
|  | 0839 |  | 30° Snap crossing | crossing |  | **omit**: length not published |  | 30 |

### 4.4 Closing checks

| # | Check | Result |
|---|---|---|
| H-1 | 12 × 15", 12 × 18", 16 × 22", 16 × 24" | closed |
| H-2 | Oval, 12 × 18", one curve replaced by a Snap-Switch and its 10° piece, 1 1/2" straight opposite | closed, < 0.001" |
| H-3 | Two Snap-Switches, branch to branch | spacing 2.171" (55.15), length 15.31" (388.95) |
| H-4 | Snap-Switch + 20° of 18" curve the other way (two 10° pieces) | spacing 2.171", advance 13.813" (350.85) |
| H-5 | Crossover, two #6 | spacing 1.970" (50.04), length 19.84" (503.84) |

Fit tolerance: 1.5 mm; 3 mm with a #6.

## 5. Micro-Trains Micro-Track (Z, gauge 6.5, code 55, with roadbed)

Track spacing 25 `der`: the two curve radii differ by 25, and a turnout with its return curve gives 25.12. Roadbed width is not published. Dimensions are metric. Source: M1. Numbers are written 990 40 902 by the maker; dealers write 99040902.

| Number | Name | Kind | Inches | L | R | θ |
|---|---|---|---|---|---|---|
| 990 40 902 | 110 mm straight | straight |  | 110 |  |  |
| 990 40 917 | 220 mm straight | straight |  | 220 |  |  |
| 990 40 905 | 110 mm straight with clip and wire | straight |  | 110 |  |  |
| 990 40 906 | 110 mm straight with uncoupler | straight |  | 110 |  |  |
| 990 40 901 | flex, no roadbed (older number 599) | flex | 12.5 | 317.5 max |  |  |
| 990 40 903 | R195, 30° | curve |  |  | 195 | 30 |
| 990 40 904 | R195, 45° | curve |  |  | 195 | 45 |
| 990 40 913 | R220, 45° | curve |  |  | 220 | 45 |
| 990 40 912 | R490, 13° | curve |  |  | 490 | 13 |
| R195-13 | R195, 13°, pictured in M1 without a number | curve |  |  | 195 | 13 |

| Number | Name | Kind | Inches | L | Branch end x, y | θ | Drawing a, R | Status |
|---|---|---|---|---|---|---|---|---|
| 990 40 910, 990 40 914 left; 990 40 911, 990 40 915 right (manual, remote) | 13° turnout | turnout |  | 110 `ret` (M2) | 110.23, 12.56 | 13 | 0, 490 | θ `pub`; R, L `ret` (M2) |

The review M2 describes the turnout as a 110 mm straight joined with a 490 mm, 13° curve, that is, with no lead. M1 supports it by listing that very curve as a separate return piece, and 490 sin 13° = 110.2. The drawing curve is therefore the real one.

Not made: crossings, wye or curved turnouts, slips, rerailers, bumpers. Girder bridges 990 40 950, 951 and others: length not published; omit. The flex can also serve Nn3 (same 6.5 mm gauge), as a dealer notes; no separate Nn3 track by Micro-Trains was found.

| # | Check | Result |
|---|---|---|
| Z-1 | 8 × R195-45, 12 × R195-30, 8 × R220-45 | closed |
| Z-2 | R195 inside R220 | spacing 25 |
| Z-3 | Turnout + R490-13 the other way | spacing 25.12, advance 220.45, heading 0 |
| Z-4 | Crossover, two turnouts | spacing 25.12, length 220.45 |

Fit tolerance 1 mm.

### 5.1 Atlas Z code 55 (related, not Micro-Trains)

Atlas had its own Z code 55 line before it took over Micro-Trains, without roadbed. Source: A2, A3.

| Number | Name | Kind | Inches | L | R | θ |
|---|---|---|---|---|---|---|
| 2810 | Super-Flex, Z | flex | 24 | 609.6 max |  |  |
| 2811, 2812 | #6 turnout, left, right | turnout |  | **omit**: straight section 110 mm is published, the branch end is not |  | 9.527 `der` from "#6" |
| 2813 | 19° crossing | crossing |  | 78, both legs `der` |  | 19 |

2813: the page of turnout 2811 lists "crossing straight section 78 mm"; that it holds for both legs, crossing at mid-length, is assumed.

## 6. Micro Engineering N, code 55 and code 70 (gauge 9, no roadbed)

Two libraries, "Micro Engineering N code 55" and "Micro Engineering N code 70", with identical geometry. No fixed straights, curves, crossings, wyes, rerailers or bumpers are made in N: it is a flex and turnout system. Source: E2, turnouts E1.

Track spacing: none prescribed. The maker's templates are drawn 1 1/8" (28.6) apart, which is only the drawing layout.

| Code 55 | Code 70 | Name | Kind | Inches | L | R | θ |
|---|---|---|---|---|---|---|---|
| 10-124 | 10-122 | Flex-Trak | flex | 36 | 914.4 max |  |  |
| 12-124 | 12-122 | Flex-Trak, weathered | flex | 36 | 914.4 max |  |  |
| 10-125 |  | Flex-Trak, concrete ties | flex | 36 | 914.4 max `der`: as the others |  |  |
| 12-125 |  | Flex-Trak, concrete ties, weathered | flex | 36 | 914.4 max `der`: as the others |  |  |
| 11-112 | 11-110 | Bridge Flex-Trak | flex | 36 | 914.4 max |  |  |

The maker's code 40 flex (10-126, 12-126) is outside the request and has the same length.

| Number | Name | Kind | Inches | L | Branch end x, y | θ | Drawing a, R | Status |
|---|---|---|---|---|---|---|---|---|
| Code 55: 15-505 left; 15-506 right. Code 70: 15-405 left; 15-406 right | #6 turnout | turnout | 5.944 | 150.98 | 150.88, 18.03 | 9.527 | 7.95, 426.87 | L, θ `pub`; branch end `der` |

E1 states: frog angle 9.527°, length 5.944", centre-line radius 24.8" (629.9), tie spacing 0.141". Use 24.8" for radius warnings. The branch end was read from the vector outlines of the same full-size drawing, whose straight leg measures 5.928" against the stated 5.944"; rescaled by that ratio, the end is at 5.94", 0.71", about ±0.01". The dashed branch line leaves the straight centre line 0.31" from the joint. A 24.8" arc through 9.527° meeting both centre lines there would have to start before the joint, so the drawing curve uses a smaller radius.

| # | Check | Result |
|---|---|---|
| M-1 | Crossover, two turnouts uncut | spacing 1.42" (36.07), length 11.88" (301.7) |
| M-2 | Crossover at 1.25" (31.75) | cut 1.03" (26.1) in all from the two branch ends |
| M-3 | Crossover at 1 1/8" (28.6) | cut 1.78" (45.3) in all; check that this stays clear of the frogs |

Fit tolerance: ends are cut to fit, so 1 mm.

The maker also sells HO track and turnouts (code 83 and 70, a #6 and a #5 yard ladder family). They were outside the request and were not researched; start from https://store.microengineering.com/instructions-and-documents/ .

## 7. Omitted

- Everything marked **omit**: mostly crossings (no leg lengths), wyes, curved turnouts, newer #8 and #5 turnouts, rerailers and bumpers. Reason in each case: the number that places the far end is not in any maker's document found.
- Atlas sells full-size paper track templates (0360 for N, 0361 for HO). They would settle nearly everything here, but are a paid product and were not found published.
- Turntables, bridges, layout packages, joiners and switch machines: not track geometry, or no length.
- Roadbed widths of both True-Track lines and Micro-Track: not published.

## 8. Measure these

Lay the piece against a sheet of graph paper with the joint (single) end square to a line, and mark the middle between the rails at every end. For a branch end, x is the distance along the straight track, y the distance sideways. Then enter it as a custom turnout by its ends (`spec-turnouts.md` section 5).

| Priority | Piece | Measure |
|---|---|---|
| 1 | Atlas N code 55 #5, #7, #10 | y at the branch end (expected 0.625"), and whether it ends level with the straight end |
| 1 | Atlas N code 55 curved 2058, 2059 | x, y and direction of both ends |
| 1 | Atlas N code 55 crossings 2040 to 2045 | end-to-end length of each leg; whether both are equal |
| 2 | Atlas N code 55 wyes 2056, 2057 | overall length; distance between the two branch ends. The 2057 photograph scales to roughly 5" long |
| 2 | Atlas 2031 | arc: how far from straight at its far end (8.17° would be 0.72") |
| 2 | Atlas N code 80 Standard and #6 | y at the branch end (expected 0.645" and 0.665") |
| 2 | Atlas N code 80 2520 | how many make a circle, 12 or 16 |
| 2 | Atlas N code 80 crossings, #8, wye, rerailer, bumper | lengths; branch ends |
| 3 | Atlas N True-Track | roadbed width; #5 turnout and its return curves; crossing 2420 |
| 3 | Atlas HO #4, #6, #8, 22" Snap-Switch, wye, curved, crossings | lengths and branch ends |
| 3 | Micro-Track | roadbed width; turnout length and branch end (expected 110.2, 12.6 mm) |
| 3 | Atlas Z 2811, 2812, 2813 | branch end; both legs of the crossing |

## 9. Count

| Library | Rows to load | All `pub` | With `mir` | With `der` | With `ret` | Omitted rows |
|---|---|---|---|---|---|---|
| 1 Atlas N code 55 | 34 | 19 | 1 | 14 | 0 | 9 |
| 2 Atlas N True-Track code 65 | 15 | 12 | 0 | 3 | 0 | 4 |
| 3 Atlas N code 80 | 13 | 6 | 3 | 4 | 0 | 10 |
| 4 Atlas HO | 22 | 16 | 0 | 5 | 1 | 17 |
| 5 Micro-Trains Micro-Track Z | 11 | 10 | 0 | 0 | 1 | 0 |
| 5.1 Atlas Z code 55 | 2 | 1 | 0 | 1 | 0 | 1 |
| 6 Micro Engineering N 55 and 70 | 6 | 3 | 0 | 3 | 0 | 0 |
| **Total** | **103** | **67** | **4** | **30** | **2** | **41** |

A row counts once, under its weakest status (`ret`, then `der`, then `mir`). One row may cover several numbers: left and right, colours, or code 55 and 70. The drawing curve a, R is not counted as a dimension.

## 10. Provenance

Dimensions were taken as facts and tabulated anew. No drawings, photographs or texts were copied. Everything marked `der`, and all closing checks, were computed here.

**Cleanroom log.** No source code, library or parameter file of any track planner was opened. Points to record:

1. Web searches for the Atlas lines returned extracts of a page of another track planner's web site (trackplanner.io) that listed radii and turnout angles. The page was not opened and no figure here rests on it.
2. Searches for turnout manuals listed a Debian source-code page and SourceForge pages of XTrackCAD. They were not opened.
3. trains.com refused automated reading (403). This was not worked around; its review and forum are used only through search extracts, marked `ret`.
4. An archive listing of old atlasrr.com addresses showed a data file and pages of Atlas's own planner. They were not opened.
5. A hobbyist's table of measured turnout dimensions exists on Google Sites, but asked for a sign-in and was not read.
