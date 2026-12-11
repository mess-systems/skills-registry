## ADDED Requirements

### Requirement: No external telemetry

The system SHALL make no network request outside the configured hosts while building, as required by SR-FR-TEL-004.

#### Scenario: AC-2 Offline build

- **WHEN** `build`, `gen` and `catalog` run with outbound network blocked except the configured hosts
- **THEN** all three succeed and no other host is contacted
