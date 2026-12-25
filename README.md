# skills-registry

**skills-registry from mess.systems** is an open, vendor-neutral layer for governing how [Agent Skills](https://agentskills.io/specification) reach your people. Skills stay in your Git repositories and go through review like code. skills-registry checks, versions and signs each release once, then delivers it through the channels your AI clients already use: generated marketplaces, a read-only MCP Skills server, and a verified local installer (`mess-skills add`) for agents that read skills from local directories.

> **Status: v0.1.0.** The first release is [v0.1.0](https://github.com/mess-systems/skills-registry/releases/tag/v0.1.0). `mess-skills` implements validation, signing, marketplace generation, static catalogue, release governance (`sr-chg-001`, `sr-chg-007`), and a read-only MCP Skills server verified live behind [agentgateway](https://agentgateway.dev/) `v1.8.1` (see [`docs/usage.md`](docs/usage.md) and [`examples/agentgateway/`](examples/agentgateway/)). Development follows the [app-factory](https://github.com/mess-systems/app-factory) process: OpenSpec changes in [`openspec/`](openspec/), next steps in [`docs/plan/NEXT.md`](docs/plan/NEXT.md). Draft product requirements (revision 2) are in [`docs/requirements/`](docs/requirements/). The long-term Kotlin/JVM target remains recorded in [ADR-001](docs/adr/ADR-001-kotlin-jvm-target.md).

Choose your entry point: [For leaders](#for-leaders) or [For engineers](#for-engineers).

## For leaders

**What a skill is.** A skill is a written instruction for an AI assistant, often with a small script: "how we review requirements", "how we summarise token spend". Your teams already write them and pass them around in chats. That is useful, and it is also risky, because a skill runs on the employee's computer like a program.

**What skills-registry gives you.** Clear answers to three questions:

- **Who approved this skill?** Every release is reviewed by the owning team and signed. The history is kept.
- **Who can use it?** Each skill is visible only to the groups you choose, using the groups you already have in your identity provider.
- **How fast can we withdraw it?** A withdrawn version disappears from every marketplace on the next CI run.

People get approved skills inside the assistant they already use, without a terminal. You get a plain-language catalogue: what is allowed, who owns it, when it was last checked.

**Risks it reduces.** Unreviewed skills from public catalogues, the same task solved three different ways, and no record of who allowed what.

**What it costs.** The software is free (Apache-2.0). The core runs in the Git hosting and CI you already have; the optional MCP server is one small stateless process. The main cost is one engineer's time to set it up and reviewers in each department.

**What it is not.** It is not another skills store, not a public hub, and not a replacement for vendor marketplaces: it fills them from one reviewed source.

## For engineers

- **Git is the source of truth.** Skills live in ordinary repositories (Forgejo or GitHub), change through pull requests with CODEOWNERS, and ship from signed tags. A version, once released, never changes.
- **One check, one signature.** `mess-skills build` validates skills, records immutable releases in `index.json`, and signs them with **Sigstore** (keyless Fulcio/Rekor by default, or your own **ECDSA P-256 / Ed25519** key verified with `cosign verify-blob`; not Minisign). External report-only scanners (NVIDIA SkillSpector and Cisco skill-scanner) run in CI via [`scripts/scan-skills.sh`](scripts/scan-skills.sh).
- **Marketplaces, generated.** `mess-skills gen` writes one marketplace per visibility group for Claude Code and for VS Code / GitHub Copilot. Read access to a marketplace repository is the group's visibility; only the CI bot writes there. Admins pin allowed marketplaces with the clients' managed settings.
- **A static catalogue.** `mess-skills catalog` builds a site with search, skill cards and a decision log from Git history. Host it on any static hosting behind your SSO.
- **Skills over MCP.** `mess-skills serve` implements the read-only MCP [Skills Extension](https://modelcontextprotocol.io/extensions/skills/overview) (SEP-2640) and is verified live behind [agentgateway](https://agentgateway.dev/) `v1.8.1` (including multiplexed routes with default `failureMode: failClosed`, CEL `mcpAuthorization` over `jwt.groups` and `mcp.resource.name`, and OTLP tracing to Langfuse). `agentgateway` does not verify cryptographic skill signatures; `mess-skills serve` verifies Sigstore / ECDSA / Ed25519 signatures and live revocation itself. See [`examples/agentgateway/`](examples/agentgateway/).
- **No external telemetry, no default credentials.**

## Implementation language

- **Prototype:** TypeScript on [Bun](https://bun.sh), with the MCP TypeScript SDK v2.4.0 (`ext/skills`) and [sigstore-js](https://github.com/sigstore/sigstore-js). Requires Bun 1.4.1 or later and `@sigstore/core` 4.0.2 or later: earlier versions fail Sigstore verification under Bun. Usage: [`docs/usage.md`](docs/usage.md). Client setup: [`docs/clients.md`](docs/clients.md). Company starter: [`examples/company-starter/`](examples/company-starter/).
- **Target:** a stable Kotlin build with the MCP Kotlin SDK and [sigstore-java](https://github.com/sigstore/sigstore-java), once the Kotlin SDK ships the Skills extension in a release.
- File formats and behaviour tests do not depend on the language, so the move does not change the contract.

The language decision is recorded in [ADR-001](docs/adr/ADR-001-kotlin-jvm-target.md). Draft product requirements (revision 2) are in [`docs/requirements/`](docs/requirements/).

## Names

| What | Name |
|---|---|
| Project | skills-registry, part of [mess.systems](https://mess.systems) (no separate brand) |
| Repository | `github.com/mess-systems/skills-registry` |
| Command-line tool | `mess-skills` (`validate`, `build`, `sign`, `verify`, `gen`, `catalog`, `revoke`, `yank`, `export`, `import`, `report`, `tag-check`, `log-rebuild`, `serve`, `probe`) |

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

Implemented beyond core MVP: release governance (`export`/`import`, `pin`, separation of duties, `yank`, `report`, `tag-check`, `log-rebuild`) and Skills over MCP behind `agentgateway v1.8.1`. Next: marketplaces for Cursor and Codex, signed OCI artefacts, and a device sync agent.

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
