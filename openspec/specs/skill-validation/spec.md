# skill-validation Specification

## Purpose

Check that a skill folder follows the Agent Skills format and the registry limits before it can be released. Baseline from the TypeScript/Bun implementation at adoption time (see docs/requirements/coverage.ru.md).

## Requirements

### Requirement: Agent Skills format

The system SHALL accept a skill only when its folder has a `SKILL.md` with `name` and `description` front matter that matches the folder name (SR-FR-FMT-001).

#### Scenario: A skill without a name is rejected

- **WHEN** `mess-skills validate` runs on a skill whose `SKILL.md` has no `name`
- **THEN** the command fails and names the missing field

### Requirement: Size and content limits

The system SHALL reject a skill that exceeds the file count or total size limit or contains a symbolic link (SR-FR-FMT-007).

#### Scenario: A symbolic link is rejected

- **WHEN** a skill folder contains a symbolic link
- **THEN** validation fails and names the link

### Requirement: Computed risk class

The system SHALL compute a risk class for every skill from its files, for example `instruction-only` or `shell-execution` (SR-FR-FMT-004).

#### Scenario: A skill with a shell script is not instruction-only

- **WHEN** a skill ships a `.sh` script
- **THEN** the computed risk class is `shell-execution`
