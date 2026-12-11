# Agent and contributor notes

This repository is **skills-registry**, built with the app-factory pipeline (mess-systems/app-factory). People and coding agents work the same way: requirement, OpenSpec change, acceptance scenarios, implementation on a branch, checks, pull request, acceptance by merge.

## Commands

```bash
bun install --frozen-lockfile
bun run verify             # the project's own build, type check, lint and unit tests
bun run check:all          # forbidden content, lockfile, acceptance ids, archive, plan, skills, thresholds
bun run check:forbidden    # also: check:lockfile, check:acceptance, check:archive, check:plan, check:skills, check:thresholds
bun run plan:next          # regenerate docs/plan/NEXT.md
bun run preview            # review stand for acceptance (the starter script fails until the project defines it)
```

The checks live in `tools/pipeline-checks` and come from the factory. Do not edit that folder in this repository: change it in mess-systems/app-factory and take the update with `copier update`.

## Conventions

- Repository language is English: code, comments, documentation, commit messages, pull requests. Other languages appear only in localisation catalogs.
- Examples and fixtures use only documentation values: `example.com`, and the address ranges 192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24 (RFC 5737). No real hostnames, addresses, secret paths or names of other organisations.
- Never print or store tokens, keys or passwords in code, logs, reports, commits or test snapshots.
- Commit with a Developer Certificate of Origin sign-off (`git commit -s`).
- A test run does not change tracked files. Tests write to an ignored folder; stored files (screenshots in `docs/`, golden images) change only through an explicit script. `bun run check:clean-tree` after the tests fails when a run left a change.
- A check that fails is fixed at its cause. Do not weaken, skip or delete a test to get green.
- Do not pipe a long command into `tail` or `head`. Use `bun tools/pipeline-checks/bin/pipeline-checks.ts logged <name> -- <command>`; it saves the full log, prints a short tail, and fails a run that leaves a server or other process behind.
- A threshold that a test compares against carries `// @threshold min` or `// @threshold max`. It changes only in its own commit with a `Threshold-Evidence:` trailer, never to turn a red run green (skill `implement-change`, section Thresholds).

## Work intake

Reading order:

1. [`docs/plan/NEXT.md`](docs/plan/NEXT.md): ready, in-progress and blocked changes with their blockers. It is generated; never edit it by hand.
2. The issue for the task. Start coding only from a change listed under "Ready to implement".
3. The OpenSpec change in `openspec/changes/<name>/`: `proposal.md` (Traceability: status, requirements, milestone, issues), `design.md`, `tasks.md`, delta specs.
4. The requirements it names, by id.

Source of truth:

| Artifact | Id | Where |
|---|---|---|
| Requirement | `SR-FR-<AREA>-NNN`, `SR-NFR-<AREA>-NNN` | `docs/requirements/` |
| Feature specification | OpenSpec change name | `openspec/changes/` |
| Decision | `ADR-NNN` | `docs/adr/` |
| Task | issue | the issue tracker |
| Release | `vX.Y.Z` | milestones (plan), releases and tags (fact) |

Rules for agents:

- New or changed behaviour starts as an OpenSpec change with status `proposed`. Only the maintainer moves it to `approved`, in a separate pull request.
- A change that is merge-ready is archived in the same pull request: set `Status` to `done`, run `npx @fission-ai/openspec@2.3.0 archive <id> --yes`, then `bun run plan:next`. CI fails if a done change is still under `openspec/changes/`.
- Reference requirements by id. Do not restate requirement text as a second registry. Never raise a requirement status above `proposed`.
- After editing a proposal's Traceability section run `bun run plan:next` and commit `docs/plan/NEXT.md`. CI runs `check:plan`.
- Releases, tags and published release notes are made by a person.
- Dependencies change only through the `add-dependency` skill. `bun.lock` resolves only from the public registry.
- Push and open a pull request only when the task says so, and only after the checks are green. Never force-push, never merge, never rewrite history that was pushed.

## Acceptance and releases

- Every OpenSpec change states acceptance scenarios in user terms with stable ids (`#### Scenario: AC-1 ...` with WHEN and THEN). Tests carry `[<change>/AC-n]` in their titles.
- The pull request body follows [`.github/pull_request_template.md`](.github/pull_request_template.md), and your final report is that same body. Leave the scenario checkboxes unticked.
- The maintainer starts the review stand with `bun run preview`, walks through the scenarios and merges. **Merging the pull request is the acceptance.**
- Every pull request carries one type label (`feature`, `fix`, `docs`, `ci`, `chore`; `breaking` or `skip-release-notes` when they apply), the milestone, and requirement ids in the body. Do not create labels or milestones yourself; ask.
- Every pull request that implements a GitHub issue names it with `Closes #N` (not `Refs #N`).
- Do not invent behavior that a scenario does not state. A gap is an open question in `design.md`.

## Skills and local notes

The prompt for a task is short: "take issue #N and follow AGENTS.md". The procedures live in the repository. Layout and sources: [`.agents/README.md`](.agents/README.md).

| When | Read |
|---|---|
| Implementing an issue or a change | `.agents/skills/implement-change/SKILL.md` |
| Adding, removing or upgrading a package, or touching `bun.lock` | `.agents/skills/add-dependency/SKILL.md` |
| After every agent run that had problems | `.agents/skills/batch-retro/SKILL.md` |

Retro rule: when a run goes wrong, the fix is a guardrail, strongest first: an automated check, then a skill or template rule, then a line here. Do not rely on a longer prompt next time. Generic fixes go to mess-systems/app-factory; project-specific ones are a small pull request here.

Local notes: if `AGENTS.local.md` exists in the repository root, read it at the start of a task. It is gitignored and holds one developer's environment. Template: [`AGENTS.local.example.md`](AGENTS.local.example.md). Never copy values from it into tracked files.

## Scope

- Change only the paths named in the task. Shared files (CI, lockfiles, `pipeline/`, `tools/`) are out of scope unless the task names them.
- If a check can only pass by editing out-of-scope files, stop and report instead of editing.
- Report every changed file outside the named paths in the final summary.

## Project

- The `mess-skills` CLI and MCP server live in `src/`, tests in `tests/`, JSON Schemas in `schemas/`, the example skills repository in `examples/skills-repo/`. `bun run preview` runs `./demo.sh` end to end, offline.
- This TypeScript/Bun code is the reference implementation (ADR-001). Do not write Kotlin code or an own `skills/*` protocol layer until kotlin-sdk ships the Skills extension in a release.
- Requirements are in `docs/requirements/` (Russian, revision 2); `coverage.ru.md` says what is done.
