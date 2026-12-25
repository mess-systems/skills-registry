// SPDX-License-Identifier: Apache-2.0
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync, readFileSync, statSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { buildSigned, makeRepo } from "./helpers.ts";
import { AGENT_PLUGINS_SCHEMA, EXTENSION_KEY, generateMarketplaces, type GenResult } from "../src/gen.ts";
import { releaseDir } from "../src/registry.ts";
import { sha256 } from "../src/util.ts";
import type { TrustPolicy } from "../src/sign.ts";

let r: ReturnType<typeof makeRepo>, trust: TrustPolicy, res: GenResult, out: string;
const j = (p: string) => JSON.parse(readFileSync(p, "utf8"));
beforeAll(async () => {
  r = makeRepo();
  ({ trust } = await buildSigned(r.repo));
  out = join(r.repo, "generated", "marketplaces");
  res = await generateMarketplaces({ registry: r.registry, out, trust });
});
afterAll(() => r.cleanup());

describe("marketplaces per group", () => {
  test("one marketplace per group, with the right plugins", () => {
    expect(res.marketplaces).toEqual([
      { name: "example-skills-engineering", group: "engineering", plugins: ["platform-changelog-summary"] },
      { name: "example-skills-everyone", group: "everyone", plugins: ["editorial-research-visuals", "platform-review-requirements"] },
      { name: "example-skills-finance", group: "finance", plugins: ["finance-token-spend-report"] },
    ]);
  });
  test("revoked skill is skipped everywhere", () => {
    expect(res.skipped).toEqual([{ id: "platform/legacy-deploy-notes", reason: "status revoked" }]);
    for (const m of res.marketplaces) expect(m.plugins).not.toContain("platform-legacy-deploy-notes");
    expect(readFileSync(join(out, "example-skills-engineering", ".claude-plugin", "marketplace.json"), "utf8")).not.toContain("legacy-deploy-notes");
  });
  test("finance skill appears only in the finance marketplace", () => {
    for (const name of readdirSync(out).filter((n) => !n.startsWith("_"))) {
      const txt = readFileSync(join(out, name, ".claude-plugin", "marketplace.json"), "utf8");
      expect(txt.includes("token-spend-report")).toBe(name === "example-skills-finance");
      expect(existsSync(join(out, name, "plugins", "finance-token-spend-report"))).toBe(name === "example-skills-finance");
    }
  });
});

describe("Claude Code format", () => {
  test("marketplace.json has name, owner and plugins with relative sources", () => {
    const m = j(join(out, "example-skills-finance", ".claude-plugin", "marketplace.json"));
    expect(m.name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(m.owner.name).toBeTruthy();
    expect(m.plugins).toHaveLength(1);
    const p = m.plugins[0];
    expect(p).toMatchObject({ name: "finance-token-spend-report", source: "./plugins/finance-token-spend-report", version: "1.0.0" });
    expect(existsSync(join(out, "example-skills-finance", p.source))).toBe(true);
  });
  test("plugin.json name matches the marketplace entry", () => {
    const pj = j(join(out, "example-skills-finance", "plugins", "finance-token-spend-report", ".claude-plugin", "plugin.json"));
    expect(pj).toMatchObject({ name: "finance-token-spend-report", version: "1.0.0", author: { name: "team-finance" } });
  });
  test("the namespace is in the plugin name, not in the skill name", () => {
    const dir = join(out, "example-skills-finance", "plugins", "finance-token-spend-report", "skills");
    expect(readdirSync(dir)).toEqual(["token-spend-report"]);
    const md = readFileSync(join(dir, "token-spend-report", "SKILL.md"), "utf8");
    expect(md).toContain("name: token-spend-report\n");
  });
});

describe("VS Code / GitHub Copilot format", () => {
  test(".github/plugin/marketplace.json mirrors the Claude manifest", () => {
    const a = j(join(out, "example-skills-everyone", ".github", "plugin", "marketplace.json"));
    const b = j(join(out, "example-skills-everyone", ".claude-plugin", "marketplace.json"));
    expect(a).toEqual(b);
  });
  test("root plugin.json follows Agent Plugins 1.0 with a closed set of fields", () => {
    const pj = j(join(out, "example-skills-everyone", "plugins", "platform-review-requirements", "plugin.json"));
    expect(pj.$schema).toBe(AGENT_PLUGINS_SCHEMA);
    const allowed = ["$schema", "name", "version", "description", "author", "homepage", "repository", "license", "keywords", "extensions"];
    for (const k of Object.keys(pj)) expect(allowed).toContain(k);
    expect(pj.name).toMatch(/^[a-z0-9.-]+$/);
    expect(pj.extensions[EXTENSION_KEY]).toMatchObject({ id: "platform/review-requirements", version: "1.2.0", lifecycle: "active" });
  });
});

describe("content integrity", () => {
  test("plugin files equal the signed release files", () => {
    const rel = j(join(releaseDir(r.registry, "platform/changelog-summary", "0.3.0"), "release.json"));
    const base = join(out, "example-skills-engineering", "plugins", "platform-changelog-summary", "skills", "changelog-summary");
    for (const f of rel.spec.files) expect(sha256(readFileSync(join(base, f.path)))).toBe(f.digest);
    expect(statSync(join(base, "scripts", "summarize.sh")).mode & 0o111).not.toBe(0);
  });
  test("unsigned releases are not published", async () => {
    rmSync(join(releaseDir(r.registry, "platform/changelog-summary", "0.3.0"), "release.sig.json"));
    const res2 = await generateMarketplaces({ registry: r.registry, out: join(r.repo, "gen2"), trust });
    expect(res2.skipped.map((s) => s.id)).toContain("platform/changelog-summary@0.3.0");
    expect(res2.marketplaces.find((m) => m.group === "engineering")!.plugins).toEqual([]);
  });
  test("admin snippets for managed settings", () => {
    const c = j(join(out, "_admin", "claude-code.managed-settings.json"));
    expect(Object.keys(c.extraKnownMarketplaces)).toContain("example-skills-finance");
    expect(c.strictKnownMarketplaces[0]).toMatchObject({ source: "git" });
    expect(j(join(out, "_admin", "vscode.settings.json"))["chat.plugins.marketplaces"]).toHaveLength(3);
  });
});
