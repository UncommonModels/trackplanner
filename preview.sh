#!/bin/sh
# Preview the site at http://127.0.0.1:4000/trackplanner/ using Jekyll in a container.
# The project is mounted read-only; the generated site stays inside the container.
cd "$(dirname "$0")" || exit 1
[ -f assets/xtrkcad/xtrkcad.wasm ] || { echo "The program is not built yet: run src/port/build.sh first" >&2; exit 1; }
engine=$(command -v podman || command -v docker) || { echo "podman or docker is required" >&2; exit 1; }
exec "$engine" run --rm --name trackplanner-preview --security-opt label=disable \
  -p "127.0.0.1:${PORT:-4000}:4000" -v "$PWD:/srv/jekyll:ro" \
  -e JEKYLL_ROOTLESS=1 -e JEKYLL_NO_BUNDLER_REQUIRE=true \
  docker.io/jekyll/jekyll:pages \
  jekyll serve --host 0.0.0.0 --force_polling -d /tmp/_site
