# Team onboarding: from idea to installed skill in 5 minutes

This guide walks one team member through authoring a skill, getting it reviewed, releasing it, and installing it locally. It uses the `examples/company-starter/` layout and `mess-skills` v0.1.0+.

## 1. Author the skill (2 minutes)

Create `skills/<namespace>/<skill>/SKILL.md` in your skills repository. Start with an `instruction-only` skill (no scripts, no network): the lowest-risk class, fastest to approve.

```markdown
---
name: ui-ux-review
description: Review a pull request for UI/UX consistency against the design system.
metadata:
  version: 0.1.0
---

# UI/UX review

When asked to review UI changes:

1. Check spacing against the 4px baseline grid.
2. Check colors against the design tokens in `docs/design-tokens.md`.
3. Flag any hardcoded hex values outside the token file.
```

Rules the validator enforces: `name` matches the directory name, `description` is present, `metadata.version` is a semver. Run `mess-skills validate` to check.

## 2. Add it to the policy (1 minute)

In `skills-policy.yaml`, add the skill under `skills:` with its audience and status. Get a second reviewer into `approvedBy` (the author cannot be the only approver).

```yaml
skills:
  platform/ui-ux-review:
    audiences: [engineering]
    status: active
    approvedBy: [reviewer@example.com]
```

Open a pull request. CODEOWNERS routes it to the namespace reviewers. CI runs `mess-skills validate`, `mess-skills report` and the report-only scanners.

## 3. Tag the release (30 seconds)

Once the pull request is merged, tag the release. The tag format is `<namespace>/<skill>/v<semver>`:

```sh
git tag -s platform/ui-ux-review/v0.1.0 -m "Release platform/ui-ux-review 0.1.0"
git push origin platform/ui-ux-review/v0.1.0
```

CI builds an immutable release, signs it (keyless with Sigstore, or your own key), verifies it against `trust.json`, and commits `registry/` back to the repository.

## 4. Verify delivery (30 seconds)

Check that the release is visible and verified:

```sh
mess-skills verify --trust trust.json
mess-skills probe --url https://<gateway-host>/skills/mcp --token "$SKILLS_TOKEN"
```

## 5. Install locally (1 minute)

**Option A: local verified install** (Codex, Cursor, OpenCode, JetBrains AIR, Claude Code):

```sh
mess-skills add platform/ui-ux-review --registry https://git.example.com/skills
# or, if the registry is already configured via MESS_SKILLS_REGISTRY or .mess-skills.json:
mess-skills add platform/ui-ux-review
```

The skill appears in `.agents/skills/ui-ux-review/` (symlinked from the verified store). Commit the generated `skills-lock.json` so teammates run `mess-skills install` and get the same pinned version.

**Option B: MCP** (all clients behind agentgateway): configure the client with the gateway URL and a bearer token. See [clients.md](clients.md).

**Option C: marketplace** (Claude Code, VS Code / GitHub Copilot): install from the generated group marketplace. See [clients.md](clients.md).

## What happens on withdrawal

An admin sets `status: revoked` with a reason in `skills-policy.yaml`. On the next CI run the skill disappears from every marketplace and from the MCP server. Locally, `mess-skills install` and `mess-skills add` refuse the revoked version; already-installed copies keep working until removed with `mess-skills remove` (the lockfile digest no longer matches the registry, which `mess-skills list` reports as a mismatch).
