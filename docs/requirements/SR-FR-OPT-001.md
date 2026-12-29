---
id: SR-FR-OPT-001
title: Employees can check a proposed plan against the original constraints
type: FR
status: proposed
priority: M
version: 1
links:
  adr: []
  depends_on: [SR-FR-FMT-001, SR-FR-FMT-002, SR-FR-POL-001]
  verified_by: []
---

# SR-FR-OPT-001 Check an optimization result before using it

## Requirement

`req~SR-FR-OPT-001~1`

An employee using the example optimization skill can describe a planning problem in natural language and receive a plan checked independently against the original inputs, with its recomputed objective and the solver's conclusion. If no plan passes validation, the employee receives the reason.

## Rationale

A plausible route can miss a delivery window. A cheap allocation can spend the same stock twice. [Issue #19](https://github.com/mess-systems/skills-registry/issues/19) asks for one reusable skill that a team can review and distribute with the example registry.

## Acceptance criteria

- A reviewer can reproduce the known optimum of small synthetic routing, scheduling and assignment problems offline.
- A reviewer can change a decision to break a constraint or falsify the reported score and see the discrepancy identified.
- An employee can distinguish a proven optimum, a feasible plan with a bound and a run that produced no usable plan.

## Notes

This proposal covers the distributed example. It adds no optimization commands to the registry.
