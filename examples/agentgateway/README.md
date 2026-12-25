# Running mess-skills behind agentgateway v1.8+

[agentgateway](https://agentgateway.dev/) added support for the MCP [Skills Extension](https://modelcontextprotocol.io/extensions/skills/overview) (SEP-2640) in `v1.8.0`. This folder contains a working configuration tested live against **`agentgateway v1.8.1`** (the verified baseline). **`v1.9.0-alpha.1`** also works and adds Skills `SEP-2640` support refinements; pin `v1.8.1` for production.

## What each component verifies

| Concern | agentgateway v1.8+ | mess-skills serve |
|---|---|---|
| OIDC / JWT authentication | Validates token at the gateway (`mcpAuthentication`) | Re-validates the forwarded token against JWKS (`backendAuth.passthrough`) |
| Group authorization | CEL `mcpAuthorization` rules (`jwt.groups`, `mcp.resource.target`, `mcp.resource.name`) | Policy audience check on `skills/list`, `skills/get`, and every `resources/read` |
| Cryptographic skill signature | Not verified by the gateway | Verified on load (Sigstore keyless, ECDSA P-256, or Ed25519); forged releases are refused |
| Revocation & `yanked` | `ttlMs: 0`, `cacheScope: private` (no shared response caching) | Picks up `index.json` changes without restart |
| Observability | OTLP traces (`frontendPolicies.tracing`, e.g. to Langfuse via OTel Collector) | Structured `audit.jsonl` with principal, groups, method, URI, digest, decision |

## Key CEL rule details

- `mcp.resource.name` is the **upstream** URI (for example `skill://platform/review-requirements/SKILL.md`), not the rewritten multi-target URI `skill://<target>/...`.
- The target name is checked separately via `mcp.resource.target`.
- `mess-skills serve` declares empty `tools` and `prompts` capabilities (`listChanged: false`), so `tools/list` and `prompts/list` return empty lists instead of `-32601`. Multiplexing with ordinary tool MCP servers works with the default `failureMode: failClosed`.

## Quick start

1. Build and sign a registry (see `../../docs/usage.md`).
2. Copy `registry/` and `trust.json` into `examples/agentgateway/data/`.
3. Update the placeholder URLs and client ID in `agentgateway.yaml`.
4. Set `OIDC_ISSUER`, `OIDC_AUDIENCE`, and `OIDC_JWKS_URL`, then run:

```bash
docker compose up
```

Verify access with `mess-skills probe`:

```bash
bun bin/mess-skills.ts probe --url http://localhost:3000/mcp --token "$TOKEN"
```

Client setup for Claude Code, VS Code / GitHub Copilot and OpenCode: [`docs/clients.md`](../../docs/clients.md). The gateway serves skills on `/skills/mcp` and on `/mcp`.

## Keeping the registry in sync

CI commits `registry/` to Git, but the `mess-skills` container mounts `./data/registry` from disk. Without a sync step, newly released skills never reach the server. Two mechanisms are provided:

### Option A: sync script from CI (recommended)

After `mess-skills build && sign && verify` in CI, run:

```bash
./scripts/sync-registry.sh ./registry ./data https://localhost:3000
```

The script copies `registry/` and `trust.json` into a staging directory, moves them into place atomically (`mv -T`, same filesystem), and then runs `mess-skills probe` against the gateway to confirm the server picked up the new `index.json`. The serve mtime watcher reloads without a container restart. Set `SKILLS_TOKEN` for the probe step.

### Option B: polling sidecar

Uncomment the `registry-sync` service in `compose.yaml`. It clones the registry repository every `SYNC_INTERVAL` seconds (default 60) and atomically swaps the shared `./data/registry` directory. Set `REGISTRY_REPO` to your skills repository URL.
