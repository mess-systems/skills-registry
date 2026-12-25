# Connect clients to company skills

Three delivery channels are available.

- Local verified install: `mess-skills add` / `install` into `.agents/skills/` or `.claude/skills/`, with signature verification and a lockfile.
- Local channel: generated marketplaces for Claude Code and VS Code / GitHub Copilot.
- Network channel: MCP Skills ([SEP-2640](https://modelcontextprotocol.io/seps/2640-skills-extension)) from `mess-skills serve`, usually behind [agentgateway](https://agentgateway.dev/) v1.8.1.

The example gateway exposes two paths on port 3000:

- `/skills/mcp`: skills only.
- `/mcp`: the same skills target, and optionally ordinary tool MCP servers on the same endpoint.

Both require `Authorization: Bearer <token>`. Check either path with `mess-skills probe` before configuring a client.

```sh
mess-skills probe --url http://localhost:3000/skills/mcp --token "$TOKEN"
mess-skills probe --url http://localhost:3000/mcp --token "$TOKEN"
```

`probe` lists the skills the token may see and can read one `skill://` URI. A missing or rejected token returns 401.

## MCP Skills behind agentgateway

Replace `https://<gateway-host>` with your gateway URL. Keep the token in an environment variable, not in the committed config.

### Claude Code

```sh
claude mcp add --transport http company-skills https://<gateway-host>/skills/mcp \
  --header "Authorization: Bearer $TOKEN"
```

The same server can be registered in project `.mcp.json`:

```json
{
  "mcpServers": {
    "company-skills": {
      "type": "http",
      "url": "https://<gateway-host>/skills/mcp",
      "headers": {
        "Authorization": "Bearer ${SKILLS_TOKEN}"
      }
    }
  }
}
```

Use `https://<gateway-host>/mcp` instead when the client should share the multiplexed endpoint with tool servers.

Claude Code support for Skills over MCP is public beta since v2.1.331. Server skills appear as `/<server>:<skill>`. See [Claude Code MCP](https://code.claude.com/docs/en/mcp).

### VS Code / GitHub Copilot

In `.vscode/mcp.json`:

```json
{
  "servers": {
    "company-skills": {
      "type": "http",
      "url": "https://<gateway-host>/skills/mcp",
      "headers": {
        "Authorization": "Bearer ${env:SKILLS_TOKEN}"
      }
    }
  }
}
```

Skills over MCP in VS Code with GitHub Copilot is beta and on by default since VS Code 1.147, with per-server consent.

### OpenCode

In `opencode.json`:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "oauth": false,
  "mcp": {
    "company-skills": {
      "type": "remote",
      "url": "https://<gateway-host>/skills/mcp",
      "enabled": true,
      "headers": {
        "Authorization": "Bearer ${env:SKILLS_TOKEN}"
      }
    }
  }
}
```

OpenCode support for Skills over MCP is beta since v2.4.2 and on by default since v2.6.0.

**Live-demo findings for OpenCode v2.6.7 against agentgateway:**

- Set `"oauth": false` in `opencode.json` when authenticating with a bearer token against agentgateway. The gateway exposes `/.well-known/oauth-protected-resource/...`, and OpenCode otherwise tries the OAuth flow instead of sending the bearer token.
- Pass the token through the `SKILLS_TOKEN` environment variable (no hardcoded literal). Start OpenCode with `--standalone` when needed so the environment variable is resolved:

```sh
export SKILLS_TOKEN="<token>"
opencode --standalone
```

## Local marketplaces

`mess-skills gen` writes one marketplace per visibility group under `generated/marketplaces/<registry>-<group>/`.

- Claude Code: `/plugin marketplace add <marketplace repository URL>`, then `/plugin install <plugin>@<marketplace>`.
- VS Code with GitHub Copilot: add the repository to `chat.plugins.marketplaces`, then install from the Agent Customizations editor.
- GitHub Copilot CLI: `copilot plugin marketplace add <marketplace repository URL>`.

`generated/marketplaces/_admin/` contains managed-settings snippets: `extraKnownMarketplaces` and `strictKnownMarketplaces` for Claude Code, and `chat.plugins.marketplaces` for VS Code.

Vendor clients do not verify skills-registry signatures. Only the CI bot should write to a marketplace repository.

## Local verified install (`mess-skills add` / `install`)

For agents and editors that read skills from local directories, `mess-skills add` installs a verified skill directly, with the same trust guarantees as CI: the release signature is checked against `trust.json`, SHA-256 digests are verified, and revoked, yanked or unsigned releases are refused.

```sh
# Install the latest stable version into .agents/skills/ (Codex, Cursor, OpenCode, JetBrains AIR)
mess-skills add platform/review-requirements --registry https://git.example.com/skills

# Install into both .agents/skills/ and .claude/skills/
mess-skills add platform/review-requirements --agent all

# Install into user-level directories (~/.agents/skills/, ~/.claude/skills/)
mess-skills add platform/review-requirements --global

# Pin a specific version
mess-skills add platform/review-requirements@1.2.0

# Copy files instead of symlinking from the canonical store
mess-skills add platform/review-requirements --copy

# Restore every skill pinned in skills-lock.json (onboarding a teammate or CI)
mess-skills install

# List what is installed and whether it matches the lockfile
mess-skills list

# Remove a skill
mess-skills remove platform/review-requirements
```

Files land in a canonical store (`.mess-skills/store/<namespace>/<skill>/<version>/`) and are symlinked (default) or copied (`--copy`) into each target agent directory. The project-level `skills-lock.json` pins id, version, digest, registry, agents and mode; commit it so teammates get the same versions with `mess-skills install`.

The registry is resolved from `--registry`, the `MESS_SKILLS_REGISTRY` environment variable, or `.mess-skills.json`. It accepts a local path, `file://`, an `https://` static registry root (serving `index.json` and release artifacts), or a Git URL (cloned into a temporary directory). The trust policy comes from `--trust`, `MESS_SKILLS_TRUST`, or `trust.json` next to the registry.

| Client | Skill directory | Notes |
|---|---|---|
| Codex, Cursor, OpenCode, JetBrains AIR | `.agents/skills/` (project) or `~/.agents/skills/` (user) | Default target (`--agent agents`) |
| Claude Code | `.claude/skills/` (project) or `~/.claude/skills/` (user) | `--agent claude` or `--agent all` |
| VS Code / GitHub Copilot | use generated marketplaces | No local directory convention; use `mess-skills gen` |
