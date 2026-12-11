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
