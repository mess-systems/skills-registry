# mcp-delivery Specification

## Purpose

Serve skills over the MCP Skills Extension to authenticated callers, filtered by their groups.

## Requirements

### Requirement: Group visibility over MCP

The system SHALL list and serve only skills whose audiences include one of the caller's groups, taken from a JWT verified against a JWKS (SR-FR-MCP-001, SR-FR-MCP-002, SR-FR-POL-002).

#### Scenario: Caller outside the audience

- **WHEN** a caller whose token has no matching group asks for a skill
- **THEN** the skill is neither listed nor readable

### Requirement: Signature gate and audit

The system SHALL serve only releases with a verified signature and write every delivery to an audit log (SR-FR-MCP-003, SR-NFR-REL-001).

#### Scenario: Unsigned release is not served

- **WHEN** the index contains a release without a valid signature
- **THEN** the server does not offer it and records the rejection
