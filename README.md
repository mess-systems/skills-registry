# skills-registry

**skills-registry from mess.systems** is a self-hosted internal marketplace for [Agent Skills](https://agentskills.io/specification). Skills stay in your Git repositories, people sign in through your OIDC provider, and one click installs a reviewed skill into every AI client they use.

> **Status: pre-alpha.** Nothing here runs yet. This repository holds the licence, contribution rules and, soon, the first code. Interfaces and file formats will change without notice until `v0.1.0`.

## What it is

- **Git stays the source of truth.** Skills live in ordinary repositories, change through pull requests, pass checks in CI and ship as signed tags.
- **A storefront on top.** Search, skill cards, "My skills", ratings, and a "propose a skill" form that opens a pull request, so people who never open a terminal can use and suggest skills.
- **Visibility by group.** Sign-in through any OIDC provider (Keycloak is the reference setup). The server filters the catalogue by the `groups` claim; a hidden skill never reaches the page or the API.
- **Install means subscribe.** The `mess-skills sync` agent on the device fetches the personal manifest, checks the tag signature and the archive hash, and places skills where the clients look for them: `~/.agents/skills` (Codex, Cursor, OpenCode, Zed) and `~/.claude/skills` (Claude Code).
- **No external telemetry.** Install reports go only to your own portal.

It is not a public skills hub, an MCP server registry, or a runtime for skills.

## Names

| What | Name |
|---|---|
| Project | skills-registry, part of [mess.systems](https://mess.systems) (no separate brand) |
| Repository | `github.com/mess-systems/skills-registry` |
| Command-line tool | `mess-skills` (`mess-skills build` in CI, `mess-skills sync` on the device) |
| Install links | `mess-skills://` |

The command is `mess-skills`, not `skills-registry`, so it does not clash with other tools of that name on a developer's `PATH`.

## Not affiliated

**Not affiliated.** skills-registry by mess.systems is not affiliated with nikships/skills-registry or skillsregistry.net. The `skills-registry` packages on npm and PyPI belong to another project; our CLI is `mess-skills`.

## MVP scope (`v0.1.0`)

| Area | In scope |
|---|---|
| Skill sources and repository hosting | Forgejo and GitHub |
| Employee devices | Linux and macOS |
| Components | catalogue builder for CI, portal with OIDC and server-side group filtering, subscriptions and personal manifest, `mess-skills sync`, "propose a skill" form, ratings |

Everything else (other forges, Windows, usage analytics, delivery over MCP) comes after `v0.1.0`.

## How it fits with other mess.systems projects

| Repository | What it gives |
|---|---|
| [blueprints](https://github.com/mess-systems/blueprints) | the [`ai-enablement`](https://github.com/mess-systems/blueprints/tree/main/ai-enablement) blueprint describes the supply chain this tool implements: skills in Git, signed tags, sync into `.agents/skills` |
| [naming-standard](https://github.com/mess-systems/naming-standard) | names of applications, groups and services; the catalogue capability code is `skills` in the `adlc` domain |
| [tech-radar](https://github.com/mess-systems/tech-radar) | verdicts on the products this tool builds on |

The concept document will be linked here once it is published.

## Contributing

Contributions are welcome once the first code lands. Every commit needs a DCO sign-off (`git commit -s`); see [CONTRIBUTING.md](CONTRIBUTING.md). To report a vulnerability, follow [SECURITY.md](SECURITY.md) and do not open a public issue.

## Licence

- Code: [Apache License 2.0](LICENSE).
- Documentation in [`docs/`](docs/) and the Markdown files in the repository root: [CC BY 4.0](LICENSE-docs).

See [NOTICE](NOTICE).
