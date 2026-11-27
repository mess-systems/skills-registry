// SPDX-License-Identifier: Apache-2.0
import { afterAll, describe, expect, test } from "bun:test";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build, buildSigned, makeRepo } from "./helpers.ts";
import { main } from "../src/cli.ts";
import { loadIndex, readEvents, releaseDir } from "../src/registry.ts";
import { generateMarketplaces } from "../src/gen.ts";
import { loadPolicy } from "../src/policy.ts";

const repos: (() => void)[] = [];
afterAll(() => repos.forEach((c) => c()));
const repo = () => { const r = makeRepo(); repos.push(r.cleanup); return r; };

describe("revoke", () => {
  test("revoking a skill updates the policy, every release, the index and the log", async () => {
    const r = repo();
    const { trust } = await buildSigned(r.repo);
    expect(await main(["revoke", "finance/token-spend-report", "--repo", r.repo, "--reason", "Leaked internal rates", "--replaced-by", "platform/review-requirements"])).toBe(0);
    const pol = loadPolicy(r.policy).skills["finance/token-spend-report"]!;
    expect(pol).toMatchObject({ status: "revoked", reason: "Leaked internal rates", replacedBy: "platform/review-requirements" });
    expect(readFileSync(r.policy, "utf8")).toContain("# skills-policy"); // comments survive
    const rel = JSON.parse(readFileSync(join(releaseDir(r.registry, "finance/token-spend-report", "1.0.0"), "release.json"), "utf8"));
    expect(rel.status.lifecycle).toBe("revoked");
    const e = loadIndex(r.registry).skills.find((s) => s.id === "finance/token-spend-report")!;
    expect(e.status).toBe("revoked");
    expect(e.latest).toBeUndefined();
    const ev = readEvents(r.registry).filter((x) => x.id === "finance/token-spend-report");
    expect(ev.map((x) => x.action)).toContain("revoke");
    const g = await generateMarketplaces({ registry: r.registry, out: join(r.repo, "g"), trust });
    expect(g.marketplaces.find((m) => m.group === "finance")!.plugins).toEqual([]);
  });
  test("revoking one version falls back to the previous version", async () => {
    const r = repo();
    build(r.repo);
    const p = join(r.repo, "skills/platform/review-requirements/SKILL.md");
    writeFileSync(p, readFileSync(p, "utf8").replace('version: "1.2.0"', 'version: "1.3.0"') + "\nBroken step.\n");
    build(r.repo);
    expect(loadIndex(r.registry).skills.find((s) => s.id === "platform/review-requirements")!.latest).toBe("1.3.0");
    expect(await main(["revoke", "platform/review-requirements", "--version", "1.3.0", "--repo", r.repo, "--reason", "Broken step"])).toBe(0);
    const e = loadIndex(r.registry).skills.find((s) => s.id === "platform/review-requirements")!;
    expect(e.latest).toBe("1.2.0");
    expect(e.status).toBe("active");
    expect(e.versions.find((v) => v.version === "1.3.0")!.lifecycle).toBe("revoked");
    // A later build keeps the revoked version revoked.
    build(r.repo);
    expect(loadIndex(r.registry).skills.find((s) => s.id === "platform/review-requirements")!.versions.find((v) => v.version === "1.3.0")!.lifecycle).toBe("revoked");
  });
  test("deprecated skills stay delivered with a marker", async () => {
    const r = repo();
    writeFileSync(r.policy, readFileSync(r.policy, "utf8").replace(/(platform\/changelog-summary:\n    audiences: \[engineering\]\n    status: )active/, "$1deprecated"));
    const { trust } = await buildSigned(r.repo);
    const g = await generateMarketplaces({ registry: r.registry, out: join(r.repo, "g"), trust });
    expect(g.marketplaces.find((m) => m.group === "engineering")!.plugins).toEqual(["platform-changelog-summary"]);
    const m = JSON.parse(readFileSync(join(r.repo, "g", "example-skills-engineering", ".claude-plugin", "marketplace.json"), "utf8"));
    expect(m.plugins[0].description).toStartWith("[deprecated]");
  });
  test("revoke needs a reason", async () => {
    const r = repo();
    build(r.repo);
    await expect(main(["revoke", "platform/review-requirements", "--repo", r.repo])).rejects.toThrow(/--reason/);
  });
});
