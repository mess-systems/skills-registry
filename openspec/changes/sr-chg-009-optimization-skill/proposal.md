# Proposal

## Why

A dispatcher needs to know whether a route meets every delivery window and how much driving it requires. A convincing answer alone provides neither guarantee. [Issue #19](https://github.com/mess-systems/skills-registry/issues/19) proposes a reusable skill that delegates the search to [Google OR-Tools](https://github.com/google/or-tools) CP-SAT and checks the resulting decisions independently. The example also shows teams how to distribute the reviewed instructions and scripts together.

## What Changes

- Package `platform/optimization` in the example registry using the [Agent Skills specification](https://agentskills.io/specification). Document when to use it, which questions to ask and how to translate answers into model inputs.
- Provide offline Python templates for vehicle routing with time windows, shift scheduling and order assignment. Pair each with a validator that checks feasibility and recomputes the objective from the original problem and the proposed decisions.
- Report the checked plan, recomputed objective, status and best bound. Explain what to do when information is missing, a response is truncated, validation fails or the solver finds no solution within its limit.
- Demonstrate each contract with synthetic cases, known optima and deliberately invalid answers.

This PR adds the proposed requirement, OpenSpec documents and generated plan only. Implementation requires separate maintainer approval. Signing, publishing releases, registry runtime changes, model experiments, performance claims, reinforcement learning verifiers and fine-tuning are outside the change.

## Capabilities

### New Capabilities

- `optimization-skill` lets employees formulate, solve and independently check discrete planning problems using one distributed skill.

### Modified Capabilities

None.

## Impact

- Proposal files live in `openspec/changes/sr-chg-009-optimization-skill/`, [SR-FR-OPT-001](../../../docs/requirements/SR-FR-OPT-001.md) and the generated [plan](../../../docs/plan/NEXT.md).
- After approval, add `examples/skills-repo/skills/platform/optimization/`, register it in `examples/skills-repo/skills-policy.yaml` and document it in `examples/skills-repo/README.md`.
- Add offline coverage under `tests/`. Update existing tests and `demo.sh` only where they depend on the example inventory. Keep the Python dependency local to the skill. Leave JavaScript dependencies, CI, shared checks and repository settings untouched.

## Traceability

- Status: proposed
- Requirements: SR-FR-OPT-001, SR-FR-FMT-001, SR-FR-FMT-002, SR-FR-POL-001
- Design: [Optimization skill design](design.md)
- Milestone:
- Issues: #19
- Blocked by: none
