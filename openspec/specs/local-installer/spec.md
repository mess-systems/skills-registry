# local-installer Specification

## Purpose

TBD - created by archiving change sr-chg-008-local-installer-and-p0. Update Purpose after archive.

## Requirements

### Requirement: Verified local install

The system SHALL install a skill from a registry into local agent directories only after verifying its signature against the trust policy and its SHA-256 digests, as required by the trust guarantees of SR-FR-SIG-001 and SR-FR-SIG-003.

#### Scenario: AC-1 add installs a verified skill

- **WHEN** a developer runs `mess-skills add platform/review-requirements` against a registry whose release is signed and trusted
- **THEN** the skill files appear under `.agents/skills/review-requirements/` (symlinked from the canonical store `.mess-skills/store/`), and `skills-lock.json` records the id, version, digest, registry, agents and mode

#### Scenario: AC-2 add refuses a revoked or yanked version

- **WHEN** a developer runs `mess-skills add platform/legacy-deploy-notes` whose latest version is revoked or yanked
- **THEN** the command fails with a clear error naming the lifecycle state and the reason, and nothing is installed

#### Scenario: AC-3 add refuses an unsigned or tampered release

- **WHEN** a developer runs `mess-skills add` on a release that is unsigned (without `--allow-unsigned`) or whose archive digest does not match the signed spec
- **THEN** the command fails and no files are written to the target agent directories

### Requirement: Lockfile restore

The system SHALL restore every skill pinned in `skills-lock.json` with exact digest match, as required by reproducible onboarding (SR-FR-REL-003).

#### Scenario: AC-4 install restores from the lockfile

- **WHEN** a teammate runs `mess-skills install` in a project with a committed `skills-lock.json`
- **THEN** every pinned skill is re-verified (signature, revocation, digest) and linked into the agent directories; a pinned skill that was revoked, yanked or changed digest fails loudly

### Requirement: Local inventory and removal

The system SHALL list and remove locally installed skills, keeping the lockfile in sync.

#### Scenario: AC-5 list shows installed skills

- **WHEN** a developer runs `mess-skills list`
- **THEN** each installed skill is shown with its id, version, target agent directories and whether it matches the lockfile

#### Scenario: AC-6 remove cleans up

- **WHEN** a developer runs `mess-skills remove platform/review-requirements`
- **THEN** the symlinks or copies are removed from every target agent directory, unused store entries are cleaned, and `skills-lock.json` no longer lists the skill
