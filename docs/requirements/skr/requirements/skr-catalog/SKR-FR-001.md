---
id: SKR-FR-001
title: "Неизменяемые версии skill по semver с каналами и указателем latest"
type: FR
status: draft
priority: P1
owner: role-skr-maintainers
scope: skr-catalog
category: versioning
source:
- "iflytek SkillHub, README, раздел Highlights, «Publish & Version»: https://github.com/iflytek/skillhub/blob/main/README.md"
- "Stacklok ToolHive, Manage skills, «Versioning behavior»: https://docs.stacklok.com/toolhive/guides-registry/skills"
links:
  adr: []
  depends_on: []
  verified_by: []
version: 1
---
# SKR-FR-001: Неизменяемые версии skill по semver с каналами и указателем latest

## Требование
`req~SKR-FR-001~1`

Каждый выпуск skill имеет версию semver из подписанного тега. Каталог хранит все выпущенные версии, канал (`stable`, `beta`) и указатель `latest`, который указывает на самую новую стабильную версию.

Needs: impl, utest

## Обоснование
SkillHub и ToolHive сходятся: потребителю нужна конкретная версия, а `latest` только удобный псевдоним. Выпуск старой версии задним числом не должен сдвигать `latest` (ToolHive).

## Критерии приёмки
- Версия берётся только из подписанного тега вида `<skill>/v<semver>`
- Выпуск версии ниже текущей `latest` не меняет `latest`
- Каталог показывает все версии и канал каждой
- Ссылка из маркетплейса и MCP указывает на конкретную версию и digest, а не на `latest`
