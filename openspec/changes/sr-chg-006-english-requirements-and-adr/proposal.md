# Proposal

## Why

The repository language is English, but the requirement sources (revision 2, the coverage and implementation plan documents, the earlier SKR-* drafts) and ADR-001 are written in Russian. They are a language exception in `pipeline/forbidden.json` until they are translated, so the factory language rule does not cover them.

## What Changes

- Translate into English: `docs/requirements/skills-registry-requirements.ru.md`, `coverage.ru.md`, `implementation-plan.ru.md`, `skr-reconciliation.ru.md`, `factcheck-2026-11-27.ru.md`, `prototype-report-2026-11-27.ru.md`, `docs/requirements/README.md`, `docs/requirements/skr/` and `docs/adr/ADR-001-kotlin-jvm-target.md`.
- Keep every requirement id, status, priority and phase unchanged; the translation changes the language only.
- Rename the `.ru.md` suffix away when the file becomes English, and fix links that point to it.
- Remove `docs/requirements/**` and `docs/adr/ADR-001-kotlin-jvm-target.md` from `language.allowPaths` in `pipeline/forbidden.json`.

Out of scope: changing the content of the requirements or the ADR-001 decision.

## Capabilities

### New Capabilities

- `documentation`: language of the requirement sources and decision records.

### Modified Capabilities

None.

## Impact

- `docs/requirements/`, `docs/adr/ADR-001-kotlin-jvm-target.md`, `pipeline/forbidden.json`, links in other Markdown files.

## Traceability

- Status: proposed
- Requirements: none
- Design: none
- Milestone: v0.1.0
- Issues: none
- Blocked by: none
