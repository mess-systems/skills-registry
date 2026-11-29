---
id: SKR-INT-001
title: "Ссылка на источник выпуска: git сейчас, OCI на следующем этапе"
type: INT
status: draft
priority: P2
owner: role-skr-maintainers
scope: skr-catalog
category: packages
source:
- "Stacklok ToolHive, Understanding skills, «Package types»: OCI (identifier, digest, media type) и Git (url, ref, commit, subfolder): https://docs.stacklok.com/toolhive/concepts/skills"
links:
  adr: []
  depends_on: []
  verified_by: []
version: 1
---
# SKR-INT-001: Ссылка на источник выпуска: git сейчас, OCI на следующем этапе

## Требование
`req~SKR-INT-001~1`

Запись выпуска в индексе содержит ссылку на источник: для git — URL, тег, коммит и подкаталог; поле для OCI (ссылка, digest, медиатип) зарезервировано под следующий этап.

Needs: impl, utest

## Обоснование
Совпадение с моделью ToolHive упрощает будущую совместимость и переход на OCI.

## Критерии приёмки
- Для каждой версии в индексе есть URL, тег, коммит и подкаталог
- Схема индекса допускает запись OCI без изменения существующих полей
