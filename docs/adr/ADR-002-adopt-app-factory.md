---
status: "accepted"
date: 2026-12-11
decision-makers: maintainer
consulted: none
informed: contributors
---

# ADR-002. Develop skills-registry with the app-factory process

## Context and Problem Statement

skills-registry had requirements (revision 2), an implementation plan and a working TypeScript/Bun implementation in `prototype/`, but no shared development process: no OpenSpec changes, no plan file, no CI. The mess.systems projects use app-factory for this, and linked-workspace already follows it.

## Decision Drivers

* One process for all mess.systems projects, updated with `copier update`.
* Checks that run the same way locally and in CI.
* ADR-001 keeps the TypeScript/Bun code as the reference implementation, so it must stay easy to test.

## Considered Options

* Apply the app-factory template v0.4.0 and move the code to the repository root.
* Apply the template and keep the code in `prototype/` as a workspace package.
* Keep the repository as it is.

## Decision Outcome

Chosen option: "Apply the app-factory template v0.4.0 and move the code to the repository root", because the factory checks, lint, type check and tests expect one package at the root.

* Copier answers: `has_ui: false` (no browser tests; the catalogue is a generated static site), `id_prefix: SR`, requirements stay in `docs/requirements/`.
* Packages A to E of `docs/requirements/implementation-plan.ru.md` become OpenSpec changes `sr-chg-001` to `sr-chg-005`. Package F stays a gate recorded in ADR-001.
* Baseline specs in `openspec/specs/` describe the behaviour that exists today.
* The Russian requirement sources and ADR-001 are a language exception in `pipeline/forbidden.json` until they are translated.
* CI uses the factory reusable workflow pinned to the same tag as `.copier-answers.yml`.

### Consequences

* Good, because `bun run plan:next`, `check:all` and the archive close-out work the same as in linked-workspace.
* Good, because factory updates arrive with `copier update`.
* Bad, because paths in older documents dated 2026-11-27 still name `prototype/`; they describe that commit and stay as they are.

### Confirmation

`bun run verify` and `bun run check:all` pass in CI on every pull request. `copier check-update` reports the factory tag in use.
