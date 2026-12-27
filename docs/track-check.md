# Track check: our data against XTrackCAD's sizes

Retrieved 2026-12-26. "X" is XTrackCAD's size as quoted in the task; its files were not opened. Inches unless marked; a pair is the branch end (x along the straight, y across). "Ours" is the value in the `track-data-*.md` files, which this check does not change. A published figure can still differ from the real piece.

| Piece | Ours | X | Right | Why |
|---|---|---|---|---|
| FasTrack 81251-81254 O31 switch | 11.375; 8.61, 2.61 at 33.75° | 10; 45° | **Ours** | Lionel shop, 681253 and 681254: 11 3/8" straight, 33 3/4° turnout, a 1/4 curve packed to complete 45°. Shop photo of 681254: the joint to the packed curve is at offset/reach 0.30, ours 0.303. X has added the packed curve to the branch; its 10" has no source |
| FasTrack 81950/81951 O60 and 81952/81953 O72 switches | 14.5 and 15.625 | 13.125 and 14.25 | **Both** (ours includes a fitter) | Lionel shop: 14 1/2" and 15 5/8" "with removable 1 3/8" extensions". Without them 13.125 and 14.25, exactly X. The shop photo of 681953 shows the extensions as separate pieces. `track-data-lionel.md` already describes the switch with and without them |
| FasTrack 81954 O72 wye | ±0.96 at 12 | ±1.68 at 12, 11.25° | **X** | Lionel shop photo of 681954, legs without extensions: half spacing/reach of the centre rails = 0.130. X's shape gives 0.133 there, ours 0.065. The arc starts at the points end; our lead of 92.16 is wrong. Use a 0, R 914.4, θ 11.25, t 128.9 (length 12, extensions in) or t 94.0 without. Lionel prints no offset, so this rests on the photo |
| FasTrack 12052 grade crossing | 20 | 10 | **Ours** | Lionel shop: 20" track section with a 6 1/4" road section, including two 5" insulated straights. X's 10 fits the middle piece alone |
| FasTrack 12062 grade crossing | 20 | 10 | Ours, probable | Its successor 2529070 is about 20". One search summary linked 10" to the 12062 page, which refuses requests |
| Flyer FasTrack 49864, 90° | 5 | 10 | **Ours** | Lionel shop: approx. 5" × 5". Photo, scaled by the rail gauge: about 4.3 |
| Flyer FasTrack 49863, 45° | 9 | 10 | Ours, approximate | Lionel shop: approx. 9" × 9". Photo, scaled by the rail gauge: about 7.1, so measure it |
| Atlas True-Track 480/481 | 20°: 7.66, 1.09 | 30°: 10.5, 2.41 | **Both** (X includes the packed curve) | Atlas and dealers: a 1/3 section (10°) of 18" curve is packed. 1.5 + 18 sin 30° = 10.5 and 18 (1 − cos 30°) = 2.41, exactly X. Keep ours and the 10° curve as a separate piece |
| Atlas N80 2501 straight | 5 | 4.88 | **Ours** as published | Atlas code 80 catalogue page (2013 copy, princeton.edu/~mae412): 5" straight. No source found for 4.88; a real piece may be shorter |
| Atlas N80 2700/2701 | 5 | 4.88 | **Ours** as published | Same page: replaces a 5" straight |
| Atlas N80 2704/2705 | 6.25 | 6.1 | **Ours** as published | Atlas N code 80 pages: 6 1/4". X is 0.976 of it, the same ratio as at the 5" pieces, which suggests nominal against measured |
| Atlas N80 2520, 11" curve | 30° | not quoted | Open on X, ours stands | Atlas shop page: 12 to a circle, so 30°. No X figure was given to compare |
| Atlas HO #6 563/564 and 393/394 | 9.92, 0.98 | 10, 0.875 or 10, 1.0 | Open | No Atlas dimension found; ours is from one owner's measurements. X's 10, 1.0 agrees within 2 mm. 0.875 does not agree with it |
| Atlas Z 2813, 19° crossing | 78 mm | 72.9 mm | Open | The Atlas product page gives no length. Ours comes from a line on the 2811 turnout page and was assumed for both legs |
| Atlas N55 2031 | 71" radius, 8.17° | not quoted | Open on X, ours stands | Derived from Atlas's count for a circle: 44 pieces and one 4 1/4" straight. No X figure was given |
| Kato HO 2-840/841 branch end | 190.5 | 187.5 | **Ours** | 490 sin 22.5° = 187.5 is the arc alone. The 3 mm lead is needed to meet three published Kato sizes (381, 492, 606). X leaves it out |
| Kato HO 2-860/861 branch end | 246.1 | 249 | **Ours** | 867 sin 10° + 97 cos 10° = 246.1; with a 97 straight and the 10° curve it gives 492.2 × 60.0, and Kato prints 492 and 60. X's 249 is the length of the straight leg |
| Peco ST-247 | L 170, R 859.6, 11.25° | differs 2 to 3.4 mm | Open, small | Peco and dealers give 170, 859.6 and 11.25° but not the branch end. The arc alone reaches 167.7; where the last 2.3 mm lies is not stated |
| Peco ST-250 | 168, 22.5° | differs 2 to 3.4 mm | **Ours** on the straight; second leg open | Peco page: 168 and 22.5°. Our second leg is derived |
| Peco N ST-50/51 | 87, 22.5° | differs 2 to 3.4 mm | **Ours** on the straight; second leg open | A dealer gives 87 for ST-51 and Peco gives 22.5°. Our second leg is derived |

## Counts

| Verdict | Lines |
|---|---|
| Ours right (two of them probable or approximate) | 10 |
| X right | 1 |
| Both right, different contents | 2 |
| Ours on the straight, second leg open | 2 |
| Open | 5 |
| **All** | **20** |

## What to change

1. **81954**: replace the lead and tail as given above. This is the one error of ours that was found.
2. **81950 to 81953**: no size is wrong. The part name could say that the length includes the 1 3/8" extensions.
3. Nothing else needs changing on this evidence.

## Provenance

Lionel shop data and photos: https://www.lionelstore.com (item pages 681251 to 681254, 681950 to 681954, 612052, 649863, 649864). Photo ratios were read from one picture each, by eye against a grid, and are good to about 3 %. Other sources are those listed in the `track-data-*.md` file for each maker. No planner source code or library file was opened.
