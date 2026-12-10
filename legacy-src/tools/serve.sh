#!/bin/sh
# Serve a folder on 127.0.0.1 (default: repo root for the dev build)
cd "${1:-.}" && exec python3 -m http.server "${2:-8130}" --bind 127.0.0.1
