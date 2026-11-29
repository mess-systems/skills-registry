---
id: SKR-OPS-001
title: "Журнал действий управления"
type: OPS
status: draft
priority: P1
owner: role-skr-maintainers
scope: skr-governance
category: audit
source:
- "iflytek SkillHub, README, «Review & Governance»: действия управления пишутся в журнал аудита: https://github.com/iflytek/skillhub/blob/main/README.md"
links:
  adr: []
  depends_on: []
  verified_by: []
version: 1
---
# SKR-OPS-001: Журнал действий управления

## Требование
`req~SKR-OPS-001~1`

Публикация, одобрение, смена статуса, отзыв и смена владельца фиксируются в журнале: кто, когда, что, ссылка на PR и digest.

Needs: impl, utest

## Обоснование
Ответ на вопрос безопасника «кто разрешил эту версию» должен находиться за минуту.

## Критерии приёмки
- Журнал строится из истории git и PR и хранится вместе с каталогом
- Для каждой версии видны автор, ревьюеры, дата выпуска и digest
- Журнал выдачи MCP (кто какой skill читал) пишет шлюз, ссылка на него есть в документации
