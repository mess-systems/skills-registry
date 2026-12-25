# Proposal

## Why

Issue #14 (maintainer-approved consolidated package): make skills-registry immediately usable by a development team across all editors and coding agents. Two gaps block the P0 team pilot:

1. There is no local installation flow. Teams can generate marketplaces and run an MCP server, but a developer cannot `mess-skills add` a verified skill into `.agents/skills/` or `.claude/skills/` with the same trust guarantees (signature verification, revocation checks, zero telemetry) that CI enforcement provides.
2. P0 pilot-readiness gaps found during the v0.1.0 audit: OpenCode client notes are missing, CI never syncs `registry/` to the volume mounted into `mess-skills serve`, `examples/company-starter/trust.json` omits `keyless` identities while its workflow signs with `--keyless`, there is no short team onboarding guide, and several docs are stale.

## What Changes

- New `mess-skills add / install / list / remove` commands with a canonical verified store (`.mess-skills/store/`), symlink or copy into agent directories, and a deterministic `skills-lock.json` (Part A).
- New JSON Schema `schemas/skills-lock.schema.json` wired into `mess-skills schemas`.
- `docs/clients.md`: OpenCode `oauth: false` + `SKILLS_TOKEN` env notes for agentgateway, and a "Local verified install" section for all clients (Part B1).
- `examples/agentgateway/`: documented registry sync mechanism (sync script + probe step) so CI-committed `registry/` reaches the `serve` volume (Part B2).
- `examples/company-starter/trust.json`: add `keyless` identities so `--keyless` signing verifies out of the box; document the own-key alternative (Part B3).
- `docs/team-onboarding.md`: concise 5-minute author-to-install workflow (Part B4).
- Version alignment and stale docs cleanup in `README.md`, `docs/usage.md`, `CHANGELOG.md`; regenerate `docs/plan/NEXT.md` (Part B5).

Out of scope: per-PR preview deployments (Cloudflare), CI check that every PR has a type label, device sync agent, OCI artefacts.

## Capabilities

### New Capabilities

- `local-installer`: verified local skill installation with trust enforcement and lockfile.
- `team-pilot`: documentation and example fixes for P0 team pilot readiness.

### Modified Capabilities

None.

## Impact

- `src/install.ts` (new), `src/cli.ts`, `src/schemas.ts`, `schemas/skills-lock.schema.json` (new)
- `tests/install.test.ts` (new)
- `docs/clients.md`, `docs/team-onboarding.md` (new), `docs/usage.md`, `docs/plan/NEXT.md`
- `examples/agentgateway/` (sync script, README, compose), `examples/company-starter/` (trust.json, README)
- `README.md`, `CHANGELOG.md`
- `openspec/changes/sr-chg-008-local-installer-and-p0/`

## Traceability

- Status: approved (maintainer note in issue #14: "Direct implementation of this consolidated package in one pull request is approved")
- Requirements: none (no new product requirements; tooling and documentation)
- Design: none
- Milestone: v0.2.0
- Issues: #14
- Blocked by: none
