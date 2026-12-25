// SPDX-License-Identifier: Apache-2.0
import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, readFileSync, writeFileSync, mkdirSync, rmSync, lstatSync } from "node:fs";
import { join } from "node:path";
import { buildSigned, makeRepo, build, tmp } from "./helpers.ts";
import { addSkill, installFromLock, listInstalled, removeSkill, loadLock, storeDir, agentDir, type AddOptions } from "../src/install.ts";
import { generateKeys, signRegistry, type TrustPolicy } from "../src/sign.ts";
import { releaseDir, listReleases } from "../src/registry.ts";

const repos: (() => void)[] = [];
afterAll(() => repos.forEach((c) => c()));
const repo = () => { const r = makeRepo(); repos.push(r.cleanup); return r; };

const CHANGE = "sr-chg-008-local-installer-and-p0";

/** A project directory (separate from the skills repo) to install into. */
function makeProject(): { dir: string; cleanup: () => void } {
  const dir = tmp("mess-skills-project-");
  const cleanup = () => rmSync(dir, { recursive: true, force: true });
  repos.push(cleanup);
  return { dir, cleanup };
}

/** Build + sign the example repo, return registry path and trust policy. */
async function signedRegistry(): Promise<{ repo: string; registry: string; trust: TrustPolicy; cleanup: () => void }> {
  const r = repo();
  const { trust } = await buildSigned(r.repo);
  return { repo: r.repo, registry: r.registry, trust, cleanup: r.cleanup };
}

function addOpts(projectDir: string, registry: string, trust: TrustPolicy, overrides: Partial<AddOptions> = {}): AddOptions {
  return {
    projectDir,
    registry,
    trust,
    agents: ["agents"],
    global: false,
    copy: false,
    allowUnsigned: false,
    ...overrides,
  };
}

describe("local installer", () => {
  test(`[${CHANGE}/AC-1] add installs a verified skill into agent dirs and writes the lockfile`, async () => {
    const { registry, trust } = await signedRegistry();
    const { dir: project } = makeProject();
    const r = await addSkill("platform/review-requirements", undefined, addOpts(project, registry, trust));
    expect(r.id).toBe("platform/review-requirements");
    expect(r.version).toBe("1.2.0");
    // Files are in the canonical store.
    expect(existsSync(join(r.storeDir, "SKILL.md"))).toBe(true);
    // Symlinked into .agents/skills/.
    const link = join(project, ".agents", "skills", "review-requirements");
    expect(existsSync(link)).toBe(true);
    expect(lstatSync(link).isSymbolicLink()).toBe(true);
    expect(existsSync(join(link, "SKILL.md"))).toBe(true);
    // Lockfile written and deterministic.
    const lock = loadLock(join(project, "skills-lock.json"));
    expect(lock.skills).toHaveLength(1);
    expect(lock.skills[0]).toMatchObject({
      id: "platform/review-requirements",
      version: "1.2.0",
      digest: r.digest,
      agents: ["agents"],
      mode: "symlink",
    });
  });

  test(`[${CHANGE}/AC-1] add with --agent all installs into both .agents/skills and .claude/skills`, async () => {
    const { registry, trust } = await signedRegistry();
    const { dir: project } = makeProject();
    await addSkill("platform/review-requirements", undefined, addOpts(project, registry, trust, { agents: ["agents", "claude"] }));
    expect(existsSync(join(project, ".agents", "skills", "review-requirements", "SKILL.md"))).toBe(true);
    expect(existsSync(join(project, ".claude", "skills", "review-requirements", "SKILL.md"))).toBe(true);
  });

  test(`[${CHANGE}/AC-1] add with copy mode copies instead of symlinking`, async () => {
    const { registry, trust } = await signedRegistry();
    const { dir: project } = makeProject();
    await addSkill("platform/review-requirements", undefined, addOpts(project, registry, trust, { copy: true }));
    const target = join(project, ".agents", "skills", "review-requirements");
    expect(existsSync(target)).toBe(true);
    expect(lstatSync(target).isSymbolicLink()).toBe(false);
    const lock = loadLock(join(project, "skills-lock.json"));
    expect(lock.skills[0]!.mode).toBe("copy");
  });

  test(`[${CHANGE}/AC-2] add refuses a revoked skill`, async () => {
    const { registry, trust } = await signedRegistry();
    const { dir: project } = makeProject();
    // platform/legacy-deploy-notes is revoked in the example policy.
    await expect(addSkill("platform/legacy-deploy-notes", undefined, addOpts(project, registry, trust)))
      .rejects.toThrow(/revoked/);
    expect(existsSync(join(project, ".agents", "skills", "legacy-deploy-notes"))).toBe(false);
  });

  test(`[${CHANGE}/AC-2] add refuses a yanked version`, async () => {
    const r = repo();
    const { trust } = await buildSigned(r.repo);
    // Yank the latest version of changelog-summary.
    const { yankRelease, writeIndex } = await import("../src/registry.ts");
    const { loadPolicy } = await import("../src/policy.ts");
    yankRelease(r.registry, "platform/changelog-summary", "0.3.0", "test yank");
    writeIndex(r.registry, loadPolicy(join(r.repo, "skills-policy.yaml")));
    const { dir: project } = makeProject();
    await expect(addSkill("platform/changelog-summary", "0.3.0", addOpts(project, r.registry, trust)))
      .rejects.toThrow(/yanked/);
  });

  test(`[${CHANGE}/AC-3] add refuses an unsigned release without --allow-unsigned`, async () => {
    const r = repo();
    build(r.repo); // build without signing
    const { dir: project } = makeProject();
    await expect(addSkill("platform/review-requirements", undefined, addOpts(project, r.registry, {})))
      .rejects.toThrow(/not signed|signature verification failed/);
    expect(existsSync(join(project, ".agents", "skills", "review-requirements"))).toBe(false);
  });

  test(`[${CHANGE}/AC-3] add refuses a tampered archive`, async () => {
    const { registry, trust, repo: repoDir } = await signedRegistry();
    // Tamper with the archive after signing.
    const dir = releaseDir(registry, "platform/review-requirements", "1.2.0");
    const archivePath = join(dir, "skill.tar.gz");
    const buf = readFileSync(archivePath);
    buf[buf.length - 5] ^= 0xff;
    writeFileSync(archivePath, buf);
    const { dir: project } = makeProject();
    await expect(addSkill("platform/review-requirements", undefined, addOpts(project, registry, trust)))
      .rejects.toThrow(/digest/);
  });

  test(`[${CHANGE}/AC-3] add refuses an untrusted signing key`, async () => {
    const { registry, repo: repoDir } = await signedRegistry();
    const other = generateKeys(tmp());
    const untrusted: TrustPolicy = { keys: [readFileSync(other.publicPath, "utf8")] };
    const { dir: project } = makeProject();
    await expect(addSkill("platform/review-requirements", undefined, addOpts(project, registry, untrusted)))
      .rejects.toThrow(/not trusted|signature/);
  });

  test(`[${CHANGE}/AC-4] install restores every skill pinned in the lockfile`, async () => {
    const { registry, trust } = await signedRegistry();
    const { dir: project } = makeProject();
    // Install two skills, then wipe the agent dirs and store, then restore.
    await addSkill("platform/review-requirements", undefined, addOpts(project, registry, trust));
    await addSkill("platform/changelog-summary", undefined, addOpts(project, registry, trust));
    rmSync(join(project, ".agents"), { recursive: true, force: true });
    rmSync(join(project, ".mess-skills"), { recursive: true, force: true });
    // Restore from lockfile.
    const results = await installFromLock({
      projectDir: project,
      trust,
      lockPath: join(project, "skills-lock.json"),
      allowUnsigned: false,
    });
    expect(results).toHaveLength(2);
    expect(existsSync(join(project, ".agents", "skills", "review-requirements", "SKILL.md"))).toBe(true);
    expect(existsSync(join(project, ".agents", "skills", "changelog-summary", "SKILL.md"))).toBe(true);
  });

  test(`[${CHANGE}/AC-4] install fails loudly when a pinned digest changed`, async () => {
    const { registry, trust } = await signedRegistry();
    const { dir: project } = makeProject();
    await addSkill("platform/review-requirements", undefined, addOpts(project, registry, trust));
    // Corrupt the lockfile digest.
    const lockPath = join(project, "skills-lock.json");
    const lock = loadLock(lockPath);
    lock.skills[0]!.digest = "sha256:0000000000000000000000000000000000000000000000000000000000000000";
    writeFileSync(lockPath, JSON.stringify(lock, null, 2));
    await expect(installFromLock({ projectDir: project, trust, lockPath, allowUnsigned: false }))
      .rejects.toThrow(/differs from lockfile/);
  });

  test(`[${CHANGE}/AC-4] install fails when a pinned skill was revoked after locking`, async () => {
    const r = repo();
    const { trust } = await buildSigned(r.repo);
    const { dir: project } = makeProject();
    await addSkill("platform/changelog-summary", undefined, addOpts(project, r.registry, trust));
    // Revoke the skill after it was locked.
    const { updateSkillPolicy } = await import("../src/policy.ts");
    const { applyPolicyStatus, writeIndex } = await import("../src/registry.ts");
    const { loadPolicy } = await import("../src/policy.ts");
    const policyPath = join(r.repo, "skills-policy.yaml");
    updateSkillPolicy(policyPath, "platform/changelog-summary", { status: "revoked", reason: "test revoke", decidedBy: "test@example.com", decidedAt: new Date().toISOString() });
    applyPolicyStatus(r.registry, loadPolicy(policyPath));
    writeIndex(r.registry, loadPolicy(policyPath));
    await expect(installFromLock({ projectDir: project, trust, lockPath: join(project, "skills-lock.json"), allowUnsigned: false }))
      .rejects.toThrow(/revoked/);
  });

  test(`[${CHANGE}/AC-5] list shows installed skills with lockfile status`, async () => {
    const { registry, trust } = await signedRegistry();
    const { dir: project } = makeProject();
    await addSkill("platform/review-requirements", undefined, addOpts(project, registry, trust));
    const entries = listInstalled({ projectDir: project, global: false });
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      id: "platform/review-requirements",
      version: "1.2.0",
      inLock: true,
      lockMatch: true,
      storePresent: true,
    });
  });

  test(`[${CHANGE}/AC-5] list reports a mismatch when files are missing`, async () => {
    const { registry, trust } = await signedRegistry();
    const { dir: project } = makeProject();
    await addSkill("platform/review-requirements", undefined, addOpts(project, registry, trust));
    // Remove the agent directory symlink but keep the lockfile.
    rmSync(join(project, ".agents"), { recursive: true, force: true });
    const entries = listInstalled({ projectDir: project, global: false });
    expect(entries[0]!.lockMatch).toBe(false);
  });

  test(`[${CHANGE}/AC-6] remove deletes symlinks, cleans the store and updates the lockfile`, async () => {
    const { registry, trust } = await signedRegistry();
    const { dir: project } = makeProject();
    await addSkill("platform/review-requirements", undefined, addOpts(project, registry, trust));
    const r = removeSkill("platform/review-requirements", { projectDir: project, global: false });
    expect(r.removed.length).toBeGreaterThan(0);
    expect(existsSync(join(project, ".agents", "skills", "review-requirements"))).toBe(false);
    expect(existsSync(join(storeDir(project, false), "platform", "review-requirements"))).toBe(false);
    const lock = loadLock(join(project, "skills-lock.json"));
    expect(lock.skills).toHaveLength(0);
  });

  test(`[${CHANGE}/AC-6] remove is a no-op for a skill that is not installed`, async () => {
    const { dir: project } = makeProject();
    const r = removeSkill("platform/nonexistent", { projectDir: project, global: false });
    expect(r.removed).toHaveLength(0);
  });

  test(`[${CHANGE}/AC-1] add resolves the registry from MESS_SKILLS_REGISTRY env`, async () => {
    const { registry, trust } = await signedRegistry();
    const { dir: project } = makeProject();
    const saved = process.env.MESS_SKILLS_REGISTRY;
    process.env.MESS_SKILLS_REGISTRY = registry;
    try {
      const r = await addSkill("platform/review-requirements", undefined, {
        projectDir: project,
        trust,
        agents: ["agents"],
        global: false,
        copy: false,
        allowUnsigned: false,
      });
      expect(r.id).toBe("platform/review-requirements");
    } finally {
      if (saved === undefined) delete process.env.MESS_SKILLS_REGISTRY;
      else process.env.MESS_SKILLS_REGISTRY = saved;
    }
  });

  test(`[${CHANGE}/AC-1] add refuses an unknown skill id`, async () => {
    const { registry, trust } = await signedRegistry();
    const { dir: project } = makeProject();
    await expect(addSkill("platform/nonexistent", undefined, addOpts(project, registry, trust)))
      .rejects.toThrow(/not found/);
  });
});
