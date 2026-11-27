// SPDX-License-Identifier: Apache-2.0
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { discoverSkills } from "../src/skill.ts";
import { validateSkill } from "../src/validate.ts";
import { loadPolicy } from "../src/policy.ts";
import { applyPolicyStatus, buildRelease, writeIndex } from "../src/registry.ts";
import { generateKeys, signRegistry, type TrustPolicy } from "../src/sign.ts";
import { readFileSync } from "node:fs";

export const EXAMPLE = join(import.meta.dir, "..", "examples", "skills-repo");

export function tmp(prefix = "mess-skills-"): string {
  return mkdtempSync(join(tmpdir(), prefix));
}

export function makeRepo(): { repo: string; registry: string; policy: string; cleanup: () => void } {
  const repo = tmp();
  cpSync(EXAMPLE, repo, { recursive: true, filter: (src) => !/\/(registry|generated|keys|\.demo)(\/|$)/.test(src.slice(EXAMPLE.length)) });
  return { repo, registry: join(repo, "registry"), policy: join(repo, "skills-policy.yaml"), cleanup: () => rmSync(repo, { recursive: true, force: true }) };
}

export function build(repo: string, registry = join(repo, "registry")) {
  const policy = loadPolicy(join(repo, "skills-policy.yaml"));
  const skills = discoverSkills(repo);
  const out = skills.map((s) => {
    const v = validateSkill(s, policy);
    if (v.errors.length) throw new Error(`${s.id}: ${v.errors.join("; ")}`);
    return buildRelease(s, v, { registry, policy, repository: "https://git.example.com/skills/example", commit: "0123456789abcdef" });
  });
  applyPolicyStatus(registry, policy);
  writeIndex(registry, policy);
  return out;
}

export async function buildSigned(repo: string): Promise<{ trust: TrustPolicy; keyPath: string }> {
  build(repo);
  const k = generateKeys(join(repo, "keys"));
  await signRegistry({ registry: join(repo, "registry"), mode: "key", keyPath: k.privatePath });
  return { trust: { keys: [readFileSync(k.publicPath, "utf8")] }, keyPath: k.privatePath };
}
