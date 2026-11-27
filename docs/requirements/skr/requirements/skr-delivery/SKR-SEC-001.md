---
id: SKR-SEC-001
title: "Видимость по группам: пользователь получает только разрешённые skills"
type: SEC
status: draft
priority: P1
owner: role-skr-maintainers
scope: skr-delivery
category: visibility
source:
- "iflytek SkillHub, README, «Discover»: правила видимости, пользователи видят только разрешённое: https://github.com/iflytek/skillhub/blob/main/README.md"
- "Stacklok ToolHive, Manage skills, «Claims»: https://docs.stacklok.com/toolhive/guides-registry/skills"
links:
  adr: []
  depends_on: []
  verified_by: []
version: 1
---
# SKR-SEC-001: Видимость по группам: пользователь получает только разрешённые skills

## Требование
`req~SKR-SEC-001~1`

Для каждого skill задан список групп IdP. Маркетплейсы генерируются по группам, а MCP-сервер проверяет группы пользователя на каждом `skills/list`, `skills/get` и `resources/read`.

Needs: impl, utest

## Обоснование
Фильтрация только списка не защищает: зная имя, можно запросить чужой skill напрямую.

## Критерии приёмки
- Пользователь группы A не получает skill группы B ни в списке, ни прямым запросом по URI
- Ошибка проверки групп приводит к отказу (fail-closed)
- Автотест на межгрупповой доступ для каждого метода MCP
