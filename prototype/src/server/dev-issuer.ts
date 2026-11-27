// SPDX-License-Identifier: Apache-2.0
// A local development token issuer. For demos and tests only: it writes a private key
// to disk. Production uses your OIDC provider's JWKS.
import { exportJWK, generateKeyPair, importJWK, SignJWT, type JWK } from "jose";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { writeJson, UserError } from "../util.ts";

export const DEV_ISSUER = "https://idp.example.com/realms/dev";
export const DEV_AUDIENCE = "skills-registry";

export async function initIssuer(dir: string): Promise<{ jwks: string }> {
  const { privateKey, publicKey } = await generateKeyPair("ES256", { extractable: true });
  const kid = `dev-${Date.now().toString(36)}`;
  const priv = { ...(await exportJWK(privateKey)), kid, alg: "ES256", use: "sig" };
  const pub = { ...(await exportJWK(publicKey)), kid, alg: "ES256", use: "sig" };
  writeJson(join(dir, "dev-issuer.private.jwk.json"), priv);
  writeJson(join(dir, "jwks.json"), { keys: [pub] });
  return { jwks: join(dir, "jwks.json") };
}

export async function issueToken(dir: string, o: { sub: string; groups: string[]; issuer?: string; audience?: string; ttlSeconds?: number; name?: string }): Promise<string> {
  const p = join(dir, "dev-issuer.private.jwk.json");
  if (!existsSync(p)) throw new UserError(`no dev issuer in ${dir}; run mess-skills dev-issuer init`);
  const jwk = JSON.parse(readFileSync(p, "utf8")) as JWK;
  const key = await importJWK(jwk, "ES256");
  return new SignJWT({ groups: o.groups, preferred_username: o.name ?? o.sub, azp: "mess-skills-dev" })
    .setProtectedHeader({ alg: "ES256", kid: jwk.kid! })
    .setSubject(o.sub)
    .setIssuer(o.issuer ?? DEV_ISSUER)
    .setAudience(o.audience ?? DEV_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${o.ttlSeconds ?? 3600}s`)
    .sign(key);
}
