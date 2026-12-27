# Libraries from XTrackCAD

The files `x-*.json` in this folder are converted from the parameter files of [XTrackCAD](https://sourceforge.net/projects/xtrkcad-fork/) 5.3.1. `tools/xtrackcad/table.mjs` names the file behind each. Only the geometry and the makers' part numbers are taken over. The names of the pieces are made from their shape; descriptions, drawings and grouping are not copied.

They are not under the MIT licence of the planner. They are derived from XTrackCAD, copyright its authors, and are distributed under the GNU General Public License, version 2 or (at your option) any later version: see [LICENSE.txt](LICENSE.txt). There is no warranty. Changed in December 2026: converted to millimetres and to the planner's format, small gaps between track and stated ends closed.

`tools/xtrackcad/import.mjs` makes them again from the original files. Nobody has checked these sizes against the makers' data, so every piece is marked ≈.

Not converted: structures, bridges, module sets, street templates, control panels, slot cars, flex track, and sets that repeat a library already here. Pieces that those sets have and ours lacked are in our own libraries, where `sure` says "Size from XTrackCAD".

## Pieces left out

- **huebner-1**: T1042, T1042: its ends and its track do not match
- **4dbrix**: P26.7-LH, P26.7-RH, P32-LH, P32-RH: some track ends are not connected
- **brio**: 33360, 33361, 33460: its path is incomplete
- **playmobil**: 4390: its ends and its track do not match
- **lgb**: 14000: turntable or transfer table
- **nmra-gn15**: 4R, 4L, 5R, 5L, 6R, 6L, 7R, 7L, 8R, 8L, 9R, 9L, 10R, 10L: its ends and its track do not match; nothing usable
- **nmra-o-lapped**: 2 without a number: its ends and its track do not match
- **atlas-roco-n**: 2558, 2559: some track ends are not connected
- **minitrix-60**: 14574: its path is incomplete
- **minitrix**: 14974: its path is incomplete; 66570, 66571, 66540: turntable or transfer table
- **modellbahn-union-n**: MU-N-B00085: turntable or transfer table; MU-N-B00069, MU-N-B00113: some track ends are not connected; nothing usable
- **peco-n-55**: NB-55: turntable or transfer table
- **peco-n-80**: SL-1734/386, SL-1735/387: its ends and its track do not match; NB-55: turntable or transfer table
- **tomix**: 1631 and 4 without a number: its path is incomplete
- **fast-tracks-ho**: FT-8-L-18-15, FT-8-R-18-15: its ends and its track do not match
- **fleischmann-modell**: 6050, 6051, 6052, 6053, 6150, 6151, 6152, 6153, 665201, 665301: turntable or transfer table
- **fleischmann-profi**: 6154, 6155, 6152, 9153: turntable or transfer table
- **frateschi**: 4500: turntable or transfer table
- **jouef**: R.8077, R.8078: its ends and its track do not match
- **maerklin-k**: 2268: its ends and its track do not match; 7286, 7287, 7287: turntable or transfer table
- **maerklin-m**: 7186: its path is incomplete; 7294: turntable or transfer table
- **maerklin-modell**: 1 without a number: its ends and its track do not match
- **peco-ho-100**: SL-87, SL-86, SL-97, SL-98: its ends and its track do not match; SL-84, SL-85: some track ends are not connected
- **peco-ho-75**: SL-E187, SL-E186, SL-E197, SL-E198: its ends and its track do not match; SL-184, SL-185: some track ends are not connected
- **piko-a-bed**: 55424: its ends and its track do not match
- **roco-83**: 42615, 42616/617: turntable or transfer table
- **tillig-luna**: 87648/87649, 87701, 87766/87767: its ends and its track do not match; 87593/87594, 87598/87599: some track ends are not connected
- **trix-express**: 84: some track ends are not connected
- **lima**: R.607: some track ends are not connected; R.8077, R.8078: its ends and its track do not match
- **hornby-dublo-3**: 3734, 3735: its ends and its track do not match; 32180: turntable or transfer table
- **hornby-oo**: R.620, R.645, R.636, X918: its path is incomplete; R.394: no length; R070: turntable or transfer table
- **atlas-o2**: At-7016: some track ends are not connected; AT-6910: its path is incomplete
- **atlas-o3**: 6918: some track ends are not connected; 6910: its path is incomplete
- **ets**: 863: turntable or transfer table
- **peco-o-bullhead**: SLE-785BH, SLE-784BH: some track ends are not connected
- **ross**: 170: its ends and its track do not match; O92, RH336, RH336A, RH333, RH333A: some track ends are not connected; TUTA18M/A, TUTA24M/A, TUTA27M/A, TUTA33M/A, TT185, TT1810, TT275, TT2710, TT365, TT3610: turntable or transfer table
- **lionel-super-o**: 38: some track ends are not connected
- **on30-trackwork**: 4R, 4L, 5R, 5L, 6R, 6L, 7R, 7L, 8R, 8L: its ends and its track do not match
- **hornby-tt**: TT8010: its path is incomplete
- **modellbahn-union-tt**: MU-TT-B00085: turntable or transfer table; nothing usable
- **roco-tt**: 35900, 35901: turntable or transfer table
- **maerklin-z**: 8994, 8599: turntable or transfer table
- **peco-z**: SL-200: its ends and its track do not match; nothing usable
- **rokuhan**: R091, S019: some track ends are not connected; S013, R0x: its path is incomplete; S037: turntable or transfer table
