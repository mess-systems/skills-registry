# Proposal

## Why

SR-BR-001 asks for one reviewed source for several AI clients; today only Claude Code and VS Code with GitHub Copilot get marketplaces (package D of the implementation plan).

## What Changes

- Marketplace generators for Cursor and Codex with managed-settings steps; Gemini CLI when its documentation is ready (SR-BR-001).
- VS Code install steps on the card (SR-FR-CAT-005); catalogue filters by namespace, client, label and owner (SR-FR-CAT-003).
- A test that the registry sends no external telemetry (SR-FR-TEL-004).

Out of scope: macOS and Windows checks (SR-NFR-PORT-001), planned separately.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `marketplace-generation`: Cursor and Codex
- `catalog`: filters

## Impact

- src/gen.ts, src/catalog.ts, tests/

## Traceability

- Status: proposed
- Requirements: SR-BR-001, SR-FR-CAT-005, SR-FR-CAT-003, SR-FR-TEL-004
- Design: none
- Milestone: v0.1.0
- Issues: none
- Blocked by: none
