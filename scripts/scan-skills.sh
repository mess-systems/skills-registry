#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
#
# Report-only scan of skill directories with two external scanners (first step of
# SR-FR-SCAN-001; blocking on findings is a later step):
#
#   - NVIDIA SkillSpector, PyPI package `skillspector` (the calling workflow pins
#     skillspector==2.14.0), always run with --no-llm: static analysis only, no skill
#     content is sent to any LLM provider.
#   - Cisco skill-scanner, PyPI package `cisco-ai-skill-scanner` (the calling workflow
#     pins cisco-ai-skill-scanner==2.3.3), run without --use-llm, --use-virustotal,
#     --use-aidefense or --use-osv: core analyzers only.
#
# Usage:
#   scripts/scan-skills.sh <output-dir> <skill-root> [<skill-root> ...]
#   scripts/scan-skills.sh --summarize-only <output-dir>
#
# A skill directory is any directory that contains a SKILL.md file. For each skill the
# script writes under <output-dir>:
#   <scanner>/<skill-id>.json    machine-readable report
#   <scanner>/<skill-id>.sarif   SARIF report
#   <scanner>/<skill-id>.exit    scanner exit code
#   <scanner>/<skill-id>.log     scanner console log
#   <scanner>/version.txt        scanner version string
# plus one Markdown summary table in <output-dir>/summary.md, which is also appended to
# the file named by $GITHUB_STEP_SUMMARY when that variable is set (GitHub Actions and
# Forgejo Actions both provide it). <output-dir> must be outside the repository tree.
#
# Exit code: 0 when every scanner run produced a valid JSON report, even when the
# reports contain findings (report-only). Non-zero when a scanner could not run or
# produced no valid report (SkillSpector exit 2, Cisco skill-scanner exit 2, missing or
# invalid JSON, missing scanner binary, no skills found). Run errors are printed as
# Actions ::error:: annotations.
#
# Text that comes from a skill (ids, names, messages) is untrusted: in the Markdown
# summary it is escaped and put in code spans.
set -euo pipefail

SKILLSPECTOR_BIN="${SKILLSPECTOR_BIN:-skillspector}"
CISCO_SCANNER_BIN="${CISCO_SCANNER_BIN:-skill-scanner}"
SCANNERS=(skillspector cisco-skill-scanner)

usage() {
  sed -n '2,40p' "$0" | sed 's/^# \{0,1\}//'
}

annotate_error() {
  local msg="$1"
  msg="${msg//%/%25}"
  msg="${msg//$'\r'/%0D}"
  msg="${msg//$'\n'/%0A}"
  echo "::error::scan-skills: ${msg}"
}

OUT=""
SUMMARIZE_ONLY=0
ROOTS=()
while [ $# -gt 0 ]; do
  case "$1" in
    --summarize-only) SUMMARIZE_ONLY=1 ;;
    -h|--help) usage; exit 0 ;;
    *)
      if [ -z "$OUT" ]; then OUT="$1"; else ROOTS+=("$1"); fi
      ;;
  esac
  shift
done

if [ -z "$OUT" ]; then
  echo "scan-skills: an output directory is required" >&2
  usage >&2
  exit 2
fi
if [ "$SUMMARIZE_ONLY" -eq 0 ] && [ "${#ROOTS[@]}" -eq 0 ]; then
  echo "scan-skills: at least one skill root is required (or use --summarize-only)" >&2
  usage >&2
  exit 2
fi
if ! command -v python3 >/dev/null 2>&1; then
  annotate_error "python3 is required (both scanners are Python tools)"
  exit 2
fi
mkdir -p "$OUT"

if [ "$SUMMARIZE_ONLY" -eq 0 ]; then
  for bin in "$SKILLSPECTOR_BIN" "$CISCO_SCANNER_BIN"; do
    if ! command -v "$bin" >/dev/null 2>&1; then
      annotate_error "scanner binary not found on PATH: ${bin} (install the pinned versions first)"
    fi
  done

  declare -a IDS=()
  declare -a DIRS=()
  declare -A SEEN=()
  add_skill() {
    local dir="$1" id="$2" n
    if [ -n "${SEEN[$id]:-}" ]; then
      n=2
      while [ -n "${SEEN[${id}__${n}]:-}" ]; do n=$((n + 1)); done
      id="${id}__${n}"
    fi
    SEEN[$id]=1
    IDS+=("$id")
    DIRS+=("$dir")
  }

  for root in "${ROOTS[@]}"; do
    if [ ! -d "$root" ]; then
      annotate_error "skill root is not a directory: ${root}"
      continue
    fi
    if [ -f "$root/SKILL.md" ]; then
      add_skill "$(cd "$root" && pwd)" "$(basename "$root")"
    else
      while IFS= read -r -d '' f; do
        d="$(dirname "$f")"
        rel="${d#"$root"}"
        rel="${rel#/}"
        add_skill "$d" "$rel"
      done < <(find "$root" \( -name .git -o -name node_modules \) -prune -o -type f -name SKILL.md -print0 | sort -z)
    fi
  done

  if [ "${#IDS[@]}" -eq 0 ]; then
    annotate_error "no skill directories (no SKILL.md) found under the given roots"
  fi

  for scanner in "${SCANNERS[@]}"; do
    mkdir -p "$OUT/$scanner"
    case "$scanner" in
      skillspector) "$SKILLSPECTOR_BIN" --version >"$OUT/$scanner/version.txt" 2>&1 || echo unknown >"$OUT/$scanner/version.txt" ;;
      *) "$CISCO_SCANNER_BIN" --version >"$OUT/$scanner/version.txt" 2>&1 || echo unknown >"$OUT/$scanner/version.txt" ;;
    esac
  done

  for i in "${!IDS[@]}"; do
    id="${IDS[$i]}"
    dir="${DIRS[$i]}"
    base="$OUT/skillspector/$id"
    mkdir -p "$(dirname "$base")"
    code=0
    "$SKILLSPECTOR_BIN" scan "$dir" --no-llm --format json --output "$base.json" --report "sarif=$base.sarif" >"$base.log" 2>&1 || code=$?
    echo "$code" >"$base.exit"
    base="$OUT/cisco-skill-scanner/$id"
    mkdir -p "$(dirname "$base")"
    code=0
    "$CISCO_SCANNER_BIN" scan "$dir" --format json --format sarif --output-json "$base.json" --output-sarif "$base.sarif" >"$base.log" 2>&1 || code=$?
    echo "$code" >"$base.exit"
  done
fi

# Build the Markdown summary from the recorded reports. This is the single place that
# decides the exit code: findings are report-only, run errors fail the script.
python3 - "$OUT" <<'PY'
import json
import os
import sys
from pathlib import Path

OUT = Path(sys.argv[1])
SCANNERS = ["skillspector", "cisco-skill-scanner"]
SEVERITY_ORDER = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO", "WARNING", "NONE", "SAFE"]


def esc(value):
    """Escape untrusted text for a Markdown table cell."""
    text = str(value)
    for ch in ("\\", "`", "*", "_", "[", "]", "|", "<", ">"):
        text = text.replace(ch, "\\" + ch)
    return text.replace("\r", " ").replace("\n", " ")


def severity_counts(items):
    counts = {}
    for item in items:
        sev = str(item.get("severity", "UNKNOWN")).upper() if isinstance(item, dict) else "UNKNOWN"
        counts[sev] = counts.get(sev, 0) + 1
    ordered = [s for s in SEVERITY_ORDER if s in counts]
    ordered += sorted(s for s in counts if s not in SEVERITY_ORDER)
    return " ".join(f"{s}: {counts[s]}" for s in ordered) if ordered else "none"


def load_json(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return None


rows = []
errors = []
for scanner in SCANNERS:
    sdir = OUT / scanner
    version = ""
    vfile = sdir / "version.txt"
    if vfile.is_file():
        text = vfile.read_text(encoding="utf-8").strip()
        version = text.splitlines()[0] if text else ""
    exit_files = sorted(sdir.rglob("*.exit")) if sdir.is_dir() else []
    if not exit_files:
        errors.append(f"{scanner}: no scan runs recorded under {sdir}")
        rows.append((scanner, "-", version, "RUN ERROR", "run error", "no reports recorded", "-", "-"))
        continue
    for efile in exit_files:
        name = efile.name
        skill_id = str(efile.relative_to(sdir))[: -len(".exit")] if name.endswith(".exit") else str(efile.relative_to(sdir))
        code = efile.read_text(encoding="utf-8").strip()
        jfile = efile.with_name(name[: -len(".exit")] + ".json") if name.endswith(".exit") else efile.with_suffix(".json")
        data = load_json(jfile) if jfile.is_file() else None
        if code not in ("0", "1") or data is None:
            reason = f"exit {code}, valid JSON report: {'yes' if data is not None else 'no'}"
            errors.append(f"{scanner} `{skill_id}`: {reason}")
            rows.append((scanner, skill_id, version, "RUN ERROR", "run error", reason, "-", code))
            continue
        if scanner == "skillspector":
            ra = data.get("risk_assessment") or {}
            ac = data.get("analysis_completeness") or {}
            meta = data.get("metadata") or {}
            score = f"{ra.get('score', '?')} / {ra.get('max_issue_severity', '?')}"
            verdict = str(ra.get("recommendation", "?"))
            counts = severity_counts(data.get("issues") or [])
            completeness = f"{ac.get('coverage_percent', '?')}% {ac.get('status', '')}".strip()
            version = str(meta.get("skillspector_version") or version)
        else:
            score = str(data.get("max_severity", "?"))
            verdict = f"is_safe={data.get('is_safe', '?')}"
            counts = severity_counts(data.get("findings") or [])
            completeness = "-"
        rows.append((scanner, skill_id, version, score, verdict, counts, completeness, code))

lines = [
    "## Skill scanner reports (report-only)",
    "",
    "Findings never fail the job in this step. A run error (the scanner could not run or produced no valid report) is listed below and fails the step.",
    "",
    "| Skill | Scanner | Version | Score / max severity | Recommendation / is_safe | Severity counts | Completeness | Exit |",
    "|---|---|---|---|---|---|---|---|",
]
for scanner, skill_id, version, score, verdict, counts, completeness, code in rows:
    cells = (scanner, version, score, verdict, counts, completeness, code)
    lines.append("| `" + esc(skill_id) + "` | " + " | ".join(esc(c) for c in cells) + " |")
if errors:
    lines.append("")
    lines.append("### Run errors")
    lines.append("")
    for e in errors:
        lines.append("- " + esc(e))
summary = "\n".join(lines) + "\n"

(OUT / "summary.md").write_text(summary, encoding="utf-8")
print(summary)
step_summary = os.environ.get("GITHUB_STEP_SUMMARY")
if step_summary:
    with open(step_summary, "a", encoding="utf-8") as fh:
        fh.write(summary)
for e in errors:
    msg = e.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")
    print(f"::error::scan-skills: {msg}")
sys.exit(1 if errors else 0)
PY
