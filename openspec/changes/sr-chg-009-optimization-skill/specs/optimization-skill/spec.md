## ADDED Requirements

### Requirement: One distributable skill

The example registry SHALL expose `platform/optimization` as a single Agent Skill with its scripts, references and policy entry (SR-FR-FMT-001, SR-FR-FMT-002, SR-FR-POL-001).

#### Scenario: AC-1 Review the skill as a package

- **WHEN** a reviewer follows the example README, opens `examples/skills-repo/skills/platform/optimization/SKILL.md` and runs `mess-skills validate --repo examples/skills-repo`
- **THEN** validation succeeds, the policy names the audience and status without attributing a real approval, and the entry point states the purpose, author, version, licenses and Python requirements
- **AND** its local links resolve to the bundled references, templates and validators, the seven sources in #19 are clickable, and the script environment pins `ortools==9.15.6755` separately from the registry

### Requirement: Translate a planning request into a solver task

The skill SHALL guide the user from a natural-language request to a discrete model with explicit inputs, variables, hard constraints, preferences and objectives (SR-FR-OPT-001).

#### Scenario: AC-2 Clarify a decision that changes the answer

- **WHEN** a dispatcher asks for routes with the least travel time but omits vehicle capacities
- **THEN** the skill asks for the missing capacities before solving, maps the clarified request to a routing template and delegates the search to CP-SAT
- **AND** a request to total the travel times of an already fixed route uses direct calculation without a search

### Requirement: Solve three families of problems offline

The skill SHALL provide runnable Python templates with JSON input and output for each of the following problems. Each result SHALL pass its own independent check (SR-FR-OPT-001).

#### Scenario: AC-3 Route vehicles with waiting and a depot return

- **WHEN** two vehicles of capacity two are available at the depot at time zero. Customers A and B each need one unit of cargo and one time unit of service. Their windows are [5, 7] and [7, 10]. Travel times in either direction are 2 between the depot and A, 1 between A and B, and 4 between B and the depot.
- **THEN** one vehicle can wait at A, serve A and B, and return to the depot with minimum travel time 7 while the other vehicle stays unused
- **AND** every customer belongs to exactly one depot trip, capacity and timing hold throughout, and disconnected subtours are invalid even with zero travel and service times

#### Scenario: AC-4 Cover shifts before balancing workloads

- **WHEN** two workers are available for one evening position on each of two consecutive days. The weekly maximum is two shifts each. A third worker is unavailable all week, and nobody can fill the morning position on day two.
- **THEN** the minimum shortage is one position and the minimum workload spread at that shortage is one shift, counting the idle worker
- **AND** a valid schedule respects availability, staffing limits, at most one shift per worker per day, weekly maxima and the ban on the first shift after working the previous day's last shift

#### Scenario: AC-5 Ship each order from one warehouse

- **WHEN** warehouses A and B each stock two units of a product and have spare capacity. For an order of two units, A charges 3 and B charges 4. For a second order of one unit, A charges 1 and B charges 5.
- **THEN** B ships the whole first order and A ships the second for a minimum cost of 5
- **AND** the plan consumes only available stock and capacity and pays one shipping charge per order

### Requirement: Verify decisions independently and qualify the result

The skill SHALL check each candidate using only the original instance and the proposed solution, recompute the objective and distinguish validation from the solver's proof status (SR-FR-OPT-001).

#### Scenario: AC-6 Detect a broken constraint or a false total

- **WHEN** a reviewer gives each validator a valid candidate, then separately submits malformed output, an individual violation of each rule and a falsified objective
- **THEN** the valid candidate passes without running the solver, each invalid decision or malformed response produces a concrete error, and a false total is flagged against the recomputed value
- **AND** the checks cover travel and return times, both scheduling objectives and shipping cost, including edge cases for each template

#### Scenario: AC-7 Distinguish a bound from a proof

- **WHEN** a user receives an `OPTIMAL` or `FEASIBLE` result
- **THEN** the user sees the independently checked plan, recomputed objective, solver status and best bound, with optimality claimed only for `OPTIMAL`
- **AND** an indivisible order larger than any single warehouse's stock yields `INFEASIBLE`, an invalid model yields `MODEL_INVALID`, and a search stopped without a solution or proof yields `UNKNOWN`. None of these three outcomes presents a plan or a fabricated objective.

### Requirement: Bound generation, execution and repair

The skill SHALL keep generated code isolated, separate reasoning, completion and solver limits, and bound recovery attempts (SR-FR-OPT-001).

#### Scenario: AC-8 Stop safely after a failed attempt

- **WHEN** a response is truncated or a complete program fails to run or validate
- **THEN** partial code is discarded with at most one retry using a shorter prompt or moderately larger budget, and a concrete execution or validation error allows at most one repair followed by fresh validation
- **AND** only complete programs run in a time-limited isolated process without network access or credentials. If isolation is unavailable or recovery fails, the user gets a specific failure instead of an unchecked plan.
- **AND** the skill recommends a separate reasoning setting where supported, sets completion and solver limits, treats suggested values as starting points and records available token usage
