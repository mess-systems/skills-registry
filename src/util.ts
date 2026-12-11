// SPDX-License-Identifier: Apache-2.0
import { createHash } from "node:crypto";
import { lstatSync, readdirSync, readFileSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname, posix } from "node:path";

export const sha256 = (data: Uint8Array | string): string =>
  "sha256:" + createHash("sha256").update(data).digest("hex");

/** Canonical JSON: sorted object keys, no whitespace. Used for anything that is hashed or signed. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}
function sortKeys(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(v as object).sort()) {
      const x = (v as Record<string, unknown>)[k];
      if (x !== undefined) out[k] = sortKeys(x);
    }
    return out;
  }
  return v;
}

export function writeJson(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(sortKeys(value), null, 2) + "\n");
}
export function readJson<T = unknown>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}
export function writeText(path: string, text: string | Uint8Array): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

export interface WalkedFile {
  /** POSIX path relative to the walked root. */
  path: string;
  abs: string;
  kind: "file" | "symlink" | "other";
  executable: boolean;
  size: number;
}

/** Lists every entry below `root`, sorted, without following symlinks. */
export function walk(root: string): WalkedFile[] {
  const out: WalkedFile[] = [];
  const rec = (rel: string) => {
    const abs = rel ? join(root, rel) : root;
    for (const name of readdirSync(abs).sort()) {
      const r = rel ? posix.join(rel, name) : name;
      const a = join(root, r);
      const st = lstatSync(a);
      if (st.isDirectory()) rec(r);
      else if (st.isSymbolicLink()) out.push({ path: r, abs: a, kind: "symlink", executable: false, size: 0 });
      else if (st.isFile()) out.push({ path: r, abs: a, kind: "file", executable: (st.mode & 0o111) !== 0, size: st.size });
      else out.push({ path: r, abs: a, kind: "other", executable: false, size: 0 });
    }
  };
  if (existsSync(root)) rec("");
  return out.sort((x, y) => (x.path < y.path ? -1 : x.path > y.path ? 1 : 0));
}

const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;
export const isSemver = (v: string) => SEMVER.test(v);
export function compareSemver(a: string, b: string): number {
  const pa = SEMVER.exec(a), pb = SEMVER.exec(b);
  if (!pa || !pb) throw new Error(`not semver: ${!pa ? a : b}`);
  for (let i = 1; i <= 3; i++) {
    const d = Number(pa[i]) - Number(pb[i]);
    if (d) return d;
  }
  if (pa[4] === pb[4]) return 0;
  if (!pa[4]) return 1;
  if (!pb[4]) return -1;
  const xa = pa[4].split("."), xb = pb[4].split(".");
  for (let i = 0; i < Math.max(xa.length, xb.length); i++) {
    if (xa[i] === undefined) return -1;
    if (xb[i] === undefined) return 1;
    const na = /^\d+$/.test(xa[i]!), nb = /^\d+$/.test(xb[i]!);
    if (na && nb) { const d = Number(xa[i]) - Number(xb[i]); if (d) return d; }
    else if (xa[i] !== xb[i]) return xa[i]! < xb[i]! ? -1 : 1;
  }
  return 0;
}
export const isPrerelease = (v: string) => SEMVER.exec(v)?.[4] !== undefined;

/** Deterministic timestamp: SOURCE_DATE_EPOCH if set, otherwise now. */
export function nowIso(): string {
  const e = process.env.SOURCE_DATE_EPOCH;
  return (e ? new Date(Number(e) * 1000) : new Date()).toISOString();
}

export class UserError extends Error {}
