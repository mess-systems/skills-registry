# PROGRESS

Working log for the prototype, so an interrupted run can continue.

## Done (27.11.2026)
- [x] Project skeleton: Bun 1.4.4, TypeScript, MCP TS SDK 2.4.0 (server, client, ext/skills), sigstore 5.0.1 with @sigstore/core 4.0.2, jose, yaml, zod
- [x] CLI `mess-skills`: validate, build, keygen, sign (key / keyless), verify, gen, catalog, revoke, serve, dev-issuer, probe, schemas
- [x] MCP skills server: RBAC SkillSource on list/get/read, JWT via JWKS, audit JSONL, live reload on index change, signature gate
- [x] examples/skills-repo: 4 skills, policy, CODEOWNERS, issue form, GitHub Actions and Forgejo Actions workflows, trust.json
- [x] tests: 110 (108 pass, 2 skip without cosign / Sigstore OIDC token)
- [x] demo.sh end to end; scripts/client-check.sh with real Claude Code and Copilot CLI
- [x] README.md, PROTOTYPE-REPORT.ru.md, JSON Schemas

## Next (not started)
- [ ] Keyless signing run in GitHub Actions
- [ ] VS Code and MCP-in-client checks with real accounts
- [ ] agentgateway in front of the server once a release supports Skills
- [ ] Skill suites (SKR-FR-006), ToolHive export (SKR-INT-002)
