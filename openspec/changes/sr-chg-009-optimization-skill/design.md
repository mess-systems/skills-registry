# Design

## Context

The example registry already distributes instructions, reference material and scripts as a unit. A team can review the model and the independent check together. A model can still translate a request incorrectly, so the user needs to see the assumptions and the objective before relying on the result.

## Decisions

### Package and review

Follow the layout of [review-requirements](../../../examples/skills-repo/skills/platform/review-requirements/SKILL.md) and [token-spend-report](../../../examples/skills-repo/skills/finance/token-spend-report/SKILL.md). Keep `SKILL.md` short. Include `name`, `description`, `license`, `compatibility`, `metadata.version` and `metadata.author`. Use [CC BY 4.0](../../../LICENSE-docs) for instructions and [Apache-2.0](../../../LICENSE) for code. Put detailed contracts and examples in `references/`, runnable Python templates, validators and a separate `ortools==9.15.6755` pin in `scripts/`. Link every script and reference from the entry point.

Keep the audience and lifecycle in the example policy. Use the platform team as author and omit personal approval records. The example README should explain how a team reviews and distributes the skill. Keep contributor procedures in the existing `.agents/skills/` directory.

### From words to a model

Use direct arithmetic or lookup when there is no choice to optimize. Otherwise identify inputs and units, decisions, hard rules, preferences and the ordered objective. Clarify any missing fact that could change feasibility or ranking. Select the closest template, show the mapping and adapt the program. Leave enumeration to CP-SAT.

Each template reads a JSON instance and emits JSON containing the solver status and, when available, a candidate and best bound. Document integer units and the interpretation of each bound. Keep the original instance unchanged. A separate validator reads only that instance and the candidate decisions. It must work without the solver, its variables, its constraint builders or its reported totals. Compare any claimed objective with the recomputation before presenting a result. A feasible candidate cannot independently prove an optimality claim.

| Problem | Decisions and constraints to check independently | Objective |
|---|---|---|
| Vehicle routing with time windows | Reconstruct each used vehicle's depot round trip. Visit each customer exactly once. Check capacities and reconstruct the timing of travel, waiting and service against each window. Check connectivity even when durations are zero. Permit unused vehicles. | Sum travel times, including return legs. Exclude waiting and service. |
| Shift scheduling | Count assignments against demand and availability. Enforce one shift per worker per day at most, the weekly cap and the last-to-first rest rule on consecutive days. Count every worker, including those with zero shifts. | Minimize uncovered positions, then the difference between the largest and smallest workloads. |
| Warehouse assignment | Verify that each entire order goes to one warehouse. Aggregate product quantities against local stock and check total usage against warehouse capacity. | Sum one shipping charge per order, regardless of the number of units or lines. |

For scheduling, solve for shortages first. Only fix a proven minimum before optimizing workload spread. Share the solver time limit across phases. Identify the phase and units of the bound. If the search stops with a candidate before both objectives are proven, report it as feasible and identify what remains unproven.

### Execution and reporting

Use a pre-provisioned, isolated process with no network or credentials and an external deadline. A Python virtual environment manages packages only. If isolation is unavailable, stop before executing generated code. Keep validators and original inputs outside the generated program's writable area.

Recommend a reasoning budget or effort setting where supported. Set separate limits for completion length and solver time. Document starting values as suggestions and record available token counts. Discard truncated code and retry at most once with a shorter prompt or moderately larger budget. Give a concrete execution or validation error to the model for at most one repair, then run the independent checks again. Report persistent failures without presenting a rejected candidate.

| Solver status | What the user can conclude |
|---|---|
| `OPTIMAL` | The solver proved the objective optimal. Show the plan only after validation. |
| `FEASIBLE` | A checked plan is available. Show its recomputed objective and the solver's best bound without claiming optimality. |
| `INFEASIBLE` | The solver proved that the model has no feasible solution. |
| `MODEL_INVALID` | The model failed validation. Report the diagnostic. |
| `UNKNOWN` | The solver reached no conclusion. A search limit does not prove infeasibility. |

For the last three statuses, never fabricate a solution or objective. Distinguish process failures from solver conclusions.

## Measurable checks

Use small synthetic fixtures with independently known optima and at least one edge case per template. Compare objective values and feasibility so tied plans can differ. For each constraint, mutate a valid answer to break that rule and verify the diagnostic. Include malformed JSON, unknown or repeated identifiers, missing decisions and false totals. Exercise a proven infeasible assignment. Where a live limit is nondeterministic, check the no-result reporting path with a synthetic status instead of asserting a timing threshold.

## Open questions

- Which example audience should receive the executable skill, `engineering` or `everyone`?
- Should a time window constrain service start or service completion?
- Should warehouse capacity count orders or units?

## Reference material

- [Agent Skills specification](https://agentskills.io/specification) and [Google OR-Tools](https://github.com/google/or-tools).
- [Issue #19](https://github.com/mess-systems/skills-registry/issues/19) supplies the five Google guides on CP-SAT, vehicle routing, time windows, employee scheduling and assignment. Include direct Markdown links to all seven sources in the skill. Use the [documented per-line rule](../../../pipeline/README.md) with a reason for each official documentation URL outside the host list.
