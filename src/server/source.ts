// SPDX-License-Identifier: Apache-2.0
// The skills the MCP server can serve, loaded from the Git-backed registry, and the
// per-request access check. Access is checked on skills/list, skills/get AND every
// resources/read; filtering the list alone is not protection (SKR-SEC-001).
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { skillEntry, type Skill, type SkillSource } from "@modelcontextprotocol/server/ext/skills";
import { loadIndex, releaseDir, servedVersion, type SkillIndex, type SkillRelease } from "../registry.ts";
import { verifyRelease, type TrustPolicy } from "../sign.ts";
import { readTarGz } from "../tar.ts";
import { readJson, sha256 } from "../util.ts";
import { canSee, EVERYONE } from "../policy.ts";
import type { AuditLog } from "./audit.ts";

export const META_KEY = "systems.mess.skills-registry/release";

interface Served {
  id: string;
  uri: string;
  prefix: string;
  audiences: string[];
  version: string;
  entry: Skill;
  files: Map<string, { data: Uint8Array; digest: string }>;
}

export interface CatalogState {
  served: Map<string, Served>;
  /** skill id -> reason, for revoked or archived skills: hidden and denied. */
  withdrawn: Map<string, string>;
  /** skill id -> reason, for releases that failed signature verification. */
  rejected: Map<string, string>;
  index: SkillIndex;
  loadedFrom: number;
}

export const indexMtime = (registry: string) => {
  const p = join(registry, "index.json");
  return existsSync(p) ? statSync(p).mtimeMs : 0;
};

export async function loadServable(registry: string, trust: TrustPolicy, opts: { allowUnsigned?: boolean } = {}): Promise<CatalogState> {
  const index = loadIndex(registry);
  const served = new Map<string, Served>();
  const withdrawn = new Map<string, string>();
  const rejected = new Map<string, string>();
  for (const e of index.skills) {
    const v = servedVersion(e);
    if (!v) { withdrawn.set(e.id, `${e.status}${e.reason ? `: ${e.reason}` : ""}`); continue; }
    const dir = releaseDir(registry, e.id, v);
    const ver = await verifyRelease(dir, trust);
    if (!ver.ok && !opts.allowUnsigned) { rejected.set(e.id, ver.reason); continue; }
    const rel = readJson<SkillRelease>(join(dir, "release.json"));
    if (rel.status.lifecycle === "revoked" || rel.status.lifecycle === "archived" || rel.status.lifecycle === "yanked") { withdrawn.set(e.id, rel.status.lifecycle); continue; }
    const record: Record<string, Uint8Array> = {};
    const files = new Map<string, { data: Uint8Array; digest: string }>();
    for (const f of readTarGz(new Uint8Array(readFileSync(join(dir, rel.spec.archive.path))))) {
      const path = f.path.slice(rel.spec.name.length + 1);
      const digest = sha256(f.data);
      const want = rel.spec.files.find((x) => x.path === path);
      if (!want || want.digest !== digest) throw new Error(`${e.id}@${v}: ${path} does not match its release manifest`);
      record[path] = f.data;
      files.set(path, { data: f.data, digest });
    }
    const base = await skillEntry(e.id, record);
    const entry: Skill = {
      ...base,
      _meta: {
        [META_KEY]: {
          id: e.id, version: v, channel: rel.spec.channel, owner: rel.spec.owner, lifecycle: rel.status.lifecycle,
          risk: rel.spec.risk, archiveDigest: rel.spec.archive.digest, specDigest: rel.metadata.specDigest, signature: ver.ok ? ver.reason : "unsigned (dev)",
        },
      },
    };
    served.set(entry.uri, { id: e.id, uri: entry.uri, prefix: entry.uri.replace(/SKILL\.md$/, ""), audiences: e.audiences, version: v, entry, files });
  }
  return { served, withdrawn, rejected, index, loadedFrom: indexMtime(registry) };
}


export interface Caller { principal: string; groups: string[]; requestId?: string | number }

/** Maps the token's IdP groups to policy groups. Everyone authenticated gets "everyone". */
export function callerGroups(index: SkillIndex, idpGroups: string[]): string[] {
  const out = new Set([EVERYONE]);
  for (const [k, g] of Object.entries(index.groups)) if (idpGroups.includes(g.idpGroup ?? k)) out.add(k);
  return [...out].sort();
}

function withdrawnFor(state: CatalogState, uri: string): string | undefined {
  const m = /^skill:\/\/([^/]+\/[^/]+)\//.exec(uri);
  if (!m) return undefined;
  return state.withdrawn.get(m[1]!) ?? (state.rejected.has(m[1]!) ? `signature: ${state.rejected.get(m[1]!)}` : undefined);
}

export function rbacSource(getState: () => CatalogState, caller: (ctx: unknown) => Caller, audit: AuditLog): SkillSource {
  return {
    async list(_params, ctx) {
      const c = caller(ctx);
      const state = getState();
      const visible = [...state.served.values()].filter((s) => canSee(s.audiences, c.groups));
      audit.write({ principal: c.principal, groups: c.groups, method: "skills/list", decision: "allow", count: visible.length, requestId: c.requestId });
      return { skills: visible.map((s) => s.entry) };
    },
    async get(uri, ctx) {
      const c = caller(ctx);
      const state = getState();
      const s = state.served.get(uri);
      if (!s) {
        const why = withdrawnFor(state, uri);
        audit.write({ principal: c.principal, groups: c.groups, method: "skills/get", uri, decision: why ? "deny" : "not-found", reason: why, requestId: c.requestId });
        return undefined;
      }
      if (!canSee(s.audiences, c.groups)) {
        audit.write({ principal: c.principal, groups: c.groups, method: "skills/get", uri, version: s.version, decision: "deny", reason: `audience ${s.audiences.join(",")}`, requestId: c.requestId });
        return undefined; // indistinguishable from "not served": no existence leak
      }
      audit.write({ principal: c.principal, groups: c.groups, method: "skills/get", uri, version: s.version, digest: s.files.get("SKILL.md")?.digest, decision: "allow", requestId: c.requestId });
      return s.entry;
    },
    async read(uri, ctx) {
      const c = caller(ctx);
      const state = getState();
      let s: Served | undefined;
      for (const x of state.served.values()) if (uri.startsWith(x.prefix)) { s = x; break; }
      if (!s) {
        const why = withdrawnFor(state, uri);
        audit.write({ principal: c.principal, groups: c.groups, method: "resources/read", uri, decision: why ? "deny" : "not-found", reason: why, requestId: c.requestId });
        return undefined;
      }
      if (!canSee(s.audiences, c.groups)) {
        audit.write({ principal: c.principal, groups: c.groups, method: "resources/read", uri, version: s.version, decision: "deny", reason: `audience ${s.audiences.join(",")}`, requestId: c.requestId });
        return undefined;
      }
      const f = s.files.get(uri.slice(s.prefix.length));
      if (!f) {
        audit.write({ principal: c.principal, groups: c.groups, method: "resources/read", uri, decision: "not-found", requestId: c.requestId });
        return undefined;
      }
      audit.write({ principal: c.principal, groups: c.groups, method: "resources/read", uri, version: s.version, digest: f.digest, decision: "allow", requestId: c.requestId });
      const text = isText(f.data) ? new TextDecoder().decode(f.data) : undefined;
      return text !== undefined ? { text, mimeType: mime(uri) } : { bytes: f.data, mimeType: "application/octet-stream" };
    },
  };
}

function isText(b: Uint8Array): boolean {
  if (b.includes(0)) return false;
  try { new TextDecoder("utf-8", { fatal: true }).decode(b); return true; } catch { return false; }
}
function mime(uri: string): string {
  if (uri.endsWith(".md")) return "text/markdown";
  if (uri.endsWith(".json")) return "application/json";
  if (/\.(sh|bash)$/.test(uri)) return "text/x-shellscript";
  if (uri.endsWith(".py")) return "text/x-python";
  return "text/plain";
}
