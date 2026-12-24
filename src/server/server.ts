// SPDX-License-Identifier: Apache-2.0
// Read-only MCP skills server (Skills Extension, SEP-2640) over Streamable HTTP.
// Works standalone or behind agentgateway v1.8+ (MCP Skills Extension), verifying tokens itself.
import { McpServer, createMcpHandler } from "@modelcontextprotocol/server";
import { SkillsExtension } from "@modelcontextprotocol/server/ext/skills";
import { AuditLog } from "./audit.ts";
import { AuthError, makeVerifier, type AuthConfig, type Principal } from "./auth.ts";
import { callerGroups, indexMtime, loadServable, rbacSource, type Caller, type CatalogState } from "./source.ts";
import type { TrustPolicy } from "../sign.ts";

export interface ServerOptions {
  registry: string;
  trust: TrustPolicy;
  auth: AuthConfig;
  port?: number;
  hostname?: string;
  auditPath?: string;
  auditEcho?: boolean;
  allowUnsigned?: boolean;
  path?: string;
}

export interface RunningServer { url: string; port: number; stop(): Promise<void>; state(): CatalogState; reload(): Promise<void> }

export async function startServer(o: ServerOptions): Promise<RunningServer> {
  const audit = new AuditLog(o.auditPath, o.auditEcho);
  const verify = makeVerifier(o.auth);
  let state = await loadServable(o.registry, o.trust, { allowUnsigned: o.allowUnsigned });
  let reloading: Promise<void> | undefined;
  const reload = async () => {
    state = await loadServable(o.registry, o.trust, { allowUnsigned: o.allowUnsigned });
  };
  // Pick up a new index (for example a revocation) without a restart.
  const fresh = async () => {
    if (indexMtime(o.registry) !== state.loadedFrom) {
      reloading ??= reload().finally(() => (reloading = undefined));
      await reloading;
    }
  };
  const caller = (ctx: unknown): Caller => {
    const c = ctx as { http?: { authInfo?: { extra?: Record<string, unknown> } }; mcpReq?: { id?: string | number } };
    const extra = c.http?.authInfo?.extra ?? {};
    return { principal: String(extra.principal ?? "anonymous"), groups: (extra.groups as string[]) ?? [], requestId: c.mcpReq?.id };
  };
  const handler = createMcpHandler(() => {
    // Declare empty tools and prompts capabilities so tools/list and prompts/list return
    // empty lists instead of -32601 when multiplexed behind agentgateway v1.8+ with failClosed.
    const mcp = new McpServer(
      { name: "mess-skills", version: "0.1.0-prototype" },
      { capabilities: { tools: { listChanged: false }, prompts: { listChanged: false } } },
    );
    new SkillsExtension({ source: rbacSource(() => state, caller, audit), cacheHint: { ttlMs: 0, cacheScope: "private" } }).attach(mcp);
    return mcp;
  });
  const path = o.path ?? "/mcp";
  const server = Bun.serve({
    port: o.port ?? 0,
    hostname: o.hostname ?? "localhost",
    async fetch(req) {
      const url = new URL(req.url);
      if (url.pathname === "/healthz") return Response.json({ ok: true, skills: state.served.size });
      if (url.pathname !== path) return new Response("not found", { status: 404 });
      const auth = req.headers.get("authorization") ?? "";
      const m = /^Bearer\s+(.+)$/i.exec(auth);
      let p: Principal;
      try {
        if (!m) throw new AuthError("missing bearer token");
        p = await verify(m[1]!);
      } catch (e) {
        let method = "-";
        try { method = (await req.clone().json())?.method ?? "-"; } catch {}
        audit.write({ principal: "anonymous", groups: [], method, decision: "deny", reason: `auth: ${(e as Error).message}` });
        return new Response(JSON.stringify({ error: "invalid_token" }), {
          status: 401,
          headers: { "content-type": "application/json", "www-authenticate": `Bearer realm="mess-skills", error="invalid_token"` },
        });
      }
      await fresh();
      const groups = callerGroups(state.index, p.idpGroups);
      return handler.fetch(req, {
        authInfo: { token: p.token, clientId: p.clientId, scopes: p.scopes, expiresAt: p.exp, extra: { principal: p.name, sub: p.sub, groups } },
      });
    },
  });
  return {
    url: `http://${server.hostname}:${server.port}${path}`,
    port: server.port!,
    state: () => state,
    reload,
    async stop() { await server.stop(true); },
  };
}
