# Tasks

One commit per item. Work in batches of 3 or 4 items, with tests after each batch.

- [ ] 1. OpenSpec change sr-chg-008-local-installer-and-p0 (proposal, tasks, specs with AC-1..AC-8)
- [ ] 2. src/install.ts: store, registry resolution, add/install/list/remove core logic
- [ ] 3. src/cli.ts: wire add/install/list/remove commands; src/schemas.ts: SkillsLockSchema
- [ ] 4. tests/install.test.ts: [sr-chg-008-local-installer-and-p0/AC-1]..[AC-6]
- [ ] 5. docs/clients.md: OpenCode oauth/SKILLS_TOKEN notes + Local verified install section (AC-7)
- [ ] 6. docs/team-onboarding.md: 5-minute author-to-install workflow (AC-7)
- [ ] 7. examples/company-starter/trust.json: add keyless identities; README own-key alternative (AC-8)
- [ ] 8. examples/agentgateway/: sync-registry.sh + compose sidecar + README baseline notes (AC-8)
- [ ] 9. Version alignment: README.md, docs/usage.md, CHANGELOG.md stale wording (AC-8)
- [ ] 10. Tests: every scenario AC-n has a test titled [sr-chg-008-local-installer-and-p0/AC-n]
- [ ] 11. Close-out: set Status: done, npx @fission-ai/openspec@2.3.0 archive sr-chg-008-local-installer-and-p0 --yes, bun run plan:next, in the same pull request
