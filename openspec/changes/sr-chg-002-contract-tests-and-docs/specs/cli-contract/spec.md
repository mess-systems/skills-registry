## ADDED Requirements

### Requirement: Contract suite

The system SHALL pass a contract suite of reference inputs and expected outputs that does not depend on the implementation language, as required by SR-NFR-PORT-002.

#### Scenario: AC-1 Contract suite runs against the CLI

- **WHEN** a developer runs the contract suite against the `mess-skills` command
- **THEN** every reference case passes and the report names each case

### Requirement: Help for every command

The system SHALL print usage for every command with `--help`, as required by SR-FR-CLI-001.

#### Scenario: AC-2 Help for policy

- **WHEN** a user runs `mess-skills policy --help`
- **THEN** the usage of the command is printed and the exit code is 0
