# Specification: module modes

Extends `spec.md` (coordinates 4.1, joining 4.2, pieces 4.3, file 7.4) and `track-data-kato.md`. Covers four modular standards: Free-Trak, T-TRAK, Free-mo and Free-moN. Sources retrieved 2026-12-25.

**Conventions.** mm unless an inch mark is shown; 1" = 25.4 exactly. Where a standard prints a rounded metric value beside an inch value, both are given. **Req** = the standard demands it; **Rec** = the standard recommends it; **Info** = our own advice, never presented as a rule. A rule id (for example `FT-T2`) is ours; the source clause is beside it. Error = a broken Req; warning = a broken Rec, or a Req the program cannot decide.

## 1. The standards

| Standard | Scale | Version read | Source |
|---|---|---|---|
| Free-Trak | N | **2026.12.25** | [F] Uncommon Models, `Free-Trak.md` in the uncommonmodels.github.io repository; [FD] end-plate drawings linked from its RP 1, https://github.com/UncommonModels/Free-Trak-Templates |
| T-TRAK | N | **3.0.001**, 2026-07-16 | [T] https://ntrak.org/resources/Documents/T-TRAK/T-TRAK%20Standards.pdf ; [TW] https://ntrak.org/T-TRAK-Standards ; [TM] https://ntrak.org/T-TRAK_Modules ; [TC] T-TRAK Track Clearances.pdf ; [TR] Corner RP Draft Rev X1.pdf (a draft) |
| T-TRAK-Z | Z | Revision 1.8, 2019-12-02 | [Z] http://ttrak.wikidot.com/t-trak-z |
| T-TRAK, S and HO | S, HO | undated | [S] https://nasg.org/HowTo/TTrak/index.php ; [X] https://www.trainweb.us/ntxttrak/ttrak/standards.html (club copy of a withdrawn table) |
| Free-mo | HO | no version number; last revision entry **2026-08-02** | [M] https://free-mo.org/standard/ ; [MQ] /standard-faq ; [MB] /standard/branchline/ (2015-02-18) ; [MM] /standard/mini-mo/ (2015-02-18) ; [MI] /standard/industrial/ (**proposal**, 2026-08-13) |
| Free-moN | N | header **20230206**; revision list ends 20260811 | [N] http://free-mon.net/standard.html ; [ND] single and double end-plate drawings (2024-08-17) ; [NQ] /faq.html |

[M], [MB], [MM], [MI] and [MQ] were read through a page-reading tool that returns extracts, not the raw page. The main numbers of [M] agreed between separate readings; the supplements were read once. Check wording at the source before quoting it to users.

### 1.1 Free-Trak (N)

Concept: Kato Unitrack ends on table-top modules of free shape. The track is centred, so a module may be turned end for end.

| Id | Rule | Original | mm, check value | Kind | Clause |
|---|---|---|---|---|---|
| FT-M1 | Any length and shape between end plates | - | no check | Req | Module Design 1 |
| FT-M2 | Module width anywhere between end plates | ≥ 6" | ≥ 152 | Req | Module Design 2 |
| FT-E1 | End-plate width | 6" (152mm) to 12" (305mm) | 152 to 305 | Req | Endplates 1 |
| FT-E2 | Internal end plates of a multi-piece module | ≥ 6", no maximum | ≥ 152 | Req | Endplates 1.1 |
| FT-E3 | End-plate height, with adjustable feet | 2 3/4" (70mm) | 70 ± 0.5 | Req | Endplates 2 |
| FT-E4 | Module stays 2 3/4" high, unobstructed, for the first | 1/2" | 12.7 deep zone | Req | Endplates 2.1 |
| FT-E5 | Wiring slot, centred: height | ≥ 1/2" (12.7mm) | ≥ 12.7 | Req | Endplates 3 |
| FT-E6 | Slot above the plate's bottom edge, not open to it | ≤ 1/4" (6.35mm) | 0 < b ≤ 6.35 | Req | Endplates 3, 3.1 |
| FT-E7 | Slot width | ≥ 2" (50.8mm) | ≥ 50.8 | Req | Endplates 3 |
| FT-E8 | Clear depth behind the slot | ≥ 2" | ≥ 50.8 | Req | Endplates 3 |
| FT-T1 | One or two Kato Unitrack main tracks at each end plate, centred | - | main centre 0 ± 0.5 | Req | Track 1 |
| FT-T2 | Spacing at end plates, main and extra tracks | 33mm | 33 ± 0.1 | Req | Track 1.1, 1.2 |
| FT-T3 | Extra tracks allowed; the middle one or two are the main line | - | from lane roles | Req | Track 1.2 |
| FT-T4 | Track overhang past the plate, each end | 0.1mm to 1mm | 0.1 to 1 | Req | Track 2 |
| FT-T5 | Through-route turnouts | ≥ #6 | ≥ #6 | Req | Track 3 |
| FT-T6 | Through-route radius | ≥ 11" (282mm) | **≥ 282**, shown as "11 in (282 mm)" | Req | Track 4 |
| FT-W1 | Bus connector reach past the plate | ≥ 3" | 76.2, text only | Req | Wiring 2.3 |
| FT-D1 | A module that deviates is marked on the mating face and the planner is told | - | see waivers, 2.4 | Req | Deviation 1 |

FT-T6: 11" is the nominal name Kato gives R 282. The check uses 282, so Kato R 282 passes.

Track between the plates may be of any make (Track 1.3). Recommended practices 2 to 6 concern control, power and buttons and are shown as text in the module's checklist.

**Capacity** (derived, roadbed 25 wide): n tracks need 33(n − 1) + 25. A 152 plate holds 4 (124), a 305 plate holds 9 (289).

**Drawings [FD]**, measured: plates 6 × 2.75" and 12 × 2.75" for 1/4" plywood; slot 2.00 × 0.50" with rounded ends (radius 1/4"), its near edge 0.25" from one long edge (0.257" on the 6" plate), centred.

### 1.2 T-TRAK (N)

"Red" is the front track, "yellow" the rear one. Unlike the other three standards a module has a front.

| Id | Rule | Original | mm | Kind | Clause |
|---|---|---|---|---|---|
| TT-M1 | Straight width | track length 310k, body 2 less | 308 / 618 / 928 / 1238 | Req | [T] Table 1 |
| TT-M2 | Straight depth | 8 1/4" to 13" | 210 to 330 | Req, but see 1.6 | [T] Table 1 |
| TT-M3 | Straight depth, wider range, with skyboard | 5" to 14 3/8" | 125 to 365 | Rec | [T] Table 1 |
| TT-M4 | Outside corner body | 14 3/8" square | 365 × 365 | Req | [T] Table 1 |
| TT-M5 | End cap body | 28 13/16 × 14 3/8" | 732 × 365 | Req | [T] Table 1 |
| TT-M6 | Inside corner body; corners may be cut off (Rec) | 22 × 22" | 559 × 559 | Req | [T] Table 1 |
| TT-M7 | Junction body | 23 7/16 × 14 3/8" | 596 × 365 | Req | [T] Table 1 |
| TT-M8 | Larger corner: body = larger radius + 50 | - | 431 (R 381), 530 (R 480) | Rec, non-standard module | [TW] |
| TT-H1 | Height, table to base of Unitrack | 2 3/4", adjustable to 4" | 70 to 101 | Req | [T] 2, Table 1; [TW] |
| TT-T1 | Kato Unitrack at the module ends | - | - | Req | [T] 5 |
| TT-T2 | Spacing | 33 mm | 33 | Req | [T] Table 2 |
| TT-T3 | Spacing 25: only in special settings, as a non-standard module | 25 mm | 25 | warning | [T] 4.2 |
| TT-T4 | Front edge of module to front edge of roadbed | 38 mm (1 1/2") | 38 (38.1) | Req | [T] Table 2 |
| TT-T5 | Track past each end of the module | ≥ 1 mm | ≥ 1 | Req | [T] note, 4.10 |
| TT-T6 | Corner radii | 282 and 315 | 282, 315 | Req for a standard corner | [T] Table 2 |
| TT-T7 | Turnouts on main tracks: Kato (Req), #6 (Rec) | 20-202, 20-203 | - | Req / Rec | [T] Table 2 |
| TT-T8 | Flex inside: Atlas 80, Peco 80 or 55, Micro Engineering 55, hand-laid; Atlas code 55 prohibited | - | - | Req | [T] 5 |
| TT-T9 | A road crossing track 20-021 | - | - | Rec | [T] Table 2 |
| TT-C1 | Minimum width of right-of-way | straight 2 2/3", corner 2 7/8" | 67, 73 | Rec | [TC] |
| TT-C2 | Clear height above rail | 1 3/4" | 45 | Rec | [TC] |
| TT-C3 | Clear distance from outermost rail | 1/2", corner 2/3" | 12, 15 | Rec | [TC] |
| TT-S1 | Gap between skyboards of neighbours | ≤ 1/8" | 3.2 | Rec | [T] 3.1 |
| TT-P1 | Non-standard modules come in pairs or with filler | - | - | warning in set-up | [T] 4.9 |
| TT-P2 | Two rows back to back fit a table 30" deep | 30" | 762 | Rec in set-up | [T] 4 |

**Track centres** (derived; roadbed 25 wide): red 38 + 12.5 = **50.5** from the front edge, yellow **83.5**, middle of the pair **67**.

**Starter track from [T] Table 2**, both tracks together: single 2 × 20-010 + 2 × 20-020; double 4 × 20-000 + 2 × 20-020; quad 10 × 20-000; outside corner 2 × 20-110 + 2 × 20-120; end cap 4 + 4; inside corner 2 × 20-111 + 6 × 20-121 + 2 × 20-130; junction 2 × 20-000 + 1 × 20-050 (set to 101) + 4 × 20-110. For the triple use 6 × 20-000 + 2 × 20-010 (section 1.6).

Inside corner order: yellow R 348-30°, R 315-15° twice, R 348-30°; red R 315-15° twice, R 282-15° twice, R 315-15° twice [TM].

**Transition module** [TM]: a straight of nominal length 620 or less in which the tracks leave the 38 setback and return to it. It is our type *offset straight*, with no fixed track.

### 1.3 T-TRAK in other scales

NRail defines N only. Offer Z; keep S and HO out of the menus until section 1.6 is settled.

| Item | Z [Z] | S [S] | HO [X] |
|---|---|---|---|
| Track at ends | Rokuhan | MTH S-Trax | HO Unitrack |
| Straight track / body | 220k / 220k − 2 | 30" / 29 7/8" (762 / 758.8) | 492 / 486 |
| Depth | 270 | max. 24" (609.6) | max. 711 |
| Front edge to front track | 3" / 76, to centre line | 5" (127), to centre line | 83 (3.25"), reference point not stated |
| Spacing | 25 ("just under 1 inch") | 5" (127) | 60 |
| Corner radii / body | 195, 220 / 294; 220, 245 / 319; 245, 270 / 344 | 20", 25" / 28" | 550, 610 / 711 |
| Junction width | 2R + 23, R = inner radius | - | - |
| Height | 70, plus 32 adjustment | 2 3/4" to 4" | 70 to 100 |
| Status here | Should | not loaded | not loaded |

No Rokuhan library exists yet, so Z modules use generic Z flex as starter track.

### 1.4 Free-mo (HO)

Free shapes on legs, one or two tracks through the middle, flex or hand-laid track. Three classes: Mainline, Branchline and Mini-mo; Industrial is a proposal.

| Id | Rule | Original | mm | Kind | Clause |
|---|---|---|---|---|---|
| FM-M1 | Any length; end plates at any angle; one or more ends | - | no check | Req | S1.3.1, S1.4 |
| FM-E1 | Single-track end plate, width × height | 24 × 6" | 609.6 × 152.4 | Req | S2.2 |
| FM-E2 | Double-track end plate | 26 × 6" | 660.4 × 152.4 | Req | S2.3 |
| FM-E3 | End-plate material | 3/4" | 19.05 | Req, text | S2.1 |
| FM-H1 | Rail height at end plate: nominal and minimum | 50" | 1270 | Req | S2.5 |
| FM-H2 | Highest rail height at an end plate | 62" | 1574.8 | Req | S2.7 |
| FM-H3 | Height difference between ends | multiple of 3/4" | 19.05 | Req | S2.6 |
| FM-H4 | Leg adjustment; at least 4 legs | ±1" | ±25.4 | Req, text | S2.8, S2.9 |
| FM-T1 | Any track centre to the module side | ≥ 4" | 101.6 | Req | S3.2 |
| FM-T2 | Single track centred | 0 | 0 ± 0.5 | Req | S3.3 |
| FM-T3 | Double track spacing, centred | 2" | 50.8 | Req | S3.4 |
| FM-T4 | Through track square to the plate, straight and level | 6" | 152.4 | Req | S3.5, S3.6 |
| FM-T5 | No turnout points within | 6" | 152.4 | Rec | RP3.6.1 |
| FM-T6 | Rail cut back from the module end; ties go to the end | 1" | 25.4 | Req | S3.7 |
| FM-T7 | Turnouts | ≥ #6 | - | Req | S3.8 |
| FM-T8 | Through-route turnouts | ≥ #8 | - | Rec | RP3.8.1 |
| FM-T9 | Straight between reverse curves | ≥ 12" | 304.8 | Req | S3.9 |
| FM-T10 | Through rail; other tracks | code 83; 83 to 40 | - | Req | S3.10, S3.11 |
| FM-T11 | Through-route radius | ≥ 42" | 1066.8 | Req | S3.12 |
| FM-T12 | Through-route radius | ≥ 48" | 1219.2 | Rec | RP3.12.1 |
| FM-T13 | Through-route grade | ≤ 2.0 % | - | Req | S3.14 |
| FM-T14 | Track centres on curves suit long cars | by reference to NMRA | - | Req, text | S3.13 |
| FM-S1 | Scenery at the ends flat, below rail top | 3/8" | 9.5 | Req, text | S6.3 |

**Class differences**

| Class | Changes |
|---|---|
| Branchline [MB] | through radius ≥ 36" (914.4); grade ≤ 4.0 %; through rail ≥ code 70 with transitions to 83 at the ends; other tracks ≥ code 40; announced to the organiser as Branchline |
| Mini-mo [MM] | end plates 12" (304.8) recommended, 8" (203.2) allowed if the track centre stays ≥ 4" from the edge |
| Industrial [MI], *proposal* | single track only; plates 18" or 24"; straight, square, level 4.5" (114.3); rails flush (Rec: cut back 0.015", 0.38); turnouts ≥ #5; 9" (228.6) between reverse curves; code 70; radius ≥ 22" (558.8); grade ≤ 4.0 % |

**Bridge rails.** Neighbouring rail ends lie 2 × 1" = 2" (50.8) apart. The FAQ describes a 2" rail piece there; the standard itself gives no length.

### 1.5 Free-moN (N)

| Id | Rule | Original | mm | Kind | Clause |
|---|---|---|---|---|---|
| FN-E1 | End plate, height; width | 6"; ≥ 12" | 152.4; ≥ 304.8 | Req | 1.1 |
| FN-E2 | End-plate material | 3/4" plywood | 19.05 | Req, text | 1.1 |
| FN-H1 | Rail height nominal; maximum | 50"; 62" | 1270; 1574.8 | Req | 1.2 |
| FN-H2 | Height difference between ends | multiple of 3/4" | 19.05 | Req | 1.2 |
| FN-H3 | Leg adjustment | ±1" | ±25.4 | Req, text | 1.2 |
| FN-T1 | Main track: code 55, flex or hand-laid | - | - | Req | 2.0 |
| FN-T2 | Main-line radius | ≥ 22" | 558.8 | Req | 2.0 |
| FN-T3 | Straight between reverse curves | ≥ 6" | 152.4 | Req | 2.0 |
| FN-T4 | Main-line turnouts | ≥ #6 | - | Req | 2.0 |
| FN-T5 | Main-line grade | ≤ 2.0 % | - | Req | 2.0 |
| FN-T6 | Roadbed | 1/8" | 3.2 | Req, text | 2.0 |
| FN-T7 | Track at the plate from either fascia | ≥ 4" | 101.6 | Req | 2.0 |
| FN-T8 | All tracks crossing the plate square, straight, level | ≥ 4" | 101.6 | Req | 2.0 |
| FN-T9 | One or two tracks per plate; spacing | 1 1/8" | 28.575 | Req | 2.0 |
| FN-T10 | Single track on the centre | 0 | 0 | Rec | 2.0 |
| FN-T11 | Double tracks each 9/16" from the centre | 0.5625" | 14.29 | Rec | 2.0 |
| FN-T12 | Rail and track flush with the plate; no joiners | 0 | 0 | Req | 2.0 |
| FN-T13 | A double-track builder also builds one single-to-double module | - | - | Rec, text | 2.0 |
| FN-S1 | Scenery flat at the ends for 6", below rail top | roughly 1/4" | 6.35 | Req, text | 4.0 |

The FAQ excludes Unitrack, code 80 and Peco code 55 throughout, and recommends radius > 15" (381) even off the main line. Off the main line report the first as a warning citing [NQ], because the standard's own text restricts only the main line.

### 1.6 Unclear or conflicting

**Free-Trak: questions for its owner.** Until answered the program does what the last column says.

| # | Question | Until answered |
|---|---|---|
| Q1 | "A maximum of 1/4" above the bottom edge": is that the slot's lower edge? The drawings put it at 1/4". Is there a minimum web below the slot? | lower edge; any web > 0 |
| Q2 | 6" and 12" are 152.4 and 304.8, printed 152 and 305. | 152 and 305 are both accepted |
| Q3 | Is the 70 mm height to the underside of the Unitrack (as in T-TRAK) or to the rail? | underside; rail top is then 70 + 7.2 = 77.2 |
| Q4 | How far must the feet adjust? T-TRAK says up to 4". | no check; Info suggests 101 |
| Q5 | Must track be square to the plate, and straight for some distance? Not stated, so a curve may start at the plate. | square, which joining needs anyway; no straight length |
| Q6 | T-TRAK needs overhang ≥ 1 mm, Free-Trak ≤ 1 mm. Only exactly 1.0 meets both. Is that intended? | default overhang 1.0 |
| Q7 | May a single-track plate meet a double-track plate? The single track is at 0, the double at ±16.5, so no rails line up. | not joinable; use a transition module |
| Q8 | With extra tracks, is an off-centre group (main centred, extra track on one side only) allowed? Then the main is not the middle of the group. | allowed, since the main is centred on the plate |
| Q9 | Does minimum #6 apply to both tracks of a double main line and to crossovers between them? | yes |
| Q10 | No limits for grade or clearances are given. Should T-TRAK clearances apply? | no grade rule; T-TRAK clearances as Info |
| Q11 | Is the minimum module width of 6" measured square to the track on a curve? | square to the outline's centre line |
| Q12 | The wiring list numbers "3" twice. | clauses cited by name |

**T-TRAK**
- Depth: 210 to 330 is the standard and 125 to 365 the recommendation in [T]; [TW] and [TM] give 125 to 365 only. Between the two ranges show information, outside the wider one a warning.
- Junction width 596 [T], 595 [TM, TW]; end cap 732 [T], 731 [TM]. Track geometry gives 2 × 282 + 33 − 2 = **595** and 2 × (315 + 50.5) = **731**. Accept ±1.5.
- Corner 365: from the setback, 315 + 50.5 − 1 = 364.5. Accept 365 ± 1.
- [T] Table 1 prints the double width as 12 5/16" for 618 mm (it is 24 5/16"). Table 2 lists the triple as 20-010 only, which does not make 930; 6 × 20-000 + 2 × 20-010 gives 2 × 930. Section 4.8.2 names 20-210 as a #4 turnout, but Kato's 20-210 is the double crossover and the #4 pair is 20-220 and 20-221. Use the millimetre values and Kato's catalogue.
- [TR] is a draft; its ±4 mm allowance for filler tracks is used only as advice.
- A Dutch guide uses other sizes. Regional variants are out of scope; the profile format (3.1) allows adding them.

**T-TRAK S and HO.** S: 25" + 5" setback gives 30", but the corner is listed as 28". HO: the 83 mm reference point is not stated, and 711 − 610 = 101 fits neither reading. The HO table is a club copy of a withdrawn document.

**Free-mo.** Bridge-rail length only in the FAQ. The minimum width between end plates is not stated beyond the 4" rule. Joining plates of different width is not described; by geometry two single-track plates line up at the centre.

**Free-moN.** The header still says 20230206 although a revision of 20260811 is listed. The FAQ uses older clause numbers.

## 2. Behaviour

This is our own design. It adds one ribbon tab, **Modules**, and one plan kind, the set-up. A plan without modules looks and works as before.

### 2.1 Interface: the common idea

Every module end is an **interface**: a point and an outward heading in the plane where two modules meet, plus:

| Field | Meaning | Free-Trak | T-TRAK N | Free-mo | Free-moN |
|---|---|---|---|---|---|
| `faceInset` | end plate lies this far inside the plane | 1.0 (0.1 to 1) | 1.0 (≥ 1) | 0 | 0 |
| `railInset` | rail ends this far inside the plane | 0 | 0 | 25.4 (Industrial 0) | 0 |
| lanes | offsets from the interface point, + = left looking outward | 0, or ±16.5 | ±16.5 | 0, or ±25.4 | 0, or ±14.2875 |
| `front` | side of the audience: left, right, either or none | none | left or right | none | none |
| width | end plate | 152 to 305 | depth of module | 609.6 / 660.4 | ≥ 304.8 |

Track pieces always run to the interface plane, so rails of neighbours meet at a point and all of `spec.md` 4 applies unchanged. `railInset` changes only the drawing, the checks and the cutting list. A lane at offset o has the pose p + o·n(h), heading h.

**T-TRAK.** The interface point is midway between red and yellow, 67 from the front edge. Seen from above with the front at the bottom of the screen, the left end has heading 90 and `front: left`; the right end has heading 270 and `front: right`.

### 2.2 New module

*Modules > New module* opens a dialog with a live preview.

1. **Standard**, with version, scale and a link. Free-mo also asks for the class.
2. **Type**, from this table. Types a standard does not define are offered as "custom" with a note.

| Type | Free-Trak | T-TRAK N | Free-mo | Free-moN |
|---|---|---|---|---|
| Straight | any length; quick picks 310, 620, 930 | single, double, triple, quad | any; quick picks 2, 4, 6, 8 ft | any; quick picks 2, 4, 6 ft |
| Corner | any angle; quick picks 15 to 90° | outside 90°, end cap 180°, inside 90° | any angle; 30, 45, 90° | any angle; 30, 45, 90° |
| Larger corner | any radius | 348/381, 447/480 (non-standard) | as corner | as corner |
| Junction (3 ends) | custom | Kato R 282 junction | custom | custom |
| Transition single to double | custom | - | custom | custom; recommended by the standard |
| Offset straight | custom | S-shaped, non-standard | custom | custom |
| Grade | - | - | rise in steps of 3/4" | rise in steps of 3/4" |
| End of line (1 end) | yes | - | yes | yes |
| Free outline | yes | with standard ends | yes | yes |

3. **Tracks** at each end: single or double, and extra tracks (Free-Trak only).
4. **Sizes**: length, radius, angle, end-plate widths, depth. Fields accept every unit of `spec.md` 9. A value outside the rules shows the rule at once but does not block creation.
5. **Starter track**: on by default where section 1 fixes it; otherwise one route between main lanes in the standard's usual track. Off gives an empty board.

*Create* makes a new plan: outline as a table top, locked interfaces, lanes as open ends, starter track. It is one undo step.

**Geometry.** Local frame as in `spec.md` 4.3: interface A at (0, 0), travel along +f, exit B:

| Type | B = (f, l, turn), left-hand corner |
|---|---|
| Straight L | (L, 0, 0) |
| Corner, radius R at the interface point, angle θ, end straights s | (s + R sin θ + s cos θ, R(1 − cos θ) + s sin θ, θ) |
| End cap | (0, 2R, 180), R = 298.5 |
| T-TRAK outside corner | R = 298.5, s = 0, θ = 90: (298.5, 298.5, 90); front on the outside |
| T-TRAK inside corner | (319.42, 319.42, 90) from the track list; front on the inside |
| T-TRAK junction, travelling with the front on the right | B = (597, 0, 0), C = (298.5, 298.5, 90); C has `front: either` |

The radius the user types applies to the innermost main track; R at the interface point is that plus half the spacing for double track. The outline of a straight or corner is the centre line widened to the end-plate width; if the two plates differ, the width changes linearly along it. It is moved in by `faceInset` at each end. T-TRAK outlines are rectangles: corner 365 square, end cap 732 × 365, junction 595 × 365, inside corner 559 square with optional cut corners. Default end straights s: Free-Trak 0, T-TRAK 0, Free-mo 152.4, Free-moN 101.6.

### 2.3 Designing inside a module

- **Interfaces are locked.** They cannot be dragged or deleted. *Edit interface* changes width, tracks or position through a dialog and says which track will come loose.
- **Lanes are snap targets.** They behave like open track ends, with the capture distance of `spec.md` 3.3. A track end joined to a lane is held and shown by a filled mark; an unused main lane has a hollow one. Dragging an unconnected group near a lane moves the group, never the module.
- Display: end plate as a thick line, a dashed line at the end of the straight zone, a tint on the zone closer to the side than the 4" rules allow, and on T-TRAK the word *Front*.
- Pieces outside the outline are allowed and reported.
- *Mirror module* and *Reverse module* act on everything. A T-TRAK mirror also swaps the fronts.
- **Sections.** *Divide module* cuts the outline along a line into always-joined pieces. Section joints use the internal rules (FT-E2) and are not interfaces.

### 2.4 Rule checks

A **Rules** panel, updated within 300 ms of a change, lists each rule with state, measured value, limit, clause and link. Clicking a row selects and centres the objects. Its header shows the summary: *Pass*, *Pass with n warnings*, *n errors*, plus the count of rules that must be checked by hand (materials, wiring, legs), which the user can tick. The summary never claims that a module "is certified".

**Method.** The *through routes* of a module are the shortest routes from each main lane to a main lane of another interface. Yard and siding tracks are the rest. The user may mark a different route as through.

| Check | How |
|---|---|
| Plate width, spacing, centring | from interface data |
| Overhang | `faceInset`; also the distance from track end to interface plane, 0 ± 0.01 |
| Radius | minimum over arcs and flex of each through route; compare with 1e-6 relative slack |
| Straight zone | walk the route from the lane; heading must equal the lane's within 0.05° and height be constant for the full distance |
| Reverse curves | between two consecutive curves of opposite direction on one through route, sum the straight length |
| Turnouts | the library part's published frog number; without one, N = 1/(2 tan(θ/2)) from the angle, rejected only below the limit − 0.3 |
| Distance to side | least distance from any track centre line to outline edges that are not end plates |
| Module width | least chord square to the outline's centre line |
| Grade | `spec.md` 5; interface heights differ by k × 19.05 ± 0.1 |
| Rail code, track make | library attribute; unknown gives "check by hand" |
| Tracks reaching the plate | every track that crosses it is a declared lane |

Kato #6 (θ = 15°, R 718) must pass as #6 because the maker names it so, although its angle alone would give 3.8. That is why the published number always outranks the angle.

**Waivers.** *Accept deviation* on a rule asks for a reason. The rule then counts as waived and is listed in the module's data sheet. For Free-Trak the sheet prints a label for the mating face, as its deviation clause asks.

### 2.5 Set-up mode

*Modules > New set-up* makes a plan whose objects are modules. The palette lists the user's module files and ready-made plain ones for the standard.

- Modules are rigid. Their contents are drawn but not selectable; double-click opens the module, and the change can be applied to all copies.
- **Adding and snapping** work as for track (click, drag, Shift+click, chain), with interfaces instead of ends, using the transform of `spec.md` 4.2. Capture distance: 60 mm, at least 10 and at most 40 pixels. Snapping is exact: interface points coincide and headings differ by 180°.
- **R** attaches the module by its next possible interface. For a straight Free-Trak, Free-mo or Free-moN module that turns it end for end; a T-TRAK end with the wrong front is skipped. Flipping is not offered, since a real module cannot be mirrored.
- **Tables** can be drawn below the set-up as table tops; a quick pick makes 30 × 72" and 30 × 96" tables.

**Mating rules.** Two interfaces join if all of these hold; otherwise the marker turns red and names the first reason.

| Rule | Condition | Otherwise |
|---|---|---|
| Family | same standard, or an allowed pair (below) | refused |
| Main lanes | same count, and each offset o meets −o within 0.1 | refused; suggests a transition module |
| Extra lanes | may meet or end | Info: track ends at the joint |
| Front (T-TRAK) | left meets right; *either* meets both | refused |
| Height | equal within 0.1 after setting; Free-mo and Free-moN step by 19.05 from 50" to 62" | moves the added module to the fixed height; error above 62" |
| Width | may differ | Info: edges do not line up |

Allowed pairs: Free-mo classes with each other at the same track count, warning if Industrial meets another class (its proposal asks for an adapter). Double Free-Trak with T-TRAK N: joinable, front ignored, with two warnings: an electrical adapter is needed ([F] introduction), and the fascias do not line up. Free-mo with Free-moN: never.

**Loops.** The set-up is a graph of modules and joints. When a chain comes back to its start, the last joint is tested: within 0.01 mm and 0.001° it closes; within the plan's fit tolerance it closes and is marked with its residual; beyond that it stays open. The status bar shows the **closure gap**: distance, its parts along and across the track at that joint, and angle. For T-TRAK, if the gap is parallel to a side of the loop and is a multiple of 33 mm, the panel names the filler and the side to lengthen, for example "132 = 4 × S33 per track".

**Results panel**

- total size over outlines, axis-aligned, and the smallest rectangle at any angle; floor area; space with a walkway (field, default 36", 914.4, Info only);
- length of each through track and number of loops, open ends listed;
- lowest and highest interface;
- **inventory**: per module number, name, owner, type, size, count, rule state, waivers;
- for Free-mo: bridge rails, 2 per track per joint, 50.8 long [MQ]; clamps are not counted because no number is published.

### 2.6 Files and lists

- *Save module* writes the module as its own `.trackplan.json`. It is an ordinary plan and can be opened by a version without module support.
- A set-up **contains copies** of its modules, each with an id and revision, so one file is enough to share. *Update from file* compares ids and revisions and shows what differs before replacing.
- **Parts list**: one table per module, then the total. Each module is counted once per placed copy. CSV has columns module, count, number, name, quantity.

### 2.7 Templates, 1:1

*Modules > Print end-plate template* prints for each different interface, at 1:1 with the tiling and 100 mm calibration bar of `spec.md` 7.2:

- plate outline seen from outside the module, with "outside face", "top" and, for T-TRAK, "front";
- vertical centre line; track centre lines and roadbed edges as marks on the top edge;
- Free-Trak: the wiring slot (50.8 × 12.7, ends rounded with radius 6.35, lower edge 6.35 above the bottom), and the depth of the 12.7 clear zone as a note;
- Free-mo and Free-moN: 4" keep-in limits; Free-mo rail cut-back drawn on a second, plan-view strip;
- crosses at the centres of holes the user adds. No clamp or pin holes are invented: Free-mo and Free-moN use clamps.

Template coordinates have the origin at the plate's lower left, y upward. For a 152.4 × 69.85 Free-Trak plate the slot spans x 50.8 to 101.6 and y 6.35 to 19.05, and double track centres are at x 59.7 and 92.7. A second template shows the whole module top with track centre lines. SVG and DXF exports of both serve laser cutters.

### 2.8 OMRIF

OMRIF 1.0 has no modules or boards, and extra properties are not allowed.

- **A module** exports its track as usual. Outline, interfaces and rules are left out, and the export dialog says so.
- **A set-up** exports all track of all modules in world coordinates as one layout. Each joint between lanes becomes a normal connection, with identical coordinates on both sides.
- GUIDs must be stable and unique although a module may be placed twice: derive a UUIDv5 from the placement's id (as namespace) and the piece's id. A derived second GUID of a double piece (`decisions.md`) is made first, then combined.
- Section names may carry the module's name, as "Module: section", if the user ticks it. Rail cut-backs are not exported, so rails run through.

## 3. Document model

Additions to `spec.md` 7.4. `formatVersion` stays 1, since every addition is a new optional key and unknown keys survive a round trip. Each new object has its own `version`; a newer one opens read-only.

### 3.1 Standard profile (program data)

One JSON file per standard, so that a new revision or regional variant needs no code:

```json
{
  "id": "free-trak", "version": "2026.12.25", "name": "Free-Trak", "scale": "N",
  "url": "", "interfaces": { "single": { "lanes": [0] }, "double": { "lanes": [16.5, -16.5] } },
  "faceInset": { "default": 1, "min": 0.1, "max": 1 }, "railInset": 0, "front": false,
  "types": ["straight", "corner", "junction", "transition", "free"],
  "rules": [ { "id": "FT-T6", "check": "minRadius", "value": 282,
    "level": "required", "clause": "Track 4", "original": "11 in (282 mm)" } ]
}
```

### 3.2 Module

```json
{
  "module": {
    "version": 1, "id": "3b1f0c52-6f0e-4a53-9a3c-0d6f1f1f7a10", "revision": 3,
    "standard": "free-trak", "standardVersion": "2026.12.25", "class": null,
    "type": "corner", "name": "", "owner": "", "number": "",
    "params": { "radius": 282, "angle": 90, "endStraight": 0, "width": 152.4 },
    "board": "tableTopId",
    "interfaces": [
      { "id": "A", "at": [0, 0], "heading": 90, "z": 0, "width": 152.4, "front": null,
        "faceInset": 1, "railInset": 0,
        "lanes": [ { "id": "A1", "offset": 16.5, "role": "main" }, { "id": "A2", "offset": -16.5, "role": "main" } ] },
      { "id": "B", "at": [298.5, -298.5], "heading": 0, "z": 0, "width": 152.4, "front": null,
        "faceInset": 1, "railInset": 0,
        "lanes": [ { "id": "B1", "offset": 16.5, "role": "main" }, { "id": "B2", "offset": -16.5, "role": "main" } ] }
    ],
    "laneJoints": [ { "lane": ["A", "A1"], "end": ["pieceId", "A"] } ],
    "throughRoutes": [], "sectionCuts": [], "holes": [],
    "waivers": [ { "rule": "FT-T4", "reason": "" } ], "manualChecks": { "FT-W1": true }
  }
}
```

`z` is relative to the module's own reference, the underside of the track. `board` names a table top. Inside this corner A1 (outer, R 315) leads to B2 and A2 (inner, R 282) to B1. Between modules, offset o meets −o in the same way.

### 3.3 Set-up

```json
{
  "setup": {
    "version": 1, "standard": "free-trak",
    "modules": { "<module id>@3": { "...": "complete module plan" } },
    "placements": [ { "id": "uuid", "module": "<module id>@3", "at": [0, 0], "heading": 0, "z": 0, "label": "" } ],
    "moduleJoints": [ { "a": ["placementId", "B"], "b": ["placementId", "A"] } ],
    "walkway": 914.4
  }
}
```

`at` and `heading` place the module's own origin; heading 0 leaves it unturned, and rotation is counterclockwise on screen as in 4.2. A plan has `module` or `setup`, not both. A set-up may still hold shapes, texts and tables; loose track pieces are allowed for home layouts and joined to lanes with `laneJoints` that name the placement first.

Loading checks: unique ids, joints refer to existing interfaces, no interface used twice, joint residual within tolerance (else the joint is dropped with a message), no set-up inside a set-up.

## 4. Worked set-ups

Coordinates in mm, x right, y down. Every table starts at interface A of module 1 at (0, 0), travels east and turns left. "Out" is the outward heading. All were computed with the transform of `spec.md` 4.2 and close with a residual below 1e-6 mm. Sizes are over the ideal outlines, whose edges run at the plate width or, for T-TRAK, at the front edge 67 from the interface point.

### 4.1 Free-Trak, double track, 6" plates

Corners R 282 and 315 (interface R 298.5), 90°, no end straights. Straights 620 and 310.

| # | Module | A | out | B | out |
|---|---|---|---|---|---|
| 1 | Straight 620 | (0, 0) | 90 | (620, 0) | 270 |
| 2 | Corner 90 | (620, 0) | 90 | (918.5, −298.5) | 0 |
| 3 | Straight 310 | (918.5, −298.5) | 180 | (918.5, −608.5) | 0 |
| 4 | Corner 90 | (918.5, −608.5) | 180 | (620, −907) | 90 |
| 5 | Straight 620 | (620, −907) | 270 | (0, −907) | 90 |
| 6 | Corner 90 | (0, −907) | 270 | (−298.5, −608.5) | 180 |
| 7 | Straight 310 | (−298.5, −608.5) | 0 | (−298.5, −298.5) | 180 |
| 8 | Corner 90 | (−298.5, −298.5) | 0 | (0, 0) | 270 |

Size **1369.4 × 1059.4** (x −374.7 to 994.7, y −983.2 to 76.2). Track: 20-000 × 8, 20-010 × 4, 20-020 × 8, 20-110 × 8, 20-120 × 8. Track lengths: outer 1860 + 2π·315 = 3839.20; inner 1860 + 2π·282 = 3631.86.

### 4.2 T-TRAK N, two doubles and four small corners

Straights 210 deep.

| # | Module | A | out | B | out |
|---|---|---|---|---|---|
| 1 | Double | (0, 0) | 90 | (620, 0) | 270 |
| 2 | Outside corner | (620, 0) | 90 | (918.5, −298.5) | 0 |
| 3 | Outside corner | (918.5, −298.5) | 180 | (620, −597) | 90 |
| 4 | Double | (620, −597) | 270 | (0, −597) | 90 |
| 5 | Outside corner | (0, −597) | 270 | (−298.5, −298.5) | 180 |
| 6 | Outside corner | (−298.5, −298.5) | 0 | (0, 0) | 270 |

Size over front edges **1351 × 731** (x −365.5 to 985.5, y −664 to 67); it fits a 30" (762) table depth. Track: 20-000 × 8, 20-020 × 4, 20-110 × 8, 20-120 × 8.

**Variants for testing the closure gap.** In the first three rows every side has one single (310) between two corners. Medium corners have R 364.5 at the interface.

| Corners in travel order | Result |
|---|---|
| small, medium, small, medium | closes; 1107 × 1107 |
| small, small, medium, medium | open: B of the last corner at (0, 132), gap 132.00 across the track, angle 0; filler 4 × S33 per track in the side between the two small corners |
| the same, with that side 442 instead of 310 | closes; 1107 × 1173 |
| table above, with module 4 only 618 of track | open: B of the last corner at (2, 0), gap 2.00 along the track |

### 4.3 Free-mo Mainline, single track

Corners R 42" with 6" straights: interface to interface (1219.2, 1219.2), 48" each way. Straights 8 ft. Plates 24".

| # | Module | A | out | B | out |
|---|---|---|---|---|---|
| 1 | Straight 96" | (0, 0) | 90 | (2438.4, 0) | 270 |
| 2 | Corner 90 | (2438.4, 0) | 90 | (3657.6, −1219.2) | 0 |
| 3 | Corner 90 | (3657.6, −1219.2) | 180 | (2438.4, −2438.4) | 90 |
| 4 | Straight 96" | (2438.4, −2438.4) | 270 | (0, −2438.4) | 90 |
| 5 | Corner 90 | (0, −2438.4) | 270 | (−1219.2, −1219.2) | 180 |
| 6 | Corner 90 | (−1219.2, −1219.2) | 0 | (0, 0) | 270 |

Size **5486.4 × 3048.0** (18 × 10 ft). Track per corner 1980.53. Joints 6, so 12 bridge rails.

### 4.4 Free-moN, single track

Corners R 22" with 4" straights: (660.4, 660.4), 26" each way. Straights 4 ft. Plates 12".

| # | Module | A | out | B | out |
|---|---|---|---|---|---|
| 1 | Straight 48" | (0, 0) | 90 | (1219.2, 0) | 270 |
| 2 | Corner 90 | (1219.2, 0) | 90 | (1879.6, −660.4) | 0 |
| 3 | Corner 90 | (1879.6, −660.4) | 180 | (1219.2, −1320.8) | 90 |
| 4 | Straight 48" | (1219.2, −1320.8) | 270 | (0, −1320.8) | 90 |
| 5 | Corner 90 | (0, −1320.8) | 270 | (−660.4, −660.4) | 180 |
| 6 | Corner 90 | (−660.4, −660.4) | 0 | (0, 0) | 270 |

Size **2844.8 × 1625.6** (112 × 64"). Track per corner 1080.96.

### 4.5 Other checks

| Case | Expected |
|---|---|
| T-TRAK-Z: 2 singles, 4 corners 195/220, front edge 88.5 from the interface point | interface R 207.5; closes; 812 × 592 |
| T-TRAK inside corner | yellow exit (335.92, 335.92), red exit (302.92, 302.92), each from its own start; difference 33.00 |
| Corner 45°, (f, l): Free-mo; Free-moN; Free-Trak double | (1014.505, 420.222); (568.573, 235.511); (211.071, 87.429) |
| Free-mo grade, rise 3/4" at 2.0 % | 952.5 (37.5") of grade plus 2 × 152.4 level: at least 1257.3 (49.5"); vertical easements come on top |
| Free-moN grade, the same | 952.5 + 2 × 101.6 = 1155.7 (45.5") |

## 5. Priorities and acceptance

### Must

| # | Requirement | Acceptance |
|---|---|---|
| MD1 | Profiles of the four standards | every Req and Rec row of section 1 marked with a value exists in the profile with the same number, clause and link |
| MD2 | New module: straight and corner for all four, plus T-TRAK end cap, inside corner and junction | exits equal the formulas of 2.2 within 0.01; starter track joins both lanes with residual < 0.01; a new module with default values has 0 errors |
| MD3 | Locked interfaces and lane snapping | a 248 straight dropped 8 mm and 15° off a lane joins with residual < 1e-6; no drag, nudge or delete moves an interface |
| MD4 | Rule checks | radius 282 passes FT-T6 without a warning, 281.9 fails; overhang 0.05 and 1.05 fail FT-T4, 0.1 and 1 pass; Free-mo 1066.8 passes with the 48" warning, 1066 fails; Kato 20-202 passes as #6, 20-220 fails; a curve starting 150 from a Free-mo plate fails, 152.4 passes |
| MD5 | Set-up, snapping and closure | tables 4.1 to 4.4: positions ± 0.01, closed, sizes ± 0.1; variants of 4.2 give gaps 132.00 and 2.00 ± 0.01 |
| MD6 | Mating rules | refused: single with double; T-TRAK front to back; Free-mo with Free-moN. Allowed with 2 warnings: Free-Trak double with T-TRAK |
| MD7 | Save and place | a module saved, reopened and placed twice; the set-up file alone reopens deep-equal; a plan without modules saves without the new keys |
| MD8 | Lists | the piece totals of 4.1 (36) and 4.2 (28) |
| MD9 | End-plate template | Free-Trak coordinates of 2.7 ± 0.01 in the SVG; calibration bar 100 mm |
| MD10 | OMRIF of a set-up | checks O1 to O11 of `omrif.md`; two copies of one module have no GUID in common; 4.2 exported has connections across all 12 lane joints |
| MD11 | Speed | 40 modules with 1000 pieces: drag ≥ 30 fps; rule check of one module < 100 ms |

### Should

Custom junction, transition, grade and free outline types; Free-mo classes; waivers and data sheet; sections; inventory CSV; T-TRAK larger corners and filler advice; T-TRAK-Z; tables under the set-up; DXF templates.

### Could

Automatic arrangement for a given room; T-TRAK S and HO once confirmed; regional variants; wiring checklist with diagram; clearance templates.

**Build order.** Interface and mating mathematics with the tests of section 4; profiles; New module; lanes; rule checks; set-up; files and lists; template; OMRIF.

## 6. Provenance

Sources are listed in section 1; `track-data-kato.md` supplies the Kato geometry. Facts were noted and rewritten. Sections 2, 3 and 5, everything marked Info, the numeric tolerances and all coordinates of section 4 are our own work.

**Cleanroom log.** No source code, library or parameter file of any track planner was opened, and none of the excluded directories was read deliberately.

1. The Free-Trak standard was read from the local website repository, as permitted, first as 2026.10.23 and again as 2026.12.25. RP 1 links to a separate public repository of the same owner; its file list, README and two single-plate DXF drawings were read. They are drawings of the standard's end plates, not planner data.
2. free-mo.org refused one plain command-line request. Its pages were then read with the regular page-reading tool, which the site served normally.
3. free-mon.net links its issue list on GitHub. It was not opened.
