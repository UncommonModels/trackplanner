#!/bin/sh
# Build the WebAssembly application into the website's assets/xtrkcad/.
# Needs: Emscripten (emcc on PATH, or EMSDK pointing at an emsdk checkout), a host C compiler,
# python3 and cmake. Extra arguments go to make, e.g. ./build.sh DEBUG=1
set -e
here=$(cd "$(dirname "$0")" && pwd)
if ! command -v emcc >/dev/null && [ -n "$EMSDK" ]; then
  # in a plain POSIX shell, emsdk_env.sh only finds itself in the current directory
  cd "$EMSDK" && . ./emsdk_env.sh >/dev/null 2>&1
fi
cd "$here"
command -v emcc >/dev/null || { echo "emcc not found: install Emscripten and set EMSDK" >&2; exit 1; }
make sources "$@"
make -j"$(nproc 2>/dev/null || echo 4)" "$@"
