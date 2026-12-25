#!/bin/sh
# Build the WebAssembly application into the website's assets/xtrkcad/.
# Needs: Emscripten (emcc on PATH, or EMSDK pointing at an emsdk checkout), a host C compiler,
# python3 and cmake. Extra arguments go to make, e.g. ./build.sh DEBUG=1
set -e
cd "$(dirname "$0")"
if ! command -v emcc >/dev/null && [ -n "$EMSDK" ]; then
  . "$EMSDK/emsdk_env.sh" >/dev/null 2>&1
fi
command -v emcc >/dev/null || { echo "emcc not found: install Emscripten and set EMSDK" >&2; exit 1; }
make sources "$@"
make -j"$(nproc 2>/dev/null || echo 4)" "$@"
