# Tasks

One commit per item. Work in batches of 3 or 4 items, with tests after each batch.

- [x] 1. Export and import with digest check (`mess-skills export`, `mess-skills import`)
- [x] 2. Rollback through `pin` with reason and log entry
- [x] 3. Separation of duties check (`MESS_SKILLS_AUTHOR`, `spec.author`)
- [x] 4. Tests: every scenario `AC-n` has a test titled `[sr-chg-001-release-governance/AC-n] ...` (`tests/governance.test.ts`)
- [x] 5. Close-out: set `Status: done`, `npx @fission-ai/openspec@2.3.0 archive sr-chg-001-release-governance --yes`, `bun run plan:next`, in the same pull request

The pull request report and the partial items of package A moved to sr-chg-007-release-governance-reports.
