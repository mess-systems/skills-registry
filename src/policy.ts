// SPDX-License-Identifier: Apache-2.0
// The skills-policy file: groups, namespace owners, per-skill audiences and lifecycle status.
// In a real deployment it lives in its own repository and changes only through pull requests.
import { readFileSync, writeFileSync } from "node:fs";
import { parseDocument, stringify } from "yaml";
import { UserError } from "./util.ts";

export type LifecycleStatus = "active" | "deprecated" | "archived" | "revoked" | "yanked";
export const STATUSES: LifecycleStatus[] = ["active", "deprecated", "archived", "revoked", "yanked"];
/** Special audience: every authenticated principal. */
export const EVERYONE = "everyone";

export interface GroupDef {
  description: string;
  /** Group name as it appears in the identity provider token claim. Defaults to the key. */
  idpGroup?: string;
}
export interface NamespaceDef {
  owner: string;
  reviewers: string[];
  description?: string;
}
export interface SkillPolicy {
  audiences: string[];
  status: LifecycleStatus;
  channel?: "stable" | "beta";
  approvedBy?: string[];
  reason?: string;
  decidedBy?: string;
  decidedAt?: string;
  /** Replacement skill id for deprecated or revoked skills. */
  replacedBy?: string;
  /** Admin rollback: serve this earlier stable version as latest (needs a reason). */
  pin?: string;
  /** Explicit owner transfer (SR-FR-REL-009): requires two distinct approvals and a reason. */
  ownerTransfer?: { from: string; to: string; approvedBy: string[]; reason: string };
}
export interface Policy {
  apiVersion: string;
  kind: "SkillsPolicy";
  registry: { name: string; owner: { name: string; email?: string }; homepage?: string; repository?: string };
  groups: Record<string, GroupDef>;
  namespaces: Record<string, NamespaceDef>;
  skills: Record<string, SkillPolicy>;
}

export function loadPolicy(path: string): Policy {
  let raw: unknown;
  try {
    raw = parseDocument(readFileSync(path, "utf8")).toJS();
  } catch (e) {
    throw new UserError(`cannot read policy ${path}: ${(e as Error).message}`);
  }
  const errors = checkPolicy(raw);
  if (errors.length) throw new UserError(`invalid policy ${path}:\n  - ${errors.join("\n  - ")}`);
  const p = raw as Policy;
  for (const s of Object.values(p.skills)) s.channel ??= "stable";
  return p;
}

export function checkPolicy(raw: unknown): string[] {
  const e: string[] = [];
  const p = raw as Partial<Policy>;
  if (!p || typeof p !== "object") return ["policy is not a mapping"];
  if (p.kind !== "SkillsPolicy") e.push("kind must be SkillsPolicy");
  if (!p.registry?.name || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.registry.name)) e.push("registry.name must be kebab-case");
  if (!p.registry?.owner?.name) e.push("registry.owner.name is required");
  const groups = p.groups ?? {};
  if (!p.groups || typeof p.groups !== "object") e.push("groups is required");
  if (!(EVERYONE in groups)) e.push(`groups must define "${EVERYONE}"`);
  const ns = p.namespaces ?? {};
  for (const [k, v] of Object.entries(ns)) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(k)) e.push(`namespace "${k}" must be kebab-case`);
    if (!v?.owner) e.push(`namespace "${k}" needs an owner`);
    if (!Array.isArray(v?.reviewers) || !v.reviewers.length) e.push(`namespace "${k}" needs at least one reviewer`);
  }
  for (const [id, s] of Object.entries(p.skills ?? {})) {
    const [n] = id.split("/");
    if (id.split("/").length !== 2) e.push(`skill key "${id}" must be <namespace>/<skill>`);
    else if (!(n! in ns)) e.push(`skill "${id}" uses unknown namespace "${n}"`);
    if (!Array.isArray(s?.audiences) || !s.audiences.length) e.push(`skill "${id}" needs audiences`);
    else for (const a of s.audiences) if (!(a in groups)) e.push(`skill "${id}" uses unknown group "${a}"`);
    if (!STATUSES.includes(s?.status as LifecycleStatus)) e.push(`skill "${id}" has invalid status "${s?.status}"`);
    if (s?.channel && !["stable", "beta"].includes(s.channel)) e.push(`skill "${id}" has invalid channel`);
    if (s?.pin !== undefined && (typeof s.pin !== "string" || !/^\d+\.\d+\.\d+$/.test(s.pin))) e.push(`skill "${id}" pin must be a stable semver version`);
    if (s?.pin && !s.reason) e.push(`skill "${id}" pins latest to ${s.pin} and needs a reason`);
    if ((s?.status === "revoked" || s?.status === "archived" || s?.status === "yanked") && !s.reason) e.push(`skill "${id}" is ${s.status} and needs a reason`);
    if (s?.ownerTransfer) {
      const t = s.ownerTransfer;
      if (!t.from || !t.to || !t.reason) e.push(`skill "${id}" ownerTransfer needs from, to and reason`);
      if (!Array.isArray(t.approvedBy) || new Set(t.approvedBy).size < 2) e.push(`skill "${id}" ownerTransfer needs at least two distinct approvers`);
    }
  }
  return e;
}

/** Maps token groups (IdP names) to policy group keys. */
export function principalGroups(policy: Policy, idpGroups: string[]): string[] {
  const out = new Set<string>([EVERYONE]);
  for (const [key, g] of Object.entries(policy.groups)) {
    if (idpGroups.includes(g.idpGroup ?? key)) out.add(key);
  }
  return [...out].sort();
}

export function canSee(audiences: string[], groups: string[]): boolean {
  return audiences.some((a) => groups.includes(a));
}

/** Edits one skill entry in place, keeping the rest of the YAML document (comments included). */
export function updateSkillPolicy(path: string, id: string, patch: Partial<SkillPolicy>): void {
  const doc = parseDocument(readFileSync(path, "utf8"));
  if (!doc.hasIn(["skills", id])) throw new UserError(`skill ${id} is not in the policy`);
  for (const [k, v] of Object.entries(patch)) if (v !== undefined) doc.setIn(["skills", id, k], v);
  writeFileSync(path, doc.toString());
}
export { stringify as yamlStringify };
