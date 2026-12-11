<!--
This text is the review and acceptance record. Fill every section; write "none" where nothing applies.
English only. No secrets, hostnames, addresses or personal data. Delete these comments before you submit.
Leave the scenario checkboxes unticked: they are for the reviewer. Merging this pull request is the acceptance.
-->

## Change

- Issue: Closes #
- OpenSpec change: `chg-...`
- Requirements: PREFIX-FR-... <!-- comma separated ids; release notes group pull requests by these -->
- Design: none <!-- design ids or links, or "none" -->
- Milestone: v0.x.0
- Label: <!-- exactly one of feature, fix, docs, ci, chore; add breaking if it breaks users -->

## How to verify

Start the review stand. It builds the app, uses throwaway data, needs no secrets, and stops with Ctrl+C:

```bash
git fetch origin && git switch <branch>
bun install --frozen-lockfile
bun run preview
```

Extra setup for this change, if any: <!-- otherwise "none" -->

### Acceptance scenarios

One entry per `AC-n` of the change, in the order of the spec (`openspec/changes/<name>/specs/*/spec.md`).

- [ ] **<change-name>/AC-1** <title of the scenario>
  - Steps: <what to click or type, in user terms>
  - Expected: <what the reviewer sees>
  - Automated: <test file and the test title that carries `[<change-name>/AC-1]`, or "manual only">

## Screens

<!-- UI changes only. One screenshot per viewport next to the design reference. Otherwise "none". -->

| Viewport | Screenshot | Design reference |
|---|---|---|
| 1280x720 | | |

## Checks run

Tick only commands you ran and that were green. Record the exit code of `check:all`; a subset of checks claimed green is not acceptance.

- [ ] `bun run verify`
- [ ] `bun run check:all` exit 0 (forbidden, lockfile, acceptance, archive, plan, skills, decisions, thresholds)
- [ ] end-to-end tests, when the project has them

## Deviations from the spec

<!-- What differs from the OpenSpec change or the requirement, and why. "None" if nothing. -->

## Known limitations and follow-ups

<!-- What is not done or not verified, open questions from design.md that are still open, issues to file. -->

## Calibrated thresholds

<!-- "none", or each changed threshold with its Threshold-Evidence commit. A threshold change is its own commit. -->

## Friction log

<!-- Every detour of the run: what broke, time lost, cause, and the guardrail that would have prevented it. "none" if the run had no detours. Describe, do not paste: raw agent logs are not stored or published. -->

| Detour (what broke) | Time lost | Cause | Guardrail that would prevent it |
|---|---|---|---|

## Implementation items

<!-- For runs with several commits. done = acceptance met and checks green; otherwise partial or blocked, with the reason in Notes. -->

| Item | Commit | Tests (unit / e2e) | Status | Notes |
|---|---|---|---|---|
