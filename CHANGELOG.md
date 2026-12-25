# Changelog

All notable changes to skills-registry. The version is the Git tag (`vX.Y.Z`). Release notes come from `bun run release:notes`.

## Unreleased

- sr-chg-008 (issue #14): verified local installer `mess-skills add` / `install` / `list` / `remove` with a canonical store (`.mess-skills/store/`), symlink or copy into `.agents/skills/` and `.claude/skills/`, and a deterministic `skills-lock.json`. Every install verifies the release signature against the trust policy, checks SHA-256 digests, and refuses revoked, yanked or unsigned releases. New JSON Schema `schemas/skills-lock.schema.json`.
- sr-chg-008 P0 pilot readiness: `docs/clients.md` gains OpenCode `oauth: false` / `SKILLS_TOKEN` notes and a "Local verified install" section; new `docs/team-onboarding.md` (5-minute author-to-install workflow); `examples/company-starter/trust.json` now trusts the keyless identity its CI workflow signs with; `examples/agentgateway/` gains `scripts/sync-registry.sh` and an optional polling sidecar so CI-committed `registry/` reaches the `serve` volume; stale "no server" wording and the "v0.2 pilot" diagram label corrected.

## v0.1.0

- `mess-skills` CLI: `validate`, `build`, `sign` (own key ECDSA P-256 / Ed25519, or keyless Sigstore), `verify`, `gen` (marketplaces for Claude Code and VS Code / GitHub Copilot), `catalog` (static catalogue), `revoke`, `yank`, `report`, `tag-check`, `log-rebuild`, `export`, `import`, `serve` (read-only MCP Skills server, SEP-2640), `dev-issuer`, `schemas`, `probe`.
- sr-chg-001 (release governance): release export/import with digest check, admin rollback of `latest` through an explicit policy `pin`, separation of duties (the author cannot be the only approver), pull request report, tag format `<namespace>/<skill>/v<semver>`, `yanked` status, decision log rebuilt from git history.
- sr-chg-007: governance completion and agentgateway v1.8+ MCP Skills support, verified live against agentgateway v1.8.1 (`examples/agentgateway/`).
- Report-only skill scanners in CI: NVIDIA SkillSpector 2.14.0 and Cisco skill-scanner 2.3.3, no LLM options, JSON + SARIF reports uploaded as artifacts.
- Standalone binaries with `SHA256SUMS.txt` and the image `ghcr.io/mess-systems/skills-registry:v0.1.0`.
- Development follows app-factory v0.4.1: OpenSpec changes, `docs/plan/NEXT.md` from `bun run plan:next`, `bun run check:all` in CI (ADR-002). ESLint with the factory rules; TypeScript 6.0; Bun 1.4.1+.
- Baseline OpenSpec specs for skill validation, release signing, marketplace generation, catalogue and MCP delivery.
- Proposed changes still open: sr-chg-002, sr-chg-003, sr-chg-004, sr-chg-005, sr-chg-006 (English translation of requirements and ADR-001).
