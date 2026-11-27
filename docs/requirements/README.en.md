# skills-registry requirements

[Русская версия](README.md)

The requirements for skills-registry from mess.systems cover everything from the v0.1 MVP to the enterprise v1.x. They are drafts: nothing is approved yet. IDs may change when the requirements move into the [requirements template](https://github.com/mess-systems/requirements) format. The documents are in Russian.

| File | Contents |
|---|---|
| [skills-registry-requirements.ru.md](skills-registry-requirements.ru.md) | Requirements, revision 2 (27 Nov 2026). It has 189 requirements: 89 Must, 76 Should and 24 Could. It also covers architecture constraints C-1…C-10, a comparison with similar projects, the phases and the open questions |
| [coverage.ru.md](coverage.ru.md) | How the published [`prototype/`](../../prototype/) at commit `7488f0a` (108 tests passing, 2 skipped) covers every Must and Should requirement (done, partial or missing), with file pointers |
| [implementation-plan.ru.md](implementation-plan.ru.md) | A plan to close Must gaps in the TypeScript/Bun reference implementation, and what C-10 still blocks for the Kotlin port |
| [skr-reconciliation.ru.md](skr-reconciliation.ru.md) | How revision 2 maps to the 13 earlier SKR-* drafts and to the requirements template: ID mapping, conflicts and a proposed ID scheme |
| [factcheck-2026-11-27.ru.md](factcheck-2026-11-27.ru.md) | Versions, dates and statuses from the document, checked against primary sources on 27 Nov 2026 |
| [skr/](skr/) | The 13 SKR-* drafts, one file per requirement |
| [../adr/ADR-001-kotlin-jvm-target.md](../adr/ADR-001-kotlin-jvm-target.md) | Decision record. Kotlin on the JVM is the target implementation, and the TypeScript/Bun prototype stays the reference. The port starts only after a kotlin-sdk release ships the Skills extension (constraint C-10) |

Open items:

- **Q-2:** multi-tenancy, SCIM group sync and the portal. These stay out of the plan until Q-2 is decided.
- **C-10:** the Kotlin port waits for a kotlin-sdk release with the Skills extension.
- **«проверить» ("to check"):** every item with this mark stays open until a primary source confirms it.

Documentation licence: [CC BY 4.0](../../LICENSE-docs).
