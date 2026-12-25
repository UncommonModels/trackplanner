# WebTrackCAD

[XTrackCAD](https://sourceforge.net/projects/xtrkcad-fork/) 5.3.1 compiled to WebAssembly, as a static Jekyll site by
[Uncommon Models](https://www.uncommonmodels.com/). It runs entirely in the browser.

**Unofficial: not affiliated with, endorsed by or supported by the XTrackCAD project.**

## Preview

```sh
./preview.sh        # http://127.0.0.1:4000/trackplanner/
```

Runs Jekyll in a container (podman or docker).
Without a container: `bundle install && bundle exec jekyll serve`.

## Layout

| Path | Contents |
|---|---|
| `index.html`, `assets/js/xtc/` | The planner page: windows, controls, menus, drawing, files |
| `assets/xtrkcad/` | Build output: program, data and icons. Not in git: built from `src/` |
| `src/port/` | Build scripts, and the browser implementation of XTrackCAD's `wlib` toolkit (replaces GTK) |
| `src/third_party/` | Unmodified upstream source archives (XTrackCAD, libzip, Mini-XML), with checksums |

The C program runs one event loop, suspended with Asyncify while it waits. The page only puts events in a queue, and a modal
dialog is a nested loop, as with `gtk_main()`.

## Build and deploy

A push to `main` runs [`deploy.yml`](.github/workflows/deploy.yml): it compiles the program from `src/`, builds the site and
deploys it to GitHub Pages. If the build fails, the live site stays as it was. Pull requests are built but not deployed.

To build the program locally, which the preview needs once:

Needs Emscripten (built with 7.0.5), a C compiler, cmake and Python 3. Writes to `assets/xtrkcad/`.

```sh
EMSDK=~/emsdk src/port/build.sh
```

## Licence

The planner is GPL version 2, like XTrackCAD: see [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
Keep this repository public: the GPL requires the source of the deployed program to be available.
