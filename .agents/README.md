# Agent context in this repository

The repository carries everything a coding agent needs, so a task prompt can be as short as "take issue #N and follow AGENTS.md". People and agents (JetBrains AIR, Junie, Cursor, Claude Code, Codex and others) work the same way.

## Layout

| Path | Purpose | Read by |
|---|---|---|
| `AGENTS.md` | Always-loaded rules and the reading order. Keep it short (the skills check caps it at 150 lines). | most coding agents |
| `CLAUDE.md` | One line that imports `AGENTS.md`. | Claude Code |
| `.agents/skills/<name>/SKILL.md` | Task procedures, loaded on demand. The single source. | agents that read `.agents/skills` |
| `.claude/skills/<name>` | Symlinks to `../../.agents/skills/<name>`. | Claude Code (reads only `.claude/skills`) |
| `AGENTS.local.example.md` | Template for your private notes. | humans |
| `AGENTS.local.md` | Your private notes. Gitignored, never committed. | you and your agent |

Skills come from the factory. They are updated with `copier update`; improve them in the factory repository, not here.

## Writing or changing a skill (in the factory)

- One folder per skill under `.agents/skills/`. `SKILL.md` starts with YAML front matter: `name` (lowercase letters, digits, single hyphens; equals the folder name) and `description` (up to 1024 characters: what it does and when to use it, with trigger words). Optional folders: `references/`, `scripts/`, `assets/`.
- English only, imperative steps, one job per skill, `SKILL.md` under 500 lines. Put long detail in `references/`, one level deep.
- No private values: hostnames, addresses, machine paths, secret locations, names of other organisations.
- Add a symlink in `.claude/skills/` for every skill. `bun run check:skills` fails when a skill is invalid or a link is missing.
- On Windows, symlinks need `git config core.symlinks true` (Developer Mode) or WSL.

## Sources for this layout

- AGENTS.md format: https://agents.md/
- Agent Skills format (name, description, optional folders): https://agentskills.io/specification
