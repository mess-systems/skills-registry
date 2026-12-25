# team-pilot Specification

## Purpose

TBD - created by archiving change sr-chg-008-local-installer-and-p0. Update Purpose after archive.

## Requirements

### Requirement: Client documentation for local install and OpenCode

The system SHALL document how every supported client obtains verified skills, including the OpenCode bearer-token notes for agentgateway and the local verified install flow.

#### Scenario: AC-7 docs cover local install and OpenCode tokens

- **WHEN** a team member reads `docs/clients.md` and `docs/team-onboarding.md`
- **THEN** they find the OpenCode `oauth: false` and `SKILLS_TOKEN` environment notes for agentgateway, a "Local verified install" section covering Cursor, Codex, JetBrains AIR, OpenCode and Claude Code, and a 5-minute author-to-install onboarding workflow

### Requirement: Example deployments work out of the box

The system SHALL provide example configurations whose trust policy matches their CI signing mode and whose registry stays in sync with the serving volume.

#### Scenario: AC-8 examples are consistent and self-sufficient

- **WHEN** a team copies `examples/company-starter/` and runs its CI workflow that signs with `--keyless`
- **THEN** `mess-skills verify --trust trust.json` passes because `trust.json` lists the matching keyless identity; and `examples/agentgateway/` documents a sync mechanism (script or sidecar) that atomically updates the `registry/` volume so `mess-skills serve` reloads without a restart, verified by a post-sync `mess-skills probe`
