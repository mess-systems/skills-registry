# OpenSpec in this repository

Feature specifications live here as changes: `openspec/changes/<change-name>/` with `proposal.md`, `design.md`, `tasks.md` and `specs/<capability>/spec.md`.

When an implementation pull request is merge-ready, set the proposal `Status` to `done` and archive the change in that same pull request (not later, and not at release or milestone close):

```bash
# from outside the repository root, or with a global openspec (`npx` inside a workspace can fail on the `overrides` field)
npx @fission-ai/openspec@2.3.0 archive <change-name> --yes
bun run plan:next
```

Add `--skip-specs` only when the change has no capability delta (tooling or documentation only). The command moves the folder to `openspec/changes/archive/YYYY-MM-DD-<change-name>/` (the date is the day of the archive) and, unless `--skip-specs` or there were no deltas, merges those deltas into `openspec/specs/<capability>/spec.md`. `--yes` skips the confirmation prompt that appears when specs will be updated. Commit the moved change, the updated specs and `docs/plan/NEXT.md`. `bun run check:archive` fails if a change whose `Status` is `done` is still under `openspec/changes/`.

Templates: `docs/pipeline/templates/openspec/`. Workflow: `docs/pipeline/README.md`. OpenSpec itself: https://github.com/Fission-AI/OpenSpec (MIT). The CLI pin is `@fission-ai/openspec@2.3.0`.
