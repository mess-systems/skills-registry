// SPDX-License-Identifier: Apache-2.0
// Loading a skill directory in the Agent Skills format (https://agentskills.io/specification).
import { readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parse as parseYaml } from "yaml";
import { walk, type WalkedFile, UserError } from "./util.ts";

export interface SkillFrontmatter {
  name?: unknown;
  description?: unknown;
  license?: unknown;
  compatibility?: unknown;
  metadata?: unknown;
  "allowed-tools"?: unknown;
  [k: string]: unknown;
}

export interface LoadedSkill {
  /** `<namespace>/<name>` */
  id: string;
  namespace: string;
  /** Directory name (must equal frontmatter name). */
  dirName: string;
  dir: string;
  frontmatter: SkillFrontmatter;
  frontmatterError?: string;
  body: string;
  files: WalkedFile[];
  version?: string;
}

export function splitFrontmatter(text: string): { yaml?: string; body: string } {
  const t = text.replace(/^\uFEFF/, "");
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(t);
  if (!m) return { body: t };
  return { yaml: m[1], body: m[2] ?? "" };
}

export function loadSkill(dir: string, namespace: string): LoadedSkill {
  const dirName = basename(dir);
  const files = walk(dir);
  let frontmatter: SkillFrontmatter = {};
  let frontmatterError: string | undefined;
  let body = "";
  const skillMd = files.find((f) => f.path === "SKILL.md" && f.kind === "file");
  if (!skillMd) frontmatterError = "SKILL.md is missing";
  else {
    const { yaml, body: b } = splitFrontmatter(readFileSync(skillMd.abs, "utf8"));
    body = b;
    if (yaml === undefined) frontmatterError = "SKILL.md has no YAML frontmatter";
    else {
      try {
        const parsed = parseYaml(yaml);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) frontmatterError = "frontmatter is not a mapping";
        else frontmatter = parsed as SkillFrontmatter;
      } catch (e) {
        frontmatterError = `frontmatter is not valid YAML: ${(e as Error).message.split("\n")[0]}`;
      }
    }
  }
  const md = frontmatter.metadata as Record<string, unknown> | undefined;
  const version = md && typeof md === "object" && typeof md.version === "string" ? md.version : undefined;
  return { id: `${namespace}/${dirName}`, namespace, dirName, dir, frontmatter, frontmatterError, body, files, version };
}

/** Skills repository layout: `skills/<namespace>/<skill>/SKILL.md`. */
export function discoverSkills(repoRoot: string): LoadedSkill[] {
  const root = join(repoRoot, "skills");
  const out: LoadedSkill[] = [];
  const seen = new Set<string>();
  for (const f of walk(root)) {
    const parts = f.path.split("/");
    if (parts.length >= 3 && parts[2] === "SKILL.md" && parts.length === 3) {
      const id = `${parts[0]}/${parts[1]}`;
      if (!seen.has(id)) {
        seen.add(id);
        out.push(loadSkill(join(root, parts[0]!, parts[1]!), parts[0]!));
      }
    }
  }
  if (!out.length) throw new UserError(`no skills found under ${root} (expected skills/<namespace>/<skill>/SKILL.md)`);
  return out;
}
