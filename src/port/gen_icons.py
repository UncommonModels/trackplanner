#!/usr/bin/env python3
"""Replace XTrackCAD's bitmap generation (Inkscape + gdk-pixbuf-csource) for the web build.

The application treats icon data as an opaque pointer, so instead of embedding pixels each
"image" is a short string, "XICN|<file>|<w>|<h>", that the web toolkit resolves to a file in
the icon directory. Toolbar icons stay SVG and are therefore sharp at any size.

usage: gen_icons.py <upstream bin/bitmaps> <output bitmaps/ include dir> <output icon dir>
"""
import re
import shutil
import struct
import sys
from pathlib import Path

src, inc, out = (Path(p) for p in sys.argv[1:4])
inc.mkdir(parents=True, exist_ok=True)
out.mkdir(parents=True, exist_ok=True)
cmake = (src / "CMakeLists.txt").read_text()


def names(var):
    return re.search(rf"set \({var}\s+(.*?)\)", cmake, re.S).group(1).split()


CHEVRON = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16">'
           '<path d="M3 5.5h10L8 11.5z" fill="#333"/></svg>\n')


def cid(name):
    return re.sub(r"\W", "_", name)


def png_size(path):
    return struct.unpack(">II", path.read_bytes()[16:24])


for n in names("IMG3S"):
    svg = src / "svg" / f"{n}.svg"
    refs = []
    for px in (16, 24, 32):
        icon, w = svg, px
        if not svg.exists():  # a few icons are only drawn as PNGs, one per size
            icon = src / "png" / f"{n}{px}.png"
            w = png_size(icon)[0]
        shutil.copy(icon, out / icon.name)
        if icon.suffix == ".svg" and not re.search(r"<(path|rect|circle|ellipse|line|poly|text|image|use)", icon.read_text()):
            (out / icon.name).write_text(CHEVRON)  # upstream's down.svg is an empty page
        refs.append(f'(const unsigned char *)"XICN|{icon.name}|{w}|{px}"')
    refs = ", ".join(refs)
    (inc / f"{n}.image3").write_text(f"static wIconBitMap_t {cid(n)}_image3[3] = {{ {refs} }};\n")
for n in names("IMG1S"):
    png = src / f"{n}.png"
    if not png.exists():
        png = src / "png" / f"{n}.png"
    w, h = png_size(png)
    shutil.copy(png, out / png.name)
    (inc / f"{n}.image1").write_text(
        f'static const unsigned char {cid(n)}_image1[] = "XICN|{png.name}|{w}|{h}";\n')
