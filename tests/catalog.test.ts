// SPDX-License-Identifier: Apache-2.0
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildSigned, makeRepo } from "./helpers.ts";
import { buildCatalog } from "../src/catalog.ts";

let r: ReturnType<typeof makeRepo>, out: string;
const html = (v: string) => readFileSync(join(out, v, "index.html"), "utf8");
const data = (v: string) => JSON.parse(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/.exec(html(v))![1]!);
beforeAll(async () => {
  r = makeRepo();
  const { trust } = await buildSigned(r.repo);
  out = join(r.repo, "generated", "catalog");
  await buildCatalog({ registry: r.registry, out, trust });
});
afterAll(() => r.cleanup());

describe("static catalogue", () => {
  test("has both entry points and filters", () => {
    const h = html("all");
    expect(h).toContain(">For leaders<");
    expect(h).toContain(">For engineers<");
    for (const id of ["f-aud", "f-risk", "f-status", 'id="q"']) expect(h).toContain(id);
  });
  test("leaders view answers who approved, who can use it, how to withdraw", () => {
    const h = html("all");
    for (const s of ["Who approved", "Who can use it", "How to withdraw", "Decision log"]) expect(h).toContain(s);
  });
  test("all view lists every skill, including the revoked one with its reason", () => {
    const d = data("all");
    expect(d.cards.map((c: { id: string }) => c.id).sort()).toEqual(["editorial/research-visuals", "finance/token-spend-report", "platform/changelog-summary", "platform/legacy-deploy-notes", "platform/review-requirements"]);
    const rev = d.cards.find((c: { id: string }) => c.id === "platform/legacy-deploy-notes");
    expect(rev.status).toBe("revoked");
    expect(rev.reason).toContain("retired deployment path");
    expect(d.cards.every((c: { signatureOk: boolean }) => c.signatureOk)).toBe(true);
  });
  test("a group catalogue does not show other groups' skills", () => {
    expect(html("engineering")).not.toContain("token-spend-report");
    expect(html("everyone")).not.toContain("token-spend-report");
    expect(html("everyone")).not.toContain("changelog-summary");
    expect(data("finance").cards.map((c: { id: string }) => c.id)).toEqual(["finance/token-spend-report"]);
  });
  test("engineers view carries digests and the signature", () => {
    const c = data("all").cards.find((c: { id: string }) => c.id === "platform/changelog-summary");
    expect(c.digest).toMatch(/^sha256:/);
    expect(c.signature).toContain("key sha256:");
    expect(c.files.length).toBe(2);
  });
  test("skill text cannot inject markup or scripts", async () => {
    const x = makeRepo();
    const p = join(x.repo, "skills/platform/review-requirements/SKILL.md");
    writeFileSync(p, readFileSync(p, "utf8").replace(/^description: .*$/m, "description: '</script><script>alert(1)</script><img src=x onerror=alert(2)> Reviews requirements for tests.'"));
    const { trust } = await buildSigned(x.repo);
    const o = join(x.repo, "cat");
    await buildCatalog({ registry: x.registry, out: o, trust });
    const h = readFileSync(join(o, "all", "index.html"), "utf8");
    expect(h).not.toContain("</script><script>alert(1)");
    expect(h).not.toContain("<img src=x");
    expect(h.split("</script>").length).toBe(3); // only our two script blocks
    x.cleanup();
  });
});
