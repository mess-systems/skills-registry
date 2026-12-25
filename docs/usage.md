# Using mess-skills

**skills-registry from mess.systems** is an open, vendor-neutral layer for governing how [Agent Skills](https://agentskills.io/specification) reach your people. Skills stay in your Git repositories and go through review like code. skills-registry checks, versions and signs each release once, then delivers it through generated marketplaces, a read-only MCP Skills server, and a verified local installer (`mess-skills add`) for agents that read skills from local directories.

> **Status: v0.1.0.** The first release is [v0.1.0](https://github.com/mess-systems/skills-registry/releases/tag/v0.1.0): standalone binaries, `SHA256SUMS.txt`, and the image `ghcr.io/mess-systems/skills-registry:v0.1.0`. The stable Kotlin build remains the long-term target, with the same file formats.

Choose your entry point: [For leaders](#for-leaders) or [For engineers](#for-engineers). To see it run: [Quick start](#quick-start).

## For leaders

**What a skill is.** A skill is a written instruction for an AI assistant, often with a small script: "how we review requirements", "how we summarise token spend". Your teams already write them and pass them around in chats. That is useful, and it is also risky, because a skill runs on the employee's computer like a program.

**What this prototype shows.** Clear answers to three questions, for every skill:

- **Who approved this skill?** Every release is reviewed by the owning team and signed. The catalogue shows the owner, the approver and the date it was last checked.
- **Who can use it?** Each skill is visible only to the groups you choose. A finance skill does not appear in the engineering marketplace, the engineering catalogue, or the MCP server answers for engineers.
- **How fast can we withdraw it?** One change to the policy file. The skill disappears from every marketplace on the next CI run and from the MCP server at once. The catalogue keeps the record of who withdrew it and why.

People get approved skills inside the assistant they already use. You get a plain-language catalogue ("For leaders") with counters, risk in plain words ("runs scripts on the employee's computer", "connects to the network") and a decision log.

**What it costs.** The software is free (Apache-2.0). The core runs in the Git hosting and CI you already have; the optional MCP server is one small stateless process, and the local installer runs on each developer's machine. The main cost is one engineer's time to set it up and reviewers in each department.

**What it is not.** Not another skills store, not a public hub, not a replacement for vendor marketplaces: it fills them from one reviewed source.

## For engineers

- **Git is the source of truth.** Skills live in `skills/<namespace>/<skill>/SKILL.md`. A policy file (`skills-policy.yaml`) holds groups, namespace owners, per-skill audiences and lifecycle status. Releases are written to `registry/` and committed by CI.
- **One check, one signature.** `mess-skills validate` checks the Agent Skills spec (name rules, sizes, frontmatter), cross-checks the policy, scans for secrets and classifies risk (`instruction-only`, `shell-execution`, `network-access`, `credential-access`). `build` writes a deterministic `tar.gz` per skill, SHA-256 per file and per archive, and a `SkillRelease` manifest; it refuses to republish a version with a different digest. `sign` signs the release spec with your own key (ECDSA P-256, cosign-compatible, or Ed25519) or keyless with Sigstore.
- **Marketplaces, generated.** `mess-skills gen` writes one marketplace per visibility group with `.claude-plugin/marketplace.json` (Claude Code) and `.github/plugin/marketplace.json` plus an Agent Plugins 1.0 `plugin.json` (VS Code and GitHub Copilot). The namespace lives in the plugin name (`finance-token-spend-report`), never in the skill `name`, because VS Code silently skips namespaced skill names. Files come from the verified archive, not the working tree.
- **A static catalogue.** `mess-skills catalog` builds a self-contained HTML page per audience plus an "all" page, each with "For leaders" and "For engineers" tabs and filters by audience, risk and status.
- **Skills over MCP.** `mess-skills serve` is a read-only MCP server for the [Skills Extension](https://modelcontextprotocol.io/extensions/skills/overview) (SEP-2640): `skills/list`, `skills/get`, `resources/read` with `skill://` URIs, release `_meta`, and SHA-256 digests. It declares empty `tools` and `prompts` capabilities (`listChanged: false`) so `tools/list` and `prompts/list` return empty lists instead of `-32601`, enabling multiplexing alongside tool MCP servers behind [agentgateway](https://agentgateway.dev/) `v1.8.1+` even with default `failureMode: failClosed`. It verifies JWTs against a JWKS, checks group access on **every** request, verifies Sigstore / ECDSA P-256 / Ed25519 signatures (not Minisign), reloads revocations and `yanked` versions without restart, and logs every decision to `audit.jsonl`. See [`examples/agentgateway/`](../examples/agentgateway/) for a ready-to-run standalone config, Dockerfile, and Compose setup.
- **No external telemetry, no default credentials.** The server will not start without a JWKS; the dev issuer is for local demos only.

## Quick start

Requirements: [Bun](https://bun.sh) 1.4.1 or later (tested with 1.4.4). No network is needed for the demo.

```sh
git clone https://github.com/mess-systems/skills-registry.git
cd skills-registry
bun install
./demo.sh        # end-to-end: validate, build, sign, verify, gen, catalog, MCP server, revoke, audit
bun test         # 132 pass, 2 skip without cosign or a Sigstore OIDC token
```

What `demo.sh` shows, in `./.demo/`:

1. The four example skills validate; risk classes are low, medium and high.
2. `build` releases them; changing a released file without a version bump is **refused**.
3. Releases are signed with a fresh ECDSA P-256 key and verified against `trust.json`.
4. `gen` writes three marketplaces (`everyone`, `engineering`, `finance`); the revoked skill is skipped.
5. `catalog` writes the static catalogue (open `.demo/repo/generated/catalog/index.html`).
6. The MCP server starts; **alice** (engineering) and **frank** (finance) see different skills. Alice's direct `skills/get` and `resources/read` of the finance skill and of the revoked skill are denied.
7. A live `revoke` removes a skill from alice's view without restarting the server.
8. The audit log lists every request with principal, groups, method, URI, digest and decision.

Use the commands on your own repository:

```sh
mess-skills validate                              # in a skills repository
mess-skills build --repository <url> --commit <sha>
mess-skills keygen --out keys                     # once; keep the private key in your CI secret store
mess-skills sign --key keys/signing-key.pem       # or: mess-skills sign --keyless (CI with an OIDC token)
mess-skills verify --trust trust.json
mess-skills gen --trust trust.json --git-base https://git.example.com/skills
mess-skills catalog --trust trust.json
mess-skills revoke platform/changelog-summary --reason "..."       # whole skill, through the policy
mess-skills revoke platform/review-requirements --version 1.3.0 --reason "..."   # one version
mess-skills export platform/review-requirements@1.2.0 --out release.tar.gz         # move a release to another registry
mess-skills import release.tar.gz                  # checks both digests, then rewrites index.json
mess-skills yank platform/review-requirements@1.2.0 --reason "..."  # yank one version (kept for audit)
mess-skills report --repo . --registry registry    # pull request report: changes, required approvers, findings
mess-skills tag-check platform/review-requirements/v1.2.0  # validate <namespace>/<skill>/v<semver>
mess-skills log-rebuild --repo . --registry registry --write  # rebuild governance.jsonl from git history
mess-skills serve --trust trust.json --issuer https://idp.example.com/realms/main \
  --jwks-url https://idp.example.com/realms/main/protocol/openid-connect/certs --audience skills-registry \
  --groups-claim groups --audit audit.jsonl
```

Release governance:

- To roll `latest` back, set `pin: "<version>"` and a `reason` on the skill in `skills-policy.yaml`; the next build points `latest` to that version and logs a `pin` event. Remove the pin to return to the newest version.
- The release author (`MESS_SKILLS_AUTHOR`, set by CI from the pull request author, or the local user) cannot be the only name in `approvedBy`; the build refuses such a release.
- Every active or deprecated release requires at least one entry in `approvedBy` (`SR-FR-LC-001`).
- Owner transfer requires an explicit `ownerTransfer` block (`from`, `to`, `reason`, and at least two distinct `approvedBy` entries) in `skills-policy.yaml` (`SR-FR-REL-009`).
- Skill release tags follow `<namespace>/<skill>/v<semver>` and are checked with `mess-skills tag-check` and during `build` when `GITHUB_REF` is a skill tag (`SR-FR-REL-001`).

Install the released binary with `scripts/install-mess-skills.sh`, or run it from the repository root as `bun bin/mess-skills.ts <command>`. Example CI workflows are in [`examples/skills-repo/.github/workflows`](../examples/skills-repo/.github/workflows/skills-release.yml) (keyless) and [`examples/skills-repo/.forgejo/workflows`](../examples/skills-repo/.forgejo/workflows/skills-release.yml) (own key).

### Report-only skill scanners in CI

Two external skill scanners run in CI in report-only mode (first step of SR-FR-SCAN-001; blocking on findings is a later step):

- **NVIDIA SkillSpector 2.14.0** (PyPI package `skillspector`), always with `--no-llm`, so no skill content is sent to any LLM provider. Its dependency check still sends package names and versions (not file contents) to OSV.dev.
- **Cisco skill-scanner 2.3.3** (PyPI package `cisco-ai-skill-scanner`), without the LLM, VirusTotal, AI Defense or OSV options. The requirements document names 2.3.2 as an example; we pin 2.3.3, the latest release as of 2026-12-15.

`.github/workflows/skill-scanners.yml` runs both on every pull request against the example skills in `examples/skills-repo/skills/`, and the example consumer workflows run the same scanners in their `check` job via [`scripts/scan-skills.sh`](../scripts/scan-skills.sh). On pull requests the GitHub example scans the skills changed in the PR (from the diff against the base); when the diff touches no skill, and on tag pushes, it scans all skills. The Forgejo example scans all skills on every run, because the PR-diff scope needs the `github.event` payload, and installs Python 3.13 via uv from GitHub releases because its container image has no Python 3.12+.

Each run writes JSON and SARIF per skill and scanner, plus the scanner exit code, into an output directory outside the repository tree (under the runner temp dir). The workflows upload that directory as one artifact named `skill-scanner-reports`, and a Markdown summary table (skill, scanner, version, score or max severity, recommendation or `is_safe`, counts by severity, completeness, exit code) is appended to the job summary through `$GITHUB_STEP_SUMMARY`, which Forgejo runners also support. Findings never fail the job in this step; a scanner that could not run or produced no valid report fails it and is shown as an `::error::` annotation. No secrets are used, and there is no pull request comment (that would need `pull-requests: write`). Third-party actions are pinned by major tag, as in the other workflows of this repository.

To check generated marketplaces with the real vendor CLIs (needs network, uses a temporary `HOME`, no sign-in): `scripts/client-check.sh .demo/repo/generated/marketplaces/example-skills-finance finance-token-spend-report`.

## Architecture

```mermaid
flowchart LR
  A["Author"] -- "pull request or issue form" --> SR
  subgraph Git["Forgejo or GitHub"]
    SR["skills repository<br/>skills/namespace/skill"]
    POL["skills-policy.yaml<br/>groups, owners, status"]
    REG["registry/<br/>releases, index.json, governance log"]
  end
  SR -- "signed tag" --> CI
  POL --> CI
  CI["mess-skills in CI<br/>validate, build, sign, verify"] --> REG
  REG -- "gen" --> MP["marketplace repos<br/>one per group"]
  REG -- "catalog" --> CAT["static catalogue<br/>For leaders / For engineers"]
  MP --> CC["Claude Code"]
  MP --> VS["VS Code / GitHub Copilot"]
  REG -- "serve" --> MCP["mess-skills serve<br/>MCP Skills Extension"]
  IDP["OIDC provider<br/>JWKS, groups claim"] -. "tokens" .-> MCP
  MCP -. "behind agentgateway" .-> CC
  MCP -. "behind agentgateway" .-> VS
  MCP --> AUD[("audit.jsonl")]
```

| Piece | Code | What it does |
|---|---|---|
| Skill loading and validation | `src/skill.ts`, `src/validate.ts` | Agent Skills frontmatter and name rules, sizes (512 files, 16 MiB, as in the MCP SDK), no symlinks, policy cross-check |
| Scanners | `src/scan.ts` | secrets (private keys, cloud and SaaS tokens, JWTs, hard-coded assignments), prompt-override phrases, risk classes and level |
| Releases | `src/registry.ts`, `src/tar.ts` | deterministic ustar + gzip, `SkillRelease` (`spec` immutable and signed, `status.lifecycle` mutable), immutability and owner pinning, `index.json`, `governance.jsonl` |
| Signing | `src/sign.ts` | own key (ECDSA P-256 with `spec.json.sig` for `cosign verify-blob`, or Ed25519); keyless via sigstore-js; trust policy |
| Marketplaces | `src/gen.ts` | Claude Code and Agent Plugins manifests, provenance file, admin snippets (`extraKnownMarketplaces`, `strictKnownMarketplaces`, `chat.plugins.marketplaces`) |
| Catalogue | `src/catalog.ts` | self-contained HTML, two views, filters, decision log, per-audience pages |
| MCP server | `src/server/*` | `SkillsExtension` from the MCP TypeScript SDK with a custom `SkillSource`; JWT via `jose`; Streamable HTTP via `createMcpHandler` (a fresh server per request); audit log; reloads when `index.json` changes |

### File formats

- **Release** `registry/releases/<namespace>/<skill>/<version>/`: `skill.tar.gz`, `release.json` (`kind: SkillRelease`), `spec.json` (the exact signed bytes: canonical JSON of `spec`), and `release.sig.json` (+ `spec.json.sig` for ECDSA) or `release.sigstore.json` (Sigstore bundle).
- **Index** `registry/index.json` (`kind: SkillIndex`): per skill the owner, reviewers, audiences, status, `latest` (stable) and `latestBeta`, and every version with its digest and lifecycle.
- **Trust policy** `trust.json`: `{"keys": ["<pem path>"], "keyless": [{"issuer": "...", "identity": "..."}]}`. `gen`, `catalog` and `serve` only use releases whose signature verifies.
- **JSON Schemas** for all of these are in [`schemas/`](../schemas/) (`mess-skills schemas` regenerates them; a test keeps them in sync).
- **Lifecycle:** `active`, `deprecated` (still delivered, marked), `archived` (kept in history, not delivered), `revoked` (not delivered, denied by the MCP server; a revoked version stays revoked).

## Requirements covered

| ID | Requirement | In the prototype |
|---|---|---|
| SKR-FR-001 | Immutable semver versions, `stable` and `beta`, `latest` | yes: prereleases go to `beta`; `latest` is the highest live stable version |
| SKR-FR-002 | Same version, different content is refused | yes (`build` exits 1, nothing is overwritten) |
| SKR-FR-003 | `active`, `deprecated`, `archived`, `revoked` | yes |
| SKR-FR-004 | Team namespaces with owners | yes (`namespaces` in the policy; `CODEOWNERS` example) |
| SKR-FR-005 | Two review levels | by convention: `CODEOWNERS` per namespace, platform owns the policy |
| SKR-FR-006 | Skill suites | not yet (P3) |
| SKR-FR-007 | Search and filters in the catalogue | yes |
| SKR-INT-001 | Release source reference | yes: `spec.source` (Git repository, commit, ref, path); OCI later |
| SKR-INT-002 | ToolHive Registry export | not yet (P3) |
| SKR-OPS-001 | Governance log | yes: `registry/governance.jsonl`, shown in the catalogue |
| SKR-SEC-001 | Group visibility on every request | yes: marketplaces and catalogue per group; MCP checks `skills/get` and `resources/read` too |
| SKR-SEC-002 | Owner pinned | yes: a different owner for a later version is refused |
| SKR-SEC-003 | No default credentials | yes: no built-in users or keys; the server needs a JWKS |

## Tested with

Bun 1.4.4, MCP TypeScript SDK 2.4.0 (`@modelcontextprotocol/server` and `client`, `ext/skills`), sigstore-js 5.0.1 with `@sigstore/core` 4.0.2, jose 6. Generated marketplaces were checked with Claude Code 2.1.332 (`claude plugin validate`, `marketplace add`, `install`) and GitHub Copilot CLI 1.0.116 (`plugin marketplace add`, `install`: "Installed 1 skill"). ECDSA signatures verify with `cosign verify-blob` v3.1.6.

## Limitations

- **Prototype.** Not published to npm; not hardened; formats will change.
- **Keyless signing is implemented but not exercised here:** it needs a CI OIDC token (GitHub Actions with `id-token: write`, or `SIGSTORE_ID_TOKEN`). Its test is skipped without one. Verification with sigstore-js under Bun was checked against a public Sigstore bundle. Whether Forgejo Actions tokens are accepted by the public Fulcio is still open; Forgejo uses own-key mode for now. Bun before 1.4.1 or `@sigstore/core` before 4.0.2 fail Sigstore verification silently, so both are pinned.
- **VS Code itself was not run** (no desktop here); its Copilot CLI sibling installs the generated marketplace, and VS Code reads the same Agent Plugins and Claude formats according to its documentation.
- **MCP clients and agentgateway:** `mess-skills serve` is verified live behind `agentgateway v1.8.1` (solo and multiplexed with default `failureMode: failClosed`, strict JWT validation with `backendAuth.passthrough`, CEL `mcpAuthorization` rules using `mcp.resource.target` and `mcp.resource.name`, preserved `_meta`, `audit.jsonl`, and live revocation without restart). Note: `agentgateway` does not verify cryptographic skill signatures; `skills-registry` handles Sigstore keyless / ECDSA P-256 / Ed25519 signature verification itself. Claude Code and VS Code native Skills-over-MCP client support remains in beta.
- **Scanners are a baseline.** They do not replace gitleaks, a dedicated skill scanner or human review; the CI examples run gitleaks next to them, and the external scanners above run report-only, they do not block yet.
- **Vendor clients do not check signatures.** The trust boundary is the marketplace repository: protect it so only the CI bot writes.
- **Groups:** a skill shared by two groups appears in both group marketplaces; people in both groups see it twice.
- **Not in the prototype:** device sync, portal, OCI artefacts, skill suites, ToolHive export, Windows-specific testing.

## Licence

- Code: [Apache License 2.0](../LICENSE).
- Documentation (Markdown files in this directory): [CC BY 4.0](../LICENSE-docs).

See [NOTICE](../NOTICE). Every commit carries a DCO sign-off (`git commit -s`).

**Not affiliated.** skills-registry by mess.systems is not affiliated with nikships/skills-registry or skillsregistry.net.


Client setup for Claude Code, VS Code / GitHub Copilot and OpenCode is in [`clients.md`](clients.md).
