---
id: SKR-SEC-002
title: "Владелец skill закреплён: следующие версии публикует тот же владелец"
type: SEC
status: draft
priority: P2
owner: role-skr-maintainers
scope: skr-governance
category: ownership
source:
- "Stacklok ToolHive, Manage skills, «Claims»: все последующие версии должны нести те же claims, что первая: https://docs.stacklok.com/toolhive/guides-registry/skills"
links:
  adr: []
  depends_on: []
  verified_by: []
version: 1
---
# SKR-SEC-002: Владелец skill закреплён: следующие версии публикует тот же владелец

## Требование
`req~SKR-SEC-002~1`

Группа-владелец, указанная при первом выпуске skill, наследуется всеми следующими версиями. Смена владельца проходит отдельным PR с одобрением платформы.

Needs: impl, utest

## Обоснование
Защита от захвата имени: посторонняя команда не может выпустить новую версию чужого skill.

## Критерии приёмки
- CI отклоняет выпуск, если владелец в метаданных отличается от владельца первой версии
- Смена владельца видна в журнале
