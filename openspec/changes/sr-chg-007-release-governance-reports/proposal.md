# Proposal

## Why

The rest of package A of docs/requirements/implementation-plan.ru.md after sr-chg-001: reviewers need a report of what a pull request changes, and several release governance requirements are only partly done (see docs/requirements/coverage.ru.md).

## What Changes

- A pull request report: what changes, who must approve, scanner results (SR-FR-LC-004).
- Tag format `<namespace>/<skill>/v<semver>` and the link between a tag and its release (SR-FR-REL-001).
- Owner transfer as a separate pull request with two approvals (SR-FR-REL-009).
- `yanked` status for a version; no release without a recorded approval (SR-FR-LC-001).
- The revocation reason records who decided and when (SR-FR-LC-006).
- The decision log is rebuilt from git history (SR-FR-AUD-001).
- The catalogue card shows the author and how to withdraw the skill (SR-BR-002, SR-FR-CAT-002).

Out of scope: export of the audit log and retention periods (v1.0).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-signing`: pull request report, yanked status, recorded approval
- `catalog`: author and withdrawal steps on the card

## Impact

- src/registry.ts, src/policy.ts, src/cli.ts, src/catalog.ts, tests/

## Traceability

- Status: proposed
- Requirements: SR-FR-LC-004, SR-FR-REL-001, SR-FR-REL-009, SR-FR-LC-001, SR-FR-LC-006, SR-FR-AUD-001, SR-BR-002, SR-FR-CAT-002
- Design: none
- Milestone: v0.1.0
- Issues: #5
- Blocked by: sr-chg-001-release-governance
