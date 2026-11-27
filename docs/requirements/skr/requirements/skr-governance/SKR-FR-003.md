---
id: SKR-FR-003
title: "Статусы жизненного цикла: active, deprecated, archived, revoked"
type: FR
status: draft
priority: P1
owner: role-skr-maintainers
scope: skr-governance
category: lifecycle
source:
- "Stacklok ToolHive, Understanding skills, статусы active / deprecated / archived: https://docs.stacklok.com/toolhive/concepts/skills"
links:
  adr: []
  depends_on: []
  verified_by: []
version: 1
---
# SKR-FR-003: Статусы жизненного цикла: active, deprecated, archived, revoked

## Требование
`req~SKR-FR-003~1`

У каждой версии skill есть статус `active`, `deprecated`, `archived` или `revoked`. Статус меняется только через PR в репозиторий политики. `revoked` (наше расширение) означает немедленный запрет выдачи.

Needs: impl, utest

## Обоснование
ToolHive показывает минимальный набор статусов; для безопасности нужен ещё отзыв, которого у ToolHive нет.

## Критерии приёмки
- `deprecated` виден в каталоге с пометкой и датой
- `archived` не выдаётся новым пользователям, но остаётся в истории
- `revoked` убирается из маркетплейсов при следующей генерации и сразу перестаёт отдаваться MCP-сервером
- Каждая смена статуса фиксируется в журнале (SKR-OPS-001)
