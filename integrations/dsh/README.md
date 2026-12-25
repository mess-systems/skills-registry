# Skills registry for Mess Harness

This Cordis bundle targets the [DSH 0.4 desktop and Web profiles](https://github.com/deepseek-ai/deepseek-harness/tree/e018ed8b99eca2bef24dcd5299146e4e9ab002c4/apps/desktop). Bun bundles the client and its locale catalogs. The host runs directly. Use the CLI from this checkout because the v0.2.0 release lacks `search`.

## Local setup

From the registry repository root, build the CLI and create the disposable signed example.

```sh
bun install --frozen-lockfile
mkdir -p dist
bun build bin/mess-skills.ts --compile --outfile dist/mess-skills
./demo.sh
bun run --cwd integrations/dsh build
bun test integrations/dsh/bridge.test.mjs
```

The demo replaces `.demo/`. Keep real projects elsewhere. Launch Mess Harness once, fully quit it and use **the dsh shipped with Desktop** to install the local directory. For the unpacked Linux installation the command is

```sh
desktop=$(dirname "$(realpath "$HOME/.local/bin/mess-harness")")
"$desktop/resources/runtime/cli/bin/dsh" plugin --profile desktop add "link:$PWD/integrations/dsh"
```

For Web use `dsh plugin --profile web add "link:$PWD/integrations/dsh"`. Rebuild after client edits and restart the host after any edits. To uninstall, quit and use the same CLI and profile with `remove mess-skills-dsh`.

## Using the catalog

Open **Skills registry** in the sidebar and expand **Settings**, or choose the matching settings section. Version 0.4 exposes `settings.section` in place of the older `settings.plugin.item`. Enter absolute paths to `dist/mess-skills`, `.demo/repo`, `.demo/repo/trust.json` and a dedicated project root. For remote catalogs use an HTTPS registry root and an independently trusted local policy. Save, search for `review`, and install `platform/review-requirements`. **Installed** shows the lock status and whether the selected preset can discover that skill name. Use **Remove** to uninstall.

Panel operations use the configured project. Chat tools use the current local session working directory. Open sessions at the repository root so DSH finds the project skills. Global scope targets the user's home and passes a separate lock path under `.mess-skills`. Settings are shared under `DSH_HOME` (default `~/.dsh/mess-skills.json`).

## Trust and permissions

- Only an authenticated owner can use the panel RPC or change executable settings. Select a trusted binary and trusted project. The executable runs with the host user's privileges. Never put credentials in registry URLs.
- The agent gets `mess_skills_search`, `mess_skills_list`, `mess_skills_add` and `mess_skills_remove`. The pre-execution hook asks for approval on changes. Tool arguments cannot set the executable, registry, policy or scope.
- The bridge uses fixed argument lists, a timeout and bounded output with no shell. Search metadata is untrusted. Only the CLI verifies signatures and digests, unpacks archives and manages lockfiles. Never run an untrusted skill solely because it has a valid signature.
- Project installs use CLI-managed symlinks in `.agents/skills`. Removal requires a matching single-target lock entry. Manage older copies, conflicting targets and multi-agent installations directly with the CLI.
