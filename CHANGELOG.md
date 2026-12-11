# Changelog

All notable changes to skills-registry. The version is the Git tag (`vX.Y.Z`). Release notes come from `bun run release:notes`.

## Unreleased

- Development follows app-factory v0.4.0: OpenSpec changes, `docs/plan/NEXT.md` from `bun run plan:next`, `bun run check:all` in CI (ADR-002).
- The TypeScript/Bun implementation moved from `prototype/` to the repository root. Usage: `docs/usage.md`.
- Baseline OpenSpec specs for skill validation, release signing, marketplace generation, catalogue and MCP delivery; proposed changes sr-chg-001 to sr-chg-005.
- ESLint with the factory rules; TypeScript 6.0.
- app-factory v0.4.1: gitleaks is unpacked outside the checkout in CI, so the clean-tree step passes again; ports check fix; the CI pin is one variable; answer `starter_code: false`.
- Proposed change sr-chg-006: translate the Russian requirements and ADR-001 into English; until then they stay a language exception in `pipeline/forbidden.json`.
- sr-chg-001 (release governance) approved by the maintainer.
