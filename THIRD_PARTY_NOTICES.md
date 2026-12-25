# Licences and third-party notices

## This program: GPL version 2

WebTrackCAD is a modified version of **XTrackCAD 5.3.1 HS1**
(Copyright (C) Dave Bullis, Sillub Technology, Bob Blackwell, Martin Fischer, Adam Richards and the
other XTrackCAD contributors;
<https://sourceforge.net/projects/xtrkcad-fork/>). It is an independent port. The XTrackCAD
project did not make it, does not endorse it and does not support it.

**What was changed, from 2026-12-25 on, by Uncommon Models:** the GTK user interface library
(`app/wlib/gtklib`) was replaced by a new browser implementation (`src/port/weblib/` and
`assets/js/xtc/`), the program is compiled to WebAssembly, and toolbar bitmaps are converted to PNG/SVG
files. XTrackCAD's own source files are compiled unmodified.

XTrackCAD's files are licensed under the GNU General Public License, version 2 or (at your option)
any later version, with one exception: `app/bin/stringxtc.c` contains code from the Linux kernel
(Copyright (C) 1991, 1992 Linus Torvalds), which is available under version 2 only. The compiled
program as a whole is therefore distributed under the **GNU General Public License, version 2**;
see [LICENSE](LICENSE). Files written for this port are GPL-2.0-or-later.

There is **no warranty**, to the extent permitted by law.

### Corresponding source

The complete source of the compiled program in `assets/xtrkcad/` is in [`src/`](src/): the
unmodified upstream archives with checksums, the browser port and the build scripts. The site's
licences page links to it. **Commit a new build together with the source it was built from**, and keep
this repository public for as long as the site is.

## Libraries compiled into the program

| Component | Copyright | Licence |
|---|---|---|
| Spiro (`app/cornu`) | Raph Levien | GPL-2.0-or-later |
| cJSON | Dave Gamble and contributors | MIT |
| levenshtein | Titus Wormer | MIT |
| utlist (uthash) | Troy D. Hanson | BSD |
| libzip 1.11.4 | Dieter Baron and Thomas Klausner | BSD-3-Clause |
| Mini-XML 3.3.1 | Michael R Sweet | Apache-2.0 with its GPLv2 linking exception |
| zlib | Jean-loup Gailly and Mark Adler | zlib |
| musl libc | Rich Felker and others | MIT |
| Emscripten runtime | Emscripten authors | MIT / NCSA |

Full texts: `_includes/licenses/`, shown on the site's licences page.

Track parameter files, examples, demos and toolbar icons come from the XTrackCAD distribution and
are under its licence. Some icons are by the Tango Desktop Project. `protosteam.xtp` and `proto-ng-3-foot.xtp` are Copyright (c) 2012 Serdar Soysal, GPL.

## Names and logos

The Uncommon Models name and logo are not covered by the GPL grant.
