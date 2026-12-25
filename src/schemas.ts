// SPDX-License-Identifier: Apache-2.0
// The file-format contract shared by the CLI, the generators and the MCP server.
// JSON Schema files in schemas/ are generated from these with `mess-skills schemas`;
// the Kotlin build is expected to pass the same schemas.
import * as z from "zod";

const digest = z.string().regex(/^sha256:[0-9a-f]{64}$/);
const semver = z.string().regex(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/);
const kebab = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const skillId = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*$/);
const lifecycle = z.enum(["active", "deprecated", "archived", "revoked", "yanked"]);
const risk = z.object({
  level: z.enum(["low", "medium", "high"]),
  classes: z.array(z.enum(["instruction-only", "shell-execution", "network-access", "credential-access"])).min(1),
  scripts: z.array(z.string()),
});

export const SkillsPolicySchema = z.object({
  apiVersion: z.string(),
  kind: z.literal("SkillsPolicy"),
  registry: z.object({ name: kebab, owner: z.object({ name: z.string().min(1), email: z.string().optional() }), homepage: z.string().optional(), repository: z.string().optional() }),
  groups: z.record(z.string(), z.object({ description: z.string(), idpGroup: z.string().optional() })),
  namespaces: z.record(kebab, z.object({ owner: z.string().min(1), reviewers: z.array(z.string()).min(1), description: z.string().optional() })),
  skills: z.record(skillId, z.object({
    audiences: z.array(z.string()).min(1),
    status: lifecycle,
    channel: z.enum(["stable", "beta"]).optional(),
    approvedBy: z.array(z.string()).optional(),
    reason: z.string().optional(),
    decidedBy: z.string().optional(),
    decidedAt: z.string().optional(),
    replacedBy: skillId.optional(),
    pin: semver.optional(),
    ownerTransfer: z.object({ from: z.string().min(1), to: z.string().min(1), approvedBy: z.array(z.string().min(1)).min(2), reason: z.string().min(1) }).optional(),
  })),
}).meta({ title: "skills-registry SkillsPolicy" });

export const SkillReleaseSchema = z.object({
  apiVersion: z.string(),
  kind: z.literal("SkillRelease"),
  metadata: z.object({ createdAt: z.string(), specDigest: digest }),
  spec: z.object({
    id: skillId, namespace: kebab, name: kebab, version: semver, channel: z.enum(["stable", "beta"]),
    description: z.string().min(1).max(1024), license: z.string().optional(), compatibility: z.string().max(500).optional(),
    owner: z.string().min(1), author: z.string().optional(), audiences: z.array(z.string()).min(1), approvedBy: z.array(z.string()), risk,
    archive: z.object({ path: z.string(), format: z.literal("tar+gzip"), digest, size: z.number().int().nonnegative() }),
    skillMd: z.object({ digest, size: z.number().int().nonnegative() }),
    files: z.array(z.object({ path: z.string(), digest, size: z.number().int().nonnegative(), executable: z.boolean() })).min(1),
    source: z.object({ type: z.literal("git"), repository: z.string().optional(), commit: z.string().optional(), ref: z.string().optional(), path: z.string() }),
  }),
  status: z.object({ lifecycle, reason: z.string().optional(), changedAt: z.string().optional(), changedBy: z.string().optional() }),
}).meta({ title: "skills-registry SkillRelease" });

export const SkillIndexSchema = z.object({
  apiVersion: z.string(),
  kind: z.literal("SkillIndex"),
  registry: SkillsPolicySchema.shape.registry,
  groups: SkillsPolicySchema.shape.groups,
  generatedAt: z.string(),
  skills: z.array(z.object({
    id: skillId, namespace: kebab, name: kebab, description: z.string(), owner: z.string(), reviewers: z.array(z.string()),
    audiences: z.array(z.string()), status: lifecycle, reason: z.string().optional(), replacedBy: skillId.optional(),
    latest: semver.optional(), latestBeta: semver.optional(),
    versions: z.array(z.object({ version: semver, channel: z.enum(["stable", "beta"]), lifecycle, digest, createdAt: z.string(), risk: risk.shape.level })),
  })),
}).meta({ title: "skills-registry SkillIndex" });

export const KeySignatureSchema = z.object({
  mode: z.literal("key"), algorithm: z.enum(["ed25519", "ecdsa-p256-sha256"]), keyId: digest,
  payload: z.literal("spec.json"), payloadDigest: digest, signature: z.string().min(1),
}).meta({ title: "skills-registry key signature" });

export const TrustPolicySchema = z.object({
  keys: z.array(z.string()).optional(),
  keyless: z.array(z.object({ issuer: z.string().url(), identity: z.string().optional(), identityEmail: z.string().optional() })).optional(),
}).meta({ title: "skills-registry trust policy" });

export const SkillsLockSchema = z.object({
  apiVersion: z.string(),
  kind: z.literal("SkillsLock"),
  skills: z.array(z.object({
    id: skillId,
    version: semver,
    digest,
    registry: z.string().min(1),
    agents: z.array(z.enum(["agents", "claude"])).min(1),
    mode: z.enum(["symlink", "copy"]),
  })),
}).meta({ title: "skills-registry skills lockfile" });

export const SCHEMAS = {
  "skills-policy": SkillsPolicySchema,
  "skill-release": SkillReleaseSchema,
  "skill-index": SkillIndexSchema,
  "key-signature": KeySignatureSchema,
  "trust-policy": TrustPolicySchema,
  "skills-lock": SkillsLockSchema,
} as const;

export function jsonSchemas(): Record<string, unknown> {
  return Object.fromEntries(Object.entries(SCHEMAS).map(([k, s]) => [k, { $id: `https://mess.systems/schemas/skills-registry/v1alpha1/${k}.json`, ...z.toJSONSchema(s, { io: "input" }) }]));
}
