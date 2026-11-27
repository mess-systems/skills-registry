---
id: SKR-FR-006
title: "Наборы skills: версионируемая коллекция с точкой входа"
type: FR
status: draft
priority: P3
owner: role-skr-maintainers
scope: skr-catalog
category: suites
source:
- "iflytek SkillHub, Skill Suites: https://github.com/iflytek/skillhub/blob/main/docs/skillhub/en/guide/skill-suites.md"
links:
  adr: []
  depends_on: []
  verified_by: []
version: 1
---
# SKR-FR-006: Наборы skills: версионируемая коллекция с точкой входа

## Требование
`req~SKR-FR-006~1`

Несколько skills можно объединить в набор со своей версией и главным skill. Набор выпускается и отзывается целиком.

Needs: impl, utest

## Обоснование
Отделам удобнее раздавать «пакет для онбординга продаж», чем десять отдельных skills. В маркетплейсах вендоров набор естественно ложится на плагин.

## Критерии приёмки
- Набор описан манифестом со списком skills и их версий
- Набор генерируется в плагин маркетплейса
- Отзыв любой входящей версии помечает набор как требующий нового выпуска
