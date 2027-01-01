---
layout: page
title: Guide
permalink: /guide/
description: How to plan a model railroad layout in the browser.
---
# Planning your first layout

{{ site.title }} works in the browser with real track pieces from Kato, Piko, Märklin, Peco, Atlas, Bachmann, Micro-Trains, Micro Engineering and Lionel, and from many more makers through XTrackCAD's parts list. Nothing is installed and nothing is sent anywhere: your plan stays on your computer.

<img class="doc-shot" src="{{ '/assets/planner.png' | relative_url }}" width="1366" height="768" alt="The planner with an oval of Kato N track, the palette on the left and the inspector on the right">

## An oval in one minute

1. [Open the planner]({{ '/' | relative_url }}). The palette on the left shows Kato N track.
2. Hold <kbd>Shift</kbd> and click **20-120** (R315-45) four times. Each click attaches a curve to the end of the last one.
3. Hold <kbd>Shift</kbd> and click **20-000** (S248) once.
4. Four more curves and one more straight close the oval. The orange arrows, which mark open ends, are gone.

After any click, <kbd>Space</kbd> attaches the same piece again. <kbd>T</kbd> attaches it by its next end, which turns a curve the other way or a turnout around. <kbd>M</kbd> moves it to the other exit of a turnout.

For other track, click **+** above the palette or **Add track** on the **Libraries** tab. Pick a scale, then add what you want.

You can also drag a piece from the palette. Near an open end it jumps into place. Hold <kbd>Ctrl</kbd> if it should not join.

## Moving and selecting

| You do | What happens |
|---|---|
| Drag track | It moves with everything connected to it |
| <kbd>Alt</kbd> and drag | Only the selection moves; it comes apart from its neighbours |
| Double-click track | Selects the run up to the next turnout |
| Triple-click track | Selects everything connected |
| Click a joint, then <kbd>Delete</kbd> | Disconnects it |
| Drag the round handle | Rotates the selection |
| Right-drag, or <kbd>Space</kbd> and drag | Moves the view |
| <kbd>Ctrl</kbd> and wheel | Zooms |

The question mark at the top right lists all keys. On a Mac, use <kbd>⌘</kbd> where this guide says <kbd>Ctrl</kbd>.

## Millimetres or inches

The buttons **mm**, **cm**, **in** and **ft in** in the status bar switch every length at once, and <kbd>U</kbd> goes to the next one. The track stays exactly the same. Any length field takes any unit, whatever is switched on: `12"`, `4 7/8"`, `3' 6"`, `30cm` or `1.2m`. Under Settings you can choose between decimal inches and fractions.

## Turnouts from numbers

Before you choose a brand, or when you lay track by hand, plan with generic turnouts. **Generic turnouts** on the **Libraries** tab has left and right turnouts from #4 to #12 for the scale of your plan. The sizes follow NMRA RP-12. They are planning aids, not products.

**Custom turnout** on the **Insert** tab makes other shapes: wyes, curved and three-way turnouts, crossings, slips and crossovers.

- **By frog number** needs only the number or the angle. Everything else has a default that you can change under **More sizes**. The list beside the picture says which values are NMRA's, which are defaults of this planner and which you typed.
- **By measured ends** is for a piece on your table. Lay it on graph paper with its single end square to a line. For each other end enter how far along and how far sideways it lies, and its angle. The planner tells you which frog number that looks like.

Saved shapes are listed in **My parts** and stay in this browser. A plan carries the ones it uses, so it opens anywhere. **Export** and **Import** on the **Libraries** tab move them to another computer. Print a part full size and lay the real one on it before you rely on it. To change one that is already in the plan, select it and choose **Change turnout**.

**Insert turnout** puts a turnout into track that is already there. Choose the frog number, then point at a straight, a curve or flex track. The side of the pointer decides the side of the branch, <kbd>R</kbd> turns the turnout round, and the click marks the frog. In a curve it becomes a curved turnout.

Some makers do not publish the size of every piece. When you search for one that is left out, such as an Atlas crossing, the palette offers a generic stand-in with the maker's angle. Its length is our default, so leave room for the real piece.

## Closing a gap

Click one open end, then <kbd>Ctrl</kbd> and click another, and choose **Join ends** on the Home tab. The planner lays flex track between them. Choose the shape and radius and watch the preview. It turns red when the curve is tighter than your limit.

Flex track has round handles for its ends and yellow ones for its direction. Drag an end onto an open end to join it. While you drag, the status bar shows the length, what is left of one stock length and the tightest radius.

## Heights and bridges

Select a joint and choose **Set height**. Heights you set are fixed. The planner works out every joint between them, so the grade is even. **Create slope** starts at a joint and climbs to the next turnout. **Profile** shows the heights along the selected track, and you can drag the fixed points.

Where one track crosses another with too little room, a red circle shows the clearance. The number of warnings is in the status bar; click it for the list.

## Hills and water

All of it is on the **Insert** tab.

1. Click **Ground** to cover the table top with grass, earth or sand.
2. Click **Round hill** or **Oval hill**, then click on the plan for the usual size or drag for your own. **Draw hill** lets you click the outline point by point.
3. In the inspector, set the height, the flat top and the slope. A height below 0 makes a valley. **Add height point** gives the hill a second summit or a saddle: drag the yellow handle and type its height.
4. **Pond** and **Lake** have one water level. For a **River**, click along its course *downstream*. Each point has its own width and level, and the planner warns you if the water would run uphill.

Where hills overlap, the highest counts. Brown lines join places of equal height; you can switch them off on the **Show** tab.

Hills never move your track. In 3D the ground is cut away or filled up along it. If track runs under a hill or across water, the list of warnings offers **Make tunnel** or **Make bridge**. The slope of cuttings and banks is under Settings, and the thickness of a table top in its inspector: a river bed deeper than the table gives a warning.

The example **Kato N valley line** has all of this in it.

## Modules

A module is a small piece of layout with standard ends, so that it fits modules built by other people. On the **Modules** tab, **New module** offers four standards: Free-Trak, T-TRAK, Free-mo and Free-moN. Choose a type and a size, and you get the board, the end plates and the main track. Add the rest as in any plan.

**Free-Trak** has more types than the others, all laid in Kato Unitrack:

- **Two ends:** straight, corner, offset, single to double track, passing siding and spur.
- **Three and four ends:** a branch at 15° to 90°, a wye, a double track that splits into two single lines, and a crossing.
- **One end:** a balloon loop, for single or double track, and an end of line.

**End-plate width** follows the number of tracks unless you pick 6, 8, 10 or 12 inches or type another size. Open **Each end on its own** to make the ends differ. **Extra tracks** run beside the main line, which stays in the middle of the plate. To add an end to a module you already have, use **Edit end**.

- **Rules** shows which rules of the standard are met, with the clause. A few can only be checked by hand: tick them off. If you depart from a rule on purpose, accept it with a reason.
- **Templates** prints the end plates at true size, or saves them as SVG or DXF.
- **New set-up** joins modules for a meeting. Hold <kbd>Shift</kbd> and click modules in the palette to attach them one after another. The results tell you whether the ring closes, how much room it takes and which pieces to bring.

The checks are a planning aid. The published standard decides.

## Blocks

An electrical block is a stretch of track with its own detector or feed. Each one has an **ID**, such as B1 or IB101, which the plan shows on the track in the block's colour.

- **Number blocks** on the Home tab makes a block of every stretch between insulated joints, from left to right. To insulate a joint, click it and choose **Isolate**.
- **New block** on the Track tab makes one from the selected track, or as far as the insulated joints.
- **Blocks** lists them all with their lengths. Change IDs, names and colours there. An ID can be used only once in a plan.

Where two blocks meet without an insulated joint, the warnings list says so under advice. Switch the labels off with **Block IDs** on the Show tab. Printing and SVG show the IDs when part numbers are on, and the OMRIF export carries them. In a set-up every module keeps its own IDs.

## Reversing loops

On two-rail track a train that comes back to the same track turned round joins the left rail to the right one, which is a short circuit. Balloon loops, wyes and some crossovers do this. The planner follows both rails through the plan and lists every such place under **Warnings**. **Insulate both ends** puts insulated joints at the two ends of a suitable stretch. Feed that stretch through an auto-reverser or a reversing switch, and keep trains shorter than it. Such stretches stay listed as advice.

Three-rail track, Märklin track with centre studs, and wooden or LEGO track have no reversing loops, so nothing is said there. Turntables are left out.

On a double-track Free-Trak module both tracks share one bus with the same polarity. A loop from one main track to the other therefore needs the same treatment.

## Checking the plan

- **Parts list** counts what to buy, also for pieces that Kato sells only in assortments. Copy it, save it as CSV or print it.
- **Run trains** lets a train follow the track. Click a turnout to switch it.
- **3D** shows table, bridges, buildings and train. **Walk** takes you down to track level.
- **Print** at 1:1 gives sheets to lay on the table. Print at 100 % and check that the bar on each sheet measures 100 mm.

## Saving and exporting

**Save** gives you a file that you can open again. The planner also keeps up to ten earlier versions of each plan in this browser, under **Recent**. They disappear if you clear the browser's data, so save the plans that matter.

**OMRIF** exports the track for train control and simulation programs. The format carries geometry, heights and blocks, but no part numbers, table tops, hills, water or scenery; the export dialog lists what is left out. SVG, PNG and DXF are there for drawings.

## About the dimensions

The track data comes from the makers' catalogues where they publish it. The sign ≈ in the palette marks values that were derived or that the maker has not confirmed. Try critical spots with real pieces before you buy or cut.

Atlas and Micro Engineering do not say where the branch of a turnout ends. Those ends are derived, and the curve is only drawn to meet them, so the planner gives no radius warning for such Atlas turnouts.

Rails come in different heights, called codes. Track of different makers joins when **Allow mixed track** on the **Settings** tab is on. Where the codes differ, the list of warnings reminds you of the transition joiner.

### Bachmann E-Z Track turnouts and crossings

Bachmann publishes the sizes of its straights, curves, standard HO turnout and 90° HO crossing. The other turnouts and crossings are marked ≈: their sizes come from hobbyists, product photos and XTrackCAD's parts list, which do not always agree. Measure these before you build around them:

| Piece | In the planner | What else is reported |
|---|---|---|
| HO 30° crossing | 10 in | 11.92 in, measured by a hobbyist. 10 in fits Bachmann's own figure eight better |
| HO 45° and 60° crossings | 3 in | Older versions are longer |
| HO #6 turnout | 15.5 in | 11.5 in in XTrackCAD |
| N standard turnout | 6.1 in | 5 in in XTrackCAD |
| N crossings | 1.19 to 2.63 in | XTrackCAD's are up to 1 in longer |

The other numbered turnouts and the crossovers agree to about 0.2 in or better. Measure from one end of the roadbed to the other, without the plastic clips.

A numbered turnout comes with a short trimmed straight. It goes on one leg, where the roadbeds would touch.

If a loop misses by a little because of such a piece, the planner shows the gap and offers **Join**. The real track may still fit.

## Licence

{{ site.title }} is free software under the MIT licence. Many of its track libraries are converted from [XTrackCAD](https://sourceforge.net/projects/xtrkcad-fork/) and are under the GNU GPL, version 2 or later. Some pieces in the other libraries take their size from it too. The planner is not affiliated with XTrackCAD.
