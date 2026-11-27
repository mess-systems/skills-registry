---
id: SKR-FR-004
title: "Пространства имён команд с владельцами и политикой публикации"
type: FR
status: draft
priority: P1
owner: role-skr-maintainers
scope: skr-governance
category: namespaces
source:
- "iflytek SkillHub, README, «Team Namespaces»: https://github.com/iflytek/skillhub/blob/main/README.md"
- "Stacklok ToolHive, Understanding skills, «Namespace»: обратная DNS-нотация: https://docs.stacklok.com/toolhive/concepts/skills"
links:
  adr: []
  depends_on: []
  verified_by: []
version: 1
---
# SKR-FR-004: Пространства имён команд с владельцами и политикой публикации

## Требование
`req~SKR-FR-004~1`

Skills сгруппированы в пространства имён команд (`<org>.<team>`). У пространства имён есть владельцы (CODEOWNERS) и политика публикации. Пространство имён входит в полное имя skill.

Needs: impl, utest

## Обоснование
SkillHub делит каталог на команды с ролями, ToolHive защищает имена от коллизий префиксом. У нас пространство имён соответствует репозиторию или каталогу отдела.

## Критерии приёмки
- Полное имя skill: `<namespace>/<name>`; два skill с одним `name` в разных пространствах не конфликтуют
- Для каждого пространства имён задан владелец в CODEOWNERS
- Skill без владельца не попадает в каталог
