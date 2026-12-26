# Generic turnouts: published practice, geometry, custom definitions

For hand-laid track and for planning before a brand is chosen. Lengths in mm unless a table says inches; frame and pieces as in `spec.md` 4.1 to 4.3 (points-end joint at 0,0; forward = x; branch side = +y here, mirrored for the other hand). Retrieved 2026-12-25.

Three kinds of statement appear: **NMRA** (published), **derived** (computed here from published values), **ours** (a default we chose, because nothing is published). Tell the user which is which: a generic turnout is a planning aid, not a product.

## 1. What NMRA publishes

- RP-12, Turnouts: general rules. Revised February 2015. https://www.nmra.org/sites/default/files/standards/sandrp/General/RP/rp-12_2015.02.pdf
- RP-12.1 to 12.54: one table per scale and switch type, frogs #4 to #20. Revised February 2015. https://www.nmra.org/sites/default/files/standards/sandrp/General/RP/rp-12s_pdf_files_12.1_to_12.54.zip
- TN-12, technical note with the derivation. File dated 2015-03-05. https://www.nmra.org/sites/default/files/standards/sandrp/General/TN/tn-12_2015.03.05.pdf
- RP-7.1, tangent track centres, revised January 2019: 12 prototype feet before 1920, 13 for 1920 to 1969, 14 after. https://www.nmra.org/sites/default/files/standards/sandrp/General/RP/rp-7.1_tangent_track_centers_and_clearance_diagrams_2019.01.pdf

| Scale | Straight switch | Curved switch |
|---|---|---|
| O | RP-12.25 | RP-12.26 |
| S | RP-12.27 | RP-12.28 |
| OO | RP-12.29 | RP-12.30 |
| HO | RP-12.31 | RP-12.32 |
| TT | RP-12.33 | RP-12.34 |
| N | RP-12.35 | RP-12.36 |
| Z | RP-12.37 | RP-12.38 |
| On3, HOn3 | none | RP-12.53, RP-12.54 |

Others cover Proto and Fine standards (12.1 to 12.16), large scale (12.17 to 12.24) and deep flanges (12.39 to 12.52).

What the values mean: the lead runs from the switch point to the *theoretical* frog point, where the two gauge lines cross. The frog is straight from toe to heel. NMRA gives no overall turnout length, no front tail and no back tail, and no wye, curved, three-way or slip tables.

### 1.1 Formulas

N = frog number, θ = frog angle, G = track gauge, p = distance between parallel track centres.

- **Frog angle: tan(θ/2) = 1/(2N), so θ = 2 arctan(1/(2N))** (TN-12 equation I-2; the same as `spec.md` 4.3).
- Frog point to the intersection of the two centre lines (ICL): **G·N** exactly.
- Closure curve centre-line radius = published curved rail radius − G/2.
- Crossover, frog point to frog point: along the straight, p/tan θ − 2GN; along the crossover, p/sin θ − 2GN.

| N | 4 | 4.5 | 5 | 6 | 7 | 8 | 9 | 10 | 12 | 15 | 20 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| θ, degrees | 14.250 | 12.680 | 11.421 | 9.527 | 8.171 | 7.153 | 6.360 | 5.725 | 4.772 | 3.818 | 2.864 |

Other definitions exist, such as N = 1/tan θ (14.036° at #4 instead of 14.250°). Do not mix them: always store θ, and show N from the formula above.

### 1.2 Published values, curved switch, inches

"Lead" is to the theoretical frog point. "Curved rail R" is the closure rail as published. "PF to ICL" is GN. Generate all other frog numbers from the NMRA files if needed.

**Z, RP-12.38**

| N | θ | Point rail | Point angle | Lead | Curved rail R | Toe | Heel | PF to ICL |
|---|---|---|---|---|---|---|---|---|
| 4 | 14.250 | 0.846 | 1.781 | 1.954 | 5.487 | 0.240 | 0.264 | 1.028 |
| 5 | 11.421 | 0.864 | 1.744 | 2.206 | 9.551 | 0.265 | 0.309 | 1.285 |
| 6 | 9.527 | 0.894 | 1.685 | 2.457 | 15.249 | 0.290 | 0.355 | 1.542 |
| 7 | 8.171 | 1.450 | 1.038 | 3.419 | 17.635 | 0.357 | 0.414 | 1.799 |
| 8 | 7.153 | 1.501 | 1.003 | 3.711 | 24.046 | 0.391 | 0.450 | 2.056 |
| 10 | 5.725 | 1.564 | 0.962 | 4.206 | 40.634 | 0.492 | 0.573 | 2.570 |
| 12 | 4.772 | 2.303 | 0.654 | 5.634 | 53.264 | 0.596 | 0.711 | 3.084 |

**N, RP-12.36**

| N | θ | Point rail | Point angle | Lead | Curved rail R | Toe | Heel | PF to ICL |
|---|---|---|---|---|---|---|---|---|
| 4 | 14.250 | 1.106 | 1.703 | 2.687 | 7.831 | 0.312 | 0.363 | 1.412 |
| 5 | 11.421 | 1.120 | 1.681 | 3.033 | 13.547 | 0.342 | 0.425 | 1.765 |
| 6 | 9.527 | 1.154 | 1.631 | 3.378 | 21.516 | 0.373 | 0.488 | 2.118 |
| 7 | 8.171 | 1.892 | 0.994 | 4.702 | 25.100 | 0.460 | 0.569 | 2.471 |
| 8 | 7.153 | 1.953 | 0.964 | 5.103 | 34.142 | 0.503 | 0.619 | 2.824 |
| 9 | 6.360 | 2.005 | 0.939 | 5.453 | 43.569 | 0.615 | 0.750 | 3.177 |
| 10 | 5.725 | 2.022 | 0.931 | 5.783 | 57.444 | 0.633 | 0.788 | 3.530 |
| 11 | 5.205 | 2.057 | 0.915 | 6.111 | 72.764 | 0.692 | 0.913 | 3.883 |
| 12 | 4.772 | 2.997 | 0.628 | 7.747 | 75.681 | 0.767 | 0.978 | 4.236 |

**TT, RP-12.34**

| N | θ | Point rail | Point angle | Lead | Curved rail R | Toe | Heel | PF to ICL |
|---|---|---|---|---|---|---|---|---|
| 4 | 14.250 | 1.421 | 1.647 | 3.583 | 10.681 | 0.399 | 0.483 | 1.880 |
| 5 | 11.421 | 1.432 | 1.634 | 4.044 | 18.402 | 0.436 | 0.567 | 2.350 |
| 6 | 9.527 | 1.470 | 1.592 | 4.504 | 29.120 | 0.473 | 0.650 | 2.820 |
| 7 | 8.171 | 2.431 | 0.962 | 6.269 | 34.181 | 0.585 | 0.758 | 3.290 |
| 8 | 7.153 | 2.501 | 0.935 | 6.804 | 46.415 | 0.639 | 0.825 | 3.760 |
| 10 | 5.725 | 2.578 | 0.907 | 7.710 | 77.846 | 0.804 | 1.050 | 4.700 |
| 12 | 4.772 | 3.842 | 0.609 | 10.329 | 102.938 | 0.974 | 1.304 | 5.640 |

**HO, RP-12.32**

| N | θ | Point rail | Point angle | Lead | Curved rail R | Toe | Heel | PF to ICL |
|---|---|---|---|---|---|---|---|---|
| 4 | 14.250 | 1.940 | 1.640 | 4.937 | 14.792 | 0.552 | 0.666 | 2.596 |
| 5 | 11.421 | 1.952 | 1.629 | 5.572 | 25.476 | 0.603 | 0.781 | 3.245 |
| 6 | 9.527 | 2.001 | 1.589 | 6.206 | 40.311 | 0.654 | 0.896 | 3.894 |
| 7 | 8.171 | 3.317 | 0.958 | 8.638 | 47.322 | 0.809 | 1.045 | 4.543 |
| 8 | 7.153 | 3.411 | 0.932 | 9.376 | 64.253 | 0.883 | 1.137 | 5.192 |
| 9 | 6.360 | 3.492 | 0.910 | 10.019 | 81.936 | 1.084 | 1.378 | 5.841 |
| 10 | 5.725 | 3.512 | 0.905 | 10.625 | 107.764 | 1.112 | 1.447 | 6.490 |
| 11 | 5.205 | 3.564 | 0.892 | 11.227 | 136.266 | 1.215 | 1.677 | 7.139 |
| 12 | 4.772 | 5.240 | 0.607 | 14.233 | 142.503 | 1.347 | 1.797 | 7.788 |

**OO, RP-12.30**

| N | θ | Point rail | Point angle | Lead | Curved rail R | Toe | Heel | PF to ICL |
|---|---|---|---|---|---|---|---|---|
| 4 | 14.250 | 2.096 | 1.621 | 5.643 | 17.702 | 0.602 | 0.761 | 3.000 |
| 5 | 11.421 | 2.095 | 1.621 | 6.368 | 30.457 | 0.653 | 0.893 | 3.750 |
| 6 | 9.527 | 2.139 | 1.588 | 7.093 | 48.209 | 0.704 | 1.024 | 4.500 |
| 7 | 8.171 | 3.581 | 0.948 | 9.872 | 56.507 | 0.874 | 1.194 | 5.250 |
| 8 | 7.153 | 3.670 | 0.925 | 10.715 | 76.707 | 0.952 | 1.299 | 6.000 |
| 10 | 5.725 | 3.758 | 0.904 | 12.142 | 128.838 | 1.199 | 1.654 | 7.500 |
| 12 | 4.772 | 5.643 | 0.602 | 16.266 | 170.147 | 1.453 | 2.054 | 9.000 |

**S, RP-12.28**

| N | θ | Point rail | Point angle | Lead | Curved rail R | Toe | Heel | PF to ICL |
|---|---|---|---|---|---|---|---|---|
| 4 | 14.250 | 2.426 | 1.537 | 6.719 | 21.198 | 0.678 | 0.906 | 3.532 |
| 5 | 11.421 | 2.411 | 1.546 | 7.582 | 36.253 | 0.729 | 1.063 | 4.415 |
| 6 | 9.527 | 2.451 | 1.521 | 8.445 | 57.024 | 0.781 | 1.219 | 5.298 |
| 7 | 8.171 | 4.140 | 0.900 | 11.754 | 67.596 | 0.974 | 1.422 | 6.181 |
| 8 | 7.153 | 4.232 | 0.880 | 12.758 | 91.520 | 1.057 | 1.547 | 7.064 |
| 10 | 5.725 | 4.312 | 0.864 | 14.457 | 152.757 | 1.332 | 1.969 | 8.830 |
| 12 | 4.772 | 6.511 | 0.572 | 19.367 | 203.145 | 1.616 | 2.445 | 10.596 |

**O, RP-12.26**

| N | θ | Point rail | Point angle | Lead | Curved rail R | Toe | Heel | PF to ICL |
|---|---|---|---|---|---|---|---|---|
| 4 | 14.250 | 3.040 | 1.742 | 8.958 | 30.917 | 0.954 | 1.209 | 5.000 |
| 5 | 11.421 | 3.020 | 1.753 | 10.109 | 53.819 | 1.035 | 1.417 | 6.250 |
| 6 | 9.527 | 3.074 | 1.723 | 11.260 | 86.553 | 1.116 | 1.625 | 7.500 |
| 7 | 8.171 | 5.190 | 1.020 | 15.672 | 98.435 | 1.385 | 1.896 | 8.750 |
| 8 | 7.153 | 5.303 | 0.998 | 17.010 | 134.362 | 1.508 | 2.063 | 10.000 |
| 10 | 5.725 | 5.403 | 0.979 | 19.276 | 229.845 | 1.900 | 2.625 | 12.500 |
| 12 | 4.772 | 8.157 | 0.649 | 25.823 | 297.659 | 2.303 | 3.261 | 15.000 |

**HOn3, RP-12.54** (an older design; its gauge implied by PF to ICL is about 0.413)

| N | θ | Point rail | Point angle | Lead | Curved rail R | Toe | Heel | PF to ICL |
|---|---|---|---|---|---|---|---|---|
| 4 | 14.250 | 1.500 | 2.017 | 3.313 | 9.000 | 0.375 | 0.688 | 1.656 |
| 5 | 11.417 | 1.500 | 2.017 | 3.625 | 16.000 | 0.438 | 0.813 | 2.063 |
| 6 | 9.533 | 1.500 | 2.017 | 4.000 | 27.000 | 0.500 | 0.875 | 2.469 |
| 7 | 8.167 | 2.375 | 1.333 | 5.500 | 30.000 | 0.563 | 0.938 | 2.906 |
| 8 | 7.150 | 2.375 | 1.333 | 5.875 | 42.000 | 0.625 | 1.063 | 3.313 |
| 10 | 5.717 | 2.375 | 1.333 | 6.500 | 75.000 | 0.813 | 1.375 | 4.125 |

### 1.3 Straight switch, inches

The straight switch has a longer lead and a sharper closure curve. Offer it as an option; default to the curved switch.

| N | N scale lead (RP-12.35) | N scale curved rail R | HO lead (RP-12.31) | HO curved rail R |
|---|---|---|---|---|
| 4 | 2.806 | 7.333 | 5.156 | 13.925 |
| 5 | 3.175 | 12.245 | 5.833 | 23.198 |
| 6 | 3.544 | 18.704 | 6.511 | 35.379 |
| 7 | 4.634 | 23.823 | 8.514 | 45.132 |
| 8 | 5.075 | 31.944 | 9.324 | 60.469 |
| 9 | 5.394 | 40.333 | 9.910 | 76.373 |
| 10 | 5.875 | 51.524 | 10.794 | 97.475 |
| 11 | 6.855 | 60.672 | 12.594 | 114.833 |
| 12 | 7.212 | 73.038 | 13.251 | 138.214 |

## 2. Centre-line geometry of a generic turnout

Real points turn abruptly by the point angle, then curve, then run straight through the frog. A planner needs only the centre lines. The joints depend on three numbers: where the centre lines cross, the angle, and the tails.

1. Front tail f, from the joint to the switch points. **Ours: f = 2G.**
2. Frog point on the straight route: PF = f + lead.
3. Centre lines cross at **xI = f + lead − G·N**.
4. The branch leaves xI in a straight line at θ. With b = distance from xI to the branch end: **branch end = (xI + b cos θ, b sin θ), heading θ.**
5. Straight end = (L, 0), heading 0.
6. **Ours: the branch ends level with the straight end, at half the track spacing p:** b = (p/2)/sin θ, L = xI + (p/2)/tan θ. Two such turnouts joined branch to branch make a crossover at exactly p, with no filler, the same scheme Atlas N code 55 follows. Require b ≥ GN + frog heel length; if not, lengthen b to that.
7. **Curve to draw**: an arc tangent to both centre lines, tangent length T = min(xI, GN − toe), radius R = T / tan(θ/2), starting at a = xI − T. Then straight to the end. So the frog is straight, as NMRA requires, and the arc never starts before the joint.

The drawn R is not the published radius, because the single arc also replaces the kink at the points. **For minimum-radius warnings use the published closure radius − G/2** when known, else the drawn R.

Default spacing p, **ours**, rounded up from the 14 ft of RP-7.1 (user setting): Z 1" (25.4); N 1.25" (31.75); TT 1.5" (38.1); HO 2" (50.8); OO 2.25" (57.15); S 2.75" (69.85); O 4" (101.6).

G in these formulas is NMRA's working gauge implied by the tables (PF to ICL / N): Z 0.257" (6.53); N 0.353" (8.97); TT 0.470" (11.94); HO 0.649" (16.48); OO 0.750" (19.05); S 0.883" (22.43); O 1.250" (31.75). The nominal gauge stays the one of the scale, for joining.

**OO here is American OO, 19 mm gauge.** For British OO on 16.5 mm track do not load these rows; use the HO ones.

### 2.1 Ready-made generic turnouts, mm

Curved switch, front tail 2G, branch end at p/2. Load these as library "Generic, NMRA RP-12", status `derived`.

| Scale | N | θ | xI | L | Branch end x, y | b | Start a | Drawn R | Closure R for warnings |
|---|---|---|---|---|---|---|---|---|---|
| Z | 4 | 14.250 | 36.58 | 86.58 | 86.58, 12.70 | 51.59 | 16.56 | 160.1 | 136.1 |
| Z | 5 | 11.421 | 36.45 | 99.31 | 99.31, 12.70 | 64.13 | 10.54 | 259.1 | 239.3 |
| Z | 6 | 9.527 | 36.30 | 111.97 | 111.97, 12.70 | 76.73 | 4.50 | 381.6 | 384.1 |
| Z | 7 | 8.171 | 54.20 | 142.65 | 142.65, 12.70 | 89.35 | 17.58 | 512.8 | 444.7 |
| Z | 8 | 7.153 | 55.09 | 156.30 | 156.30, 12.70 | 102.00 | 12.80 | 676.7 | 607.5 |
| Z | 10 | 5.725 | 54.61 | 181.29 | 181.29, 12.70 | 127.32 | 1.83 | 1055.6 | 1028.8 |
| Z | 12 | 4.772 | 77.83 | 229.96 | 229.96, 12.70 | 152.66 | 14.63 | 1516.7 | 1349.6 |
| N | 4 | 14.250 | 50.32 | 112.83 | 112.83, 15.88 | 64.49 | 22.38 | 223.5 | 194.4 |
| N | 5 | 11.421 | 50.14 | 128.72 | 128.72, 15.88 | 80.17 | 14.00 | 361.4 | 339.6 |
| N | 6 | 9.527 | 49.94 | 144.52 | 144.52, 15.88 | 95.91 | 5.61 | 531.9 | 542.0 |
| N | 7 | 8.171 | 74.60 | 185.16 | 185.16, 15.88 | 111.69 | 23.52 | 715.1 | 633.1 |
| N | 8 | 7.153 | 75.82 | 202.32 | 202.32, 15.88 | 127.50 | 16.87 | 943.3 | 862.7 |
| N | 10 | 5.725 | 75.16 | 233.51 | 233.51, 15.88 | 159.15 | 1.57 | 1471.7 | 1454.6 |
| N | 12 | 4.772 | 107.11 | 297.28 | 297.28, 15.88 | 190.83 | 19.00 | 2114.7 | 1917.8 |
| TT | 4 | 14.250 | 67.13 | 142.14 | 142.14, 19.05 | 77.39 | 29.51 | 300.9 | 265.3 |
| TT | 5 | 11.421 | 66.90 | 161.20 | 161.20, 19.05 | 96.20 | 18.29 | 486.2 | 461.4 |
| TT | 6 | 9.527 | 66.65 | 180.16 | 180.16, 19.05 | 115.09 | 7.04 | 715.4 | 733.7 |
| TT | 7 | 8.171 | 99.54 | 232.21 | 232.21, 19.05 | 134.03 | 30.84 | 961.9 | 862.2 |
| TT | 8 | 7.153 | 101.19 | 253.00 | 253.00, 19.05 | 153.00 | 21.92 | 1268.4 | 1173.0 |
| TT | 10 | 5.725 | 100.33 | 290.35 | 290.35, 19.05 | 190.98 | 1.37 | 1979.2 | 1971.3 |
| TT | 12 | 4.772 | 142.98 | 371.18 | 371.18, 19.05 | 229.00 | 24.46 | 2844.4 | 2608.7 |
| HO | 4 | 14.250 | 92.43 | 192.44 | 192.44, 25.40 | 103.19 | 40.51 | 415.3 | 367.5 |
| HO | 5 | 11.421 | 92.07 | 217.80 | 217.80, 25.40 | 128.27 | 24.97 | 671.1 | 638.8 |
| HO | 6 | 9.527 | 91.69 | 243.04 | 243.04, 25.40 | 153.46 | 9.40 | 987.6 | 1015.7 |
| HO | 7 | 8.171 | 136.98 | 313.88 | 313.88, 25.40 | 178.71 | 42.14 | 1327.8 | 1193.7 |
| HO | 8 | 7.153 | 139.24 | 341.65 | 341.65, 25.40 | 203.99 | 29.79 | 1751.2 | 1623.8 |
| HO | 10 | 5.725 | 138.00 | 391.36 | 391.36, 25.40 | 254.63 | 1.40 | 2732.0 | 2729.0 |
| HO | 12 | 4.772 | 196.67 | 500.94 | 500.94, 25.40 | 305.33 | 33.07 | 3926.4 | 3611.3 |
| OO | 4 | 14.250 | 105.23 | 217.75 | 217.75, 28.57 | 116.09 | 44.32 | 487.3 | 440.1 |
| OO | 5 | 11.421 | 104.60 | 246.04 | 246.04, 28.57 | 144.30 | 25.93 | 786.6 | 764.1 |
| OO | 6 | 9.527 | 103.96 | 274.22 | 274.22, 28.57 | 172.64 | 7.54 | 1157.0 | 1215.0 |
| OO | 7 | 8.171 | 155.50 | 354.50 | 354.50, 28.57 | 201.05 | 44.35 | 1556.1 | 1425.8 |
| OO | 8 | 7.153 | 157.86 | 385.57 | 385.57, 28.57 | 229.49 | 29.64 | 2051.5 | 1938.8 |
| OO | 10 | 5.725 | 156.01 | 441.04 | 441.04, 28.57 | 286.46 | 0.00 | 3120.1 | 3263.0 |
| OO | 12 | 4.772 | 222.66 | 564.96 | 564.96, 28.57 | 343.50 | 30.96 | 4600.7 | 4312.2 |
| S | 4 | 14.250 | 125.81 | 263.32 | 263.32, 34.92 | 141.88 | 53.31 | 579.9 | 527.2 |
| S | 5 | 11.421 | 125.30 | 298.18 | 298.18, 34.92 | 176.37 | 31.67 | 936.2 | 909.6 |
| S | 6 | 9.527 | 124.79 | 332.88 | 332.88, 34.92 | 211.01 | 10.06 | 1376.8 | 1437.2 |
| S | 7 | 8.171 | 186.41 | 429.64 | 429.64, 34.92 | 245.72 | 54.15 | 1851.6 | 1705.7 |
| S | 8 | 7.153 | 189.48 | 467.79 | 467.79, 34.92 | 280.49 | 36.91 | 2441.2 | 2313.4 |
| S | 10 | 5.725 | 187.78 | 536.16 | 536.16, 34.92 | 350.12 | 0.00 | 3755.6 | 3868.8 |
| S | 12 | 4.772 | 267.64 | 686.01 | 686.01, 34.92 | 419.83 | 39.55 | 5474.2 | 5148.7 |
| O | 4 | 14.250 | 164.03 | 364.06 | 364.06, 50.80 | 206.38 | 61.26 | 822.1 | 769.4 |
| O | 5 | 11.421 | 161.52 | 412.98 | 412.98, 50.80 | 256.54 | 29.06 | 1324.6 | 1351.1 |
| O | 6 | 9.527 | 159.00 | 461.69 | 461.69, 50.80 | 306.92 | 0.00 | 1908.0 | 2182.6 |
| O | 7 | 8.171 | 239.32 | 593.10 | 593.10, 50.80 | 357.41 | 52.25 | 2619.0 | 2484.4 |
| O | 8 | 7.153 | 241.55 | 646.37 | 646.37, 50.80 | 407.99 | 25.86 | 3451.1 | 3396.9 |
| O | 10 | 5.725 | 235.61 | 742.34 | 742.34, 50.80 | 509.27 | 0.00 | 4712.2 | 5822.2 |
| O | 12 | 4.772 | 338.40 | 946.95 | 946.95, 50.80 | 610.66 | 15.90 | 7740.1 | 7544.7 |

## 3. Types and parameters

Common to all: gauge, N or θ, front tail, and either p or explicit tails. xI, GN, toe and T as in section 2. None of the types below except the crossover is covered by RP-12, so their dimensions are derived or ours.

| Type | Parameters | Centre lines | Extra checks |
|---|---|---|---|
| Left, right | N or θ, xI, L, b | section 2; left is +y, right is the mirror image | |
| Wye | total angle θ between the branches (N refers to the total), xI, b | two branches at ±θ/2: ends (xI + b cos(θ/2), ±b sin(θ/2)); arc T/tan(θ/4) | unequal wye: give both angles, N from their sum |
| Curved | R₁ inner, R₂ outer, both to the same side, arcs φ₁, φ₂, optional straight or outer-curve offset s before the inner route leaves | inner end (R₁ sin φ₁, R₁(1−cos φ₁)), heading φ₁; outer end likewise with R₂, φ₂ | R₁ < R₂; the frog must lie inside both routes, 3.1 |
| Three-way | two turnouts sharing the straight: each has its own side, θ, xI, b | symmetrical: same xI, opposite sides. Staggered: the second xI is larger | the three frogs must not overlap; staggering by at least one point-rail length is the usual remedy |
| Crossing | θ from 5 to 90°, legs ℓ₁, ℓ₂ | two straights crossing at their middles | half leg ≥ GN + tail, 3.2 |
| Single slip | crossing + one arc | arc joins the two legs that differ by the small angle θ, tangent length T = GN − toe from the centre, R = T / tan(θ/2) | T < half leg; warn on R, it is always tight |
| Double slip | crossing + two such arcs, one on each side | as above | as above |
| Single crossover | two equal turnouts, p | second turnout rotated 180°; track between the branch ends has length p/sin θ − 2b | length ≥ 0; if negative the branches must be cut |
| Double crossover | four turnouts and a crossing of angle 2θ, p | both diagonals, crossing at the middle | p large enough, 3.3 |

Parts list: a crossover counts as turnouts plus filler unless it is one library part.

### 3.1 Curved turnout frog

Both routes start tangent to each other at the same point (s = 0). With g = G/2, u = R₁ + g, v = R₂ − g, D = R₂ − R₁:

- frog angle: cos θ = (u² + v² − D²) / (2uv), then N = 1 / (2 tan(θ/2)).
- frog position along the outer route: arc R₂·α with cos α = (v² + D² − u²) / (2vD).
- the outer arc φ₂ must exceed α by at least the frog heel; the inner arc φ₁ must exceed α + θ in the same way.

Here D is the distance between the two circle centres. With an offset s along the common tangent, use D² = (R₂ − R₁)² + s².

Examples: radii 381 and 539.75 in N give θ = 6.64° (N = 8.62), α = 16.30°. Radii 558.8 and 762 in HO give θ = 7.03° (N = 8.14), α = 19.97°. These are Atlas's published radius pairs; the angles are computed, not Atlas's.

### 3.2 Crossing size

At a crossing the end frog points lie exactly GN from the centre, measured along each centre line, with N = 1/(2 tan(θ/2)). **Ours: half leg h = GN + 2G**, so leg = 2G(N + 2). It is the stand-in for brand crossings whose length is unknown.

| θ | N | leg, N scale | leg, HO |
|---|---|---|---|
| 90 | 0.500 | 44.83 | 82.42 |
| 60 | 0.866 | 51.39 | 94.49 |
| 45 | 1.207 | 57.51 | 105.74 |
| 30 | 1.866 | 69.33 | 127.46 |
| 22.5 | 2.514 | 80.94 | 148.81 |
| 19 | 2.988 | 89.44 | 164.45 |
| 15 | 3.798 | 103.97 | 191.15 |
| 11.25 | 5.077 | 126.90 | 233.31 |

### 3.3 Double crossover spacing

Each diagonal is p/(2 sin θ) long from the turnout's ICL to the middle. The turnout frog takes GN of it, and the middle diamond (angle 2θ) takes (G/2)/tan θ. So the frogs stay apart when

p/(2 sin θ) ≥ GN + (G/2)/tan θ, which is close to **p ≥ 3G**.

| Case | Available | Needed | Result |
|---|---|---|---|
| N #6, p = 1.25" | 95.91 | 80.51 | fits |
| N #6, p = 0.975" (13 ft) | 74.81 | 80.51 | warn: frogs overlap |
| HO #6, p = 2" | 153.46 | 148.02 | fits |
| HO #6, p = 1.791" (13 ft) | 137.42 | 148.02 | warn: frogs overlap |

## 4. Making and editing one

### 4.1 What existing programs offer (from user documentation only)

- XTrackCAD's manual (5.3, https://www.oldergeeks.com/downloads/files/XTrackCAD_Users_Manual_V5.3.0GA.pdf) describes two ways. In the first, the user picks a type, sees a diagram, and types measured lengths, sideways offsets and angles for each end, plus maker, name and part number; angles may be given in degrees or as a frog number. The part then joins the user's own list and can be edited, and a full-size print is recommended for checking against the real piece. In the second, for hand-laid track, the user clicks the frog position on existing track, drags out the branch angle, then drags to where the points should be. It refuses on turnouts, circles and helixes.
- SCARM's public feature list includes hand-laid turnout sets for N and HO based on a tool maker's templates.
- AnyRail: no user-defined turnout was found in its manual.

### 4.2 What we do

**Dialog "Custom turnout".** Type first, live full-shape preview beside the fields, two tabs that define the same object:

- *By frog number*: scale, N (or θ, linked), straight or curved switch, spacing p. Everything else is filled from section 2 and can be overridden: lead, closure radius, front tail, back tails, overall length.
- *By measured ends*: for each end x, y, θ. This is the tab for a piece on the table, and for the "measure these" list in `track-data-more.md`. xI follows as x − y / tan θ.

Fields accept every unit the planner supports, and fractions of an inch. Name, maker and part number are optional. Checkbox: also make the mirrored hand (default on for left/right and curved). Buttons: Save to my parts, Save and place, Print full size. Saved parts sit in a palette group "My parts", travel inside the plan file, and can be exported and imported. Editing a part that is already placed asks: update the placed ones, or save as a new part. An update that breaks joints is allowed after a warning, and the broken joints are marked.

**Tool "Insert turnout in track"** (hand-laid). Click a straight, arc or flex; the frog number comes from the tool bar; move the pointer to choose side and direction; click to place. On straight track the host is split and the turnout becomes a normal piece. On curved track create a curved turnout with the host radius as one route. Refuse, with the reason, when the host is a turnout, crossing, turntable or helix, or when less than the turnout length remains.

### 4.3 Definition

```json
{
  "id": "my/n-6-left",
  "number": "",
  "name": "N #6 left, hand-laid",
  "maker": "",
  "kind": "turnout",
  "type": "left",
  "scale": "N",
  "gauge": 9,
  "input": {
    "mode": "frog",
    "frogNumber": 6,
    "angle": 9.5273,
    "switch": "curved",
    "spacing": 31.75,
    "workingGauge": 8.966,
    "frontTail": 17.93,
    "lead": 85.8,
    "closureRadius": 542.0,
    "toe": 9.47,
    "heel": 12.4
  },
  "derived": {
    "icl": 49.94,
    "length": 144.52,
    "branchEnd": [
      144.52,
      15.88,
      9.5273
    ],
    "drawStart": 5.61,
    "drawRadius": 531.9
  },
  "minRadius": 542.0,
  "mirror": true,
  "source": "NMRA RP-12.36 (Feb 2015); tails and spacing are planner defaults",
  "status": "derived"
}
```

`ends` and `routes` of the ordinary library entry (`spec.md` 7.4) are generated from this, so snapping, lists, 3D and export need no special case. `input` is kept so that the part can be edited. For mode "ends", `input` holds the list of measured ends instead. Status for a measured part: `user`.

### 4.4 Validity checks

Errors block saving; warnings do not.

| # | Check | Level |
|---|---|---|
| V-1 | every length, radius and the gauge is a finite number > 0; tails ≥ 0 | error |
| V-2 | 1° ≤ θ ≤ 45° for turnouts, 5° ≤ θ ≤ 90° for crossings | error |
| V-3 | N and θ agree within 0.05°; if the user typed both, keep the last one typed and recompute the other | automatic |
| V-4 | 0 < xI < L | error: "the branch would leave the track outside the piece" |
| V-5 | b ≥ GN | error: the piece would end before its frog |
| V-6 | b ≥ GN + heel | warning: too short to cut the rails behind the frog |
| V-7 | a ≥ 0 | automatic, from T = min(…) |
| V-8 | published or typed closure radius below the plan's minimum | warning |
| V-9 | typed closure radius R: R / (2N) > GN | warning: the curve would run into the frog; radius and angle do not fit together |
| V-10 | separation of the ends, b sin θ, below one gauge | warning: the adjoining roadbeds or ties overlap |
| V-11 | curved: R₁ < R₂, and both arcs reach past the frog (3.1) | error |
| V-12 | slip: T < half leg | error |
| V-13 | crossover: p/sin θ − 2b ≥ 0; double: 3.3 | warning, and offer to trim |
| V-14 | measured ends: offset y and angle give xI by V-4; an angle error of 0.5° at #6 moves xI by about 5 %, so show xI and N as a sanity check ("this looks like a #6.0") | information |

## 5. Entering a brand turnout from measurements

Joint end square to a line on graph paper. For each far end measure x along the straight track, y sideways, both to the middle between the rails. Angle: lay a straight piece on the branch and measure y again D further along the branch: sin θ = Δy / D. With D = 300 mm and an error of 0.5 mm the angle is good to about 0.1°. Then print full size and lay the piece on the print.

## 6. Acceptance tests

Tolerance 0.01 mm and 0.001° unless noted. Generic defaults of section 2: curved switch, f = 2G, p = 1.25" in N and 2" in HO. Left-hand piece placed with its points end at the origin, heading 0.

| Test | Piece | θ and branch heading | Straight end | Branch end | xI | Drawn R |
|---|---|---|---|---|---|---|
| T-1 | N #4 left | 14.2500 | (112.83, 0) | (112.83, 15.88) | 50.32 | 223.52 |
| T-2 | N #6 left | 9.5273 | (144.52, 0) | (144.52, 15.88) | 49.94 | 531.88 |
| T-3 | N #8 left | 7.1527 | (202.32, 0) | (202.32, 15.88) | 75.82 | 943.25 |
| T-4 | N #10 left | 5.7248 | (233.51, 0) | (233.51, 15.88) | 75.16 | 1471.68 |
| T-5 | HO #4 left | 14.2500 | (192.44, 0) | (192.44, 25.40) | 92.43 | 415.34 |
| T-6 | HO #6 left | 9.5273 | (243.04, 0) | (243.04, 25.40) | 91.69 | 987.55 |
| T-7 | HO #8 left | 7.1527 | (341.65, 0) | (341.65, 25.40) | 139.24 | 1751.18 |
| T-8 | HO #10 left | 5.7248 | (391.36, 0) | (391.36, 25.40) | 138.00 | 2732.02 |

| Test | Action | Expected |
|---|---|---|
| T-9 | N #6 left built from its segments: straight a, arc R θ, straight to the end | same end as the closed formula of section 2 within 0.001 |
| T-10 | N #6 right | branch end (144.52, -15.88), heading -9.5273 |
| T-11 | Crossover, two N #6 left, branch to branch | parallel tracks 31.75 apart, overall length 289.05, second heading 180 |
| T-12 | Crossover, two HO #6 left | 50.80 apart, overall length 486.07 |
| T-13 | Formula check: HO #6, p = 1.791", frog to frog | 2.883" along the straight, 3.033" along the crossover; RP-12.32 prints 2.885 and 3.035 (tolerance 0.003") |
| T-14 | Formula check: N #6, p = 0.975" | 1.573" and 1.655"; RP-12.36 prints 1.573 and 1.655 (tolerance 0.004", rounding of p) |
| T-15 | Wye, N, total #6, same xI and b as T-2 | ends (145.52, ±7.97), headings ±4.7636; drawn R 1065.6 |
| T-16 | Crossing HO 7.1527° (#8), default leg | legs 329.69; end of the second leg at (328.41, 20.53) from the first joint |
| T-17 | Double slip HO #8 on that crossing | T = 109.45, R = 1751.2; two arcs, mirror images about the long axis of the diamond |
| T-18 | Crossing 90°, N | legs 44.83 |
| T-19 | Curved turnout radii 381 and 539.75, N | computed θ 6.64°, N 8.62, α 16.30° (tolerance 0.01) |
| T-20 | By measured ends: x 152.4, y 15.875, θ 11.42 | xI = 73.81; shown as #5.00 |
| T-21 | Enter xI ≥ L, a zero length, θ = 0, or R₁ ≥ R₂ | refused, field marked, reason shown |
| T-22 | Typed N = 6 | θ shows 9.527°; typing θ = 9.5 shows N = 6.02 |
| T-23 | Save, export the plan, open it in a clean browser | the part is present, placed copies keep their joints, still editable |
| T-24 | Insert N #6 in a 100 mm straight | refused: the turnout needs 144.52 |

## 7. Notes and limits

- NMRA discourages turnouts whose straight route is itself curved. We allow them; show the computed frog number so that the user sees how flat or sharp it is.
- RP-12.54 (HOn3) prints 11.344 as the curved closure rail length for #10, out of line with its neighbours. It is not used here.
- Brand turnouts often differ from NMRA at the same number: the Atlas N code 55 #10 is 203 long, the generic #10 in section 2.1 is 233.51. Never relabel a generic turnout as a brand part.

## 8. Provenance

Values in 1.2 and 1.3 are transcribed by script from the NMRA files listed. Everything marked derived was computed here and checked in two ways (closed formula and walking the segments). User manuals were read for behaviour only and are described in our own words.

**Cleanroom log.** No source code, library or parameter file of any planner was opened. Searches listed a Debian source-code page and SourceForge pages of XTrackCAD; neither was opened. Only its published PDF user manual was read.
