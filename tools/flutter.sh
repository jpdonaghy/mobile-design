#!/bin/sh
# Runs Flutter for this project: the SDK pinned in ./.flutter if there is one, otherwise the
# one on PATH. The gallery's multi-view build needs 3.50.2 or later (see
# packages/aura_gallery/README.md); package:aura itself runs on 3.47 and up.
root="$(cd "$(dirname "$0")/.." && pwd)"
if [ -x "$root/.flutter/bin/flutter" ]; then
  exec "$root/.flutter/bin/flutter" "$@"
fi
exec flutter "$@"
