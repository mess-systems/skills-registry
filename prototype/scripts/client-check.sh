#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# Optional: checks generated marketplaces with the real vendor CLIs (Claude Code and
# GitHub Copilot CLI). Needs network to install them into a temporary directory; uses
# an isolated HOME, so your own settings are not touched. No sign-in is needed.
# Usage: scripts/client-check.sh <generated/marketplaces/<name>> <plugin-name>
set -euo pipefail
MP="$(cd "$1" && pwd)"; PLUGIN="$2"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
(cd "$T" && bun add --silent @anthropic-ai/claude-code @github/copilot >/dev/null)
export HOME="$T/home"; mkdir -p "$HOME"
NAME="$(bun -e 'console.log(JSON.parse(require("fs").readFileSync(process.argv[1] + "/.claude-plugin/marketplace.json","utf8")).name)' "$MP")"
echo "== Claude Code $("$T/node_modules/.bin/claude" --version)"
"$T/node_modules/.bin/claude" plugin validate "$MP" | tail -1
"$T/node_modules/.bin/claude" plugin marketplace add "$MP" | tail -1
"$T/node_modules/.bin/claude" plugin install "$PLUGIN@$NAME" | tail -1
find "$HOME/.claude/plugins" -name SKILL.md | sed 's|.*/plugins/|  installed: |'
echo "== $("$T/node_modules/.bin/copilot" --version | head -1)"
"$T/node_modules/.bin/copilot" plugin marketplace add "$MP" | tail -1
"$T/node_modules/.bin/copilot" plugin install "$PLUGIN@$NAME" | head -1
