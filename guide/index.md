---
layout: page
title: Guide
permalink: /guide/
description: How to plan a model railroad layout in the browser.
---
# Planning your first layout

{{ site.title }} works in the browser with real track pieces from Kato, Piko, Märklin, Peco, Atlas and Lionel. Nothing is installed and nothing is sent anywhere: your plan stays on your computer.

<img class="doc-shot" src="{{ '/assets/planner.png' | relative_url }}" width="1366" height="768" alt="The planner with an oval of Kato N track, the palette on the left and the inspector on the right">

## An oval in one minute

1. [Open the planner]({{ '/' | relative_url }}). The palette on the left shows Kato N track.
2. Hold <kbd>Shift</kbd> and click **20-120** (R315-45) four times. Each click attaches a curve to the end of the last one.
3. Hold <kbd>Shift</kbd> and click **20-000** (S248) once.
4. Four more curves and one more straight close the oval. The orange arrows, which mark open ends, are gone.

After any click, <kbd>Space</kbd> attaches the same piece again. <kbd>T</kbd> attaches it by its next end, which turns a curve the other way or a turnout around. <kbd>M</kbd> moves it to the other exit of a turnout.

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

- **Rules** shows which rules of the standard are met, with the clause. A few can only be checked by hand: tick them off. If you depart from a rule on purpose, accept it with a reason.
- **Templates** prints the end plates at true size, or saves them as SVG or DXF.
- **New set-up** joins modules for a meeting. Hold <kbd>Shift</kbd> and click modules in the palette to attach them one after another. The results tell you whether the ring closes, how much room it takes and which pieces to bring.

The checks are a planning aid. The published standard decides.

## Checking the plan

- **Parts list** counts what to buy, also for pieces that Kato sells only in assortments. Copy it, save it as CSV or print it.
- **Run trains** lets a train follow the track. Click a turnout to switch it.
- **3D** shows table, bridges, buildings and train. **Walk** takes you down to track level.
- **Print** at 1:1 gives sheets to lay on the table. Print at 100 % and check that the bar on each sheet measures 100 mm.

## Saving and exporting

**Save** gives you a file that you can open again. The planner also keeps up to ten earlier versions of each plan in this browser, under **Recent**. They disappear if you clear the browser's data, so save the plans that matter.

**OMRIF** exports the track for train control and simulation programs. The format carries geometry, heights and sections, but no part numbers, table tops, hills, water or scenery; the export dialog lists what is left out. SVG, PNG and DXF are there for drawings.

## About the dimensions

The track data comes from the makers' catalogues where they publish it. The sign ≈ in the palette marks values that were derived or that the maker has not confirmed. Try critical spots with real pieces before you buy or cut.

## Licence

{{ site.title }} is free software under the MIT licence.
