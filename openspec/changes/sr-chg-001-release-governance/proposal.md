# Proposal

## Why

Release governance is the largest group of v0.1 Must requirements not started yet (package A of docs/requirements/implementation-plan.ru.md): export and import of a release, an admin rollback of `latest`, separation of duties, and a review report for the pull request.

## What Changes

- Export and import of a release with digest check (SR-FR-SRC-006).
- Admin rollback of `latest` through an explicit `pin` in the policy, with a reason and a log entry (SR-FR-REL-006).
- The author of a release cannot approve it (SR-FR-LC-002).
- A pull request report: what changes, who must approve, scanner results (SR-FR-LC-004).
- Partial items of package A: tag format `<namespace>/<skill>/v<semver>`, `yanked` status, revocation reason with author and date, decision log rebuilt from git, card shows author and how to withdraw.

Out of scope: export of the audit log and retention periods (v1.0).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-signing`: import, export, rollback and yanked status
- `catalog`: author and withdrawal steps on the card

## Impact

- src/registry.ts, src/policy.ts, src/cli.ts, src/catalog.ts, tests/

## Traceability

- Status: approved
- Requirements: SR-FR-SRC-006, SR-FR-REL-006, SR-FR-LC-002, SR-FR-LC-004, SR-FR-REL-001, SR-FR-REL-009, SR-FR-LC-001, SR-FR-LC-006, SR-FR-AUD-001, SR-BR-002, SR-FR-CAT-002
- Design: none
- Milestone: v0.1.0
- Issues: none
- Blocked by: none
