# Lionel tubular track geometry data (O-27 and O)

Same conventions as `track-data-kato.md`: mm and degrees; L = length of the straight route; R = centre-line radius; θ = angle turned; switches follow `spec.md` 4.3. Lead a and tail t are 0 unless given. The *Inches* column has the source's figure; L is that figure × 25.4. Retrieved 2026-12-26. Lionel no longer makes this track [H1].

**Two systems, not joined directly.** Section 2 is **O-27** (rail top 7/16" high), section 3 is **O** (11/16" high). The gauge is the same, but the 1965 manual says that O-27 has to be raised 1/4" and the pins filed down before the two fit [S4]. Make them two families with no direct joint. Neither fits FasTrack; only 6-12040 joins O tubular to FasTrack (`track-data-lionel.md`).

**Status.** A row is `pub` (stated by Lionel) unless a cell says otherwise. `der` = derived here, reason given. `ret` = dealer or owner only. `cmp` = **no public document found; the figure is XTrackCAD's, as quoted to us (X)**. Load `cmp` rows only if the project accepts that, and show ≈ for `der`, `ret` and `cmp`.

**Numbers.** 6-65500, 665500 and 65500 are the same item. Three- and four-digit numbers (022, 1122) are postwar.

**Sources.**
- [S1] Product pages on https://www.lionel.com/products/ , **through search extracts**: the site refuses automated requests.
- [S2] "Understanding curves", https://www.lionelstore.com/curve .
- [S3] Lionel manuals at https://www.lionelsupport.com/Support%20Service%20Documents/ : `70-5021-250.pdf`, `70-5121-250.pdf` (27" path switches), `70-5167-250.pdf` (42" path), `71-4062-250.pdf` (O31), `70-5165-250.pdf` (O72), `70-5530-250.pdf` (remote control track). They confirm names and numbers and give **no dimensions**.
- [S4] Lionel, *How to Operate Lionel Trains and Accessories*, 1965, https://ogrforum.com/ws/LionelOperatingandIntsructionManual_1965_larger.pdf : page 15 has a dimensioned drawing of the track, page 13 the switches, page 14 the crossings, page 16 mixing the systems.
- [H1] https://dfarq.homeip.net/ : pages on O and O27 dimensions and on the diameters made.
- [F1] https://forum.trains.com/t/track-diameter-actual-size/221053 . [F2] https://forum.trains.com/t/actual-track-sizes/175322 . [F4] https://forum.trains.com/t/lionel-022-turnouts/210266 . [F6] https://forum.trains.com/t/uses-for-half-sections-of-track/206747 . [F7] https://forum.trains.com/t/lionel-switch-help/231756 .
- [R1] https://www.trainz.com listings. [R2] eBay seller listings. Both through search extracts.
- [X] XTrackCAD sizes quoted in our task. Its files were not opened.

## 1. Basics

| Item | O-27 | O | Evidence |
|---|---|---|---|
| Gauge | 1 1/4" = 31.75 | 1 1/4" = 31.75 | S4 drawing |
| Rails | three, centre rail on the centre line | same | S4 |
| Height, table to rail top | 7/16" = 11.11 | 11/16" = 17.46 | S4 drawing |
| Tie length | 2" = 50.8 `ret` | 2 1/4" = 57.15 `ret` | H1 |
| Straight | 8 3/4" | 10" | S4 drawing |
| Circle, as printed | 8 curves, 27" | 8 curves, 31"; wide radius: 16 curves, 74" | S4 drawing, arrows at the **tie ends** |
| **Centre-line R** | **12.5" = 317.5** `der` | **14.142" = 359.21** `der`; wide radius **35.88" = 911.35** `der` | below |

### What the diameter measures

**O27 and O31: over the outer tie ends, not the centre line.** The 1965 drawing puts the arrows there. Taking off one tie length gives the centre-line diameter.

| Name | Printed | Less one tie | R from that | R from the printed section length | Measured by owners | Use |
|---|---|---|---|---|---|---|
| O27 | 27 | 25 | 12.5 | 12.41 (9 1/2), 12.58 (9 5/8) | 12.37 to 12.5 [F1, F2] | **12.5** |
| O31 | 31 | 28.75 | 14.38 | 14.21 (10 7/8) | 14.14 to 14.29 [F1, F2] | **14.142** |
| O72 | 74 | 71.75 | 35.88 | 35.88 (14) | 35.88 [F1] | **35.88** |
| O42 | no drawing | | | 20.28 to 21.01 | 20.47 [F1] | open, see 5 |
| O54 | no drawing | | | 26.59 (10 3/8) | 25.83 [F1] | 26.59, open |

- **O72 is different**: 72 is close to the centre-line diameter (71.75), and the size over the ties is 74.
- **O42 and O54**: the lengths point to a name close to the centre-line diameter, not to the ties.
- **O31 = 14.142 is a choice** inside the range 14.13 to 14.38. It is what the figure 8 and the passing track need (checks 6 and 9).
- **XTrackCAD's values**: 12.5 is right for O27 and 13.5 is half the name. For O31, 14.34 is close (5 mm more than ours) and 15.5 is half the name. The two wrong values treat the outside size as the centre line.
- S2 says that curves are measured on the centre line. It is written for FasTrack; the 1965 drawing shows that it does not hold for O27 and O31 tubular.

## 2. O-27

### 2.1 Straights

| Number | Name | Kind | Inches | L | R | θ |
|---|---|---|---|---|---|---|
| 6-65024 | extra-long straight | straight | 35 [S1] | 889 |  |  |
| 6-65038 | straight | straight | 8 3/4 [S1, S4] | 222.25 |  |  |
| 6-65019 | half straight | straight | 4 7/8 [S1] | 123.83 |  |  |
| 6-12841 | insulated straight | straight | 8 3/4 `cmp` [X; dealers say 8 7/8 and 10] | 222.25 `cmp` |  |  |
| 6-65149 | uncoupling section, remote | straight | 8 3/4 [S1] | 222.25 |  |  |
| 6-12746 | operating and uncoupling section | straight | 8 3/4 `ret` [R1] | 222.25 `ret` |  |  |

### 2.2 Curves

| Number | Name | Kind | Inches | L | R | θ |
|---|---|---|---|---|---|---|
| 6-65033 | O27 curve | curve | 9 5/8 long; 8 to a circle [S1, S4] |  | 317.5 `der` | 45 |
| 6-65014 | O27 half curve | curve | 5 7/16 long `ret` [R1] |  | 317.5 `der` | 22.5 `der` |
| 6-65049 | O42 curve | curve | 10 7/8 long [S1] |  | 533.4 `der` | 30 `der` |
| 6-65113 | O54 curve | curve | no length found [X] |  | 675.39 `der` | 22.5 `cmp` |

R of 65113 is taken from the O gauge O54 curve 65554.

### 2.3 Switches

| Number | Name | Hand | Inches (straight) | L | R | θ | t |
|---|---|---|---|---|---|---|---|
| 6-65022 | 27" path, manual | right | 8 3/4 `der` [S3] | 222.25 `der` | 317.5 `der` | 45 `der` | 0 |
| 6-65021 | 27" path, manual | left | 8 3/4 `der` [S3] | 222.25 `der` | 317.5 `der` | 45 `der` | 0 |
| 6-65122 | 27" path, remote | right | 8 3/4 [S1, S3] | 222.25 | 317.5 `der` | 45 `der` | 0 |
| 6-65121 | 27" path, remote | left | 8 3/4 `der` [S3] | 222.25 `der` | 317.5 `der` | 45 `der` | 0 |
| 1122 | postwar remote | right and left | 8 3/4 `der` [S4] | 222.25 `der` | 317.5 `der` | 45 `der` | 0 |
| 1022 | postwar manual | right and left | 8 3/4 `der` [S4] | 222.25 `der` | 317.5 `der` | 45 `der` | 0 |
| 6-65168 | 42" path, remote | right | 13 5/8 `ret` [R1] | 346.08 `ret` | 533.4 `der` | 30 `der` | 0 |
| 6-65167 | 42" path, remote | left | 13 5/8 [S1] | 346.08 | 533.4 `der` | 30 `der` | 0 |

S4 says that each 1122 replaces one straight and one curved section. That gives its size; the modern 27" switches are read the same way, with 8 3/4" confirmed for 65122. X has 8.875 for the 1122 and a branch end at 9.375, 3.688: the offset agrees with ours (3.661), the reach is 1/2" longer. No document found settles that. Lionel gives 10 5/8" for the curved leg of 65167 (see 5).

### 2.4 Crossings

| Number | Name | Kind | Inches | L₁ = L₂ | θ |
|---|---|---|---|---|---|
| 6-65020 | 90° | crossing | 7 3/8 `cmp` [X] | 187.33 `cmp` | 90 |
| 6-65023 | 45° | crossing | 10 1/4 `cmp` [X] | 260.35 `cmp` | 45 |

## 3. O

### 3.1 Straights

| Number | Name | Kind | Inches | L | R | θ |
|---|---|---|---|---|---|---|
| 6-65523 | extra-long straight | straight | 40 `ret` [R2] | 1016 `ret` |  |  |
| 6-65500 | straight | straight | 10 [S4] | 254 |  |  |
| 6-65505 | half straight | straight | 5 1/2 [S1] | 139.7 |  |  |
| 6-12840 | insulated straight | straight | 10 [S1] | 254 |  |  |
| 6-65530 | remote control (uncoupling) section | straight | 10 `cmp` [X; S3 names it] | 254 `cmp` |  |  |

### 3.2 Curves

| Number | Name | Kind | Inches | L | R | θ |
|---|---|---|---|---|---|---|
| 6-65501 | O31 curve | curve | 10 7/8 long; 8 to a circle [S4] |  | 359.21 `der` | 45 |
| 6-65504 | O31 half curve | curve | 6 long [S1] |  | 359.21 `der` | 22.5 `der` |
| 6-12925 | O42 curve | curve | 10 1/2 long; 12 to a circle [R1] |  | 515.11 `ret` | 30 `ret` |
| 6-65554 | O54 curve | curve | 10 3/8 long [S1] |  | 675.39 `der` | 22.5 `der` |
| 6-65572 | O72 curve | curve | 14 long; 16 to a circle (postwar 072) [S4] |  | 911.35 `der` | 22.5 `der` |

The 1965 drawing is for the older 31" and wide-radius curves; it is assumed that 65501 and 65572 did not change.

### 3.3 Switches

| Number | Name | Hand | Inches (straight) | L | R | θ | t |
|---|---|---|---|---|---|---|---|
| 6-14063 | O31, remote | right | 10 `ret` [R1, S3] | 254 `ret` | 359.21 `der` | 45 `der` | 0 |
| 6-14062 | O31, remote | left | 10 `ret` [R1, S3] | 254 `ret` | 359.21 `der` | 45 `der` | 0 |
| 022 | postwar O31, remote | right and left | 10 `ret` [F4] | 254 `ret` | 359.21 `der` | 45 `ret` | 0 |
| 042 | postwar O31, manual (not O42) | right and left | 10 `der` [F7] | 254 `der` | 359.21 `der` | 45 `der` | 0 |
| 6-12080 | O42, remote | right | 13 5/8 `cmp` [X] | 346.08 `cmp` | 515.11 `ret` | 30 `der` | 0 |
| 6-12081 | O42, remote | left | 13 5/8 `cmp` [X] | 346.08 `cmp` | 515.11 `ret` | 30 `der` | 0 |
| 6-65165 | O72, remote | right | 14 1/2 [S1] | 368.3 | 911.35 `der` | 22.5 `der` | 0 |
| 6-65166 | O72, remote | left | 14 1/2 `ret` [R1] | 368.3 `ret` | 911.35 `der` | 22.5 `der` | 0 |

R1 says that the 14063 has the dimensions of the 022. The 042 is a **manual O31** switch, not O42. X has 14 1/4 for the O72 switches; Lionel's page and R1 have 14 1/2. X's older 121 (10.25; 4.188 at 45°) is within 0.05" of our branch offset.

### 3.4 Crossings

| Number | Name | Kind | Inches | L₁ = L₂ | θ |
|---|---|---|---|---|---|
| 6-65540 | 90° | crossing | 8 5/16 × 8 5/16 [S1] | 211.14 | 90 |
| 6-65545 | 45° | crossing | 11 3/4 `ret` [R2] | 298.45 `ret` | 45 |

### Branch ends (both systems, computed)

| Switch | x, y inches | x, y mm |
|---|---|---|
| O27 | 8.839, 3.661 | 224.51, 92.99 |
| O42 in O27 | 10.500, 2.813 | 266.70, 71.46 |
| O31 | 10.000, 4.142 | 254.00, 105.21 |
| O42 in O | 10.140, 2.717 | 257.56, 69.01 |
| O72 | 13.731, 2.731 | 348.76, 69.37 |

## 4. Closing checks (inches unless noted)

| # | Check | Result |
|---|---|---|
| 1 | O27 circle over the ties: 2 × 12.5 + 2 | 27.00; Lionel prints 27 (S4). **Closes** |
| 2 | O31 circle over the ties: 2 × 14.142 + 2.25 | 30.53; Lionel prints 31 (S4). Closes within the rounding to whole inches; 15.5 would give 33.25 |
| 3 | O72 circle over the ties: 2 × 35.88 + 2.25 | 74.01; Lionel prints 74 (S4). **Closes** |
| 4 | Length of one section as the chord of its arc | O27 9.57 (printed 9 1/2 in S4, 9 5/8 in S1); O31 10.82 (10 7/8); O72 14.00 (14). Closes within 0.07 |
| 5 | O27 oval, 8 curves and 4 straights, over the ties | 27.0 × 44.5; an owner site gives 27 × 44.5 for the starter oval. **Closes**. With R 13.5 it would be 29 × 46.5 |
| 6 | O figure 8: 90° crossing, one straight per leg, 12 curves. Needs R = 10 + 8.3125/2 | 14.156 against 14.142: 0.4 mm. **Closes**, and both lengths are Lionel's |
| 7 | O27 figure 8: the same with 65020. Needs R = 8.75 + 7.375/2 | 12.438 against 12.5: 1.6 mm. Closes, so X's 7 3/8 is plausible |
| 8 | O31 switch, straight for straight and branch for curve | 10.000 for one straight; branch = 65501. **Closes** |
| 9 | O31 passing track: switch and curve at each end, against two straights | R√2 = 20.000 against 20. **Closes**; centres 8.28 |
| 10 | O27 passing track, the same | R√2 = 17.678 against 17.5: 4.5 mm per end; centres 7.32. Closes by flexing |
| 11 | 8 3/4 against the reach of the O27 branch, R sin 45 | 8.839: 2.3 mm |
| 12 | 45° crossing in a figure 8: leg must be 2.414 R less half the crossing | O 28.27, O27 25.05. **Does not close** with whole and half straights (O: 25.5 or 30; O27: 26.25) |
| 13 | O42 length 10 7/8 as a 30° chord; 10 1/2; 10 5/8 of the switch | R 21.01; 20.28; 20.53. **Conflict**, see 5 |
| 14 | O54 length 10 3/8 as a 22.5° chord | R 26.59. X has 27: 10 mm more |
| 15 | Half curves as chords | 6 at R 14.142 turns 24.5°; 5 7/16 at R 12.5 turns 25.1°. **Not 22.5**, see 5 |

**Fit tolerance.** Tubular track flexes and its pins have play. 6 mm and 2° for both families is our advice, not a Lionel figure.

## 5. Left out and open

| Number | Item | Why |
|---|---|---|
| 6-5132, 6-5133 | O31 remote switches, older | **omit**: no length found |
| 6-23010, 6-23011 | O31 switches with a removable piece in the curve | **omit**: no length found |
| 711, 721 (also sold as 072) | O72 postwar remote and manual switches | **omit**: no length found; do not assume that of 65165 |
| 260, 6-12715, 6-12717 | bumpers | **omit**: they clip onto ordinary track and add no length |
| 6-62283 | die-cast bumpers | **omit**: no length found |
| 1121 | O27 remote switch before the 1122 | **omit**: no length found |

Fitters: the only O to O-27 adapters found are pins, which have no length. No short fitter straight was found beyond the half sections.

Open:
1. **O42 radius.** 65049 gives 21.01, the 65167 switch 20.53, a dealer's 12925 length 20.28, an owner 20.47. Between them is 0.7" = 19 mm of radius. Each row uses its own figure; X uses 21 for both systems.
2. **O54 radius.** 26.59 from Lionel's length, 25.83 measured, 27 in X.
3. **Half curves.** Lionel's 6" and the dealer's 5 7/16" are longer than half a curve, and an owner says that two halves are longer than one full curve [F6]. 22.5° is nominal; the real angle may be about 25°.
4. **`cmp` rows** (7): lengths of 12841, 65020, 65023, 65530, 12080 and 12081, and the angle of 65113.
5. **1122 branch reach** (8.84 ours, 9.375 X).

**Measure these first:** the chord of one O42 curve in each system; 65020 and 65023; the straight of a 12080; both ends of an 1122.

## 6. Counts

| System | Rows to load | All `pub` | With `der` | With `ret` | With `cmp` |
|---|---|---|---|---|---|
| O-27 | 20 | 4 | 10 | 2 | 4 |
| O | 20 | 4 | 6 | 7 | 3 |
| **Both** | **40** | 8 | 16 | 9 | 7 |

A row counts under its weakest cell (`cmp`, then `ret`, `der`, `pub`). Rows for "right and left" are one row. Omitted: 6 lines.

## 7. Provenance

Everything comes from the sources above. No planner's source code or library file was opened. The project owner allowed comparison with XTrackCAD sizes; those used are the ones quoted in the task and are marked X.

Cleanroom log:
1. lionel.com refused direct requests (403). It was not worked around; only search extracts were used.
2. trains.com's PDF chart, ogrforum topics, tcatrains.org and manualslib.com refused as well and were left alone. The 1965 manual is a public file on ogrforum.com.
3. Some forum posts mention other planning programs. None was opened.
4. No source code was met.
