# marketplace-generation Specification

## Purpose

Generate one vendor marketplace per visibility group so people get approved skills inside the AI client they already use.

## Requirements

### Requirement: Group marketplaces

The system SHALL write one marketplace per visibility group for Claude Code and for VS Code with GitHub Copilot, containing only signed releases visible to that group (SR-FR-MP-001, SR-FR-MP-002, SR-BR-005).

#### Scenario: A skill reaches only its groups

- **WHEN** a skill is visible to the group `finance` only
- **THEN** `mess-skills gen` puts it in the finance marketplace and in no other

### Requirement: Admin snippets

The system SHALL write managed-settings snippets that register the group marketplaces (SR-FR-MP-008).

#### Scenario: Snippets are written

- **WHEN** `mess-skills gen` finishes
- **THEN** `_admin/` holds the Claude Code managed settings and the VS Code settings snippets
