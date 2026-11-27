// SPDX-License-Identifier: Apache-2.0
import type { LoadedSkill } from "./skill.ts";
import { scanSkill, type ScanResult } from "./scan.ts";
import type { Policy } from "./policy.ts";
import { isSemver } from "./util.ts";

export const LIMITS = {
  nameMax: 64,
  descriptionMax: 1024,
  compatibilityMax: 500,
  skillMdLinesRecommended: 500,
  /** Matches the MCP TypeScript SDK SKILL_LIMITS defaults. */
  filesMax: 512,
  bytesMax: 16 * 1024 * 1024,
};
const KNOWN_FIELDS = new Set(["name", "description", "license", "compatibility", "metadata", "allowed-tools"]);
export const NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface ValidationResult {
  id: string;
  version?: string;
  errors: string[];
  warnings: string[];
  scan: ScanResult;
}

export function validateName(name: unknown, dirName: string): string[] {
  const e: string[] = [];
  if (typeof name !== "string" || !name.length) return ["frontmatter: name is required"];
  if (name.length > LIMITS.nameMax) e.push(`frontmatter: name is longer than ${LIMITS.nameMax} characters`);
  if (name.includes("/") || name.includes(":") || name.includes(".")) e.push("frontmatter: name must not carry a namespace prefix (VS Code silently skips such skills); the namespace lives in the plugin name");
  else if (/[A-Z]/.test(name)) e.push("frontmatter: name must be lowercase");
  else if (name.startsWith("-") || name.endsWith("-")) e.push("frontmatter: name must not start or end with a hyphen");
  else if (name.includes("--")) e.push("frontmatter: name must not contain consecutive hyphens");
  else if (!NAME_RE.test(name)) e.push("frontmatter: name may contain only a-z, 0-9 and hyphens");
  if (name !== dirName) e.push(`frontmatter: name "${name}" must match the directory name "${dirName}"`);
  return e;
}

export function validateSkill(skill: LoadedSkill, policy?: Policy): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const fm = skill.frontmatter;
  if (skill.frontmatterError) errors.push(skill.frontmatterError);
  else {
    errors.push(...validateName(fm.name, skill.dirName));
    if (typeof fm.description !== "string" || !fm.description.trim()) errors.push("frontmatter: description is required");
    else {
      if (fm.description.length > LIMITS.descriptionMax) errors.push(`frontmatter: description is longer than ${LIMITS.descriptionMax} characters`);
      if (fm.description.length < 40) warnings.push("frontmatter: description is short; say what the skill does and when to use it");
    }
    if (fm.compatibility !== undefined && (typeof fm.compatibility !== "string" || !fm.compatibility.length || fm.compatibility.length > LIMITS.compatibilityMax))
      errors.push(`frontmatter: compatibility must be 1-${LIMITS.compatibilityMax} characters`);
    if (fm.license !== undefined && typeof fm.license !== "string") errors.push("frontmatter: license must be a string");
    if (fm["allowed-tools"] !== undefined && typeof fm["allowed-tools"] !== "string") errors.push("frontmatter: allowed-tools must be a space-separated string");
    if (fm.metadata !== undefined) {
      if (!fm.metadata || typeof fm.metadata !== "object" || Array.isArray(fm.metadata)) errors.push("frontmatter: metadata must be a mapping");
      else for (const [k, v] of Object.entries(fm.metadata)) if (typeof v !== "string") errors.push(`frontmatter: metadata.${k} must be a string (quote numbers like "1.0")`);
    }
    for (const k of Object.keys(fm)) if (!KNOWN_FIELDS.has(k)) warnings.push(`frontmatter: unknown field "${k}" (clients may ignore it)`);
    if (!skill.version) errors.push('frontmatter: metadata.version is required by skills-registry (semver, for example "1.0.0")');
    else if (!isSemver(skill.version)) errors.push(`frontmatter: metadata.version "${skill.version}" is not semver`);
    const lines = skill.body.split("\n").length;
    if (lines > LIMITS.skillMdLinesRecommended) warnings.push(`SKILL.md body has ${lines} lines; keep it under ${LIMITS.skillMdLinesRecommended} and move detail to references/`);
    if (!skill.body.trim()) warnings.push("SKILL.md has no instructions after the frontmatter");
  }
  let bytes = 0;
  for (const f of skill.files) {
    if (f.kind !== "file") errors.push(`${f.path}: ${f.kind === "symlink" ? "symlinks" : "special files"} are not allowed`);
    if (!/^[A-Za-z0-9._\-/]+$/.test(f.path)) errors.push(`${f.path}: file names may use only A-Z a-z 0-9 . _ - /`);
    if (f.path.split("/").some((p) => p.startsWith(".") && p !== ".gitkeep")) warnings.push(`${f.path}: hidden file will be published`);
    bytes += f.size;
  }
  if (skill.files.length > LIMITS.filesMax) errors.push(`skill has ${skill.files.length} files; limit is ${LIMITS.filesMax}`);
  if (bytes > LIMITS.bytesMax) errors.push(`skill has ${bytes} bytes; limit is ${LIMITS.bytesMax}`);

  const scan = scanSkill(skill);
  for (const f of scan.findings) {
    const msg = `${f.file}:${f.line}: ${f.message} [${f.rule}]`;
    if (f.severity === "error") errors.push(msg);
    else if (f.severity === "warning") warnings.push(msg);
  }
  for (const s of scan.scripts) {
    const ref = skill.body.includes(s) || skill.body.includes(s.split("/").pop()!);
    if (!ref) warnings.push(`${s}: script is not mentioned in SKILL.md; reviewers cannot tell when it runs`);
  }

  if (policy) {
    const p = policy.skills[skill.id];
    if (!(skill.namespace in policy.namespaces)) errors.push(`policy: namespace "${skill.namespace}" is not defined`);
    if (!p) errors.push(`policy: skill "${skill.id}" has no entry in skills-policy (audiences, status)`);
  }
  return { id: skill.id, version: skill.version, errors, warnings, scan };
}
