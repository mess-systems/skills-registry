// SPDX-License-Identifier: Apache-2.0
import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { buildSigned, makeRepo, build, tmp } from "./helpers.ts";
import { generateKeys, signRegistry, signWithKey, verifyKeySignature, verifyRelease, signKeyless, verifyKeyless } from "../src/sign.ts";
import { listReleases, releaseDir, specBytes } from "../src/registry.ts";
import { main } from "../src/cli.ts";

const repos: (() => void)[] = [];
afterAll(() => repos.forEach((c) => c()));
const repo = () => { const r = makeRepo(); repos.push(r.cleanup); return r; };

describe("own-key mode", () => {
  for (const type of ["ecdsa-p256", "ed25519"] as const) {
    test(`${type}: sign and verify payload`, () => {
      const k = generateKeys(tmp(), type);
      const payload = new TextEncoder().encode('{"a":1}');
      const s = signWithKey(payload, readFileSync(k.privatePath, "utf8"));
      expect(s.algorithm).toBe(type === "ed25519" ? "ed25519" : "ecdsa-p256-sha256");
      expect(verifyKeySignature(payload, s, [readFileSync(k.publicPath, "utf8")]).ok).toBe(true);
      expect(verifyKeySignature(new TextEncoder().encode('{"a":2}'), s, [readFileSync(k.publicPath, "utf8")]).ok).toBe(false);
    });
  }
  test("every release verifies with the trusted key", async () => {
    const r = repo();
    const { trust } = await buildSigned(r.repo);
    for (const { dir } of listReleases(r.registry)) expect(await verifyRelease(dir, trust)).toMatchObject({ ok: true, mode: "key" });
  });
  test("an untrusted key fails", async () => {
    const r = repo();
    await buildSigned(r.repo);
    const other = generateKeys(tmp());
    const [first] = listReleases(r.registry);
    const v = await verifyRelease(first!.dir, { keys: [readFileSync(other.publicPath, "utf8")] });
    expect(v.ok).toBe(false);
    expect(v.reason).toContain("not trusted");
  });
  test("a tampered archive fails", async () => {
    const r = repo();
    const { trust } = await buildSigned(r.repo);
    const dir = releaseDir(r.registry, "platform/changelog-summary", "0.3.0");
    const p = join(dir, "skill.tar.gz");
    const b = readFileSync(p); b[b.length - 5] ^= 0xff; writeFileSync(p, b);
    expect((await verifyRelease(dir, trust)).reason).toContain("archive digest");
  });
  test("a tampered spec fails", async () => {
    const r = repo();
    const { trust } = await buildSigned(r.repo);
    const dir = releaseDir(r.registry, "finance/token-spend-report", "1.0.0");
    const rel = JSON.parse(readFileSync(join(dir, "release.json"), "utf8"));
    rel.spec.audiences = ["everyone"];
    writeFileSync(join(dir, "release.json"), JSON.stringify(rel));
    expect((await verifyRelease(dir, trust)).ok).toBe(false);
  });
  test("lifecycle status is outside the signature: revoking keeps the signature valid", async () => {
    const r = repo();
    const { trust } = await buildSigned(r.repo);
    const dir = releaseDir(r.registry, "platform/changelog-summary", "0.3.0");
    const rel = JSON.parse(readFileSync(join(dir, "release.json"), "utf8"));
    rel.status = { lifecycle: "revoked", reason: "test" };
    writeFileSync(join(dir, "release.json"), JSON.stringify(rel));
    expect((await verifyRelease(dir, trust)).ok).toBe(true);
  });
  test("unsigned releases fail verify; CLI exits 1", async () => {
    const r = repo();
    build(r.repo);
    const [first] = listReleases(r.registry);
    expect((await verifyRelease(first!.dir, {})).reason).toBe("release is not signed");
    expect(await main(["verify", "--repo", r.repo])).toBe(1);
  });
  test("sign skips already signed releases", async () => {
    const r = repo();
    const { keyPath } = await buildSigned(r.repo);
    const again = await signRegistry({ registry: r.registry, mode: "key", keyPath });
    expect(again.every((x) => x.result === "already signed")).toBe(true);
  });
  const cosign = process.env.COSIGN_BIN ?? (spawnSync("sh", ["-c", "command -v cosign"]).stdout?.toString().trim() || "");
  test.skipIf(!cosign || !existsSync(cosign))("ECDSA signatures verify with cosign verify-blob", async () => {
    const r = repo();
    await buildSigned(r.repo);
    const dir = releaseDir(r.registry, "platform/review-requirements", "1.2.0");
    const res = spawnSync(cosign, ["verify-blob", "--key", join(r.repo, "keys", "signing-key.pub.pem"), "--signature", join(dir, "spec.json.sig"), "--insecure-ignore-tlog=true", join(dir, "spec.json")]);
    expect(res.stderr.toString()).toContain("Verified OK");
    expect(res.status).toBe(0);
  });
});

describe("keyless mode (Sigstore)", () => {
  test("without an OIDC token signing refuses with a clear message", async () => {
    const saved = process.env.SIGSTORE_ID_TOKEN; delete process.env.SIGSTORE_ID_TOKEN;
    const savedA = process.env.ACTIONS_ID_TOKEN_REQUEST_URL; delete process.env.ACTIONS_ID_TOKEN_REQUEST_URL;
    await expect(signKeyless(new Uint8Array([1]))).rejects.toThrow(/OIDC token/);
    if (saved) process.env.SIGSTORE_ID_TOKEN = saved;
    if (savedA) process.env.ACTIONS_ID_TOKEN_REQUEST_URL = savedA;
  });
  test("a keyless-signed release without trusted identities is rejected", async () => {
    const r = repo();
    build(r.repo);
    const dir = releaseDir(r.registry, "platform/review-requirements", "1.2.0");
    writeFileSync(join(dir, "release.sigstore.json"), "{}");
    expect((await verifyRelease(dir, {})).reason).toContain("no identities are trusted");
  });
  test("a forged bundle fails keyless verification", async () => {
    const v = await verifyKeyless(new Uint8Array([1, 2]), { mediaType: "application/vnd.dev.sigstore.bundle.v0.3+json" }, [{ issuer: "https://token.actions.githubusercontent.com", identity: "https://github.com/example-org/skills/.github/workflows/skills-release.yml@refs/heads/main" }]);
    expect(v.ok).toBe(false);
  });
  // Real keyless round trip: needs a Sigstore OIDC token (for example in GitHub Actions with id-token: write).
  test.skipIf(!process.env.SIGSTORE_ID_TOKEN && !process.env.ACTIONS_ID_TOKEN_REQUEST_URL)("sign and verify with Fulcio and Rekor", async () => {
    const payload = specBytes(listReleases((() => { const r = repo(); build(r.repo); return r.registry; })())[0]!.release.spec);
    const bundle = await signKeyless(payload);
    const issuer = process.env.SIGSTORE_TEST_ISSUER ?? "https://token.actions.githubusercontent.com";
    const identity = process.env.SIGSTORE_TEST_IDENTITY;
    const v = await verifyKeyless(payload, bundle, [{ issuer, identity }]);
    expect(v.ok).toBe(true);
  }, 60_000);
  // sigstore-js verification under Bun against a real public Sigstore bundle (npm provenance). Needs network.
  test.skipIf(process.env.MESS_SKILLS_OFFLINE === "1")("sigstore-js verifies a public bundle under Bun", async () => {
    let att: { attestations: { bundle: unknown }[] };
    try {
      const res = await fetch("https://registry.npmjs.org/-/npm/v1/attestations/sigstore@5.0.1", { signal: AbortSignal.timeout(8000) });
      if (!res.ok) return; // offline or blocked: nothing to check
      att = await res.json();
    } catch { return; }
    const { verify } = await import("sigstore");
    const signer = await verify(att.attestations.at(-1)!.bundle as never, { certificateIssuer: "https://token.actions.githubusercontent.com" });
    expect(signer.identity?.extensions?.issuer).toBe("https://token.actions.githubusercontent.com");
  }, 30_000);
});
