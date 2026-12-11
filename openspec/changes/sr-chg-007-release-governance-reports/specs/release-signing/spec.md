## ADDED Requirements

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
