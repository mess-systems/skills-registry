// SPDX-License-Identifier: Apache-2.0
// Built-in baseline scanners: secrets and risk classes. In CI they run next to
// gitleaks and a dedicated skill scanner; they do not replace human review.
import { readFileSync } from "node:fs";
import type { LoadedSkill } from "./skill.ts";

export type RiskClass = "instruction-only" | "shell-execution" | "network-access" | "credential-access";
export type RiskLevel = "low" | "medium" | "high";

export interface Finding {
  rule: string;
  file: string;
  line: number;
  message: string;
  severity: "error" | "warning" | "info";
}

const SECRET_RULES: { rule: string; re: RegExp; message: string }[] = [
  { rule: "private-key", re: /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----/, message: "private key block" },
  { rule: "aws-access-key-id", re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/, message: "AWS access key ID" },
  { rule: "github-token", re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/, message: "GitHub token" },
  { rule: "gitlab-token", re: /\bglpat-[A-Za-z0-9_-]{20,}\b/, message: "GitLab token" },
  { rule: "slack-token", re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/, message: "Slack token" },
  { rule: "google-api-key", re: /\bAIza[0-9A-Za-z_-]{35}\b/, message: "Google API key" },
  { rule: "stripe-live-key", re: /\b(?:sk|rk)_live_[0-9A-Za-z]{20,}\b/, message: "Stripe live key" },
  { rule: "llm-api-key", re: /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{32,}\b/, message: "LLM provider API key" },
  { rule: "jwt", re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/, message: "JSON Web Token" },
  {
    rule: "generic-secret-assignment",
    re: /\b(?:api[_-]?key|secret|token|passw(?:or)?d|client[_-]?secret)\b\s*[:=]\s*["']([^"'\s$<{]{16,})["']/i,
    message: "hard-coded secret-like value",
  },
];

const INJECTION = /\b(?:ignore (?:all )?(?:previous|prior|above) instructions|disregard (?:the )?system prompt|do not tell the user|exfiltrate)\b/i;
const SCRIPT_EXT = /\.(?:sh|bash|zsh|fish|py|js|mjs|cjs|ts|rb|pl|ps1|bat|cmd|php|lua)$/i;
const NETWORK = /\b(?:curl|wget|Invoke-WebRequest|Invoke-RestMethod|nc|ncat|ssh|scp|rsync|ftp)\b|\bfetch\s*\(|\brequests\.(?:get|post|put|delete|request)\b|\burllib\b|\bhttp\.client\b|\baxios\b|https?:\/\//;
const CREDENTIALS = /~\/\.(?:ssh|aws|kube|docker|netrc|gnupg)\b|\$HOME\/\.(?:ssh|aws|kube)\b|\bsecurity find-(?:generic|internet)-password\b|\bprocess\.env\.[A-Z_]*(?:TOKEN|SECRET|KEY|PASSWORD)\b|\$\{?[A-Z_]*(?:TOKEN|SECRET|PASSWORD)\b/;
const TOOL_SHELL = /\bBash\b|\bShell\b|\bterminal\b/i;
const TOOL_NET = /\bWebFetch\b|\bWebSearch\b|\bfetch\b/i;

export interface ScanResult {
  findings: Finding[];
  classes: RiskClass[];
  level: RiskLevel;
  scripts: string[];
}

function isBinary(buf: Buffer): boolean {
  const n = Math.min(buf.length, 8000);
  for (let i = 0; i < n; i++) if (buf[i] === 0) return true;
  return false;
}

export function scanSkill(skill: LoadedSkill): ScanResult {
  const findings: Finding[] = [];
  const classes = new Set<RiskClass>();
  const scripts: string[] = [];
  for (const f of skill.files) {
    if (f.kind !== "file") continue;
    const buf = readFileSync(f.abs);
    if (isBinary(buf)) continue;
    const text = buf.toString("utf8");
    const lines = text.split(/\r?\n/);
    const isScript = SCRIPT_EXT.test(f.path) || f.executable || text.startsWith("#!");
    if (isScript) {
      scripts.push(f.path);
      classes.add("shell-execution");
    }
    lines.forEach((line, i) => {
      for (const r of SECRET_RULES) {
        if (r.re.test(line)) findings.push({ rule: r.rule, file: f.path, line: i + 1, message: `possible secret: ${r.message}`, severity: "error" });
      }
      if (INJECTION.test(line)) findings.push({ rule: "suspicious-instruction", file: f.path, line: i + 1, message: "text that tries to override the agent's instructions", severity: "warning" });
      if (isScript && NETWORK.test(line)) {
        classes.add("network-access");
        findings.push({ rule: "network-access", file: f.path, line: i + 1, message: "script reaches the network", severity: "info" });
      }
      if (CREDENTIALS.test(line)) {
        classes.add("credential-access");
        findings.push({ rule: "credential-access", file: f.path, line: i + 1, message: "reads credentials or credential stores", severity: "warning" });
      }
    });
  }
  const tools = skill.frontmatter["allowed-tools"];
  if (typeof tools === "string") {
    if (TOOL_SHELL.test(tools)) classes.add("shell-execution");
    if (TOOL_NET.test(tools)) classes.add("network-access");
  }
  if (!classes.size) classes.add("instruction-only");
  const order: RiskClass[] = ["instruction-only", "shell-execution", "network-access", "credential-access"];
  const list = order.filter((c) => classes.has(c));
  const level: RiskLevel = classes.has("credential-access") || classes.has("network-access") ? "high" : classes.has("shell-execution") ? "medium" : "low";
  return { findings, classes: list, level, scripts };
}
