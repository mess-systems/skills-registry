## ADDED Requirements

### Requirement: Declared risk class

The system SHALL compare the declared risk class of a skill with the computed one and fail on a mismatch, as required by SR-FR-FMT-004.

#### Scenario: AC-1 Understated risk

- **WHEN** a skill declares `instruction-only` and ships a shell script
- **THEN** validation fails and shows both classes

### Requirement: No executable binaries

The system SHALL reject executable binary files in a skill, as required by SR-FR-FMT-007.

#### Scenario: AC-2 Binary in a skill

- **WHEN** a skill folder contains an ELF executable
- **THEN** validation fails and names the file
