# Proposal

## Why

Release governance is the largest group of v0.1 Must requirements not started yet (package A of docs/requirements/implementation-plan.ru.md): export and import of a release, an admin rollback of `latest`, separation of duties, and a review report for the pull request.

## What Changes

- Export and import of a release with digest check (SR-FR-SRC-006): `mess-skills export <id>@<version> --out <file>` and `mess-skills import <file>`.
- Admin rollback of `latest` through an explicit `pin` in the policy, with a reason and a log entry (SR-FR-REL-006).
- The author of a release cannot be its only approver (SR-FR-LC-002). The author comes from `MESS_SKILLS_AUTHOR` (set by CI from the pull request author) or the actor, and is recorded in the release spec.

Out of scope: the pull request report (SR-FR-LC-004) and the partial items of package A (tag format, `yanked`, revocation reason fields, decision log from git, card fields); they are in sr-chg-007-release-governance-reports. Export of the audit log and retention periods stay in v1.0.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-signing`: import, export, rollback and separation of duties

## Impact

- src/registry.ts, src/policy.ts, src/schemas.ts, schemas/, src/cli.ts, tests/governance.test.ts, docs/usage.md

## Traceability

- Status: approved
- Requirements: SR-FR-SRC-006, SR-FR-REL-006, SR-FR-LC-002
- Design: none
- Milestone: v0.1.0
- Issues: #5
- Blocked by: none
