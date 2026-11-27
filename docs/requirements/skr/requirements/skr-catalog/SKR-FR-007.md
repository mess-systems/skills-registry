---
id: SKR-FR-007
title: "Поиск и фильтры в статическом каталоге"
type: FR
status: draft
priority: P2
owner: role-skr-maintainers
scope: skr-catalog
category: discovery
source:
- "iflytek SkillHub, README, «Discover»: полнотекстовый поиск с фильтрами по пространству и свежести: https://github.com/iflytek/skillhub/blob/main/README.md"
- "Stacklok ToolHive, Manage skills, параметры search и status: https://docs.stacklok.com/toolhive/guides-registry/skills"
links:
  adr: []
  depends_on: []
  verified_by: []
version: 1
---
# SKR-FR-007: Поиск и фильтры в статическом каталоге

## Требование
`req~SKR-FR-007~1`

Статический каталог, собранный в CI, позволяет искать по имени и описанию и фильтровать по пространству имён, статусу и дате выпуска без серверной части.

Needs: impl, utest

## Обоснование
Каталог нужен и руководителю, и инженеру, но поднимать ради него сервер мы не хотим.

## Критерии приёмки
- Поиск работает в браузере по заранее собранному индексу
- Фильтры: пространство имён, статус, дата выпуска
- Каталог открывается с любого статического хостинга
