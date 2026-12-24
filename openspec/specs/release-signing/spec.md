# release-signing Specification

## Purpose

Build, version, sign, verify and withdraw skill releases. Git is the source of truth; a released version never changes.

## Requirements

### Requirement: Immutable versions

The system SHALL refuse to release a version that already exists with different content (SR-FR-REL-002, SR-FR-REL-003).

#### Scenario: Same version, new content

- **WHEN** `mess-skills build` runs for a version that is already in the index with another digest
- **THEN** the build fails and the index is unchanged

### Requirement: Signed releases

The system SHALL sign every release, keyless with Sigstore by default or with an own key, and verify the signature before delivery (SR-FR-SIG-001, SR-FR-SIG-003).

#### Scenario: A tampered release is not delivered

- **WHEN** a release archive no longer matches its signed digest
- **THEN** `mess-skills verify` fails and the release is not served

### Requirement: Withdrawal

The system SHALL remove a revoked skill or version from every delivery channel on the next run (SR-BR-003, SR-FR-LC-005).

#### Scenario: Revoked version disappears

- **WHEN** a version is revoked
- **THEN** the next `gen` and the next MCP request no longer offer it

### Requirement: Release export and import

The system SHALL export a release to an archive and import it only when the digest matches the index, as required by SR-FR-SRC-006.

#### Scenario: AC-1 Imported release matches its digest

- **WHEN** an admin imports an exported release whose archive was not changed
- **THEN** the release appears in the index with the same digest

#### Scenario: AC-2 Changed archive is refused

- **WHEN** an admin imports an archive whose digest differs from the export
- **THEN** the import fails and the index is unchanged

### Requirement: Rollback of latest

The system SHALL let an admin point `latest` to an earlier version only through an explicit `pin` with a reason, recorded in the decision log, as required by SR-FR-REL-006.

#### Scenario: AC-3 Pinned latest

- **WHEN** an admin sets a `pin` with a reason in the policy and runs the build
- **THEN** `latest` points to the pinned version and the decision log shows the reason

### Requirement: Separation of duties

The system SHALL refuse a release whose only approver is its author, as required by SR-FR-LC-002.

#### Scenario: AC-4 Author approves own release

- **WHEN** the author is the only approver of a release
- **THEN** the build fails and names the missing independent approval

### Requirement: Pull request report

The system SHALL print, for a pull request, which releases change, who must approve them and the scanner results, as required by SR-FR-LC-004.

#### Scenario: AC-1 Report for a changed skill

- **WHEN** a pull request changes one skill and CI runs the report command
- **THEN** the report names the skill and its new version, the required approvers from the namespace reviewers and the scanner findings

### Requirement: Recorded approval

The system SHALL refuse to release a version without a recorded approval, as required by SR-FR-LC-001.

#### Scenario: AC-2 No approval

- **WHEN** a skill policy entry has no `approvedBy` and the build runs
- **THEN** the build fails and names the missing approval
