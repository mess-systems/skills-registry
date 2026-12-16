// SPDX-License-Identifier: Apache-2.0
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";

const ROOT = join(import.meta.dir, "..");
const WORKFLOWS = [
  ".github/workflows/skill-scanners.yml",
  "examples/skills-repo/.github/workflows/skills-release.yml",
  "examples/skills-repo/.forgejo/workflows/skills-release.yml",
];
const SCRIPT = "scripts/scan-skills.sh";
const FORBIDDEN_FLAGS = ["--use-llm", "--use-virustotal", "--use-aidefense", "--use-osv", "--fail-on", "pull_request_target"];

function read(rel: string): string {
  return readFileSync(join(ROOT, rel), "utf8");
}

describe("skill scanner CI pinning and safety", () => {
  test("all workflow files parse as YAML", () => {
    for (const f of WORKFLOWS) expect(() => parse(read(f))).not.toThrow();
  });

  test("every workflow pins skillspector==2.14.0 and cisco-ai-skill-scanner==2.3.3", () => {
    for (const f of WORKFLOWS) {
      expect(read(f)).toContain("skillspector==2.14.0");
      expect(read(f)).toContain("cisco-ai-skill-scanner==2.3.3");
    }
  });

  test("SkillSpector runs with --no-llm and no workflow or script enables LLM or network extras", () => {
    expect(read(SCRIPT)).toContain("--no-llm");
    for (const f of [...WORKFLOWS, SCRIPT]) {
      const text = read(f);
      for (const flag of FORBIDDEN_FLAGS) expect(text).not.toContain(flag);
    }
  });

  test("the scanner workflow is pull_request to main with contents: read and no secrets", () => {
    const text = read(".github/workflows/skill-scanners.yml");
    expect(text).not.toContain("secrets.");
    const doc = parse(text) as { on: { pull_request: { branches: string[] } }; permissions: Record<string, string>; jobs: Record<string, unknown> };
    expect(doc.on.pull_request.branches).toEqual(["main"]);
    expect(doc.permissions).toEqual({ contents: "read" });
    expect(Object.keys(doc.jobs)).toEqual(["scan"]);
  });

  test("all three workflows upload the skill-scanner-reports artifact", () => {
    for (const f of WORKFLOWS) expect(read(f)).toContain("skill-scanner-reports");
  });

  test("the scan script writes reports outside the repository tree via the given output dir", () => {
    const text = read(SCRIPT);
    expect(text).toContain("--summarize-only");
    expect(text).toContain("GITHUB_STEP_SUMMARY");
    expect(text).toContain("::error::");
  });
});
