// SPDX-License-Identifier: Apache-2.0
// Signing release specs. Two modes:
//  - keyless: Sigstore (Fulcio certificate from the CI OIDC token, Rekor entry), via sigstore-js;
//  - key: your own key for closed networks. ECDSA P-256 signatures are cosign-compatible
//    (`cosign verify-blob --key pub.pem --signature spec.json.sig --insecure-ignore-tlog spec.json`);
//    Ed25519 is also accepted.
import { createPrivateKey, createPublicKey, generateKeyPairSync, sign as cSign, verify as cVerify, type KeyObject } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { readJson, sha256, writeJson, writeText, UserError } from "./util.ts";
import { listReleases, logEvent, specBytes, type SkillRelease } from "./registry.ts";

export interface KeySignature {
  mode: "key";
  algorithm: "ed25519" | "ecdsa-p256-sha256";
  keyId: string;
  payload: "spec.json";
  payloadDigest: string;
  signature: string;
}

export interface TrustPolicy {
  /** PEM public keys trusted in key mode. */
  keys?: string[];
  /** Accepted keyless identities. */
  keyless?: { issuer: string; identity?: string; identityEmail?: string }[];
}

export function keyId(pub: KeyObject): string {
  return sha256(new Uint8Array(pub.export({ type: "spki", format: "der" })));
}
function algorithmOf(k: KeyObject): KeySignature["algorithm"] {
  if (k.asymmetricKeyType === "ed25519") return "ed25519";
  if (k.asymmetricKeyType === "ec" && k.asymmetricKeyDetails?.namedCurve === "prime256v1") return "ecdsa-p256-sha256";
  throw new UserError(`unsupported key type ${k.asymmetricKeyType}; use Ed25519 or ECDSA P-256`);
}

export function generateKeys(dir: string, type: "ecdsa-p256" | "ed25519" = "ecdsa-p256"): { privatePath: string; publicPath: string; keyId: string } {
  const { privateKey, publicKey } =
    type === "ed25519" ? generateKeyPairSync("ed25519") : generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const privatePath = join(dir, "signing-key.pem"), publicPath = join(dir, "signing-key.pub.pem");
  writeText(privatePath, privateKey.export({ type: "pkcs8", format: "pem" }) as string);
  writeText(publicPath, publicKey.export({ type: "spki", format: "pem" }) as string);
  return { privatePath, publicPath, keyId: keyId(publicKey) };
}

export function signWithKey(payload: Uint8Array, privatePem: string): KeySignature {
  const key = createPrivateKey(privatePem);
  const alg = algorithmOf(key);
  const sig = alg === "ed25519" ? cSign(null, payload, key) : cSign("sha256", payload, key);
  return { mode: "key", algorithm: alg, keyId: keyId(createPublicKey(key)), payload: "spec.json", payloadDigest: sha256(payload), signature: sig.toString("base64") };
}

export function verifyKeySignature(payload: Uint8Array, s: KeySignature, publicPems: string[]): { ok: boolean; reason: string } {
  if (sha256(payload) !== s.payloadDigest) return { ok: false, reason: "payload digest does not match the signature record" };
  for (const pem of publicPems) {
    const pub = createPublicKey(pem);
    if (keyId(pub) !== s.keyId) continue;
    const sig = Buffer.from(s.signature, "base64");
    const ok = s.algorithm === "ed25519" ? cVerify(null, payload, pub, sig) : cVerify("sha256", payload, pub, sig);
    return ok ? { ok: true, reason: `key ${s.keyId.slice(0, 19)}…` } : { ok: false, reason: "signature does not verify" };
  }
  return { ok: false, reason: `signing key ${s.keyId.slice(0, 19)}… is not trusted` };
}

export async function signKeyless(payload: Uint8Array, opts: { identityToken?: string; fulcioURL?: string; rekorURL?: string } = {}) {
  const { sign } = await import("sigstore");
  const identityToken = opts.identityToken ?? process.env.SIGSTORE_ID_TOKEN;
  if (!identityToken && !process.env.ACTIONS_ID_TOKEN_REQUEST_URL)
    throw new UserError("keyless signing needs an OIDC token: run in GitHub Actions with `id-token: write`, or set SIGSTORE_ID_TOKEN");
  return sign(Buffer.from(payload), { identityToken, fulcioURL: opts.fulcioURL, rekorURL: opts.rekorURL });
}

export async function verifyKeyless(payload: Uint8Array, bundle: unknown, trust: NonNullable<TrustPolicy["keyless"]>): Promise<{ ok: boolean; reason: string }> {
  const { verify } = await import("sigstore");
  let last = "no keyless identity is trusted";
  for (const t of trust) {
    try {
      await verify(bundle as never, Buffer.from(payload), {
        certificateIssuer: t.issuer,
        certificateIdentityURI: t.identity,
        certificateIdentityEmail: t.identityEmail,
      });
      return { ok: true, reason: `keyless ${t.identity ?? t.identityEmail ?? ""} (${t.issuer})` };
    } catch (e) {
      last = (e as Error).message;
    }
  }
  return { ok: false, reason: `keyless verification failed: ${last}` };
}

export interface SignOptions { registry: string; mode: "key" | "keyless"; keyPath?: string; force?: boolean }

export async function signRegistry(o: SignOptions): Promise<{ id: string; version: string; result: string }[]> {
  const out: { id: string; version: string; result: string }[] = [];
  const pem = o.mode === "key" ? readFileSync(o.keyPath ?? (() => { throw new UserError("--key is required in key mode"); })(), "utf8") : "";
  for (const { dir, release } of listReleases(o.registry)) {
    const sigPath = join(dir, "release.sig.json"), bundlePath = join(dir, "release.sigstore.json");
    if (!o.force && (existsSync(sigPath) || existsSync(bundlePath))) {
      out.push({ id: release.spec.id, version: release.spec.version, result: "already signed" });
      continue;
    }
    const payload = specBytes(release.spec);
    // spec.json must be exactly the signed bytes.
    writeText(join(dir, "spec.json"), payload);
    if (o.mode === "key") {
      const s = signWithKey(payload, pem);
      writeJson(sigPath, s);
      if (s.algorithm === "ecdsa-p256-sha256") writeText(join(dir, "spec.json.sig"), s.signature);
      logEvent(o.registry, { action: "sign", id: release.spec.id, version: release.spec.version, digest: release.metadata.specDigest, details: { mode: "key", keyId: s.keyId } });
    } else {
      const bundle = await signKeyless(payload);
      writeJson(bundlePath, bundle);
      logEvent(o.registry, { action: "sign", id: release.spec.id, version: release.spec.version, digest: release.metadata.specDigest, details: { mode: "keyless" } });
    }
    out.push({ id: release.spec.id, version: release.spec.version, result: "signed" });
  }
  return out;
}

export function loadTrust(path?: string): TrustPolicy {
  if (!path) return {};
  const t = readJson<TrustPolicy>(path);
  const base = path.replace(/[^/]+$/, "");
  return { ...t, keys: (t.keys ?? []).map((k) => (k.includes("BEGIN PUBLIC KEY") ? k : readFileSync(k.startsWith("/") ? k : base + k, "utf8"))) };
}

export interface ReleaseVerification { ok: boolean; mode?: "key" | "keyless"; reason: string }

/** Checks the archive against the spec digest, the spec against the signed bytes, and the signature against the trust policy. */
export async function verifyRelease(dir: string, trust: TrustPolicy): Promise<ReleaseVerification> {
  const release = readJson<SkillRelease>(join(dir, "release.json"));
  const payload = specBytes(release.spec);
  if (sha256(payload) !== release.metadata.specDigest) return { ok: false, reason: "release.json spec does not match its specDigest" };
  const archivePath = join(dir, release.spec.archive.path);
  if (!existsSync(archivePath)) return { ok: false, reason: "archive is missing" };
  if (sha256(new Uint8Array(readFileSync(archivePath))) !== release.spec.archive.digest) return { ok: false, reason: "archive digest does not match the release" };
  const sigPath = join(dir, "release.sig.json"), bundlePath = join(dir, "release.sigstore.json");
  if (existsSync(sigPath)) {
    if (!trust.keys?.length) return { ok: false, mode: "key", reason: "release is key-signed but no keys are trusted" };
    return { mode: "key", ...verifyKeySignature(payload, readJson<KeySignature>(sigPath), trust.keys) };
  }
  if (existsSync(bundlePath)) {
    if (!trust.keyless?.length) return { ok: false, mode: "keyless", reason: "release is keyless-signed but no identities are trusted" };
    return { mode: "keyless", ...(await verifyKeyless(payload, readJson(bundlePath), trust.keyless)) };
  }
  return { ok: false, reason: "release is not signed" };
}
