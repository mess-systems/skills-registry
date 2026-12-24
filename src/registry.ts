// SPDX-License-Identifier: Apache-2.0
// Release store kept in Git: registry/releases/<namespace>/<skill>/<version>/.
// `spec` of a release is immutable and signed; `status` (lifecycle) is the only mutable part.
import { existsSync, readFileSync, readdirSync, appendFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, dirname } from "node:path";
import { createTarGz, readTarGz } from "./tar.ts";
import { canonicalJson, compareSemver, isPrerelease, nowIso, readJson, sha256, writeJson, writeText, UserError } from "./util.ts";
import type { LoadedSkill } from "./skill.ts";
import type { ValidationResult } from "./validate.ts";
import { EVERYONE, type LifecycleStatus, type Policy } from "./policy.ts";
import type { RiskClass, RiskLevel } from "./scan.ts";

export const API_VERSION = "skills.mess.systems/v1alpha1";

export interface FileDigest { path: string; digest: string; size: number; executable: boolean }

export interface SkillReleaseSpec {
  id: string;
  namespace: string;
  name: string;
  version: string;
  channel: "stable" | "beta";
  description: string;
  license?: string;
  compatibility?: string;
  owner: string;
  /** Who authored the release (SR-FR-LC-002); the author's own approval does not count. */
  author?: string;
  audiences: string[];
  approvedBy: string[];
  risk: { level: RiskLevel; classes: RiskClass[]; scripts: string[] };
  archive: { path: string; format: "tar+gzip"; digest: string; size: number };
  skillMd: { digest: string; size: number };
  files: FileDigest[];
  source: { type: "git"; repository?: string; commit?: string; ref?: string; path: string };
}

export interface SkillRelease {
  apiVersion: string;
  kind: "SkillRelease";
  metadata: { createdAt: string; specDigest: string };
  spec: SkillReleaseSpec;
  status: { lifecycle: LifecycleStatus; reason?: string; changedAt?: string; changedBy?: string };
}

export interface IndexEntry {
  id: string;
  namespace: string;
  name: string;
  description: string;
  owner: string;
  reviewers: string[];
  audiences: string[];
  status: LifecycleStatus;
  reason?: string;
  replacedBy?: string;
  latest?: string;
  latestBeta?: string;
  versions: { version: string; channel: string; lifecycle: LifecycleStatus; digest: string; createdAt: string; risk: RiskLevel }[];
}
export interface SkillIndex {
  apiVersion: string;
  kind: "SkillIndex";
  registry: Policy["registry"];
  groups: Policy["groups"];
  generatedAt: string;
  skills: IndexEntry[];
}

export interface GovernanceEvent {
  at: string;
  action: "release" | "release-unchanged" | "revoke" | "yank" | "status" | "sign" | "export" | "import" | "pin";
  actor: string;
  id: string;
  version?: string;
  digest?: string;
  reason?: string;
  details?: Record<string, unknown>;
}

export const releaseDir = (reg: string, id: string, version: string) => join(reg, "releases", id, version);

/** SR-FR-REL-001: release tags follow <namespace>/<skill>/v<semver>. */
export const SKILL_TAG_RE = /^([a-z0-9]+(?:-[a-z0-9]+)*)\/([a-z0-9]+(?:-[a-z0-9]+)*)\/v((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?)$/;

export function parseSkillTag(tag: string): { id: string; namespace: string; name: string; version: string } | undefined {
  const clean = tag.replace(/^refs\/tags\//, "");
  const m = SKILL_TAG_RE.exec(clean);
  if (!m) return undefined;
  return { namespace: m[1]!, name: m[2]!, id: `${m[1]}/${m[2]}`, version: m[3]! };
}
export const specBytes = (spec: SkillReleaseSpec) => new TextEncoder().encode(canonicalJson(spec));

export function actor(): string {
  return process.env.MESS_SKILLS_ACTOR || process.env.GITHUB_ACTOR || process.env.USER || "unknown";
}

/** Author of a release: MESS_SKILLS_AUTHOR (set by CI from the pull request author), otherwise the actor. */
export function releaseAuthor(): string {
  return process.env.MESS_SKILLS_AUTHOR || actor();
}

export function logEvent(reg: string, ev: Omit<GovernanceEvent, "at" | "actor"> & { actor?: string }): void {
  const p = join(reg, "governance.jsonl");
  mkdirSync(dirname(p), { recursive: true });
  appendFileSync(p, canonicalJson({ at: nowIso(), actor: actor(), ...ev }) + "\n");
}
export function readEvents(reg: string): GovernanceEvent[] {
  const p = join(reg, "governance.jsonl");
  if (!existsSync(p)) return [];
  return readFileSync(p, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
}

export function listReleases(reg: string): { dir: string; release: SkillRelease }[] {
  const root = join(reg, "releases");
  const out: { dir: string; release: SkillRelease }[] = [];
  if (!existsSync(root)) return out;
  for (const ns of readdirSync(root).sort())
    for (const name of readdirSync(join(root, ns)).sort())
      for (const ver of readdirSync(join(root, ns, name)).sort()) {
        const dir = join(root, ns, name, ver);
        if (existsSync(join(dir, "release.json"))) out.push({ dir, release: readJson<SkillRelease>(join(dir, "release.json")) });
      }
  return out;
}

export interface BuildOptions {
  registry: string;
  policy: Policy;
  repository?: string;
  commit?: string;
  ref?: string;
}
export interface BuildOutcome { id: string; version: string; result: "released" | "unchanged"; digest: string }

export function buildRelease(skill: LoadedSkill, v: ValidationResult, opts: BuildOptions): BuildOutcome {
  const pol = opts.policy.skills[skill.id]!;
  const ns = opts.policy.namespaces[skill.namespace]!;
  const version = skill.version!;
  const files: FileDigest[] = [];
  const entries = skill.files.map((f) => {
    const data = new Uint8Array(readFileSync(f.abs));
    files.push({ path: f.path, digest: sha256(data), size: data.length, executable: f.executable });
    return { path: `${skill.dirName}/${f.path}`, data, executable: f.executable };
  });
  const archive = createTarGz(entries);
  const digest = sha256(archive);
  const md = files.find((f) => f.path === "SKILL.md")!;
  const fm = skill.frontmatter;

  const dir = releaseDir(opts.registry, skill.id, version);
  const existingPath = join(dir, "release.json");
  if (existsSync(existingPath)) {
    const old = readJson<SkillRelease>(existingPath);
    if (old.spec.archive.digest !== digest) {
      throw new UserError(
        `${skill.id}@${version} is already released with digest ${old.spec.archive.digest}; the content now gives ${digest}. ` +
          `A released version never changes (SKR-FR-002): bump metadata.version in SKILL.md.`,
      );
    }
    logEvent(opts.registry, { action: "release-unchanged", id: skill.id, version, digest });
    return { id: skill.id, version, result: "unchanged", digest };
  }
  // SR-FR-REL-001: when building from a skill release tag, verify its format and match.
  if (opts.ref?.startsWith("refs/tags/") && opts.ref.slice("refs/tags/".length).includes("/")) {
    const parsed = parseSkillTag(opts.ref);
    if (!parsed) throw new UserError(`${skill.id}@${version}: tag "${opts.ref}" does not match <namespace>/<skill>/v<semver> (SR-FR-REL-001)`);
    if (parsed.id !== skill.id || parsed.version !== version)
      throw new UserError(`${skill.id}@${version}: tag "${opts.ref}" points to ${parsed.id}@${parsed.version} (SR-FR-REL-001)`);
  }

  // SKR-SEC-002 & SR-FR-REL-009: the owner of a skill is pinned to its previous release unless
  // an explicit ownerTransfer with two distinct approvals and a reason is recorded in policy.
  const previous = listReleases(opts.registry).filter((r) => r.release.spec.id === skill.id);
  const pinned = previous.at(-1)?.release.spec.owner;
  if (pinned && pinned !== ns.owner) {
    const t = pol.ownerTransfer;
    const ok = t && t.from === pinned && t.to === ns.owner && t.reason.trim().length > 0 && new Set(t.approvedBy).size >= 2;
    if (!ok)
      throw new UserError(`${skill.id}: owner changed from "${pinned}" to "${ns.owner}"; ownership transfer needs ownerTransfer in policy with reason and two distinct approvers (SKR-SEC-002, SR-FR-REL-009)`);
  }

  // SR-FR-LC-001: no release of an active or deprecated skill without a recorded approval.
  const approvers = pol.approvedBy ?? [];
  if ((pol.status === "active" || pol.status === "deprecated") && !approvers.length)
    throw new UserError(`${skill.id}@${version}: missing approval (approvedBy) in skills-policy (SR-FR-LC-001)`);

  // SR-FR-LC-002: the author cannot be the only approver of a release.
  const author = releaseAuthor();
  if (approvers.length && !approvers.some((a) => a !== author))
    throw new UserError(`${skill.id}@${version}: the author "${author}" is the only approver; an independent approval is required (SR-FR-LC-002)`);

  const spec: SkillReleaseSpec = {
    id: skill.id,
    namespace: skill.namespace,
    name: skill.dirName,
    version,
    channel: isPrerelease(version) ? "beta" : (pol.channel ?? "stable"),
    description: String(fm.description),
    license: typeof fm.license === "string" ? fm.license : undefined,
    compatibility: typeof fm.compatibility === "string" ? fm.compatibility : undefined,
    owner: ns.owner,
    author,
    audiences: [...pol.audiences].sort(),
    approvedBy: [...(pol.approvedBy ?? [])].sort(),
    risk: { level: v.scan.level, classes: v.scan.classes, scripts: v.scan.scripts },
    archive: { path: "skill.tar.gz", format: "tar+gzip", digest, size: archive.length },
    skillMd: { digest: md.digest, size: md.size },
    files,
    source: { type: "git", repository: opts.repository, commit: opts.commit, ref: opts.ref, path: `skills/${skill.id}` },
  };
  const release: SkillRelease = {
    apiVersion: API_VERSION,
    kind: "SkillRelease",
    metadata: { createdAt: nowIso(), specDigest: sha256(specBytes(spec)) },
    spec,
    status: { lifecycle: pol.status === "revoked" ? "revoked" : pol.status },
  };
  writeText(join(dir, "skill.tar.gz"), archive);
  writeText(join(dir, "spec.json"), specBytes(spec));
  writeJson(existingPath, release);
  logEvent(opts.registry, { action: "release", id: skill.id, version, digest, details: { owner: spec.owner, audiences: spec.audiences, risk: spec.risk.level } });
  return { id: skill.id, version, result: "released", digest };
}

/** Applies policy status to release status (policy wins for revoked, archived, deprecated). */
export function applyPolicyStatus(reg: string, policy: Policy): void {
  for (const { dir, release } of listReleases(reg)) {
    const p = policy.skills[release.spec.id];
    if (!p) continue;
    const cur = release.status.lifecycle;
    let next: LifecycleStatus = cur;
    if (p.status === "revoked") next = "revoked";
    else if (p.status === "yanked" && cur !== "revoked") next = "yanked";
    else if (cur !== "revoked" && cur !== "yanked") next = p.status; // a revoked or yanked version stays non-live
    if (next !== cur) {
      release.status = { lifecycle: next, reason: p.reason, changedAt: p.decidedAt ?? nowIso(), changedBy: p.decidedBy ?? actor() };
      writeJson(join(dir, "release.json"), release);
      logEvent(reg, { action: "status", id: release.spec.id, version: release.spec.version, reason: p.reason, details: { from: cur, to: next } });
    }
  }
}

export function writeIndex(reg: string, policy: Policy): SkillIndex {
  const previous = existsSync(join(reg, "index.json")) ? readJson<SkillIndex>(join(reg, "index.json")) : undefined;
  const byId = new Map<string, SkillRelease[]>();
  for (const { release } of listReleases(reg)) {
    const l = byId.get(release.spec.id) ?? [];
    l.push(release);
    byId.set(release.spec.id, l);
  }
  const skills: IndexEntry[] = [];
  for (const [id, rels] of [...byId.entries()].sort()) {
    rels.sort((a, b) => compareSemver(a.spec.version, b.spec.version));
    const p = policy.skills[id];
    const ns = policy.namespaces[rels[0]!.spec.namespace];
    const live = rels.filter((r) => r.status.lifecycle === "active" || r.status.lifecycle === "deprecated");
    const stable = live.filter((r) => r.spec.channel === "stable");
    const newest = rels[rels.length - 1]!;
    // SR-FR-REL-006: an admin may point latest to an earlier live stable version with an explicit pin and a reason.
    let latest = stable.at(-1)?.spec.version;
    if (p?.pin) {
      if (!stable.some((r) => r.spec.version === p.pin)) throw new UserError(`${id}: pin ${p.pin} is not a released active or deprecated stable version`);
      latest = p.pin;
      const before = previous?.skills.find((s) => s.id === id)?.latest;
      if (before !== latest) logEvent(reg, { action: "pin", id, version: latest, reason: p.reason, details: { from: before ?? null, to: latest } });
    }
    skills.push({
      id,
      namespace: newest.spec.namespace,
      name: newest.spec.name,
      description: newest.spec.description,
      owner: newest.spec.owner,
      reviewers: ns?.reviewers ?? [],
      audiences: p ? [...p.audiences].sort() : newest.spec.audiences,
      status: p?.status ?? newest.status.lifecycle,
      reason: p?.reason,
      replacedBy: p?.replacedBy,
      latest,
      latestBeta: live.filter((r) => r.spec.channel === "beta").at(-1)?.spec.version,
      versions: rels.map((r) => ({ version: r.spec.version, channel: r.spec.channel, lifecycle: r.status.lifecycle, digest: r.spec.archive.digest, createdAt: r.metadata.createdAt, risk: r.spec.risk.level })),
    });
  }
  const index: SkillIndex = { apiVersion: API_VERSION, kind: "SkillIndex", registry: policy.registry, groups: policy.groups, generatedAt: nowIso(), skills };
  writeJson(join(reg, "index.json"), index);
  return index;
}

const RELEASE_FILES = ["release.json", "spec.json", "skill.tar.gz"];

/** SR-FR-SRC-006: one archive with every file of a release directory (release, spec, archive, signatures). */
export function exportRelease(reg: string, id: string, version: string): Uint8Array {
  const dir = releaseDir(reg, id, version);
  if (!existsSync(join(dir, "release.json"))) throw new UserError(`no release ${id}@${version}`);
  const names = readdirSync(dir).filter((n) => !n.startsWith(".")).sort();
  const archive = createTarGz(names.map((n) => ({ path: n, data: new Uint8Array(readFileSync(join(dir, n))), executable: false })));
  logEvent(reg, { action: "export", id, version, digest: readJson<SkillRelease>(join(dir, "release.json")).spec.archive.digest });
  return archive;
}

export interface ImportOutcome { id: string; version: string; digest: string; result: "imported" | "unchanged" }

/** SR-FR-SRC-006: imports an exported release only when its archive and spec match the recorded digests. */
export function importRelease(reg: string, data: Uint8Array): ImportOutcome {
  let entries;
  try {
    entries = readTarGz(data);
  } catch (e) {
    throw new UserError(`not a release export: ${(e as Error).message}`);
  }
  const files = new Map(entries.map((e) => [e.path, e.data]));
  for (const n of RELEASE_FILES) if (!files.has(n)) throw new UserError(`not a release export: ${n} is missing`);
  const release = JSON.parse(new TextDecoder().decode(files.get("release.json"))) as SkillRelease;
  const { id, version } = release.spec;
  const archiveDigest = sha256(files.get("skill.tar.gz")!);
  if (archiveDigest !== release.spec.archive.digest)
    throw new UserError(`${id}@${version}: archive digest ${archiveDigest} differs from the recorded ${release.spec.archive.digest}; import refused`);
  const specFile = files.get("spec.json")!;
  if (sha256(specFile) !== release.metadata.specDigest || sha256(specBytes(release.spec)) !== release.metadata.specDigest)
    throw new UserError(`${id}@${version}: spec digest does not match the release; import refused`);
  const dir = releaseDir(reg, id, version);
  if (existsSync(join(dir, "release.json"))) {
    const have = readJson<SkillRelease>(join(dir, "release.json"));
    if (have.spec.archive.digest !== archiveDigest)
      throw new UserError(`${id}@${version} already exists with digest ${have.spec.archive.digest}; a released version never changes`);
    return { id, version, digest: archiveDigest, result: "unchanged" };
  }
  for (const [n, d] of files) writeText(join(dir, n), d);
  logEvent(reg, { action: "import", id, version, digest: archiveDigest });
  return { id, version, digest: archiveDigest, result: "imported" };
}

export function loadIndex(reg: string): SkillIndex {
  const p = join(reg, "index.json");
  if (!existsSync(p)) throw new UserError(`${p} not found; run mess-skills build first`);
  return readJson<SkillIndex>(p);
}

/** The release a client should get for a skill: latest stable, otherwise latest beta. */
export function servedVersion(e: IndexEntry): string | undefined {
  if (e.status === "revoked" || e.status === "archived" || e.status === "yanked") return undefined;
  return e.latest ?? e.latestBeta;
}

/** SR-FR-LC-001: mark one released version as yanked without rewriting its immutable spec. */
export function yankRelease(reg: string, id: string, version: string, reason: string): SkillRelease {
  const dir = releaseDir(reg, id, version);
  const p = join(dir, "release.json");
  if (!existsSync(p)) throw new UserError(`no release ${id}@${version}`);
  const rel = readJson<SkillRelease>(p);
  if (rel.status.lifecycle === "revoked") throw new UserError(`${id}@${version} is already revoked`);
  rel.status = { lifecycle: "yanked", reason, changedAt: nowIso(), changedBy: actor() };
  writeJson(p, rel);
  logEvent(reg, { action: "yank", id, version, digest: rel.spec.archive.digest, reason });
  return rel;
}

export interface PullRequestReportEntry {
  id: string;
  version?: string;
  change: "new" | "updated" | "unchanged";
  requiredApprovers: string[];
  approvedBy: string[];
  risk: RiskLevel;
  findings: string[];
  errors: string[];
}
export interface PullRequestReport {
  entries: PullRequestReportEntry[];
  externalScanners?: unknown;
}

/** SR-FR-LC-004: summarize what changes in a pull request, who must approve, and scanner findings. */
export function buildPullRequestReport(
  skills: LoadedSkill[],
  validations: ValidationResult[],
  policy: Policy,
  registry: string,
  scanReport?: unknown,
): PullRequestReport {
  const existing = new Map<string, SkillRelease[]>();
  for (const { release } of listReleases(registry)) {
    const arr = existing.get(release.spec.id) ?? [];
    arr.push(release);
    existing.set(release.spec.id, arr);
  }
  const entries: PullRequestReportEntry[] = skills.map((skill, i) => {
    const v = validations[i]!;
    const ns = policy.namespaces[skill.namespace];
    const pol = policy.skills[skill.id];
    const prev = (existing.get(skill.id) ?? []).sort((a, b) => compareSemver(a.spec.version, b.spec.version));
    const version = skill.version;
    let change: "new" | "updated" | "unchanged" = "new";
    if (prev.length && version && prev.some((r) => r.spec.version === version)) change = "unchanged";
    else if (prev.length) change = "updated";
    return {
      id: skill.id,
      version,
      change,
      requiredApprovers: ns?.reviewers ?? [],
      approvedBy: pol?.approvedBy ?? [],
      risk: v.scan.level,
      findings: v.warnings,
      errors: v.errors,
    };
  });
  return { entries, ...(scanReport !== undefined ? { externalScanners: scanReport } : {}) };
}

/** SR-FR-AUD-001: rebuild governance events from git history of registry releases. */
export function rebuildDecisionLog(repo: string, registryRel = "registry"): GovernanceEvent[] {
  let raw = "";
  try {
    raw = execFileSync(
      "git",
      ["-C", repo, "log", "--reverse", "--format=__COMMIT__%H%x09%aI%x09%an", "--name-status", "--", `${registryRel}/releases`],
      { encoding: "utf8" },
    );
  } catch (e) {
    throw new UserError(`cannot read git history in ${repo}: ${(e as Error).message}`);
  }
  const events: GovernanceEvent[] = [];
  const lastStatus = new Map<string, string>();
  let commit = "", at = "", who = "";
  for (const line of raw.split("\n")) {
    if (!line.trim()) continue;
    if (line.startsWith("__COMMIT__")) {
      const parts = line.slice("__COMMIT__".length).split("\t");
      commit = parts[0] ?? "";
      at = parts[1] ?? nowIso();
      who = parts[2] ?? "unknown";
      continue;
    }
    const [status, path] = line.split("\t");
    if (!path || !path.endsWith("/release.json")) continue;
    if (status !== "A" && status !== "M") continue;
    try {
      const rel = JSON.parse(execFileSync("git", ["-C", repo, "show", `${commit}:${path}`], { encoding: "utf8" })) as SkillRelease;
      const key = `${rel.spec.id}@${rel.spec.version}`;
      const prev = lastStatus.get(key);
      lastStatus.set(key, rel.status.lifecycle);
      if (!prev) {
        events.push({
          at: rel.metadata.createdAt || at,
          action: "release",
          actor: rel.spec.author ?? who,
          id: rel.spec.id,
          version: rel.spec.version,
          digest: rel.spec.archive.digest,
          details: { owner: rel.spec.owner, commit },
        });
      } else if (prev !== rel.status.lifecycle) {
        const lc = rel.status.lifecycle;
        events.push({
          at: rel.status.changedAt ?? at,
          action: lc === "revoked" ? "revoke" : lc === "yanked" ? "yank" : "status",
          actor: rel.status.changedBy ?? who,
          id: rel.spec.id,
          version: rel.spec.version,
          digest: rel.spec.archive.digest,
          reason: rel.status.reason,
          details: { from: prev, to: lc, commit },
        });
      }
    } catch {
      // Skip unreadable historical entries.
    }
  }
  return events;
}
export { EVERYONE };
