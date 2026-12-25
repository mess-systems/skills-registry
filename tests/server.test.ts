// SPDX-License-Identifier: Apache-2.0
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { SkillsClient } from "@modelcontextprotocol/client/ext/skills";
import { generateKeyPair, SignJWT } from "jose";
import { buildSigned, makeRepo, tmp } from "./helpers.ts";
import { startServer, type RunningServer } from "../src/server/server.ts";
import { DEV_AUDIENCE, DEV_ISSUER, initIssuer, issueToken } from "../src/server/dev-issuer.ts";
import { main } from "../src/cli.ts";
import { releaseDir } from "../src/registry.ts";
import type { AuditRecord } from "../src/server/audit.ts";

let r: ReturnType<typeof makeRepo>, srv: RunningServer, issuer: string, auditPath: string;
const tokens: Record<string, string> = {};
const FIN = "skill://finance/token-spend-report/SKILL.md";
const FIN_SCRIPT = "skill://finance/token-spend-report/scripts/report.py";
const ENG = "skill://platform/changelog-summary/SKILL.md";
const ALL = "skill://platform/review-requirements/SKILL.md";
const EDITORIAL = "skill://editorial/research-visuals/SKILL.md";
const REVOKED = "skill://platform/legacy-deploy-notes/SKILL.md";

async function connect(token?: string) {
  const c = new Client({ name: "test", version: "1" });
  await c.connect(new StreamableHTTPClientTransport(new URL(srv.url), token ? { requestInit: { headers: { Authorization: `Bearer ${token}` } } } : undefined));
  return { c, sc: new SkillsClient(c), close: () => c.close() };
}
const audit = (): AuditRecord[] => readFileSync(auditPath, "utf8").trim().split("\n").map((l) => JSON.parse(l));

beforeAll(async () => {
  r = makeRepo();
  const { trust } = await buildSigned(r.repo);
  issuer = join(tmp(), "issuer");
  const { jwks } = await initIssuer(issuer);
  auditPath = join(tmp(), "audit.jsonl");
  srv = await startServer({ registry: r.registry, trust, auditPath, auth: { issuer: DEV_ISSUER, audience: DEV_AUDIENCE, groupsClaim: "groups", jwksFile: jwks } });
  tokens.alice = await issueToken(issuer, { sub: "alice", groups: ["app-skills-engineering"] });
  tokens.frank = await issueToken(issuer, { sub: "frank", groups: ["app-skills-finance"] });
  tokens.eve = await issueToken(issuer, { sub: "eve", groups: [] });
});
afterAll(async () => { await srv.stop(); r.cleanup(); });

describe("skills/list per group", () => {
  test("engineering user sees shared + engineering skills", async () => {
    const { sc, close } = await connect(tokens.alice);
    expect(sc.supported).toBe(true);
    expect((await sc.list()).skills.map((s) => s.uri).sort()).toEqual([EDITORIAL, ENG, ALL].sort());
    await close();
  });
  test("finance user sees shared + finance skills", async () => {
    const { sc, close } = await connect(tokens.frank);
    expect((await sc.list()).skills.map((s) => s.uri).sort()).toEqual([EDITORIAL, FIN, ALL].sort());
    await close();
  });
  test("a user with no groups sees only shared skills", async () => {
    const { sc, close } = await connect(tokens.eve);
    expect((await sc.list()).skills.map((s) => s.uri).sort()).toEqual([EDITORIAL, ALL].sort());
    await close();
  });
  test("entries carry digests and release metadata", async () => {
    const { sc, close } = await connect(tokens.frank);
    const s = (await sc.list()).skills.find((x) => x.uri === FIN)!;
    expect(Array.isArray(s.resources)).toBe(true);
    for (const f of s.resources as { digest: string }[]) expect(f.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(s._meta!["systems.mess.skills-registry/release"]).toMatchObject({ version: "1.0.0", owner: "team-finance", risk: { level: "high" } });
    const file = await sc.read(s, "scripts/report.py");
    expect(file.verified).toBe(true);
    await close();
  });
});

describe("access is checked on every method, not only list", () => {
  test("skills/get of a finance skill is denied to engineering", async () => {
    const { sc, close } = await connect(tokens.alice);
    await expect(sc.get(FIN)).rejects.toThrow(/No skill is served/);
    await close();
  });
  test("resources/read of a finance SKILL.md and script by direct URI is denied", async () => {
    const { c, close } = await connect(tokens.alice);
    await expect(c.readResource({ uri: FIN })).rejects.toThrow(/not found/i);
    await expect(c.readResource({ uri: FIN_SCRIPT })).rejects.toThrow(/not found/i);
    await close();
  });
  test("the finance user can get and read them", async () => {
    const { sc, c, close } = await connect(tokens.frank);
    expect((await sc.get(FIN)).skill.uri).toBe(FIN);
    const res = await c.readResource({ uri: FIN_SCRIPT });
    expect(JSON.stringify(res.contents)).toContain("token spend");
    await close();
  });
  test("denials look like 'not served' (no existence leak)", async () => {
    const { sc, close } = await connect(tokens.alice);
    const denied = await sc.get(FIN).catch((e: Error) => e.message);
    const missing = await sc.get("skill://platform/does-not-exist/SKILL.md").catch((e: Error) => e.message);
    expect(String(denied).replace(FIN, "X")).toBe(String(missing).replace("skill://platform/does-not-exist/SKILL.md", "X"));
    await close();
  });
});

describe("revocation", () => {
  test("revoked skill is hidden and denied on get and read for its own audience", async () => {
    const { sc, c, close } = await connect(tokens.alice);
    expect((await sc.list()).skills.map((s) => s.uri)).not.toContain(REVOKED);
    await expect(sc.get(REVOKED)).rejects.toThrow();
    await expect(c.readResource({ uri: REVOKED })).rejects.toThrow();
    await close();
    const denied = audit().filter((a) => a.uri === REVOKED);
    expect(denied.length).toBeGreaterThanOrEqual(2);
    expect(denied.every((a) => a.decision === "deny" && a.reason?.startsWith("revoked"))).toBe(true);
  });
  test("revoking a live skill takes effect without a restart", async () => {
    const before = await connect(tokens.alice);
    expect((await before.sc.list()).skills.map((s) => s.uri)).toContain(ENG);
    await before.close();
    await Bun.sleep(20); // make sure the index mtime changes
    expect(await main(["revoke", "platform/changelog-summary", "--repo", r.repo, "--reason", "test revocation"])).toBe(0);
    const after = await connect(tokens.alice);
    expect((await after.sc.list()).skills.map((s) => s.uri)).not.toContain(ENG);
    await expect(after.c.readResource({ uri: "skill://platform/changelog-summary/scripts/summarize.sh" })).rejects.toThrow();
    await after.close();
    const last = audit().filter((a) => a.uri?.startsWith("skill://platform/changelog-summary/")).at(-1)!;
    expect(last).toMatchObject({ principal: "alice", decision: "deny", method: "resources/read" });
    expect(readFileSync(r.policy, "utf8")).toContain("test revocation");
  });
});

describe("authentication", () => {
  test("no token: HTTP 401", async () => {
    await expect(connect()).rejects.toThrow(/invalid_token/);
  });
  test("token from another key: 401", async () => {
    const { privateKey } = await generateKeyPair("ES256");
    const t = await new SignJWT({ groups: ["app-skills-finance"] }).setProtectedHeader({ alg: "ES256", kid: "x" }).setSubject("mallory").setIssuer(DEV_ISSUER).setAudience(DEV_AUDIENCE).setExpirationTime("1h").sign(privateKey);
    await expect(connect(t)).rejects.toThrow(/invalid_token/);
  });
  test("wrong issuer or audience: 401", async () => {
    await expect(connect(await issueToken(issuer, { sub: "x", groups: [], issuer: "https://evil.example.com" }))).rejects.toThrow(/invalid_token/);
    await expect(connect(await issueToken(issuer, { sub: "x", groups: [], audience: "other-api" }))).rejects.toThrow(/invalid_token/);
  });
  test("expired token: 401", async () => {
    await expect(connect(await issueToken(issuer, { sub: "x", groups: [], ttlSeconds: -10 }))).rejects.toThrow(/invalid_token/);
  });
  test("raw HTTP without a token gets a WWW-Authenticate challenge", async () => {
    const res = await fetch(srv.url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "skills/list" }) });
    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toContain("Bearer");
  });
});

describe("audit log", () => {
  test("every request is recorded with principal, groups, method, uri, digest, decision", () => {
    const a = audit();
    expect(a.some((x) => x.method === "skills/list" && x.principal === "frank" && x.groups.includes("finance") && x.decision === "allow")).toBe(true);
    const read = a.find((x) => x.method === "resources/read" && x.uri === FIN_SCRIPT && x.decision === "allow")!;
    expect(read.principal).toBe("frank");
    expect(read.digest).toMatch(/^sha256:/);
    expect(a.some((x) => x.method === "skills/get" && x.uri === FIN && x.principal === "alice" && x.decision === "deny")).toBe(true);
    expect(a.some((x) => x.method === "resources/read" && x.uri === FIN_SCRIPT && x.principal === "alice" && x.decision === "deny")).toBe(true);
    expect(a.some((x) => x.principal === "anonymous" && x.decision === "deny" && x.reason?.startsWith("auth:"))).toBe(true);
    for (const x of a) expect(typeof x.at).toBe("string");
  });
});

describe("signature gate", () => {
  test("a release with a broken signature is not served", async () => {
    const x = makeRepo();
    const { trust } = await buildSigned(x.repo);
    const sig = join(releaseDir(x.registry, "platform/review-requirements", "1.2.0"), "release.sig.json");
    const s = JSON.parse(readFileSync(sig, "utf8"));
    s.signature = Buffer.from("forged").toString("base64");
    writeFileSync(sig, JSON.stringify(s));
    const { jwks } = await initIssuer(join(tmp(), "i2"));
    const s2 = await startServer({ registry: x.registry, trust, auth: { issuer: DEV_ISSUER, audience: DEV_AUDIENCE, groupsClaim: "groups", jwksFile: jwks } });
    expect([...s2.state().served.values()].map((v) => v.id)).not.toContain("platform/review-requirements");
    expect(s2.state().rejected.get("platform/review-requirements")).toContain("does not verify");
    await s2.stop();
    x.cleanup();
  });
  test("there are no default credentials: the server refuses to start without a JWKS", async () => {
    const x = makeRepo();
    const { trust } = await buildSigned(x.repo);
    await expect(startServer({ registry: x.registry, trust, auth: { issuer: DEV_ISSUER, audience: DEV_AUDIENCE, groupsClaim: "groups" } })).rejects.toThrow(/no default credentials/);
    x.cleanup();
  });
});

describe("agentgateway v1.8+ multiplexed compatibility", () => {
  test("tools/list, prompts/list and resources/list return empty lists instead of -32601", async () => {
    const rpc = async (method: string, params: unknown = {}) => {
      const res = await fetch(srv.url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
          authorization: `Bearer ${tokens.alice}`,
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      });
      const text = await res.text();
      const line = text.split("\n").find((l) => l.startsWith("data: "));
      return { status: res.status, body: JSON.parse(line ? line.slice(6) : text) };
    };

    const init = await rpc("initialize", {
      protocolVersion: "2025-06-18",
      capabilities: { extensions: { "io.modelcontextprotocol/skills": {} } },
      clientInfo: { name: "test", version: "1" },
    });
    expect(init.status).toBe(200);
    expect(init.body.result.capabilities.tools).toEqual({ listChanged: false });
    expect(init.body.result.capabilities.prompts).toEqual({ listChanged: false });
    expect(init.body.result.capabilities.extensions?.["io.modelcontextprotocol/skills"]).toBeDefined();

    const tools = await rpc("tools/list");
    expect(tools.status).toBe(200);
    expect(tools.body.result).toEqual({ tools: [] });

    const prompts = await rpc("prompts/list");
    expect(prompts.status).toBe(200);
    expect(prompts.body.result).toEqual({ prompts: [] });

    const resources = await rpc("resources/list");
    expect(resources.status).toBe(200);
    expect(resources.body.result).toEqual({ resources: [] });
  });
});
