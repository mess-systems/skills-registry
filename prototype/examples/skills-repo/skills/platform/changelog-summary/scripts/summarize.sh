#!/bin/sh
# Prints commits between two refs grouped by Conventional Commit type. Read-only.
set -eu
from="${1:-$(git describe --tags --abbrev=0 2>/dev/null || git rev-list --max-parents=0 HEAD)}"
to="${2:-HEAD}"
git log --no-merges --format='%s' "$from..$to" | awk '
  /^feat/ { print "feature: " $0; next }
  /^fix/  { print "fix: " $0; next }
          { print "other: " $0 }'
