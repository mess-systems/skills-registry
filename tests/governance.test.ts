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
