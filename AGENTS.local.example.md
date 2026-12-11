# Local agent notes (template)

Copy this file to `AGENTS.local.md` in the repository root and fill in what applies to your machine.
`AGENTS.local.md` is gitignored. Never commit it, never paste its values into issues, pull requests,
commits, skills or `AGENTS.md`. This template holds placeholders only.

Agents read `AGENTS.local.md` at the start of a task when it exists. Keep it short and factual: it tells an
agent about your environment, not about the project.

## Package registry mirror

Only if you must use a mirror to install packages.

- Mirror URL: `https://registry.example.com/` (placeholder)
- How it is configured on your machine: `<for example a user-level bun or npm config, not a file in this repository>`
- Rule that always holds: lockfile changes are made against the public registry only
  (`BUN_CONFIG_REGISTRY=https://registry.npmjs.org NPM_CONFIG_USERCONFIG= bun install`), and
  `bun run check:lockfile` runs before you commit `bun.lock`.

## Secrets and credentials

- Where your secrets live: `<name of your secret manager or password tool, no paths or item names>`
- How a command gets them: `<for example "export from the manager into the shell before running">`
- Agents never read, print or store secret values. If a task needs one, the agent asks you to supply it.

## Ports and processes

- Ports already in use on your machine that tests must avoid: `<ports>`
- Long-running servers you started and the agent must not stop: `<description>`

## Protected directories

- `<description of a folder or a project outside this repository, without its real path>`

## Personal preferences

- Language of chat replies: `<language>`. Repository text stays English.
