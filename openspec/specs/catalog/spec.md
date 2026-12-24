# catalog Specification

## Purpose

A static catalogue site that says, in plain language, what is allowed, who owns it and when it was checked.

## Requirements

### Requirement: Static catalogue

The system SHALL build a static site with search, one card per skill and a decision log from the release history (SR-FR-CAT-001, SR-FR-CAT-004).

#### Scenario: Card shows owner and status

- **WHEN** `mess-skills catalog` runs on a registry with a released skill
- **THEN** the skill card shows its owner, approvers, audiences, release date and status

### Requirement: Author and withdrawal on the card

The catalogue card SHALL show the release author and the steps to withdraw the skill, as required by SR-BR-002 and SR-FR-CAT-02.

#### Scenario: AC-3 Card shows author and withdrawal

- **WHEN** a reader opens the card of a released skill
- **THEN** the card shows who authored the release and how to withdraw it
