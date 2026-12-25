#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# Install the mess-skills release binary (default v0.2.0, override with MESS_SKILLS_VERSION) and verify SHA256SUMS.txt.
# Usage: scripts/install-mess-skills.sh [install-dir]
set -euo pipefail

VERSION="${MESS_SKILLS_VERSION:-v0.2.0}"
BASE="https://github.com/mess-systems/skills-registry/releases/download/${VERSION}"
DEST="${1:-${HOME}/.local/bin}"
arch="$(uname -m)"
case "$arch" in
  x86_64|amd64) asset="mess-skills-linux-x64" ;;
  aarch64|arm64) asset="mess-skills-linux-arm64" ;;
  *) echo "unsupported architecture: $arch" >&2; exit 1 ;;
esac

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
curl -fsSL -o "$tmp/$asset" "$BASE/$asset"
curl -fsSL -o "$tmp/SHA256SUMS.txt" "$BASE/SHA256SUMS.txt"
(cd "$tmp" && grep "  ${asset}$" SHA256SUMS.txt | sha256sum -c -)
mkdir -p "$DEST"
install -m 0755 "$tmp/$asset" "$DEST/mess-skills"
echo "installed $DEST/mess-skills ($VERSION, $asset)"
