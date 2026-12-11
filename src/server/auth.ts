// SPDX-License-Identifier: Apache-2.0
// Bearer token verification against a JWKS (OIDC provider such as Keycloak, or the dev issuer).
// The server verifies tokens itself even behind agentgateway: defence in depth.
import { createLocalJWKSet, createRemoteJWKSet, jwtVerify, type JWTPayload, type JWTVerifyGetKey, type JSONWebKeySet } from "jose";
import { readFileSync } from "node:fs";

export interface AuthConfig {
  jwksUrl?: string;
  jwksFile?: string;
  issuer: string;
  audience: string;
  /** Claim with group names; dotted paths allowed, for example `realm_access.roles`. */
  groupsClaim: string;
}
export interface Principal { sub: string; name: string; idpGroups: string[]; clientId: string; scopes: string[]; exp?: number; token: string }

export class AuthError extends Error {}

export function makeVerifier(cfg: AuthConfig): (token: string) => Promise<Principal> {
  let keys: JWTVerifyGetKey;
  if (cfg.jwksUrl) keys = createRemoteJWKSet(new URL(cfg.jwksUrl));
  else if (cfg.jwksFile) keys = createLocalJWKSet(JSON.parse(readFileSync(cfg.jwksFile, "utf8")) as JSONWebKeySet);
  else throw new Error("configure --jwks-url or --jwks-file; there are no default credentials");
  return async (token) => {
    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(token, keys, { issuer: cfg.issuer, audience: cfg.audience, algorithms: ["ES256", "RS256", "EdDSA", "PS256"] }));
    } catch (e) {
      throw new AuthError((e as Error).message);
    }
    if (!payload.sub) throw new AuthError("token has no sub");
    const raw = cfg.groupsClaim.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), payload);
    const idpGroups = Array.isArray(raw) ? raw.filter((g): g is string => typeof g === "string").map((g) => g.replace(/^\//, "")) : [];
    const p = payload as JWTPayload & { preferred_username?: string; email?: string; azp?: string; client_id?: string; scope?: string };
    return {
      sub: payload.sub,
      name: p.preferred_username ?? p.email ?? payload.sub,
      idpGroups,
      clientId: p.azp ?? p.client_id ?? "unknown",
      scopes: (p.scope ?? "").split(" ").filter(Boolean),
      exp: payload.exp,
      token,
    };
  };
}
