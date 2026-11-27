---
id: SKR-INT-002
title: "Экспорт каталога в формат реестра ToolHive"
type: INT
status: draft
priority: P3
owner: role-skr-maintainers
scope: skr-catalog
category: interop
source:
- "Stacklok ToolHive, Manage skills: файловый источник, skills в `data.skills`: https://docs.stacklok.com/toolhive/guides-registry/skills"
links:
  adr: []
  depends_on: []
  verified_by: []
version: 1
---
# SKR-INT-002: Экспорт каталога в формат реестра ToolHive

## Требование
`req~SKR-INT-002~1`

CI умеет выгружать каталог в формате файлового источника ToolHive Registry Server, чтобы компании с ToolHive могли подключить наш каталог как внешний источник.

Needs: impl, utest

## Обоснование
Мы не конкурируем с ToolHive, а встраиваемся рядом.

## Критерии приёмки
- Выгрузка проходит проверку схемы ToolHive
- ToolHive Registry Server синхронизирует выгрузку из git без ошибок
