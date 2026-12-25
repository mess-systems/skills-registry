// SPDX-License-Identifier: Apache-2.0
import { parseArgs } from "node:util";
import { join, resolve } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { discoverSkills } from "./skill.ts";
import { validateSkill, type ValidationResult } from "./validate.ts";
import { loadPolicy, updateSkillPolicy } from "./policy.ts";
import { applyPolicyStatus, buildPullRequestReport, buildRelease, exportRelease, importRelease, listReleases, logEvent, parseSkillTag, rebuildDecisionLog, releaseDir, writeIndex, yankRelease, actor, type SkillRelease } from "./registry.ts";
import { generateKeys, loadTrust, signRegistry, verifyRelease } from "./sign.ts";
import { generateMarketplaces } from "./gen.ts";
import { buildCatalog } from "./catalog.ts";
import { searchSkills, addSkill, installFromLock, listInstalled, removeSkill, type AgentTarget } from "./install.ts";
import { nowIso, readJson, writeJson, writeText, UserError } from "./util.ts";

const HELP = `mess-skills: skills-registry by mess.systems (prototype)

Usage: mess-skills <command> [options]

CI commands
  validate   Check SKILL.md files against the Agent Skills spec, the policy, secret and risk scanners
  build      Validate, then write immutable releases (archive + SHA-256 digests) and index.json
  sign       Sign unsigned releases: --key <pem> (own key) or --keyless (Sigstore, needs CI OIDC)
  verify     Verify releases against a trust policy (--trust trust.json); exit 1 on any failure
  gen        Generate one marketplace per group for Claude Code and VS Code / GitHub Copilot
  catalog    Build the static catalogue (For leaders / For engineers), one per audience
  revoke     Withdraw a skill (policy) or one version (release); takes effect on the next run
  yank       Mark one released version as yanked (kept for audit, excluded from delivery)
  report     Print a pull request report: changed skills, required approvers and scanner findings
  tag-check  Validate a skill release tag (<namespace>/<skill>/v<semver>)
  log-rebuild Rebuild governance.jsonl from git history of registry releases
  export     Write one release to an archive: export <namespace/skill>@<version> --out <file>
  import     Add an exported release after checking its digests, then rewrite index.json: import <file>

Local installer
  search     Search available skills by id or description: search [query]
  add        Install a verified skill: add <namespace/skill>[@<version>] [--agent agents|claude|all] [--global] [--copy]
  install    Restore every skill pinned in skills-lock.json (re-verifies signature and digest)
  list       List locally installed skills and their lockfile status
  remove     Remove a skill: remove <namespace/skill>

Other
  keygen     Create a signing key pair (--type ecdsa-p256|ed25519, default ecdsa-p256)
  serve      Run the read-only MCP skills server (SEP-2640) with per-request group checks
  dev-issuer init|token   Local development OIDC-like token issuer (demo and tests only)
  schemas    Write the JSON Schemas of the file formats (--out schemas)
  probe      Call an MCP skills server as a client and print what the caller can see

Common options
  --repo <dir>        skills repository root (default .)
  --policy <file>     skills-policy file (default <repo>/skills-policy.yaml)
  --registry <dir>    release store (default <repo>/registry); add/install also accept file://, https:// and git URLs,
                      or MESS_SKILLS_REGISTRY / .mess-skills.json
  --trust <file>      trust policy JSON: {"keys": [pem paths], "keyless": [{"issuer", "identity"}]}
  --json              machine-readable output

Installer options
  --agent <list>      target agent(s): agents (.agents/skills/, default), claude (.claude/skills/), all; comma-separated
  --global, -g        install into user-level directories (~/.agents/skills/, ~/.claude/skills/); no lockfile
  --copy              copy files instead of symlinking from .mess-skills/store/
  --lock <path>       lockfile path (default skills-lock.json in the project root)
  --allow-unsigned    opt-in for local dev/testing only; unsigned releases fail by default
`;

const OPTIONS = {
  repo: { type: "string" }, policy: { type: "string" }, registry: { type: "string" }, out: { type: "string" },
  trust: { type: "string" }, key: { type: "string" }, keyless: { type: "boolean" }, force: { type: "boolean" },
  json: { type: "boolean" }, version: { type: "string" }, reason: { type: "string" }, "replaced-by": { type: "string" },
  type: { type: "string" }, "allow-unsigned": { type: "boolean" }, "git-base": { type: "string" },
  repository: { type: "string" }, commit: { type: "string" }, ref: { type: "string" },
  port: { type: "string" }, host: { type: "string" }, "jwks-url": { type: "string" }, "jwks-file": { type: "string" },
  issuer: { type: "string" }, audience: { type: "string" }, "groups-claim": { type: "string" }, audit: { type: "string" },
  "issuer-dir": { type: "string" }, sub: { type: "string" }, groups: { type: "string" }, url: { type: "string" }, token: { type: "string" },
  "scan-report": { type: "string" }, write: { type: "boolean" }, id: { type: "string" },
  agent: { type: "string" }, global: { type: "boolean", short: "g" }, copy: { type: "boolean" }, lock: { type: "string" },
  read: { type: "string", multiple: true }, get: { type: "string", multiple: true }, help: { type: "boolean", short: "h" },
} as const;

export async function main(argv: string[]): Promise<number> {
  const { values: a, positionals } = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true, strict: true });
  const cmd = positionals[0];
  if (!cmd || a.help || cmd === "help") { console.log(HELP); return 0; }
  const repo = resolve(a.repo ?? ".");
  const policyPath = resolve(a.policy ?? join(repo, "skills-policy.yaml"));
  const registry = resolve(a.registry ?? join(repo, "registry"));
  const trust = loadTrust(a.trust ? resolve(a.trust) : undefined);
  const out = (o: unknown, text: string) => console.log(a.json ? JSON.stringify(o, null, 2) : text);

  switch (cmd) {
    case "validate": {
      const policy = existsSync(policyPath) ? loadPolicy(policyPath) : undefined;
      const results = discoverSkills(repo).map((s) => validateSkill(s, policy));
      out(results, results.map(fmtValidation).join("\n"));
      return results.some((r) => r.errors.length) ? 1 : 0;
    }
    case "build": {
      const policy = loadPolicy(policyPath);
      const skills = discoverSkills(repo);
      const results = skills.map((s) => validateSkill(s, policy));
      if (results.some((r) => r.errors.length)) {
        console.error(results.filter((r) => r.errors.length).map(fmtValidation).join("\n"));
        console.error("build: validation failed; nothing was released");
        return 1;
      }
      const outcomes = [];
      const failures: string[] = [];
      for (let i = 0; i < skills.length; i++) {
        try {
          outcomes.push(buildRelease(skills[i]!, results[i]!, {
            registry, policy,
            repository: a.repository ?? envRepo(), commit: a.commit ?? process.env.GITHUB_SHA, ref: a.ref ?? process.env.GITHUB_REF,
          }));
        } catch (e) {
          if (!(e instanceof UserError)) throw e;
          failures.push(e.message);
        }
      }
      applyPolicyStatus(registry, policy);
      const index = writeIndex(registry, policy);
      out({ outcomes, failures, skills: index.skills.length }, [
        ...outcomes.map((o) => `${o.result === "released" ? "released " : "unchanged"} ${o.id}@${o.version} ${o.digest}`),
        ...failures.map((f) => `REFUSED   ${f}`),
        `index: ${index.skills.length} skills -> ${join(registry, "index.json")}`,
      ].join("\n"));
      return failures.length ? 1 : 0;
    }
    case "keygen": {
      const r = generateKeys(resolve(a.out ?? "keys"), (a.type as "ed25519" | "ecdsa-p256") ?? "ecdsa-p256");
      out(r, `private key: ${r.privatePath} (keep it in your CI secret store)\npublic key:  ${r.publicPath}\nkey id:      ${r.keyId}`);
      return 0;
    }
    case "sign": {
      const mode = a.keyless ? "keyless" : "key";
      const res = await signRegistry({ registry, mode, keyPath: a.key ? resolve(a.key) : process.env.MESS_SKILLS_SIGNING_KEY_FILE, force: a.force });
      out(res, res.map((r) => `${r.result.padEnd(14)} ${r.id}@${r.version}`).join("\n") || "nothing to sign");
      return 0;
    }
    case "verify": {
      const want = positionals[1];
      const rows: { id: string; version: string; ok: boolean; mode?: string; reason: string }[] = [];
      for (const { dir, release } of listReleases(registry)) {
        const id = release.spec.id, v = release.spec.version;
        if (want && want !== id && want !== `${id}@${v}`) continue;
        const r = await verifyRelease(dir, trust);
        rows.push({ id, version: v, ...r });
      }
      if (!rows.length) throw new UserError(want ? `no release matches ${want}` : "no releases");
      out(rows, rows.map((r) => `${r.ok ? "OK  " : "FAIL"} ${r.id}@${r.version} ${r.reason}`).join("\n"));
      return rows.every((r) => r.ok) ? 0 : 1;
    }
    case "gen": {
      const res = await generateMarketplaces({ registry, out: resolve(a.out ?? join(repo, "generated", "marketplaces")), trust, allowUnsigned: a["allow-unsigned"], gitBase: a["git-base"] });
      out(res, [
        ...res.marketplaces.map((m) => `marketplace ${m.name}: ${m.plugins.length ? m.plugins.join(", ") : "(empty)"}`),
        ...res.skipped.map((s) => `skipped ${s.id}: ${s.reason}`),
      ].join("\n"));
      return 0;
    }
    case "catalog": {
      const res = await buildCatalog({ registry, out: resolve(a.out ?? join(repo, "generated", "catalog")), trust });
      out(res, res.written.map((w) => `wrote ${w}`).join("\n"));
      return 0;
    }
    case "export": {
      const [id, version] = (positionals[1] ?? "").split("@");
      if (!id || !version || !a.out) throw new UserError("usage: mess-skills export <namespace/skill>@<version> --out <file>");
      const data = exportRelease(registry, id, version);
      writeText(resolve(a.out), data);
      out({ id, version, out: resolve(a.out), bytes: data.length }, `exported ${id}@${version} -> ${resolve(a.out)}`);
      return 0;
    }
    case "import": {
      const file = positionals[1];
      if (!file) throw new UserError("usage: mess-skills import <file>");
      const r = importRelease(registry, new Uint8Array(readFileSync(resolve(file))));
      const index = writeIndex(registry, loadPolicy(policyPath));
      out(r, `${r.result} ${r.id}@${r.version} ${r.digest}; index: ${index.skills.length} skills`);
      return 0;
    }
    case "search": {
      const results = await searchSkills(positionals.slice(1).join(" "), a.registry, repo);
      out(results, results.map((r) => `${r.id}@${r.version} ${r.description}`).join("\n"));
      return 0;
    }
    case "add": {
      const spec = positionals[1];
      if (!spec) throw new UserError("usage: mess-skills add <namespace/skill>[@<version>] [--registry <path-or-url>] [--agent agents|claude|all] [--global] [--copy]");
      const [id, version] = spec.split("@");
      if (!id || !/^[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))
        throw new UserError(`invalid skill id "${id}"; expected <namespace>/<skill>[@<version>]`);
      const agents = parseAgents(a.agent);
      const r = await addSkill(id, version, {
        projectDir: repo,
        registry: a.registry,
        trustPath: a.trust,
        agents,
        global: a.global ?? false,
        copy: a.copy ?? false,
        lockPath: a.lock ? resolve(a.lock) : undefined,
        allowUnsigned: a["allow-unsigned"] ?? false,
      });
      out(r, `installed ${r.id}@${r.version} ${r.digest}\n  store: ${r.storeDir}\n  ${r.targets.map((t) => "-> " + t).join("\n  ")}`);
      return 0;
    }
    case "install": {
      const lockPath = resolve(a.lock ?? join(repo, "skills-lock.json"));
      if (!existsSync(lockPath)) throw new UserError(`no lockfile at ${lockPath}; run mess-skills add first`);
      const results = await installFromLock({
        projectDir: repo,
        trustPath: a.trust,
        lockPath,
        allowUnsigned: a["allow-unsigned"] ?? false,
      });
      out(results, results.map((r) => `installed ${r.id}@${r.version} ${r.digest}`).join("\n") || "lockfile is empty");
      return 0;
    }
    case "list": {
      const entries = listInstalled({
        projectDir: repo,
        global: a.global ?? false,
        lockPath: a.lock ? resolve(a.lock) : undefined,
      });
      out(entries, entries.map((e) => {
        const status = !e.inLock ? "not in lockfile" : e.lockMatch ? "ok" : "MISMATCH";
        const dirs = e.targetDirs.length ? ` -> ${e.targetDirs.join(", ")}` : "";
        return `${e.id}@${e.version} [${e.agents.join(",") || "-"}] ${status}${dirs}`;
      }).join("\n") || "no skills installed");
      return 0;
    }
    case "remove": {
      const id = positionals[1];
      if (!id) throw new UserError("usage: mess-skills remove <namespace/skill>");
      const r = removeSkill(id, {
        projectDir: repo,
        global: a.global ?? false,
        lockPath: a.lock ? resolve(a.lock) : undefined,
      });
      out(r, `removed ${id}${r.removed.length ? `\n  ${r.removed.map((t) => "- " + t).join("\n  ")}` : " (was not installed)"}`);
      return 0;
    }
    case "yank": {
      const [id, version] = (positionals[1] ?? "").split("@");
      if (!id || !version || !a.reason) throw new UserError("usage: mess-skills yank <namespace/skill>@<version> --reason <text>");
      yankRelease(registry, id, version, a.reason);
      const index = writeIndex(registry, loadPolicy(policyPath));
      out({ id, version, yanked: true }, `yanked ${id}@${version}; index rewritten (${index.skills.length} skills).`);
      return 0;
    }
    case "report": {
      const policy = loadPolicy(policyPath);
      const skills = discoverSkills(repo);
      const results = skills.map((s) => validateSkill(s, policy));
      const scanReport = a["scan-report"] && existsSync(resolve(a["scan-report"])) ? readJson<unknown>(resolve(a["scan-report"])) : undefined;
      const report = buildPullRequestReport(skills, results, policy, registry, scanReport);
      const lines = report.entries.map((e) => [
        `[${e.change}] ${e.id}${e.version ? "@" + e.version : ""} risk=${e.risk}`,
        `  required approvers: ${e.requiredApprovers.join(", ") || "(none)"}`,
        `  recorded approvals: ${e.approvedBy.join(", ") || "(missing)"}`,
        ...e.errors.map((err) => `  error: ${err}`),
        ...e.findings.map((w) => `  finding: ${w}`),
      ].join("\n"));
      if (scanReport !== undefined) lines.push(`external scanner report: ${resolve(a["scan-report"]!)}`);
      out(report, lines.join("\n"));
      return 0;
    }
    case "tag-check": {
      const tag = positionals[1];
      if (!tag) throw new UserError("usage: mess-skills tag-check <tag> [--id <namespace/skill>] [--version <semver>]");
      const parsed = parseSkillTag(tag);
      if (!parsed) throw new UserError(`tag "${tag}" does not match <namespace>/<skill>/v<semver> (SR-FR-REL-001)`);
      if (a.id && parsed.id !== a.id) throw new UserError(`tag "${tag}" has skill "${parsed.id}", expected "${a.id}"`);
      if (a.version && parsed.version !== a.version) throw new UserError(`tag "${tag}" has version "${parsed.version}", expected "${a.version}"`);
      out(parsed, `OK ${parsed.id}@${parsed.version}`);
      return 0;
    }
    case "log-rebuild": {
      const regRel = registry.startsWith(repo + "/") ? registry.slice(repo.length + 1) : "registry";
      const events = rebuildDecisionLog(repo, regRel);
      const target = a.out ? resolve(a.out) : join(registry, "governance.jsonl");
      if (a.write || a.out) writeText(target, events.map((e) => JSON.stringify(e)).join("\n") + (events.length ? "\n" : ""));
      out(events, `rebuilt ${events.length} event(s) from git history${a.write || a.out ? " -> " + target : ""}`);
      return 0;
    }
    case "revoke": {
      const id = positionals[1];
      if (!id || !a.reason) throw new UserError("usage: mess-skills revoke <namespace/skill> --reason <text> [--version <v>]");
      const policy = loadPolicy(policyPath);
      if (a.version) {
        const dir = releaseDir(registry, id, a.version);
        const p = join(dir, "release.json");
        if (!existsSync(p)) throw new UserError(`no release ${id}@${a.version}`);
        const rel = readJson<SkillRelease>(p);
        rel.status = { lifecycle: "revoked", reason: a.reason, changedAt: nowIso(), changedBy: actor() };
        writeJson(p, rel);
        logEvent(registry, { action: "revoke", id, version: a.version, digest: rel.spec.archive.digest, reason: a.reason });
      } else {
        updateSkillPolicy(policyPath, id, { status: "revoked", reason: a.reason, decidedBy: actor(), decidedAt: nowIso(), replacedBy: a["replaced-by"] });
        logEvent(registry, { action: "revoke", id, reason: a.reason, details: { scope: "skill", replacedBy: a["replaced-by"] } });
        applyPolicyStatus(registry, loadPolicy(policyPath));
      }
      const index = writeIndex(registry, a.version ? policy : loadPolicy(policyPath));
      out({ id, version: a.version, revoked: true }, `revoked ${id}${a.version ? "@" + a.version : " (all versions)"}; index rewritten (${index.skills.length} skills). Run gen and catalog, or let CI do it.`);
      return 0;
    }
    case "serve": {
      const { startServer } = await import("./server/server.ts");
      const { DEV_AUDIENCE } = await import("./server/dev-issuer.ts");
      if (!a.issuer) throw new UserError("--issuer is required (the OIDC issuer URL in the tokens)");
      const srv = await startServer({
        registry, trust, port: Number(a.port ?? 8787), hostname: a.host ?? "localhost", auditPath: a.audit ? resolve(a.audit) : undefined, auditEcho: !a.audit,
        allowUnsigned: a["allow-unsigned"],
        auth: { issuer: a.issuer, audience: a.audience ?? DEV_AUDIENCE, groupsClaim: a["groups-claim"] ?? "groups", jwksUrl: a["jwks-url"], jwksFile: a["jwks-file"] ? resolve(a["jwks-file"]) : undefined },
      });
      const st = srv.state();
      console.error(`mess-skills MCP server on ${srv.url} (${st.served.size} skills served, ${st.withdrawn.size} withdrawn, ${st.rejected.size} rejected)`);
      for (const [id, why] of st.rejected) console.error(`  rejected ${id}: ${why}`);
      process.on("SIGHUP", () => void srv.reload());
      await new Promise(() => {});
      return 0;
    }
    case "dev-issuer": {
      const { initIssuer, issueToken } = await import("./server/dev-issuer.ts");
      const dir = resolve(a["issuer-dir"] ?? ".demo/issuer");
      if (positionals[1] === "init") { const r = await initIssuer(dir); out(r, `dev issuer keys in ${dir}; JWKS: ${r.jwks}`); return 0; }
      if (positionals[1] === "token") {
        if (!a.sub) throw new UserError("--sub is required");
        const t = await issueToken(dir, { sub: a.sub, groups: (a.groups ?? "").split(",").filter(Boolean), issuer: a.issuer, audience: a.audience });
        console.log(t);
        return 0;
      }
      throw new UserError("usage: mess-skills dev-issuer init|token");
    }
    case "schemas": {
      const { jsonSchemas } = await import("./schemas.ts");
      const dir = resolve(a.out ?? "schemas");
      const all = jsonSchemas();
      for (const [k, v] of Object.entries(all)) writeJson(join(dir, `${k}.schema.json`), v);
      out(Object.keys(all), Object.keys(all).map((k) => `wrote ${join(dir, k + ".schema.json")}`).join("\n"));
      return 0;
    }
    case "probe": {
      const { probe } = await import("./probe.ts");
      if (!a.url) throw new UserError("--url is required");
      const r = await probe(a.url, a.token ?? process.env.MESS_SKILLS_TOKEN, a.read ?? [], a.get ?? []);
      out(r, r.text);
      return r.error ? 3 : 0;
    }
    default:
      throw new UserError(`unknown command "${cmd}"; run mess-skills help`);
  }
}

function envRepo(): string | undefined {
  const s = process.env.GITHUB_SERVER_URL, r = process.env.GITHUB_REPOSITORY;
  return s && r ? `${s}/${r}` : undefined;
}

function parseAgents(spec: string | undefined): AgentTarget[] {
  if (!spec) return ["agents"];
  const out = new Set<AgentTarget>();
  for (const part of spec.split(",")) {
    const p = part.trim();
    if (p === "all") { out.add("agents"); out.add("claude"); }
    else if (p === "agents" || p === "claude") out.add(p);
    else throw new UserError(`unknown agent "${p}"; expected agents, claude or all`);
  }
  return [...out];
}

export function fmtValidation(r: ValidationResult): string {
  const head = `${r.errors.length ? "✘" : "✔"} ${r.id}${r.version ? "@" + r.version : ""}  risk=${r.scan.level} [${r.scan.classes.join(", ")}]`;
  return [head, ...r.errors.map((e) => `    error:   ${e}`), ...r.warnings.map((w) => `    warning: ${w}`)].join("\n");
}
export { readFileSync };
