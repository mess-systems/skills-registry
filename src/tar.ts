// SPDX-License-Identifier: Apache-2.0
// Deterministic ustar archives: sorted entries, fixed mtime, uid/gid 0, no user names,
// modes normalised to 0644 or 0755. The same files always give the same bytes.
import { gzipSync, gunzipSync } from "node:zlib";

export interface TarEntry {
  path: string;
  data: Uint8Array;
  executable?: boolean;
}

const enc = new TextEncoder();

function octal(n: number, len: number): string {
  return n.toString(8).padStart(len - 1, "0") + "\0";
}

function header(path: string, size: number, mode: number): Uint8Array {
  const h = new Uint8Array(512);
  let name = path, prefix = "";
  if (enc.encode(path).length > 100) {
    const i = path.lastIndexOf("/", 155);
    if (i <= 0 || enc.encode(path.slice(i + 1)).length > 100) throw new Error(`path too long for ustar: ${path}`);
    prefix = path.slice(0, i);
    name = path.slice(i + 1);
  }
  const put = (s: string, off: number, len: number) => h.set(enc.encode(s).slice(0, len), off);
  put(name, 0, 100);
  put(octal(mode, 8), 100, 8);
  put(octal(0, 8), 108, 8);
  put(octal(0, 8), 116, 8);
  put(octal(size, 12), 124, 12);
  put(octal(0, 12), 136, 12);
  put("        ", 148, 8);
  put("0", 156, 1);
  put("ustar\0", 257, 6);
  put("00", 263, 2);
  put(prefix, 345, 155);
  let sum = 0;
  for (const b of h) sum += b;
  put(octal(sum, 7) + " ", 148, 8);
  return h;
}

export function createTar(entries: TarEntry[]): Uint8Array {
  const sorted = [...entries].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const chunks: Uint8Array[] = [];
  for (const e of sorted) {
    chunks.push(header(e.path, e.data.length, e.executable ? 0o755 : 0o644));
    chunks.push(e.data);
    const pad = (512 - (e.data.length % 512)) % 512;
    if (pad) chunks.push(new Uint8Array(pad));
  }
  chunks.push(new Uint8Array(1024));
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.length; }
  return out;
}

export function createTarGz(entries: TarEntry[]): Uint8Array {
  // zlib writes mtime 0 in the gzip header, so the output is stable.
  return new Uint8Array(gzipSync(createTar(entries), { level: 9 }));
}

export function readTar(tar: Uint8Array): TarEntry[] {
  const dec = new TextDecoder();
  const out: TarEntry[] = [];
  let off = 0;
  const str = (o: number, l: number) => dec.decode(tar.slice(o, o + l)).replace(/\0.*$/s, "");
  while (off + 512 <= tar.length) {
    const h = tar.slice(off, off + 512);
    if (h.every((b) => b === 0)) break;
    const name = str(off, 100);
    const prefix = str(off + 345, 155);
    const mode = parseInt(str(off + 100, 8), 8);
    const size = parseInt(str(off + 124, 12), 8);
    const type = str(off + 156, 1) || "0";
    off += 512;
    if (type === "0") out.push({ path: prefix ? `${prefix}/${name}` : name, data: tar.slice(off, off + size), executable: (mode & 0o111) !== 0 });
    off += Math.ceil(size / 512) * 512;
  }
  return out;
}

export const readTarGz = (gz: Uint8Array) => readTar(new Uint8Array(gunzipSync(gz)));
