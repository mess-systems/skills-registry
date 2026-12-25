#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# Atomically sync a built registry/ and trust.json into the directory mounted
# into mess-skills serve, so its mtime watcher reloads index.json without a
# container restart. Then verify with mess-skills probe.
#
# Usage:
#   ./sync-registry.sh <source-registry-dir> <target-data-dir> [gateway-url]
#
# Example (from CI, after mess-skills build && sign && verify):
#   ./sync-registry.sh ./registry ./data https://localhost:3000
#
# The sync is atomic: files are written to a staging directory and moved into
# place with mv -T (same filesystem), so serve never sees a partial index.json.
set -euo pipefail

SRC="${1:?usage: sync-registry.sh <source-registry-dir> <target-data-dir> [gateway-url]}"
DST="${2:?usage: sync-registry.sh <source-registry-dir> <target-data-dir> [gateway-url]}"
GATEWAY_URL="${3:-}"

[ -f "$SRC/index.json" ] || { echo "sync-registry: $SRC/index.json not found; run mess-skills build first" >&2; exit 1; }

STAGING="$(mktemp -d "${DST}/.staging.XXXXXX")"
trap 'rm -rf "$STAGING"' EXIT

# Copy registry and trust.json into the staging area.
cp -r "$SRC/." "$STAGING/registry/"
[ -f "$SRC/../trust.json" ] && cp "$SRC/../trust.json" "$STAGING/trust.json"
[ -f "./trust.json" ] && cp "./trust.json" "$STAGING/trust.json"

# Atomic move: replace the live directory.
mkdir -p "$DST"
rm -rf "${DST}/registry.old"
[ -d "${DST}/registry" ] && mv "${DST}/registry" "${DST}/registry.old"
mv -T "$STAGING/registry" "${DST}/registry"
[ -f "$STAGING/trust.json" ] && mv -T "$STAGING/trust.json" "${DST}/trust.json"
rm -rf "${DST}/registry.old"

echo "sync-registry: $SRC -> $DST (atomic)"

# Post-sync verification: the serve mtime watcher should have reloaded index.json.
if [ -n "$GATEWAY_URL" ] && [ -n "${SKILLS_TOKEN:-}" ]; then
  echo "sync-registry: probing $GATEWAY_URL"
  mess-skills probe --url "$GATEWAY_URL" --token "$SKILLS_TOKEN" \
    && echo "sync-registry: probe OK" \
    || { echo "sync-registry: probe FAILED" >&2; exit 1; }
fi
