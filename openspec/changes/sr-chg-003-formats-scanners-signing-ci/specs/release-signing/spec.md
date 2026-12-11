## ADDED Requirements

### Requirement: No secret in arguments

The system SHALL read the `probe` token from the environment or standard input only, as required by SR-NFR-SEC-002.

#### Scenario: AC-3 Token argument refused

- **WHEN** a user runs `mess-skills probe --token <value>`
- **THEN** the command fails and explains how to pass the token safely
