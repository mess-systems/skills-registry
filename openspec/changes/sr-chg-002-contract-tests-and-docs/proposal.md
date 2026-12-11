# Proposal

## Why

ADR-001 keeps the TypeScript/Bun implementation as the reference for a later Kotlin build. That needs a language-independent contract test suite, complete CLI help and the guides listed in package B of the implementation plan.

## What Changes

- Language-independent contract suite: reference inputs and outputs, CLI and MCP scenarios (SR-NFR-PORT-002, SR-NFR-IMPL-002).
- `policy` command and `--help` for every command (SR-FR-CLI-001).
- Onboarding of a new repository and group in one pull request (SR-FR-ADM-003).
- STRIDE threat model, author, reviewer and admin guides, format reference (SR-NFR-SEC-001, SR-NFR-PORT-004).
- English and Russian strings for catalogue and CLI messages (SR-FR-I18N-001).

Out of scope: any Kotlin code (gate C-10 in ADR-001).

## Capabilities

### New Capabilities

- `cli-contract`: language-independent contract suite and CLI help

### Modified Capabilities

None.

## Impact

- contract/ fixtures, src/cli.ts, docs/

## Traceability

- Status: proposed
- Requirements: SR-NFR-PORT-002, SR-NFR-IMPL-002, SR-FR-CLI-001, SR-FR-ADM-003, SR-NFR-SEC-001, SR-NFR-PORT-004, SR-FR-I18N-001
- Design: none
- Milestone: v0.1.0
- Issues: none
- Blocked by: none
