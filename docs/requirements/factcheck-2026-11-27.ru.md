# Сверка фактов документа требований, редакция 2

Дата сверки: 27.11.2026. Сверялись только версии, даты и статусы, которые можно дёшево проверить по первоисточникам:

- GitHub Releases и Pull Requests через публичный API;
- `maven-metadata.xml` на Maven Central;
- Adoptium API;
- страницы спецификаций.

Даты релизов GitHub указаны календарной датой первоисточника, без времени суток.

## Что неверно или устарело

| № | Где в документе | В документе | По первоисточнику | Что сделать |
|---|---|---|---|---|
| F-1 | раздел 7.1, источники | Harbor v2.15.5 (12.11.2026) как текущая версия | v2.15.5 — патч старой ветки 2.15. Новейший minor — [v2.16.0 от 10.11.2026](https://github.com/goharbor/harbor/releases/tag/v2.16.0) | писать «Harbor v2.16.0 (ветка 2.15 поддерживается, v2.15.5)» |
| F-2 | SR-FR-SIG-009, Q-3 | «принимает ли публичный Fulcio токены Forgejo — **проверить**» | В [конфиге издателей Fulcio](https://github.com/sigstore/fulcio/blob/main/config/identity/config.yaml) 22 издателя, Forgejo, Gitea и Codeberg среди них нет. На [странице OIDC в Fulcio](https://docs.sigstore.dev/certificate_authority/oidc-in-fulcio/) их тоже нет | Q-3 можно закрыть: для Forgejo Actions нужен свой ключ или частный Fulcio (как и записано в SR-FR-SIG-009) |
| F-3 | источники, SEP-2640 | «Final, 13.09.2026» | На [странице SEP](https://modelcontextprotocol.io/seps/2640-skills-extension) статус Final подтверждён; указана дата создания 2026-04-23, даты перехода в Final на странице нет | оставить «Final», дату пометить «**проверить**» |
| F-4 | раздел 8 | «… revoke, serve с JWT и группами, 110 тестов» | верно для коммита `7488f0a`: 110 тестов, из них 108 проходят, 2 пропускаются без cosign или OIDC-токена Sigstore | оставить; в публичной редакции уточнено «108 проходят, 2 пропускаются» |

## Что подтверждено

| Утверждение в документе | Источник | Итог |
|---|---|---|
| Kotlin 2.4.21 от 08.10.2026 — последний релиз | [JetBrains/kotlin releases](https://github.com/JetBrains/kotlin/releases) | верно для стабильных; есть pre-release 2.5.0-RC2 от 25.11.2026 |
| JDK LTS 25, последний feature-релиз 27 | [Adoptium API](https://api.adoptium.net/v3/info/available_releases) | верно (`most_recent_lts` 25, `most_recent_feature_release` 27, tip 28) |
| Gradle 9.9.2 от 19.11.2026 | [gradle releases](https://github.com/gradle/gradle/releases) | верно |
| kotlin-sdk 0.16.0 от 27.10.2026, без Skills | [releases](https://github.com/modelcontextprotocol/kotlin-sdk/releases), Maven Central `io.modelcontextprotocol:kotlin-sdk` | верно |
| kotlin-sdk PR #1215 открыт, issue #1020 в milestone 0.17.0 | GitHub API | верно |
| sigstore-java 2.4.0 от 21.10.2026 | [releases](https://github.com/sigstore/sigstore-java/releases), Maven Central | верно |
| JGit 7.8.1.202611041320-r от 04.11.2026; модули `gpg.bc`, `ssh.apache` | Maven Central `org.eclipse.jgit` | верно (у JGit нет релизов на GitHub, проверено по Maven Central) |
| Nimbus JOSE+JWT 10.10, Nimbus OAuth 2.0 SDK 11.39 | Maven Central | верно |
| Ktor 3.6.2 от 25.11.2026 | [ktor releases](https://github.com/ktorio/ktor/releases) | верно |
| Clikt 5.2.1 от 18.11.2026 | GitHub, Maven Central | верно |
| networknt json-schema-validator 3.0.9; snakeyaml-engine 3.2; bcprov-jdk18on 1.87 | Maven Central | верно |
| GraalVM Community 25 Innovation 6 (graal 25.6.5.1, JDK 25.0.5.1) от 24.11.2026 | [graalvm-ce-builds](https://github.com/graalvm/graalvm-ce-builds/releases) | верно |
| Jib 3.5.4-gradle от 14.07.2026; JReleaser 1.27.0 от 31.10.2026 | GitHub releases | верно (у JReleaser есть 2.0.0-SNAPSHOT, это не релиз) |
| agentgateway v1.7.0 от 27.10.2026; PR #4214 слит 20.11.2026, PR #4490 слит 24.11.2026, PR #4391 draft | GitHub API | верно; релиза со Skills нет |
| MCP Go SDK v1.8.0 от 14.09.2026; PR #1238 открыт | GitHub API | верно; есть pre-release v1.9.0-pre.1 от 17.11.2026 |
| MCP TypeScript SDK 2.4.0 | [typescript-sdk releases](https://github.com/modelcontextprotocol/typescript-sdk/releases) | верно (23.10.2026) |
| Agent Skills PR #254 и #380 открыты | GitHub API | верно |
| iflytek/SkillHub v0.2.28 (20.11.2026), ToolHive v0.69.1 (25.11.2026), vercel-labs/skills v1.9.0 (16.11.2026), MCP Registry v1.8.16 (23.11.2026), redhat-et/skillimage v0.7.2 (28.05.2026), Cisco skill-scanner 2.3.2 (26.10.2026), Backstage v1.57.3 (26.11.2026) | GitHub releases | верно |
| Ссылки на документацию вендоров (Claude Code, Cursor, GitHub Changelog 16.11.2026, VS Code Skills over MCP, OpenAI, Gemini CLI), ToolHive, Snyk, матрица клиентов MCP | HTTP 200 на 27.11.2026 | ссылки живые; содержание не перепроверялось |

## Не проверялось (остаётся «проверить» в документе)

- Q-4 — поддержка SEP-2640 в клиентах (матрица ведётся сообществом).
- Q-5 — подпись выпусков в SkillHub.
- Q-8 — совместимость с API MCP Registry.
- Q-10 — дата редакции спецификации Agent Skills.
- Q-12 — подпись своим ключом и Rekor v2 в sigstore-java.
- Пометки «**проверить**» в SR-NFR-IMPL-004…009 и строки «?» в таблице раздела 7.

Для этих пунктов нужен разбор документации или пробная сборка. Сверкой версий их не закрыть.
