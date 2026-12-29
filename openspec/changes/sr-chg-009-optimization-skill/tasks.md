# Tasks

Implementation starts after maintainer approval and entry under **Ready to implement**. Use one commit per item and fast, targeted checks during development.

- [ ] 1. Document the workflow, JSON contracts, source links, execution limits and recovery rules in the skill and its references. Pin `ortools==9.15.6755` in the separate Python environment. Cover AC-2, AC-7 and AC-8.
- [ ] 2. Add the routing template and independent validator under `scripts/`. Test waiting, depot return, unused vehicles, zero-duration subtours and every routing constraint (AC-3, AC-6).
- [ ] 3. Add the shift template and independent validator. Test availability, daily and weekly limits, overnight rest, shortages and workload spread including idle workers (AC-4, AC-6).
- [ ] 4. Add the assignment template and independent validator. Test indivisibility, stock, capacity, per-order costs and infeasibility (AC-5, AC-6, AC-7).
- [ ] 5. Register the skill in the example policy and README. Run `mess-skills validate`, resolve every local link and check the source links offline against the expected destinations. Adjust only affected inventory assertions and demo steps (AC-1).
- [ ] 6. Check all three templates on small and edge cases. Cover malformed output, falsified objectives and failure paths with synthetic data. Use test titles beginning with `[sr-chg-009-optimization-skill/AC-n]` for each scenario, then run the scoped coverage check before archiving.
- [ ] 7. Once implementation is ready for review, mark the change done, archive with OpenSpec 2.3.0 and regenerate the plan. Run `bun run verify`, `bun run check:all` and `bun run check:clean-tree` once at the end. Fill the PR report with the results.

Keep Python environments, bytecode, logs and generated outputs in ignored or temporary locations. Verify instructions with offline checks and reviewer walkthroughs. Do not invoke a model, sign a release or publish a skill.
