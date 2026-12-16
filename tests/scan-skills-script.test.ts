// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dir, "..");
const SCRIPT = join(ROOT, "scripts", "scan-skills.sh");
const FIXTURES = join(ROOT, "tests", "fixtures", "scan-skills");

function tmp(): string {
  return mkdtempSync(join(tmpdir(), "scan-skills-test-"));
}

interface Entry {
  scanner: "skillspector" | "cisco-skill-scanner";
  id: string;
  exit: string;
  /** fixture file name in tests/fixtures/scan-skills, or null for no JSON report */
  json: string | null;
  sarif?: string;
}

function writeEntry(out: string, e: Entry): void {
  const dir = join(out, e.scanner, e.id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(out, e.scanner, e.id + ".exit"), e.exit + "\n");
  if (e.json !== null) writeFileSync(join(out, e.scanner, e.id + ".json"), readFileSync(join(FIXTURES, e.json)));
  if (e.sarif) writeFileSync(join(out, e.scanner, e.id + ".sarif"), readFileSync(join(FIXTURES, e.sarif)));
}

function versions(out: string): void {
  for (const [scanner, text] of [["skillspector", "SkillSpector v2.14.0"], ["cisco-skill-scanner", "skill-scanner 2.3.3"]] as const) {
    mkdirSync(join(out, scanner), { recursive: true });
    writeFileSync(join(out, scanner, "version.txt"), text + "\n");
  }
}

function run(args: string[], env: Record<string, string> = {}) {
  const res = Bun.spawnSync({
    cmd: ["bash", SCRIPT, ...args],
    cwd: ROOT,
    env: { ...process.env, ...env } as Record<string, string>,
  });
  return { code: res.exitCode, out: res.stdout.toString() + res.stderr.toString() };
}

describe("scripts/scan-skills.sh summary", () => {
  test("findings are report-only: exit 0, one row per skill and scanner, step summary appended", () => {
    const out = tmp();
    versions(out);
    writeEntry(out, { scanner: "skillspector", id: "finance/token-spend-report", exit: "1", json: "skillspector-findings.json", sarif: "sample-findings.sarif" });
    writeEntry(out, { scanner: "skillspector", id: "platform/review-requirements", exit: "0", json: "skillspector-clean.json", sarif: "sample-clean.sarif" });
    writeEntry(out, { scanner: "cisco-skill-scanner", id: "finance/token-spend-report", exit: "0", json: "cisco-findings.json", sarif: "sample-findings.sarif" });
    writeEntry(out, { scanner: "cisco-skill-scanner", id: "platform/review-requirements", exit: "0", json: "cisco-clean.json", sarif: "sample-clean.sarif" });
    const gs = join(out, "step-summary.md");
    const res = run(["--summarize-only", out], { GITHUB_STEP_SUMMARY: gs });
    expect(res.code).toBe(0);
    const summary = readFileSync(join(out, "summary.md"), "utf8");
    expect(summary).toContain("| `finance/token-spend-report` | skillspector | 2.14.0 | 24 / HIGH | CAUTION | HIGH: 1 | 100.0% complete | 1 |");
    expect(summary).toContain("| `platform/review-requirements` | skillspector | 2.14.0 | 0 / NONE | SAFE | none | 100.0% complete | 0 |");
    expect(summary).toContain("| `finance/token-spend-report` | cisco-skill-scanner | skill-scanner 2.3.3 | MEDIUM | is\\_safe=True | MEDIUM: 2 | - | 0 |");
    expect(summary).toContain("| `platform/review-requirements` | cisco-skill-scanner | skill-scanner 2.3.3 | SAFE | is\\_safe=True | none | - | 0 |");
    expect(summary).not.toContain("Run errors");
    expect(readFileSync(gs, "utf8")).toContain("## Skill scanner reports (report-only)");
    rmSync(out, { recursive: true, force: true });
  });

  test("run errors (SkillSpector exit 2 with invalid JSON, Cisco exit 1 without JSON) exit non-zero and annotate", () => {
    const out = tmp();
    versions(out);
    writeEntry(out, { scanner: "skillspector", id: "acme/broken", exit: "2", json: "invalid.json" });
    writeEntry(out, { scanner: "cisco-skill-scanner", id: "acme/missing", exit: "1", json: null });
    const res = run(["--summarize-only", out]);
    expect(res.code).not.toBe(0);
    expect(res.out).toContain("::error::");
    expect(res.out).toContain("acme/broken");
    const summary = readFileSync(join(out, "summary.md"), "utf8");
    expect(summary).toContain("### Run errors");
    expect(summary).toContain("RUN ERROR");
    expect(summary).toContain("exit 2, valid JSON report: no");
    expect(summary).toContain("exit 1, valid JSON report: no");
    rmSync(out, { recursive: true, force: true });
  });
});

describe("scripts/scan-skills.sh full scan with stub scanners", () => {
  const SS_STUB = `#!/usr/bin/env bash
if [ "\${1:-}" = "--version" ]; then echo "SkillSpector v2.14.0"; exit 0; fi
out=""; sarif=""; prev=""
for a in "$@"; do
  case "$prev" in --output) out="$a" ;; esac
  case "$a" in sarif=*) sarif="\${a#sarif=}" ;; esac
  prev="$a"
done
if [ -n "$out" ]; then cp "$FIXTURES/skillspector-findings.json" "$out"; fi
if [ -n "$sarif" ]; then cp "$FIXTURES/sample-findings.sarif" "$sarif"; fi
exit "\${STUB_SS_EXIT:-0}"
`;
  const CS_STUB = `#!/usr/bin/env bash
if [ "\${1:-}" = "--version" ]; then echo "skill-scanner 2.3.3"; exit 0; fi
json=""; sarif=""; prev=""
for a in "$@"; do
  case "$prev" in --output-json) json="$a" ;; --output-sarif) sarif="$a" ;; esac
  prev="$a"
done
if [ -n "$json" ]; then cp "$FIXTURES/cisco-findings.json" "$json"; fi
if [ -n "$sarif" ]; then cp "$FIXTURES/sample-findings.sarif" "$sarif"; fi
exit "\${STUB_CS_EXIT:-0}"
`;

  function stubs(): string {
    const bin = tmp();
    writeFileSync(join(bin, "skillspector"), SS_STUB);
    writeFileSync(join(bin, "skill-scanner"), CS_STUB);
    chmodSync(join(bin, "skillspector"), 0o755);
    chmodSync(join(bin, "skill-scanner"), 0o755);
    return bin;
  }

  function skillRoot(): string {
    const root = tmp();
    mkdirSync(join(root, "skills", "acme", "evil"), { recursive: true });
    writeFileSync(join(root, "skills", "acme", "evil", "SKILL.md"), "---\nname: evil\ndescription: test skill\n---\n");
    return root;
  }

  test("reports, exit codes and summary are written per skill; findings (exit 1) still exit 0", () => {
    const bin = stubs();
    const root = skillRoot();
    const out = tmp();
    const res = run([out, join(root, "skills")], {
      PATH: `${bin}:${process.env.PATH}`,
      FIXTURES,
      STUB_SS_EXIT: "1",
      STUB_CS_EXIT: "0",
    });
    expect(res.code).toBe(0);
    expect(readFileSync(join(out, "skillspector", "acme", "evil.exit"), "utf8").trim()).toBe("1");
    expect(readFileSync(join(out, "cisco-skill-scanner", "acme", "evil.exit"), "utf8").trim()).toBe("0");
    expect(readFileSync(join(out, "skillspector", "acme", "evil.json"), "utf8")).toContain("risk_assessment");
    expect(readFileSync(join(out, "skillspector", "acme", "evil.sarif"), "utf8")).toContain("2.1.0");
    expect(readFileSync(join(out, "cisco-skill-scanner", "acme", "evil.json"), "utf8")).toContain("is_safe");
    const summary = readFileSync(join(out, "summary.md"), "utf8");
    expect(summary).toContain("| `acme/evil` | skillspector | 2.14.0 | 24 / HIGH | CAUTION | HIGH: 1 | 100.0% complete | 1 |");
    expect(summary).toContain("| `acme/evil` | cisco-skill-scanner | skill-scanner 2.3.3 | MEDIUM | is\\_safe=True | MEDIUM: 2 | - | 0 |");
    rmSync(bin, { recursive: true, force: true });
    rmSync(root, { recursive: true, force: true });
    rmSync(out, { recursive: true, force: true });
  });

  test("a scanner that exits 2 fails the script and is annotated", () => {
    const bin = stubs();
    const root = skillRoot();
    const out = tmp();
    const res = run([out, join(root, "skills")], {
      PATH: `${bin}:${process.env.PATH}`,
      FIXTURES,
      STUB_SS_EXIT: "2",
      STUB_CS_EXIT: "0",
    });
    expect(res.code).not.toBe(0);
    expect(res.out).toContain("::error::");
    expect(readFileSync(join(out, "skillspector", "acme", "evil.exit"), "utf8").trim()).toBe("2");
    const summary = readFileSync(join(out, "summary.md"), "utf8");
    expect(summary).toContain("RUN ERROR");
    rmSync(bin, { recursive: true, force: true });
    rmSync(root, { recursive: true, force: true });
    rmSync(out, { recursive: true, force: true });
  });
});
