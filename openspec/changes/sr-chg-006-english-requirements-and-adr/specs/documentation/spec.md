## ADDED Requirements

### Requirement: English requirements and decision records

The repository SHALL keep the requirement sources and architecture decision records in English.

#### Scenario: AC-1 Russian documents are translated

- **WHEN** a contributor opens `docs/requirements/` or `docs/adr/ADR-001-kotlin-jvm-target.md`
- **THEN** the text is in English, and every requirement id, status, priority and phase is the same as in the Russian source

#### Scenario: AC-2 The language rule covers the translated documents

- **WHEN** `bun run check:forbidden` runs after the two language exceptions are removed from `pipeline/forbidden.json`
- **THEN** the check passes, and a Russian sentence added to these files would fail it
