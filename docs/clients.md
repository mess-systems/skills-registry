# Connect clients to company skills

Two delivery channels are available in v0.1.0.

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
  "mcp": {
    "company-skills": {
      "type": "remote",
      "url": "https://<gateway-host>/skills/mcp",
      "enabled": true,
      "headers": {
        "Authorization": "Bearer <token>"
      }
    }
  }
}
```

OpenCode support for Skills over MCP is beta since v2.4.2 and on by default since v2.6.0.

## Local marketplaces

`mess-skills gen` writes one marketplace per visibility group under `generated/marketplaces/<registry>-<group>/`.

- Claude Code: `/plugin marketplace add <marketplace repository URL>`, then `/plugin install <plugin>@<marketplace>`.
- VS Code with GitHub Copilot: add the repository to `chat.plugins.marketplaces`, then install from the Agent Customizations editor.
- GitHub Copilot CLI: `copilot plugin marketplace add <marketplace repository URL>`.

`generated/marketplaces/_admin/` contains managed-settings snippets: `extraKnownMarketplaces` and `strictKnownMarketplaces` for Claude Code, and `chat.plugins.marketplaces` for VS Code.

Vendor clients do not verify skills-registry signatures. Only the CI bot should write to a marketplace repository.
