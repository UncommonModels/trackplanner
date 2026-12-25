#!/usr/bin/env python3
"""Pack XTrackCAD's run-time files (app/lib) into one gzip file for the page; see boot.js.
usage: pack_share.py <xtrkcad/app> <output>
SPDX-License-Identifier: GPL-2.0-or-later"""
import gzip, json, os, struct, sys
app, out = sys.argv[1:]
files = []
for top in ("params", "examples", "demos"):
    for d, dirs, names in os.walk(os.path.join(app, "lib", top)):
        dirs.sort()
        for n in sorted(names):
            if n.endswith((".c", ".sh", ".txt.in")) or n in ("CMakeLists.txt", "Makefile", "README"):
                continue
            p = os.path.join(d, n)
            files.append((os.path.relpath(p, os.path.join(app, "lib")), p))
for n, p in (("xtrkcad.xtq", "lib/xtrkcad.xtq"), ("xtrkcad.upd", "lib/xtrkcad.upd"), ("logo.bmp", "lib/logo.bmp"),
             ("COPYING", "COPYING"), ("xtrkcad.tip", "help/xtrkcad.tip"), ("CHANGELOG.md", "lib/CHANGELOG.md")):
    p = os.path.join(app, p)
    if os.path.exists(p):
        files.append((n, p))
    else:
        print("pack_share: no", p, file=sys.stderr)
data = [open(p, "rb").read() for _, p in files]
index = json.dumps([[n, len(b)] for (n, _), b in zip(files, data)]).encode()
with open(out, "wb") as f, gzip.GzipFile(fileobj=f, mode="wb", mtime=0, compresslevel=9, filename="") as g:
    g.write(b"XSHR" + struct.pack("<I", len(index)) + index)
    for b in data:
        g.write(b)
print(f"{len(files)} files, {sum(map(len, data))/1e6:.1f} MB, packed {os.path.getsize(out)/1e6:.1f} MB")
