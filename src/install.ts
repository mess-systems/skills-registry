// SPDX-License-Identifier: Apache-2.0
// Verified local installer: add / install / list / remove.
// Skills are verified against the trust policy before they touch agent directories,
// extracted into a canonical store (.mess-skills/store/<ns>/<skill>/<version>/),
// then symlinked (default) or copied (--copy) into .agents/skills/ and/or .claude/skills/.
// A deterministic skills-lock.json pins id, version, digest, registry, agents and mode.
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, cpSync, writeFileSync, chmodSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve, dirname, isAbsolute } from "node:path";
import { execFileSync } from "node:child_process";
import { readTarGz } from "./tar.ts";
import { loadIndex, releaseDir, servedVersion, specBytes, type SkillIndex, type SkillRelease } from "./registry.ts";
import { loadTrust, verifyRelease, verifyKeySignature, verifyKeyless, type TrustPolicy, type KeySignature } from "./sign.ts";
import { readJson, sha256, writeJson, UserError } from "./util.ts";

export const API_VERSION = "skills.mess.systems/v1alpha1";

export type AgentTarget = "agents" | "claude";
export type InstallMode = "symlink" | "copy";

export interface LockEntry {
  id: string;
  version: string;
  digest: string;
  registry: string;
  agents: AgentTarget[];
  mode: InstallMode;
}

export interface SkillsLock {
  apiVersion: string;
  kind: "SkillsLock";
  skills: LockEntry[];
}

export interface AddOptions {
  projectDir: string;
  registry?: string;
  trust?: TrustPolicy;
  trustPath?: string;
  agents: AgentTarget[];
  global: boolean;
  copy: boolean;
  lockPath?: string;
  allowUnsigned: boolean;
}

export interface InstallOptions {
  projectDir: string;
  trust?: TrustPolicy;
  trustPath?: string;
  lockPath: string;
  allowUnsigned: boolean;
}

export interface ListOptions {
  projectDir: string;
  global: boolean;
  lockPath?: string;
}

export interface RemoveOptions {
  projectDir: string;
  global: boolean;
  lockPath?: string;
}

export interface AddOutcome {
  id: string;
  version: string;
  digest: string;
  storeDir: string;
  targets: string[];
}

export interface ListEntry {
  id: string;
  version: string;
  agents: AgentTarget[];
  targetDirs: string[];
  inLock: boolean;
  lockMatch: boolean | undefined;
  storePresent: boolean;
}

// ---------------------------------------------------------------------------
// Agent directory resolution
// ---------------------------------------------------------------------------

const AGENT_DIRS: Record<AgentTarget, string> = {
  agents: ".agents/skills",
  claude: ".claude/skills",
};

export function agentDir(projectDir: string, agent: AgentTarget, global: boolean): string {
  const sub = AGENT_DIRS[agent];
  return global ? join(homedir(), sub) : join(projectDir, sub);
}

export function storeDir(projectDir: string, global: boolean): string {
  return global ? join(homedir(), ".mess-skills", "store") : join(projectDir, ".mess-skills", "store");
}

export function defaultLockPath(projectDir: string, global: boolean): string | undefined {
  return global ? undefined : join(projectDir, "skills-lock.json");
}

// ---------------------------------------------------------------------------
// Lockfile
// ---------------------------------------------------------------------------

export function emptyLock(): SkillsLock {
  return { apiVersion: API_VERSION, kind: "SkillsLock", skills: [] };
}

export function loadLock(path: string): SkillsLock {
  if (!existsSync(path)) return emptyLock();
  const lock = readJson<SkillsLock>(path);
  if (lock.kind !== "SkillsLock") throw new UserError(`${path}: kind must be SkillsLock`);
  return lock;
}

export function writeLock(path: string, lock: SkillsLock): void {
  const sorted: SkillsLock = {
    apiVersion: API_VERSION,
    kind: "SkillsLock",
    skills: [...lock.skills].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
  };
  writeJson(path, sorted);
}

function upsertLock(lock: SkillsLock, entry: LockEntry): SkillsLock {
  return { ...lock, skills: [...lock.skills.filter((s) => s.id !== entry.id), entry] };
}

function removeFromLock(lock: SkillsLock, id: string): SkillsLock {
  return { ...lock, skills: lock.skills.filter((s) => s.id !== id) };
}

// ---------------------------------------------------------------------------
// Registry resolution: local path, file://, https://, git URL, env, config
// ---------------------------------------------------------------------------

export interface ResolvedRegistry {
  /** Local directory containing index.json and releases/. */
  dir: string;
  /** Canonical registry identifier recorded in the lockfile. */
  id: string;
  /** True when the registry is served over HTTPS and files must be fetched. */
  remote: boolean;
  /** Temporary directory to clean up (git clones, HTTPS mirrors), if any. */
  tempDir?: string;
}

export function readProjectConfig(projectDir: string): { registry?: string; trust?: string } {
  const p = join(projectDir, ".mess-skills.json");
  if (!existsSync(p)) return {};
  try {
    return readJson<{ registry?: string; trust?: string }>(p);
  } catch {
    return {};
  }
}

export function resolveRegistry(spec: string | undefined, projectDir: string): ResolvedRegistry {
  const raw = spec ?? process.env.MESS_SKILLS_REGISTRY ?? readProjectConfig(projectDir).registry ?? defaultRegistryDir(projectDir);
  if (!raw) throw new UserError('no registry: pass --registry <path-or-url>, set MESS_SKILLS_REGISTRY, or add "registry" to .mess-skills.json');

  // Git URL: clone into a temporary directory.
  if (/^(https?:\/\/.+\.git|git@|ssh:\/\/)/.test(raw)) {
    const tempDir = join(tmpdir(), `mess-skills-registry-${process.pid}-${Date.now()}`);
    mkdirSync(tempDir, { recursive: true });
    try {
      execFileSync("git", ["clone", "--depth", "1", raw, tempDir], { stdio: "pipe" });
    } catch (e) {
      rmSync(tempDir, { recursive: true, force: true });
      throw new UserError(`cannot clone registry ${raw}: ${(e as Error).message}`);
    }
    return { dir: findRegistryDir(tempDir), id: raw, remote: false, tempDir };
  }

  // HTTPS static registry root (serves index.json + release artifacts).
  if (/^https?:\/\//.test(raw)) {
    return { dir: "", id: raw.replace(/\/$/, ""), remote: true };
  }

  // Local path or file:// URL.
  const path = raw.startsWith("file://") ? raw.slice("file://".length) : raw;
  const dir = isAbsolute(path) ? path : resolve(projectDir, path);
  if (!existsSync(dir)) throw new UserError(`registry not found: ${dir}`);
  return { dir: findRegistryDir(dir), id: dir, remote: false };
}

function findRegistryDir(root: string): string {
  if (existsSync(join(root, "index.json"))) return root;
  if (existsSync(join(root, "registry", "index.json"))) return join(root, "registry");
  return root;
}

/** Default registry: the local registry/ directory of the project, when it exists. */
function defaultRegistryDir(projectDir: string): string | undefined {
  const dir = join(projectDir, "registry");
  return existsSync(dir) ? dir : undefined;
}

export function resolveTrustPath(spec: string | undefined, projectDir: string, registryDir: string): string | undefined {
  const raw = spec ?? process.env.MESS_SKILLS_TRUST ?? readProjectConfig(projectDir).trust;
  if (raw) return isAbsolute(raw) ? raw : resolve(projectDir, raw);
  if (!registryDir) return undefined;
  const candidate = join(registryDir, "trust.json");
  if (existsSync(candidate)) return candidate;
  const sibling = join(dirname(registryDir), "trust.json");
  if (existsSync(sibling)) return sibling;
  return undefined;
}

// ---------------------------------------------------------------------------
// Fetching release files from local or HTTPS registries
// ---------------------------------------------------------------------------

async function fetchRegistryFile(resolved: ResolvedRegistry, relPath: string): Promise<Uint8Array | undefined> {
  if (resolved.remote) {
    const url = `${resolved.id}/${relPath}`;
    const res = await fetch(url);
    if (res.status === 404) return undefined;
    if (!res.ok) throw new UserError(`fetch ${url}: HTTP ${res.status}`);
    return new Uint8Array(await res.arrayBuffer());
  }
  const p = join(resolved.dir, relPath);
  if (!existsSync(p)) return undefined;
  return new Uint8Array(readFileSync(p));
}

async function fetchRequired(resolved: ResolvedRegistry, relPath: string): Promise<Uint8Array> {
  const data = await fetchRegistryFile(resolved, relPath);
  if (!data) throw new UserError(`registry file not found: ${relPath} (registry: ${resolved.id})`);
  return data;
}

async function loadRemoteIndex(resolved: ResolvedRegistry): Promise<SkillIndex> {
  if (!resolved.remote) return loadIndex(resolved.dir);
  const data = await fetchRequired(resolved, "index.json");
  return JSON.parse(new TextDecoder().decode(data)) as SkillIndex;
}

// ---------------------------------------------------------------------------
// Verify a release (local or remote) against the trust policy
// ---------------------------------------------------------------------------

async function verifyOneRelease(
  resolved: ResolvedRegistry,
  id: string,
  version: string,
  trust: TrustPolicy,
  allowUnsigned: boolean,
): Promise<{ release: SkillRelease; archive: Uint8Array }> {
  const relPath = `releases/${id}/${version}`;
  const releaseJson = await fetchRequired(resolved, `${relPath}/release.json`);
  const release = JSON.parse(new TextDecoder().decode(releaseJson)) as SkillRelease;

  // Lifecycle gate: refuse revoked or yanked.
  const lifecycle = release.status?.lifecycle;
  if (lifecycle === "revoked" || lifecycle === "yanked") {
    const reason = release.status?.reason ? `: ${release.status.reason}` : "";
    throw new UserError(`${id}@${version} is ${lifecycle}${reason}; refused`);
  }

  const archive = await fetchRequired(resolved, `${relPath}/${release.spec.archive.path}`);
  if (sha256(archive) !== release.spec.archive.digest)
    throw new UserError(`${id}@${version}: archive digest does not match the signed spec; refused`);

  if (!resolved.remote) {
    const v = await verifyRelease(releaseDir(resolved.dir, id, version), trust);
    if (!v.ok && !allowUnsigned)
      throw new UserError(`${id}@${version}: signature verification failed: ${v.reason}; refused (pass --allow-unsigned only for local dev)`);
    return { release, archive };
  }

  // Remote: verify spec digest and signature from fetched files.
  const payload = specBytes(release.spec);
  if (sha256(payload) !== release.metadata.specDigest)
    throw new UserError(`${id}@${version}: spec digest mismatch; refused`);

  const sigData = await fetchRegistryFile(resolved, `${relPath}/release.sig.json`);
  if (sigData) {
    if (!trust.keys?.length) throw new UserError(`${id}@${version}: release is key-signed but no keys are trusted`);
    const sig = JSON.parse(new TextDecoder().decode(sigData)) as KeySignature;
    const r = verifyKeySignature(payload, sig, trust.keys);
    if (!r.ok) throw new UserError(`${id}@${version}: ${r.reason}`);
    return { release, archive };
  }

  const bundleData = await fetchRegistryFile(resolved, `${relPath}/release.sigstore.json`);
  if (bundleData) {
    if (!trust.keyless?.length) throw new UserError(`${id}@${version}: release is keyless-signed but no identities are trusted`);
    const bundle = JSON.parse(new TextDecoder().decode(bundleData));
    const r = await verifyKeyless(payload, bundle, trust.keyless);
    if (!r.ok) throw new UserError(`${id}@${version}: ${r.reason}`);
    return { release, archive };
  }

  if (!allowUnsigned) throw new UserError(`${id}@${version}: release is not signed; refused (pass --allow-unsigned only for local dev)`);
  return { release, archive };
}

// ---------------------------------------------------------------------------
// Store extraction with path-traversal guards
// ---------------------------------------------------------------------------

function extractToStore(archive: Uint8Array, release: SkillRelease, store: string): string {
  const entries = readTarGz(archive);
  const destDir = join(store, release.spec.id, release.spec.version);
  const prefix = `${release.spec.name}/`;
  for (const e of entries) {
    const normalized = e.path.replace(/^\.\//, "");
    if (normalized.startsWith("/") || normalized.split("/").includes(".."))
      throw new UserError(`${release.spec.id}@${release.spec.version}: unsafe path in archive: ${e.path}`);
  }
  rmSync(destDir, { recursive: true, force: true });
  mkdirSync(destDir, { recursive: true });
  for (const e of entries) {
    const normalized = e.path.replace(/^\.\//, "");
    const rel = normalized.startsWith(prefix) ? normalized.slice(prefix.length) : normalized;
    if (!rel) continue;
    const target = join(destDir, rel);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, e.data);
    if (e.executable) {
      try { chmodSync(target, 0o755); } catch { /* best effort */ }
    }
  }
  return destDir;
}

// ---------------------------------------------------------------------------
// Linking / copying into agent directories
// ---------------------------------------------------------------------------

function linkIntoAgents(storeSkillDir: string, skillName: string, projectDir: string, agents: AgentTarget[], global: boolean, mode: InstallMode): string[] {
  const targets: string[] = [];
  for (const agent of agents) {
    const dir = agentDir(projectDir, agent, global);
    mkdirSync(dir, { recursive: true });
    const link = join(dir, skillName);
    if (existsSync(link)) rmSync(link, { recursive: true, force: true });
    if (mode === "symlink") {
      symlinkSync(storeSkillDir, link, "dir");
    } else {
      cpSync(storeSkillDir, link, { recursive: true });
    }
    targets.push(link);
  }
  return targets;
}

function unlinkFromAgents(skillName: string, projectDir: string, agents: AgentTarget[], global: boolean): string[] {
  const removed: string[] = [];
  for (const agent of agents) {
    const link = join(agentDir(projectDir, agent, global), skillName);
    if (existsSync(link)) {
      rmSync(link, { recursive: true, force: true });
      removed.push(link);
    }
  }
  return removed;
}

// ---------------------------------------------------------------------------
// Public commands
// ---------------------------------------------------------------------------

/** Search catalog metadata only. Installation still verifies the chosen release. */
export async function searchSkills(query: string, registry: string | undefined, projectDir: string) {
  const resolved = resolveRegistry(registry, projectDir);
  try {
    const index = await loadRemoteIndex(resolved);
    const term = query.trim().toLowerCase();
    return index.skills.flatMap((entry) => {
      const version = servedVersion(entry);
      const { id, description } = entry;
      return version && `${id} ${description}`.toLowerCase().includes(term)
        ? [{ id, version, description }] : [];
    });
  } finally {
    if (resolved.tempDir) rmSync(resolved.tempDir, { recursive: true, force: true });
  }
}

export async function addSkill(id: string, versionSpec: string | undefined, opts: AddOptions): Promise<AddOutcome> {
  const resolved = resolveRegistry(opts.registry, opts.projectDir);
  try {
    const trustPath = resolveTrustPath(opts.trustPath, opts.projectDir, resolved.dir);
    const trust = opts.trust ?? (trustPath ? loadTrust(trustPath) : {});
    const index = await loadRemoteIndex(resolved);
    const entry = index.skills.find((s) => s.id === id);
    if (!entry) throw new UserError(`skill ${id} not found in registry ${resolved.id}`);
    if (entry.status === "revoked" || entry.status === "archived")
      throw new UserError(`skill ${id} is ${entry.status}${entry.reason ? `: ${entry.reason}` : ""}; refused`);

    const version = versionSpec ?? servedVersion(entry);
    if (!version) throw new UserError(`skill ${id} has no installable version (revoked, archived or yanked)`);

    const { release, archive } = await verifyOneRelease(resolved, id, version, trust, opts.allowUnsigned);
    const store = storeDir(opts.projectDir, opts.global);
    const skillStoreDir = extractToStore(archive, release, store);
    const mode: InstallMode = opts.copy ? "copy" : "symlink";
    const targets = linkIntoAgents(skillStoreDir, release.spec.name, opts.projectDir, opts.agents, opts.global, mode);

    const lockPath = opts.lockPath ?? defaultLockPath(opts.projectDir, opts.global);
    if (lockPath) {
      const lock = upsertLock(loadLock(lockPath), {
        id,
        version,
        digest: release.spec.archive.digest,
        registry: resolved.id,
        agents: opts.agents,
        mode,
      });
      writeLock(lockPath, lock);
    }

    return { id, version, digest: release.spec.archive.digest, storeDir: skillStoreDir, targets };
  } finally {
    if (resolved.tempDir) rmSync(resolved.tempDir, { recursive: true, force: true });
  }
}

export async function installFromLock(opts: InstallOptions): Promise<AddOutcome[]> {
  const lock = loadLock(opts.lockPath);
  const outcomes: AddOutcome[] = [];
  for (const entry of lock.skills) {
    const resolved = resolveRegistry(entry.registry, opts.projectDir);
    try {
      const trustPath = resolveTrustPath(opts.trustPath, opts.projectDir, resolved.dir);
      const trust = opts.trust ?? (trustPath ? loadTrust(trustPath) : {});
      const { release, archive } = await verifyOneRelease(resolved, entry.id, entry.version, trust, opts.allowUnsigned);
      if (release.spec.archive.digest !== entry.digest)
        throw new UserError(`${entry.id}@${entry.version}: digest ${release.spec.archive.digest} differs from lockfile ${entry.digest}; refused`);
      const store = storeDir(opts.projectDir, false);
      const skillStoreDir = extractToStore(archive, release, store);
      const targets = linkIntoAgents(skillStoreDir, release.spec.name, opts.projectDir, entry.agents, false, entry.mode);
      outcomes.push({ id: entry.id, version: entry.version, digest: entry.digest, storeDir: skillStoreDir, targets });
    } finally {
      if (resolved.tempDir) rmSync(resolved.tempDir, { recursive: true, force: true });
    }
  }
  return outcomes;
}

export function listInstalled(opts: ListOptions): ListEntry[] {
  const lockPath = opts.lockPath ?? defaultLockPath(opts.projectDir, opts.global);
  const lock = lockPath ? loadLock(lockPath) : emptyLock();
  const store = storeDir(opts.projectDir, opts.global);
  const byId = new Map<string, ListEntry>();

  for (const entry of lock.skills) {
    const skillName = entry.id.split("/")[1]!;
    const targetDirs = entry.agents.map((a) => join(agentDir(opts.projectDir, a, opts.global), skillName));
    const storePresent = existsSync(join(store, entry.id, entry.version));
    const allPresent = targetDirs.every((d) => existsSync(d));
    byId.set(entry.id, {
      id: entry.id,
      version: entry.version,
      agents: entry.agents,
      targetDirs,
      inLock: true,
      lockMatch: storePresent && allPresent,
      storePresent,
    });
  }

  if (existsSync(store)) {
    for (const ns of readdirSync(store).sort()) {
      const nsDir = join(store, ns);
      if (!lstatSync(nsDir).isDirectory()) continue;
      for (const name of readdirSync(nsDir).sort()) {
        const id = `${ns}/${name}`;
        if (byId.has(id)) continue;
        const nameDir = join(nsDir, name);
        if (!lstatSync(nameDir).isDirectory()) continue;
        for (const ver of readdirSync(nameDir).sort()) {
          byId.set(id, { id, version: ver, agents: [], targetDirs: [], inLock: false, lockMatch: undefined, storePresent: true });
        }
      }
    }
  }

  return [...byId.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export function removeSkill(id: string, opts: RemoveOptions): { removed: string[]; lock: SkillsLock } {
  const lockPath = opts.lockPath ?? defaultLockPath(opts.projectDir, opts.global);
  const lock = lockPath ? loadLock(lockPath) : emptyLock();
  const entry = lock.skills.find((s) => s.id === id);
  const skillName = id.split("/")[1]!;

  const agents = entry?.agents ?? (["agents", "claude"] as AgentTarget[]);
  const removed = unlinkFromAgents(skillName, opts.projectDir, agents, opts.global);

  const store = storeDir(opts.projectDir, opts.global);
  const storeSkillDir = join(store, id);
  if (existsSync(storeSkillDir)) rmSync(storeSkillDir, { recursive: true, force: true });

  const nextLock = removeFromLock(lock, id);
  if (lockPath) writeLock(lockPath, nextLock);

  return { removed, lock: nextLock };
}
