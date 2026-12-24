// SPDX-License-Identifier: Apache-2.0
import { afterEach, expect, test } from "bun:test";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build, makeRepo, tmp } from "./helpers.ts";
import { exportRelease, importRelease, loadIndex, readEvents, writeIndex } from "../src/registry.ts";
import { checkPolicy, loadPolicy } from "../src/policy.ts";
import { createTarGz, readTarGz } from "../src/tar.ts";
import { UserError } from "../src/util.ts";

const CHANGE = 'sr-chg-001-release-governance';
const ID = "platform/review-requirements";
const cleanups: (() => void)[] = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  delete process.env.MESS_SKILLS_AUTHOR;
});
function repo() {
  const r = makeRepo();
  cleanups.push(r.cleanup);
  return r;
}
const versionOf = (registry: string) => loadIndex(registry).skills.find((s) => s.id === ID)!.versions[0]!.version;

test(`[${CHANGE}/AC-1] an exported release imports into another registry with the same digest`, () => {
  const a = repo();
  build(a.repo);
  const version = versionOf(a.registry);
  const digest = loadIndex(a.registry).skills.find((s) => s.id === ID)!.versions[0]!.digest;
  const data = exportRelease(a.registry, ID, version);
  const target = repo();
  const r = importRelease(target.registry, data);
  expect(r).toEqual({ id: ID, version, digest, result: "imported" });
  const index = writeIndex(target.registry, loadPolicy(target.policy));
  expect(index.skills.find((s) => s.id === ID)!.versions[0]!.digest).toBe(digest);
  expect(readEvents(target.registry).some((e) => e.action === "import" && e.id === ID)).toBe(true);
  expect(importRelease(target.registry, data).result).toBe("unchanged");
});

test(`[${CHANGE}/AC-2] an export whose archive was changed is refused`, () => {
  const a = repo();
  build(a.repo);
  const files = readTarGz(exportRelease(a.registry, ID, versionOf(a.registry)));
  const tampered = files.map((f) => (f.path === "skill.tar.gz" ? { ...f, data: new Uint8Array([...f.data, 0]) } : f));
  const target = repo();
  expect(() => importRelease(target.registry, createTarGz(tampered))).toThrow(/archive digest .* differs/);
  expect(() => loadIndex(target.registry)).toThrow(UserError);
});

test(`[${CHANGE}/AC-3] a pin with a reason points latest to the pinned version and is logged`, () => {
  const r = repo();
  build(r.repo);
  const v1 = versionOf(r.registry);
  const md = join(r.repo, "skills", ID, "SKILL.md");
  writeFileSync(md, readFileSync(md, "utf8").replace(`version: "${v1}"`, 'version: "9.0.0"').replace(`version: ${v1}`, "version: 9.0.0") + "\nOne more line.\n");
  build(r.repo);
  expect(loadIndex(r.registry).skills.find((s) => s.id === ID)!.latest).toBe("9.0.0");
  const policy = readFileSync(r.policy, "utf8").replace(`  ${ID}:\n`, `  ${ID}:\n    pin: "${v1}"\n    reason: "9.0.0 breaks the checklist"\n`);
  writeFileSync(r.policy, policy);
  build(r.repo);
  expect(loadIndex(r.registry).skills.find((s) => s.id === ID)!.latest).toBe(v1);
  const pin = readEvents(r.registry).find((e) => e.action === "pin" && e.id === ID)!;
  expect(pin.reason).toBe("9.0.0 breaks the checklist");
  expect(pin.version).toBe(v1);
});

test("a pin without a reason or with a prerelease version is invalid", () => {
  const base = { kind: "SkillsPolicy", registry: { name: "r", owner: { name: "o" } }, groups: { everyone: { description: "all" } }, namespaces: { platform: { owner: "o", reviewers: ["r"] } } };
  expect(checkPolicy({ ...base, skills: { "platform/a": { audiences: ["everyone"], status: "active", pin: "1.0.0" } } }).join()).toContain("needs a reason");
  expect(checkPolicy({ ...base, skills: { "platform/a": { audiences: ["everyone"], status: "active", pin: "1.0.0-rc.1", reason: "x" } } }).join()).toContain("stable semver");
});

test(`[${CHANGE}/AC-4] the author cannot be the only approver of a release`, () => {
  const r = repo();
  const approver = loadPolicy(r.policy).skills[ID]!.approvedBy![0]!;
  process.env.MESS_SKILLS_AUTHOR = approver;
  expect(() => build(r.repo)).toThrow(/only approver; an independent approval is required/);
  process.env.MESS_SKILLS_AUTHOR = "someone-else@example.com";
  build(r.repo);
  const rel = JSON.parse(readFileSync(join(r.registry, "releases", ID, versionOf(r.registry), "release.json"), "utf8"));
  expect(rel.spec.author).toBe("someone-else@example.com");
});

test("export of an unknown release fails", () => {
  expect(() => exportRelease(tmp(), ID, "1.0.0")).toThrow(/no release/);
});

import { execFileSync } from "node:child_process";
import { buildCatalog } from "../src/catalog.ts";
import { discoverSkills } from "../src/skill.ts";
import { validateSkill } from "../src/validate.ts";
import { buildPullRequestReport, parseSkillTag, rebuildDecisionLog, servedVersion, writeIndex as _wi, yankRelease } from "../src/registry.ts";
import { buildRelease } from "../src/registry.ts";

const CHG7 = "sr-chg-007-release-governance-reports";

test(`[${CHG7}/AC-1] pull request report names changed skill, required approvers and scanner findings`, () => {
  const r = repo();
  build(r.repo);
  const md = join(r.repo, "skills", ID, "SKILL.md");
  writeFileSync(md, readFileSync(md, "utf8").replace('version: "1.2.0"', 'version: "1.3.0"').replace("version: 1.2.0", "version: 1.3.0") + "\nUpdated checklist.\n");
  const policy = loadPolicy(r.policy);
  const skills = discoverSkills(r.repo);
  const validations = skills.map((s) => validateSkill(s, policy));
  const report = buildPullRequestReport(skills, validations, policy, r.registry, { summary: "ok" });
  const entry = report.entries.find((e) => e.id === ID)!;
  expect(entry.change).toBe("updated");
  expect(entry.version).toBe("1.3.0");
  expect(entry.requiredApprovers.length).toBeGreaterThan(0);
  expect(Array.isArray(entry.findings)).toBe(true);
  expect(report.externalScanners).toEqual({ summary: "ok" });
});

test(`[${CHG7}/AC-2] release without approvedBy fails and names the missing approval`, () => {
  const r = repo();
  const text = readFileSync(r.policy, "utf8").replace(/\n    approvedBy: \[alice@example\.com\]/, "");
  writeFileSync(r.policy, text);
  expect(() => build(r.repo)).toThrow(/missing approval \(approvedBy\)/);
});

test(`[${CHG7}/AC-3] catalogue card shows author and withdrawal steps`, async () => {
  const r = repo();
  process.env.MESS_SKILLS_AUTHOR = "dev-author@example.com";
  build(r.repo);
  const out = join(tmp(), "catalog");
  await buildCatalog({ registry: r.registry, out, trust: {} });
  const html = readFileSync(join(out, "all", "index.html"), "utf8");
  expect(html).toContain("dev-author@example.com");
  expect(html).toContain("Author");
  expect(html).toContain("How to withdraw");
  expect(html).toContain("mess-skills revoke ");
  expect(html).toContain("mess-skills yank ");
  expect(html).toContain(`"id":"${ID}"`);
});

test("yanked version is excluded from latest and servedVersion while keeping audit record", () => {
  const r = repo();
  build(r.repo);
  const v1 = versionOf(r.registry);
  const rel = yankRelease(r.registry, ID, v1, "broken script path");
  expect(rel.status.lifecycle).toBe("yanked");
  expect(rel.status.reason).toBe("broken script path");
  const idx = _wi(r.registry, loadPolicy(r.policy));
  const entry = idx.skills.find((s) => s.id === ID)!;
  expect(entry.latest).toBeUndefined();
  expect(servedVersion({ ...entry, status: "yanked" })).toBeUndefined();
  expect(readEvents(r.registry).some((e) => e.action === "yank" && e.id === ID && e.version === v1)).toBe(true);
});

test("parseSkillTag validates <namespace>/<skill>/v<semver> and buildRelease enforces matching tag refs", () => {
  expect(parseSkillTag("platform/review-requirements/v1.2.0")).toEqual({
    namespace: "platform",
    name: "review-requirements",
    id: "platform/review-requirements",
    version: "1.2.0",
  });
  expect(parseSkillTag("refs/tags/finance/token-spend-report/v1.0.0-rc.1")?.version).toBe("1.0.0-rc.1");
  expect(parseSkillTag("v1.2.0")).toBeUndefined();
  expect(parseSkillTag("Platform/Bad/v1.0")).toBeUndefined();

  const r = repo();
  const policy = loadPolicy(r.policy);
  const skill = discoverSkills(r.repo).find((s) => s.id === ID)!;
  const v = validateSkill(skill, policy);
  expect(() => buildRelease(skill, v, { registry: r.registry, policy, ref: "refs/tags/platform/other-skill/v1.2.0" })).toThrow(/SR-FR-REL-001/);
});

test("owner transfer requires explicit ownerTransfer with two distinct approvers and reason", () => {
  const r = repo();
  build(r.repo);
  const v1 = versionOf(r.registry);
  const md = join(r.repo, "skills", ID, "SKILL.md");
  writeFileSync(md, readFileSync(md, "utf8").replace(`version: "${v1}"`, 'version: "2.0.0"').replace(`version: ${v1}`, "version: 2.0.0") + "\nTransfer.\n");
  const changed = readFileSync(r.policy, "utf8").replace("owner: team-platform", "owner: team-new");
  writeFileSync(r.policy, changed);
  expect(() => build(r.repo)).toThrow(/ownerTransfer/);

  const withTransfer = changed.replace(
    `  ${ID}:\n`,
    `  ${ID}:\n    ownerTransfer:\n      from: team-platform\n      to: team-new\n      reason: team reorganisation\n      approvedBy: [alice@example.com, bob@example.com]\n`,
  );
  writeFileSync(r.policy, withTransfer);
  build(r.repo);
  const v2 = loadIndex(r.registry).skills.find((s) => s.id === ID)!.latest!;
  expect(v2).toBe("2.0.0");
  const rel = JSON.parse(readFileSync(join(r.registry, "releases", ID, "2.0.0", "release.json"), "utf8"));
  expect(rel.spec.owner).toBe("team-new");
});

test("rebuildDecisionLog reconstructs release and yank events from git history", () => {
  const r = repo();
  execFileSync("git", ["-C", r.repo, "init"]);
  execFileSync("git", ["-C", r.repo, "config", "user.name", "Test User"]);
  execFileSync("git", ["-C", r.repo, "config", "user.email", "test@example.com"]);
  build(r.repo);
  execFileSync("git", ["-C", r.repo, "add", "."]);
  execFileSync("git", ["-C", r.repo, "commit", "-m", "release initial"]);
  const v1 = versionOf(r.registry);
  yankRelease(r.registry, ID, v1, "superseded");
  execFileSync("git", ["-C", r.repo, "add", "."]);
  execFileSync("git", ["-C", r.repo, "commit", "-m", "yank v1"]);
  const events = rebuildDecisionLog(r.repo, "registry");
  expect(events.some((e) => e.action === "release" && e.id === ID && e.version === v1)).toBe(true);
  expect(events.some((e) => e.action === "yank" && e.id === ID && e.version === v1 && e.reason === "superseded")).toBe(true);
});
