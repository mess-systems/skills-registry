---
id: SKR-FR-002
title: "Повторный выпуск той же версии с другим содержимым запрещён"
type: FR
status: draft
priority: P1
owner: role-skr-maintainers
scope: skr-catalog
category: versioning
source:
- "Stacklok ToolHive, Manage skills, «Publish a skill»: при существующей версии сервер отвечает 409 Conflict: https://docs.stacklok.com/toolhive/guides-registry/skills"
links:
  adr: []
  depends_on: []
  verified_by: []
version: 1
---
# SKR-FR-002: Повторный выпуск той же версии с другим содержимым запрещён

## Требование
`req~SKR-FR-002~1`

Пара «skill + версия» навсегда связана с одним digest содержимого. Попытка выпустить ту же версию с другим содержимым отклоняется в CI.

Needs: impl, utest

## Обоснование
Иначе одна и та же версия у разных сотрудников означает разный код; отзыв и аудит теряют смысл.

## Критерии приёмки
- CI падает, если тег версии уже существует или перенесён на другой коммит
- Индекс выпусков append-only: изменить digest выпущенной версии нельзя
- Тест: перенос тега на другой коммит блокируется
