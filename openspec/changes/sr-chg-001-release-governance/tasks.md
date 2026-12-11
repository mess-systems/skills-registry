# Tasks

One commit per item. Work in batches of 3 or 4 items, with tests after each batch.

- [ ] 1. Export and import with digest check
- [ ] 2. Rollback through `pin` with reason and log entry
- [ ] 3. Separation of duties check
- [ ] 4. Pull request report command
- [ ] 5. Partial items: tag format, yanked, revocation reason, log from git, card fields
- [ ] 6. Tests: every scenario `AC-n` has a test titled `[sr-chg-001-release-governance/AC-n] ...`
- [ ] 7. Close-out: set `Status: done`, `npx @fission-ai/openspec@2.3.0 archive sr-chg-001-release-governance --yes`, `bun run plan:next`, in the same pull request
