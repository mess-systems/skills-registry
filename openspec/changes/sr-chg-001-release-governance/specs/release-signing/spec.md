## ADDED Requirements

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
