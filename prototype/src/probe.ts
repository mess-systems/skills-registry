// SPDX-License-Identifier: Apache-2.0
// A small MCP client: lists the caller's skills, reads each SKILL.md (digest-checked by the SDK)
// and tries extra URIs given with --read.
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { SkillsClient } from "@modelcontextprotocol/client/ext/skills";

export interface ProbeResult { skills: { uri: string; name: string; version?: string; verified: boolean }[]; reads: { uri: string; ok: boolean; error?: string }[]; gets: { uri: string; ok: boolean; error?: string }[]; text: string; error?: string }

export async function probe(url: string, token: string | undefined, extra: string[], gets: string[] = []): Promise<ProbeResult> {
  const client = new Client({ name: "mess-skills-probe", version: "0.1.0" });
  try {
    await client.connect(new StreamableHTTPClientTransport(new URL(url), token ? { requestInit: { headers: { Authorization: `Bearer ${token}` } } } : undefined));
  } catch (e) {
    const status = (e as { data?: { status?: number } }).data?.status;
    const text = `connection refused by the server${status ? ` (HTTP ${status})` : ""}: ${(e as Error).message}`;
    return { skills: [], reads: [], gets: [], text, error: text };
  }
  try {
    const sc = new SkillsClient(client);
    if (!sc.supported) throw new Error("server does not declare the skills extension");
    const list = await sc.list();
    const skills: ProbeResult["skills"] = [];
    for (const s of list.skills) {
      const f = await sc.read(s);
      const meta = (s._meta?.["systems.mess.skills-registry/release"] ?? {}) as { version?: string };
      skills.push({ uri: s.uri, name: String(s.frontmatter.name), version: meta.version, verified: f.verified });
    }
    const reads: ProbeResult["reads"] = [];
    for (const uri of extra) {
      try {
        await client.readResource({ uri });
        reads.push({ uri, ok: true });
      } catch (e) {
        reads.push({ uri, ok: false, error: (e as Error).message });
      }
    }
    const getsOut: ProbeResult["gets"] = [];
    for (const uri of gets) {
      try {
        await sc.get(uri);
        getsOut.push({ uri, ok: true });
      } catch (e) {
        getsOut.push({ uri, ok: false, error: (e as Error).message });
      }
    }
    const text = [
      `${skills.length} skill(s) visible:`,
      ...skills.map((s) => `  - ${s.uri} v${s.version ?? "?"} SKILL.md digest ${s.verified ? "verified" : "NOT verified"}`),
      ...getsOut.map((r) => `  skills/get ${r.uri}: ${r.ok ? "allowed" : "denied (" + r.error + ")"}`),
      ...reads.map((r) => `  resources/read ${r.uri}: ${r.ok ? "allowed" : "denied (" + r.error + ")"}`),
    ].join("\n");
    return { skills, reads, gets: getsOut, text };
  } finally {
    await client.close();
  }
}
