# Example skills repository

A sample repository for skills-registry by mess.systems: five skills in three namespaces,
a policy file, CI workflows for GitHub Actions and Forgejo Actions, and a "Propose a skill"
issue form.

| Skill | Audience | What it shows |
|---|---|---|
| `platform/review-requirements` | everyone | instruction-only skill with a reference file |
| `platform/changelog-summary` | engineering | skill with a shell script (shell-execution) |
| `finance/token-spend-report` | finance | restricted audience; script that reaches the network |
| `platform/legacy-deploy-notes` | engineering | revoked: hidden from marketplaces and the MCP server |
| `editorial/research-visuals` | everyone | instruction-only demo skill adapted from google-gemini/demolab (Apache-2.0) |

Run `../../demo.sh` from the repository root to see the whole flow.

## CI: report-only skill scanners

Both example workflows also run two external skill scanners in report-only mode (first step of SR-FR-SCAN-001) via `scripts/scan-skills.sh` from the skills-registry checkout: SkillSpector 2.14.0 (`skillspector==2.14.0`, always with `--no-llm`) and Cisco skill-scanner 2.3.3 (`cisco-ai-skill-scanner==2.3.3`, no LLM options). No secrets are used and no skill content is sent to an LLM.

- GitHub Actions (`.github/workflows/skills-release.yml`): on a pull request, the skills changed in the PR are scanned (derived from the diff against the PR base); when the diff touches no skill, and on tag pushes, all skills under `skills/` are scanned.
- Forgejo Actions (`.forgejo/workflows/skills-release.yml`): runs in a container, so Python 3.13 and the pinned scanners are installed with uv from GitHub releases; all skills are scanned on every run; reports are uploaded with the patched Forgejo artifact action `code.forgejo.org/forgejo/upload-artifact` at tag v4, because the `actions/upload-artifact` mirror on code.forgejo.org does not work.

JSON and SARIF reports per skill and scanner are uploaded as the `skill-scanner-reports` artifact, and a Markdown summary table is appended to the job summary. Findings never fail the job; a scanner that could not run or produced no valid report fails the step with an `::error::` annotation. Blocking on findings is a later step.

## GitLab CI

[`.gitlab-ci.yml`](.gitlab-ci.yml) installs `mess-skills` v0.1.0, runs `report` on merge requests, and on a tag `<namespace>/<skill>/v<semver>` builds, signs, publishes marketplaces and writes the catalogue to GitLab Pages.
