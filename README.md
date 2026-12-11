# skills-registry

**skills-registry from mess.systems** is an open, vendor-neutral layer for governing how [Agent Skills](https://agentskills.io/specification) reach your people. Skills stay in your Git repositories and go through review like code. skills-registry checks, versions and signs each release once, then publishes it to the marketplaces your AI clients already use, starting with Claude Code and VS Code with GitHub Copilot. It has no server and no database of its own: it runs in your CI.

> **Status: pre-alpha.** A working TypeScript-on-Bun implementation of `mess-skills` lives in this repository (see [`docs/usage.md`](docs/usage.md) for install, `bun test` and `./demo.sh`). Development follows the [app-factory](https://github.com/mess-systems/app-factory) process: OpenSpec changes in [`openspec/`](openspec/), the next step in [`docs/plan/NEXT.md`](docs/plan/NEXT.md). Draft product requirements (revision 2) are in [`docs/requirements/`](docs/requirements/). The target platform is Kotlin/JVM; that decision is recorded in [ADR-001](docs/adr/ADR-001-kotlin-jvm-target.md). Interfaces and file formats will change without notice until `v0.1.0`.

Choose your entry point: [For leaders](#for-leaders) or [For engineers](#for-engineers).

## For leaders

**What a skill is.** A skill is a written instruction for an AI assistant, often with a small script: "how we review requirements", "how we summarise token spend". Your teams already write them and pass them around in chats. That is useful, and it is also risky, because a skill runs on the employee's computer like a program.

**What skills-registry gives you.** Clear answers to three questions:

- **Who approved this skill?** Every release is reviewed by the owning team and signed. The history is kept.
- **Who can use it?** Each skill is visible only to the groups you choose, using the groups you already have in your identity provider.
- **How fast can we withdraw it?** A withdrawn version disappears from every marketplace on the next CI run.

People get approved skills inside the assistant they already use, without a terminal. You get a plain-language catalogue: what is allowed, who owns it, when it was last checked.

**Risks it reduces.** Unreviewed skills from public catalogues, the same task solved three different ways, and no record of who allowed what.

**What it costs.** The software is free (Apache-2.0). There is no server or database to run: it uses the Git hosting and CI you already have. The main cost is one engineer's time to set it up and reviewers in each department.

**What it is not.** It is not another skills store, not a public hub, and not a replacement for vendor marketplaces: it fills them from one reviewed source.

## For engineers

- **Git is the source of truth.** Skills live in ordinary repositories (Forgejo or GitHub), change through pull requests with CODEOWNERS, and ship from signed tags. A version, once released, never changes.
- **One check, one signature.** `mess-skills build` in CI runs `skills-ref validate`, a skill scanner and gitleaks, records the release in an index and signs it with Sigstore (keyless by default; your own key for closed networks).
- **Marketplaces, generated.** `mess-skills gen` writes one marketplace per visibility group for Claude Code and for VS Code / GitHub Copilot. Read access to a marketplace repository is the group's visibility; only the CI bot writes there. Admins pin allowed marketplaces with the clients' managed settings.
- **A static catalogue.** `mess-skills catalog` builds a site with search, skill cards and a decision log from Git history. Host it on any static hosting behind your SSO.
- **Skills over MCP (next).** A pilot server for the MCP [Skills Extension](https://modelcontextprotocol.io/extensions/skills/overview) behind agentgateway, once a gateway release supports it.
- **No external telemetry, no default credentials.**

## Implementation language

- **Prototype:** TypeScript on [Bun](https://bun.sh), with the MCP TypeScript SDK v2.4.0 (`ext/skills`) and [sigstore-js](https://github.com/sigstore/sigstore-js). Requires Bun 1.4.1 or later and `@sigstore/core` 4.0.2 or later: earlier versions fail Sigstore verification under Bun. Usage: [`docs/usage.md`](docs/usage.md).
- **Target:** a stable Kotlin build with the MCP Kotlin SDK and [sigstore-java](https://github.com/sigstore/sigstore-java), once the Kotlin SDK ships the Skills extension in a release.
- File formats and behaviour tests do not depend on the language, so the move does not change the contract.

The language decision is recorded in [ADR-001](docs/adr/ADR-001-kotlin-jvm-target.md). Draft product requirements (revision 2) are in [`docs/requirements/`](docs/requirements/).

## Names

| What | Name |
|---|---|
| Project | skills-registry, part of [mess.systems](https://mess.systems) (no separate brand) |
| Repository | `github.com/mess-systems/skills-registry` |
| Command-line tool | `mess-skills` (runs in CI: `build`, `gen`, `catalog`, `verify`) |

The command is `mess-skills`, not `skills-registry`, so it does not clash with other tools of that name on a developer's `PATH`.

## Not affiliated

**Not affiliated.** skills-registry by mess.systems is not affiliated with nikships/skills-registry or skillsregistry.net. The `skills-registry` packages on npm and PyPI belong to another project; our CLI is `mess-skills`.

## MVP scope (`v0.1.0`)

| Area | In scope |
|---|---|
| Skill sources and repository hosting | Forgejo and GitHub |
| Storage | Git only |
| First clients | Claude Code, VS Code with GitHub Copilot |
| Components | checks, immutable versions and signing in CI; generated marketplaces per group; static catalogue for leaders and engineers; "propose a skill" issue form |

Next: a Skills over MCP pilot, marketplaces for Cursor and Codex, then signed OCI artefacts. A device sync agent is in the backlog, not in the MVP.

## How it fits with other mess.systems projects

| Repository | What it gives |
|---|---|
| [blueprints](https://github.com/mess-systems/blueprints) | the [`ai-enablement`](https://github.com/mess-systems/blueprints/tree/main/ai-enablement) blueprint describes the supply chain this tool implements: skills in Git, review, signed releases |
| [naming-standard](https://github.com/mess-systems/naming-standard) | names of applications, groups and services; the catalogue capability code is `skills` in the `adlc` domain |
| [requirements](https://github.com/mess-systems/requirements) | the template our own requirements are written in |
| [tech-radar](https://github.com/mess-systems/tech-radar) | verdicts on the products this tool builds on |

The concept document will be linked here once it is published.

## Contributing

Contributions are welcome once the first code lands. Every commit needs a DCO sign-off (`git commit -s`); see [CONTRIBUTING.md](CONTRIBUTING.md). To report a vulnerability, follow [SECURITY.md](SECURITY.md) and do not open a public issue.

## Licence

- Code: [Apache License 2.0](LICENSE).
- Documentation in [`docs/`](docs/) and the Markdown files in the repository root: [CC BY 4.0](LICENSE-docs).

See [NOTICE](NOTICE).
