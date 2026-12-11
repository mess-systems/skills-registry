# Proposal

## Why

Package C of the implementation plan: formats, scanners and signing are partly done, and the example CI workflows have not run in real GitHub Actions or Forgejo Actions.

## What Changes

- `skills-ref validate` in the example CI, declared and checked risk class, no executable binaries (SR-FR-FMT-001, SR-FR-FMT-004, SR-FR-FMT-007).
- Scanner rules for invisible characters, client-instruction edits, `curl | sh`, privilege escalation (SR-FR-SCAN-001..003).
- Rekor and TSA thresholds; `probe` does not take a secret as an argument (SR-FR-SIG-002, SR-NFR-SEC-002).
- Reusable example workflows pinned by digest; a keyless run on GitHub and an own-key run on Forgejo (SR-FR-CLI-002, SR-FR-SIG-009).

Out of scope: offline keyless verification with an own trust root (v0.3).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `skill-validation`: declared risk class and binary ban
- `release-signing`: transparency thresholds

## Impact

- src/validate.ts, src/scan.ts, src/sign.ts, src/probe.ts, examples/skills-repo/

## Traceability

- Status: proposed
- Requirements: SR-FR-FMT-001, SR-FR-FMT-002, SR-FR-FMT-003, SR-FR-FMT-004, SR-FR-FMT-007, SR-FR-SCAN-001, SR-FR-SCAN-002, SR-FR-SCAN-003, SR-FR-SIG-002, SR-NFR-SEC-002, SR-NFR-SEC-005, SR-FR-CLI-002, SR-FR-SIG-009
- Design: none
- Milestone: v0.1.0
- Issues: none
- Blocked by: none
