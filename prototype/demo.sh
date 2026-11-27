#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# End-to-end demo of skills-registry by mess.systems (prototype). Runs locally, offline,
# in ./.demo (deleted and recreated on every run). Nothing is pushed anywhere.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
W="$ROOT/.demo"
PORT="${PORT:-8787}"
M() { bun "$ROOT/bin/mess-skills.ts" "$@"; }
step() { printf '\n\033[1m== %s\033[0m\n' "$*"; }

rm -rf "$W" && mkdir -p "$W"
cp -r "$ROOT/examples/skills-repo" "$W/repo"
cd "$W/repo"
export MESS_SKILLS_ACTOR="ci-bot"

step "1. validate: Agent Skills spec, policy, secret scan, risk classes"
M validate

step "2. build: immutable releases, deterministic archives, SHA-256 digests, index.json"
M build --repository https://git.example.com/skills/example --commit 0123456789abcdef0123456789abcdef01234567 --ref refs/tags/skills-2026.11.27

step "3. sign: own-key mode (ECDSA P-256, cosign-compatible). Keyless Sigstore runs in CI: mess-skills sign --keyless"
M keygen --out keys
M sign --key keys/signing-key.pem

step "4. verify against the trust policy"
M verify --trust trust.json

step "5. try to change a released version without a version bump (must be refused)"
cp skills/platform/review-requirements/SKILL.md /tmp/.mess-skills-demo-skill.bak
echo "Sneaky extra line." >> skills/platform/review-requirements/SKILL.md
if M build >/dev/null 2>"$W/refused.txt"; then echo "UNEXPECTED: build accepted the change"; exit 1; else grep -m1 "REFUSED" "$W/refused.txt" || cat "$W/refused.txt"; fi
M build 2>&1 | grep REFUSED || true
cp /tmp/.mess-skills-demo-skill.bak skills/platform/review-requirements/SKILL.md && rm -f /tmp/.mess-skills-demo-skill.bak

step "6. gen: one marketplace per group for Claude Code and VS Code / GitHub Copilot"
M gen --trust trust.json --git-base https://git.example.com/skills
echo "files in the finance marketplace:"
(cd generated/marketplaces/example-skills-finance && find . -type f | sort | sed 's/^/  /')

step "7. catalog: static site, For leaders / For engineers, one per audience"
M catalog --trust trust.json

step "8. MCP skills server (SEP-2640) with a local dev token issuer"
M dev-issuer init --issuer-dir "$W/issuer"
bun "$ROOT/bin/mess-skills.ts" serve --trust trust.json --issuer https://idp.example.com/realms/dev --jwks-file "$W/issuer/jwks.json" --port "$PORT" --audit "$W/audit.jsonl" 2>"$W/server.log" &
SERVER=$!
stop_server() { pkill -P "$SERVER" 2>/dev/null || true; kill "$SERVER" 2>/dev/null || true; pkill -f "mess-skills.ts serve .*--port $PORT" 2>/dev/null || true; }
trap stop_server EXIT
for _ in $(seq 1 50); do curl -fsS "http://localhost:$PORT/healthz" >/dev/null 2>&1 && break; sleep 0.1; done
cat "$W/server.log"
ALICE=$(M dev-issuer token --issuer-dir "$W/issuer" --sub alice --groups app-skills-engineering)
FRANK=$(M dev-issuer token --issuer-dir "$W/issuer" --sub frank --groups app-skills-finance)
URL="http://localhost:$PORT/mcp"

step "9. alice (engineering) lists skills, then tries the finance skill directly"
M probe --url "$URL" --token "$ALICE" \
  --get skill://finance/token-spend-report/SKILL.md \
  --read skill://finance/token-spend-report/scripts/report.py \
  --read skill://platform/legacy-deploy-notes/SKILL.md

step "10. frank (finance) sees a different set and can read the finance script"
M probe --url "$URL" --token "$FRANK" --get skill://finance/token-spend-report/SKILL.md --read skill://finance/token-spend-report/scripts/report.py

step "11. no token: rejected"
M probe --url "$URL" || true

step "12. revoke platform/changelog-summary while the server runs"
M revoke platform/changelog-summary --reason "Demo: script needs a security fix" --replaced-by platform/review-requirements
M probe --url "$URL" --token "$ALICE" --read skill://platform/changelog-summary/scripts/summarize.sh

step "13. regenerate marketplaces and catalogue after the revocation"
M gen --trust trust.json --git-base https://git.example.com/skills
M catalog --trust trust.json >/dev/null && echo "catalogue: $W/repo/generated/catalog/index.html"

step "14. audit log summary ($W/audit.jsonl)"
bun -e '
const lines = require("fs").readFileSync(process.argv[1], "utf8").trim().split("\n").map(JSON.parse);
for (const l of lines) console.log(`${l.decision.padEnd(9)} ${l.principal.padEnd(9)} ${l.method.padEnd(14)} ${(l.uri ?? (l.count !== undefined ? `(${l.count} listed)` : "")).padEnd(58)} ${l.reason ?? (l.digest ? l.digest.slice(0, 19) + "…" : "")}`);
console.log(`${lines.length} records: ${lines.filter((l) => l.decision === "allow").length} allowed, ${lines.filter((l) => l.decision !== "allow").length} denied or not found`);
' "$W/audit.jsonl"

step "done"
echo "Workspace: $W (registry, generated marketplaces and catalogue, audit log)"
