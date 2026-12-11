// SPDX-License-Identifier: Apache-2.0
import { afterAll, describe, expect, test } from "bun:test";
import { appendFileSync, readFileSync, utimesSync, chmodSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build, makeRepo } from "./helpers.ts";
import { loadIndex, listReleases, readEvents, releaseDir, type SkillRelease } from "../src/registry.ts";
import { createTarGz, readTarGz } from "../src/tar.ts";
import { compareSemver } from "../src/util.ts";
import { main } from "../src/cli.ts";

const repos: (() => void)[] = [];
afterAll(() => repos.forEach((c) => c()));
const repo = () => { const r = makeRepo(); repos.push(r.cleanup); return r; };

describe("deterministic build", () => {
  test("two independent builds give identical archives and digests", () => {
    const a = repo(), b = repo();
    // Different mtimes and build times must not matter.
    utimesSync(join(b.repo, "skills/platform/review-requirements/SKILL.md"), new Date(2001, 1, 1), new Date(2001, 1, 1));
    const ra = build(a.repo), rb = build(b.repo);
    expect(ra.map((x) => x.digest)).toEqual(rb.map((x) => x.digest));
    for (const { release } of listReleases(a.registry)) {
      const p = (r: string) => join(releaseDir(r, release.spec.id, release.spec.version), "skill.tar.gz");
      expect(Buffer.compare(readFileSync(p(a.registry)), readFileSync(p(b.registry)))).toBe(0);
    }
  });
  test("tar round trip keeps paths, bytes and executable bits, sorted", () => {
    const entries = [
      { path: "s/b.txt", data: new TextEncoder().encode("b") },
      { path: "s/a.sh", data: new TextEncoder().encode("#!/bin/sh\n"), executable: true },
      { path: "s/" + "d/".repeat(60) + "deep.md", data: new Uint8Array([1, 2, 3]) },
    ];
    const back = readTarGz(createTarGz(entries));
    expect(back.map((e) => e.path)).toEqual([...entries.map((e) => e.path)].sort());
    expect(back.find((e) => e.path === "s/a.sh")!.executable).toBe(true);
    expect(Buffer.from(back.find((e) => e.path.endsWith("deep.md"))!.data)).toEqual(Buffer.from([1, 2, 3]));
    expect(Buffer.compare(createTarGz(entries), createTarGz([...entries].reverse()))).toBe(0);
  });
  test("per-file digests are recorded in the release", () => {
    const r = repo();
    build(r.repo);
    const rel = listReleases(r.registry).find((x) => x.release.spec.id === "platform/changelog-summary")!.release;
    expect(rel.kind).toBe("SkillRelease");
    expect(rel.spec.files.map((f) => f.path)).toEqual(["SKILL.md", "scripts/summarize.sh"]);
    expect(rel.spec.files[1]!.executable).toBe(true);
    for (const f of rel.spec.files) expect(f.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(rel.spec.owner).toBe("team-platform");
    expect(rel.spec.audiences).toEqual(["engineering"]);
    expect(rel.spec.risk.level).toBe("medium");
    expect(rel.status.lifecycle).toBe("active");
    expect(rel.spec.source).toMatchObject({ type: "git", commit: "0123456789abcdef", path: "skills/platform/changelog-summary" });
  });
});

describe("immutability (SKR-FR-002)", () => {
  test("rebuilding unchanged content is a no-op", () => {
    const r = repo();
    build(r.repo);
    const second = build(r.repo);
    expect(second.every((o) => o.result === "unchanged")).toBe(true);
  });
  test("same version with different content is refused", async () => {
    const r = repo();
    build(r.repo);
    const before = readFileSync(join(releaseDir(r.registry, "platform/review-requirements", "1.2.0"), "release.json"), "utf8");
    appendFileSync(join(r.repo, "skills/platform/review-requirements/SKILL.md"), "\nOne more line.\n");
    expect(() => build(r.repo)).toThrow(/already released with digest/);
    const code = await main(["build", "--repo", r.repo]);
    expect(code).toBe(1);
    expect(readFileSync(join(releaseDir(r.registry, "platform/review-requirements", "1.2.0"), "release.json"), "utf8")).toBe(before);
  });
  test("a version bump is released next to the old one; latest moves forward", () => {
    const r = repo();
    build(r.repo);
    const p = join(r.repo, "skills/platform/review-requirements/SKILL.md");
    writeFileSync(p, readFileSync(p, "utf8").replace('version: "1.2.0"', 'version: "1.3.0"') + "\nNew step.\n");
    const out = build(r.repo);
    expect(out.find((o) => o.id === "platform/review-requirements")).toMatchObject({ result: "released", version: "1.3.0" });
    const e = loadIndex(r.registry).skills.find((s) => s.id === "platform/review-requirements")!;
    expect(e.versions.map((v) => v.version)).toEqual(["1.2.0", "1.3.0"]);
    expect(e.latest).toBe("1.3.0");
  });
  test("prerelease goes to the beta channel and does not move latest", () => {
    const r = repo();
    build(r.repo);
    const p = join(r.repo, "skills/platform/review-requirements/SKILL.md");
    writeFileSync(p, readFileSync(p, "utf8").replace('version: "1.2.0"', 'version: "2.0.0-beta.1"') + "\nBeta.\n");
    build(r.repo);
    const e = loadIndex(r.registry).skills.find((s) => s.id === "platform/review-requirements")!;
    expect(e.latest).toBe("1.2.0");
    expect(e.latestBeta).toBe("2.0.0-beta.1");
  });
  test("owner is pinned to the first release (SKR-SEC-002)", () => {
    const r = repo();
    build(r.repo);
    const pol = readFileSync(r.policy, "utf8").replace("owner: team-platform", "owner: team-intruder");
    writeFileSync(r.policy, pol);
    const p = join(r.repo, "skills/platform/review-requirements/SKILL.md");
    writeFileSync(p, readFileSync(p, "utf8").replace('version: "1.2.0"', 'version: "1.2.1"'));
    expect(() => build(r.repo)).toThrow(/owner changed/);
  });
  test("governance log records releases", () => {
    const r = repo();
    build(r.repo);
    const ev = readEvents(r.registry);
    expect(ev.filter((e) => e.action === "release").length).toBe(4);
    expect(ev.some((e) => e.action === "status" || e.action === "release")).toBe(true);
  });
  test("validation errors stop the build before anything is released", async () => {
    const r = repo();
    const p = join(r.repo, "skills/platform/review-requirements/SKILL.md");
    writeFileSync(p, readFileSync(p, "utf8").replace("name: review-requirements", "name: Review-Requirements"));
    expect(await main(["build", "--repo", r.repo])).toBe(1);
    expect(listReleases(r.registry).length).toBe(0);
  });
});

describe("semver", () => {
  test("ordering", () => {
    const v = ["1.0.0", "1.0.0-beta.2", "1.0.0-beta.10", "0.9.9", "1.0.0-alpha", "1.10.0", "1.2.0"];
    expect([...v].sort(compareSemver)).toEqual(["0.9.9", "1.0.0-alpha", "1.0.0-beta.2", "1.0.0-beta.10", "1.0.0", "1.2.0", "1.10.0"]);
  });
});
