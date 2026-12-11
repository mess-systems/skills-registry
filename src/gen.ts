// SPDX-License-Identifier: Apache-2.0
// Generates one marketplace per visibility group, readable by Claude Code
// (.claude-plugin/marketplace.json) and by VS Code / GitHub Copilot
// (.github/plugin/marketplace.json, Agent Plugins 1.0 plugin.json at the plugin root).
// Plugin files come from the verified release archive, not from the working tree.
import { rmSync, readFileSync, chmodSync } from "node:fs";
import { join } from "node:path";
import { readTarGz } from "./tar.ts";
import { loadIndex, releaseDir, servedVersion, type SkillRelease } from "./registry.ts";
import { verifyRelease, type TrustPolicy } from "./sign.ts";
import { readJson, sha256, writeJson, writeText, UserError } from "./util.ts";

export const AGENT_PLUGINS_SCHEMA = "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json";
export const EXTENSION_KEY = "systems.mess.skills-registry";

export interface GenOptions {
  registry: string;
  out: string;
  trust: TrustPolicy;
  allowUnsigned?: boolean;
  /** Base Git URL of marketplace repositories, for the admin snippets. */
  gitBase?: string;
}
export interface GenResult { marketplaces: { name: string; group: string; plugins: string[] }[]; skipped: { id: string; reason: string }[] }

export const pluginName = (id: string) => id.replace("/", "-");
export const marketplaceName = (registry: string, group: string) => `${registry}-${group}`;

const ADMIN_README = `# Admin snippets

- \`claude-code.managed-settings.json\`: merge into the Claude Code managed settings. \`extraKnownMarketplaces\` registers the group marketplaces; \`strictKnownMarketplaces\` allows only these sources. Give each person only the marketplaces of their groups.
- \`vscode.settings.json\`: \`chat.plugins.marketplaces\` for VS Code; enforce it with your device management or the enterprise plugin policy.

Vendor clients do not verify skills-registry signatures. The trust boundary is the marketplace repository: protect its default branch and let only the CI bot write.
`;

export async function generateMarketplaces(o: GenOptions): Promise<GenResult> {
  const index = loadIndex(o.registry);
  const skipped: GenResult["skipped"] = [];
  const chosen: { release: SkillRelease; dir: string; deprecated: boolean; signed: string }[] = [];
  for (const e of index.skills) {
    const v = servedVersion(e);
    if (!v) { skipped.push({ id: e.id, reason: `status ${e.status}` }); continue; }
    const dir = releaseDir(o.registry, e.id, v);
    const ver = await verifyRelease(dir, o.trust);
    if (!ver.ok && !o.allowUnsigned) { skipped.push({ id: `${e.id}@${v}`, reason: ver.reason }); continue; }
    const release = readJson<SkillRelease>(join(dir, "release.json"));
    if (release.status.lifecycle === "revoked" || release.status.lifecycle === "archived") { skipped.push({ id: `${e.id}@${v}`, reason: `release ${release.status.lifecycle}` }); continue; }
    chosen.push({ release, dir, deprecated: e.status === "deprecated" || release.status.lifecycle === "deprecated", signed: ver.ok ? ver.reason : "unsigned (dev)" });
  }
  rmSync(o.out, { recursive: true, force: true });
  const result: GenResult = { marketplaces: [], skipped };
  const admin = { claude: { extraKnownMarketplaces: {} as Record<string, unknown>, strictKnownMarketplaces: [] as unknown[] }, vscode: { "chat.plugins.marketplaces": [] as string[] } };
  for (const group of Object.keys(index.groups).sort()) {
    const name = marketplaceName(index.registry.name, group);
    const root = join(o.out, name);
    const plugins: Record<string, unknown>[] = [];
    const provenance: Record<string, unknown>[] = [];
    for (const c of chosen.filter((c) => c.release.spec.audiences.includes(group))) {
      const s = c.release.spec;
      const pn = pluginName(s.id);
      const pdir = join(root, "plugins", pn);
      const files = readTarGz(new Uint8Array(readFileSync(join(c.dir, s.archive.path))));
      for (const f of files) {
        const rel = f.path.slice(s.name.length + 1);
        const want = s.files.find((x) => x.path === rel);
        if (!want || want.digest !== sha256(f.data)) throw new UserError(`${s.id}@${s.version}: archive entry ${rel} does not match the release manifest`);
        const target = join(pdir, "skills", s.name, rel);
        writeText(target, f.data);
        if (want.executable) chmodSync(target, 0o755);
      }
      const description = (c.deprecated ? "[deprecated] " : "") + s.description;
      const author = { name: s.owner };
      const keywords = [s.namespace, `risk-${s.risk.level}`, ...s.risk.classes];
      const ext = { id: s.id, version: s.version, digest: s.archive.digest, specDigest: c.release.metadata.specDigest, risk: s.risk, audiences: s.audiences, signature: c.signed, lifecycle: c.deprecated ? "deprecated" : "active" };
      // Claude Code plugin manifest.
      writeJson(join(pdir, ".claude-plugin", "plugin.json"), { name: pn, version: s.version, description, author, license: s.license, keywords });
      // Agent Plugins 1.0 manifest (VS Code / GitHub Copilot); takes precedence there.
      writeJson(join(pdir, "plugin.json"), { $schema: AGENT_PLUGINS_SCHEMA, name: pn, version: s.version, description, author, license: s.license, keywords, extensions: { [EXTENSION_KEY]: ext } });
      plugins.push({ name: pn, source: `./plugins/${pn}`, description, version: s.version, author, license: s.license, category: s.namespace, keywords });
      provenance.push(ext);
    }
    const manifest = {
      name,
      owner: index.registry.owner,
      metadata: { description: `${index.groups[group]!.description}. Generated by skills-registry (mess-skills gen); do not edit.`, version: index.generatedAt.slice(0, 10).replaceAll("-", ".") },
      plugins,
    };
    writeJson(join(root, ".claude-plugin", "marketplace.json"), manifest);
    writeJson(join(root, ".github", "plugin", "marketplace.json"), manifest);
    writeJson(join(root, "skills-registry.provenance.json"), { registry: index.registry.name, group, generatedAt: index.generatedAt, plugins: provenance });
    writeText(join(root, "README.md"), marketplaceReadme(name, group, index.groups[group]!.description, plugins));
    result.marketplaces.push({ name, group, plugins: plugins.map((p) => p.name as string) });
    const url = `${o.gitBase ?? "https://git.example.com/skills"}/${name}.git`;
    admin.claude.extraKnownMarketplaces[name] = { source: { source: "git", url } };
    admin.claude.strictKnownMarketplaces.push({ source: "git", url });
    admin.vscode["chat.plugins.marketplaces"].push(url);
  }
  writeJson(join(o.out, "_admin", "claude-code.managed-settings.json"), admin.claude);
  writeJson(join(o.out, "_admin", "vscode.settings.json"), admin.vscode);
  writeText(join(o.out, "_admin", "README.md"), ADMIN_README);
  return result;
}

function marketplaceReadme(name: string, group: string, desc: string, plugins: Record<string, unknown>[]): string {
  return `# ${name}

${desc}. This marketplace is generated by skills-registry (\`mess-skills gen\`). Do not edit it by hand: only the CI bot writes here, and read access to this repository is the visibility of group \`${group}\`.

## Install

- Claude Code: \`/plugin marketplace add <this repository URL>\`, then \`/plugin install <plugin>@${name}\`.
- VS Code with GitHub Copilot: add the repository to \`chat.plugins.marketplaces\`, then install from the Agent Customizations editor.
- GitHub Copilot CLI: \`copilot plugin marketplace add <this repository URL>\`.

## Plugins

${plugins.length ? plugins.map((p) => `- \`${p.name}\` ${p.version}: ${p.description}\n\n  \`\`\`\n  /plugin install ${p.name}@${name}\n  \`\`\``).join("\n") : "_No skills for this group yet._"}
`;
}

