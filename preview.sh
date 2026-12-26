#!/bin/sh
# Serve the site with Jekyll in a container, the way GitHub Pages builds it.
#   ./preview.sh [port]     start (default port 4001)
#   ./preview.sh stop       stop and remove the container
#   ./preview.sh logs       follow the output of Jekyll
set -eu
name=trackplanner-native-preview
image=docker.io/jekyll/jekyll:pages
here=$(cd "$(dirname "$0")" && pwd)
engine=$(command -v podman || command -v docker) || { echo "Please install podman or docker first." >&2; exit 1; }

case "${1:-}" in
  stop) "$engine" rm -f "$name" >/dev/null 2>&1 || true; echo "Stopped."; exit 0 ;;
  logs) exec "$engine" logs -f "$name" ;;
esac
port=${1:-4001}
"$engine" rm -f "$name" >/dev/null 2>&1 || true
# The project is mounted read-only, so everything Jekyll writes goes to /tmp inside.
"$engine" run -d --name "$name" -p "127.0.0.1:$port:4000" \
  -v "$here:/srv/jekyll:ro" --security-opt label=disable \
  -e JEKYLL_ROOTLESS=1 -e JEKYLL_NO_BUNDLER_REQUIRE=true \
  "$image" sh -c 'jekyll serve --host 0.0.0.0 --force_polling -d /tmp/_site' >/dev/null
echo "Starting. In a few seconds: http://127.0.0.1:$port/trackplanner/"
