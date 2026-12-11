# Tasks

One commit per item. Work in batches of 3 or 4 items, with checks after each batch. Documentation-only change: add `--skip-specs` to the archive command.

- [ ] 1. Requirements revision 2 (`skills-registry-requirements.ru.md`) in English
- [ ] 2. Coverage, implementation plan and reconciliation in English
- [ ] 3. Fact check, prototype report, requirements README and the SKR-* drafts in English
- [ ] 4. ADR-001 in English
- [ ] 5. Fix links, remove the two language exceptions from `pipeline/forbidden.json`, run `bun run check:all`
- [ ] 6. Close-out: set `Status: done`, `npx @fission-ai/openspec@2.3.0 archive sr-chg-006-english-requirements-and-adr --yes --skip-specs`, `bun run plan:next`, in the same pull request
