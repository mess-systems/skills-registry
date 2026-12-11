# Proposal

## Why

Package E of the implementation plan: v0.2 Must items that need neither the agentgateway release (C-4) nor kotlin-sdk (C-10).

## What Changes

- Platform curator approval for the shared level and the `everyone` audience (SR-FR-LC-003).
- Disable a skill for a scope without a new release (SR-FR-POL-006).
- Automated tests of who sees what (SR-FR-POL-011).
- Trace id in the delivery log, subject id instead of email, readiness with index version and digest (SR-FR-AUD-002, SR-NFR-COMP-001, SR-NFR-OBS-002).

Out of scope: agentgateway in front of the server (gate C-4), Keycloak stand (separate step).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `mcp-delivery`: scope disable, trace id, readiness

## Impact

- src/policy.ts, src/server/, tests/

## Traceability

- Status: proposed
- Requirements: SR-FR-LC-003, SR-FR-POL-006, SR-FR-POL-011, SR-FR-AUD-002, SR-NFR-COMP-001, SR-NFR-OBS-002
- Design: none
- Milestone: v0.2.0
- Issues: none
- Blocked by: none
