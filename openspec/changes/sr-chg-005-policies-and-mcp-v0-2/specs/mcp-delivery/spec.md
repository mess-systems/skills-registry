## ADDED Requirements

### Requirement: Disable without a release

The system SHALL stop delivering a skill to a scope named in the policy without a new release, as required by SR-FR-POL-006.

#### Scenario: AC-1 Disabled for a group

- **WHEN** an admin disables a skill for the group `finance` in the policy
- **THEN** members of `finance` no longer see it over MCP or in their marketplace, other groups still do

### Requirement: Subject id in the log

The system SHALL write the subject id and not the email address to the delivery log, as required by SR-NFR-COMP-001.

#### Scenario: AC-2 No email in the log

- **WHEN** a caller with an email claim reads a skill
- **THEN** the log line has the subject id and a trace id and no email address
