// SPDX-License-Identifier: Apache-2.0
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { buildSigned, makeRepo, EXAMPLE } from "./helpers.ts";
import { listReleases } from "../src/registry.ts";
import { KeySignatureSchema, SkillIndexSchema, SkillReleaseSchema, SkillsPolicySchema, TrustPolicySchema, jsonSchemas } from "../src/schemas.ts";

let r: ReturnType<typeof makeRepo>;
beforeAll(async () => { r = makeRepo(); await buildSigned(r.repo); });
afterAll(() => r.cleanup());
const j = (p: string) => JSON.parse(readFileSync(p, "utf8"));

describe("file formats match their schemas", () => {
  test("example policy", () => expect(SkillsPolicySchema.safeParse(parse(readFileSync(join(EXAMPLE, "skills-policy.yaml"), "utf8"))).success).toBe(true));
  test("example trust policy", () => expect(TrustPolicySchema.safeParse(j(join(EXAMPLE, "trust.json"))).success).toBe(true));
  test("index.json", () => {
    const res = SkillIndexSchema.safeParse(j(join(r.registry, "index.json")));
    expect(res.error?.issues ?? []).toEqual([]);
  });
  test("every release.json and signature", () => {
    for (const { dir } of listReleases(r.registry)) {
      const res = SkillReleaseSchema.safeParse(j(join(dir, "release.json")));
      expect(res.error?.issues ?? []).toEqual([]);
      expect(KeySignatureSchema.safeParse(j(join(dir, "release.sig.json"))).success).toBe(true);
    }
  });
  test("committed JSON Schemas are up to date", () => {
    for (const [k, v] of Object.entries(jsonSchemas())) {
      expect(j(join(import.meta.dir, "..", "schemas", `${k}.schema.json`))).toEqual(JSON.parse(JSON.stringify(v)));
    }
  });
});
