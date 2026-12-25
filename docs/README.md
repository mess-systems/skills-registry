# Documentation

- [`requirements/`](requirements/): draft requirements, revision 2 (189 requirements: 89 Must, 76 Should, 24 Could); coverage of the published TypeScript/Bun prototype; an implementation plan for that reference implementation; and the earlier SKR-* drafts.
- [`adr/ADR-001-kotlin-jvm-target.md`](adr/ADR-001-kotlin-jvm-target.md): Kotlin on the JVM is the target implementation, and the TypeScript/Bun prototype stays the reference. The port starts only after a kotlin-sdk release ships the Skills extension (constraint C-10).
- [`usage.md`](usage.md): install, commands and the end-to-end demo of `mess-skills`.
- [`clients.md`](clients.md): connect Claude Code, VS Code / GitHub Copilot and OpenCode.
- [`adr/ADR-002-adopt-app-factory.md`](adr/ADR-002-adopt-app-factory.md): development follows the app-factory process (accepted).
- [`plan/NEXT.md`](plan/NEXT.md): what is next, generated from the OpenSpec changes in [`../openspec/`](../openspec/).
- [`pipeline/`](pipeline/): the factory pipeline and templates.

Everything in this folder is licensed under [CC BY 4.0](../LICENSE-docs).
