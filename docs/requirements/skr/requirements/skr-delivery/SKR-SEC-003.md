---
id: SKR-SEC-003
title: "Никаких учётных данных по умолчанию"
type: SEC
status: draft
priority: P1
owner: role-skr-maintainers
scope: skr-delivery
category: hardening
source:
- "iflytek SkillHub, README, «Local Development»: локальный профиль создаёт администратора с известным паролем (урок, а не образец): https://github.com/iflytek/skillhub/blob/main/README.md"
links:
  adr: []
  depends_on: []
  verified_by: []
version: 1
---
# SKR-SEC-003: Никаких учётных данных по умолчанию

## Требование
`req~SKR-SEC-003~1`

Ни MCP-сервер, ни примеры развёртывания, ни CI не содержат паролей, токенов или ключей по умолчанию. Запуск без явно заданных секретов завершается ошибкой.

Needs: impl, utest

## Обоснование
Известный пароль администратора в шаблоне — частая причина компрометаций self-hosted систем.

## Критерии приёмки
- В репозитории нет строк, похожих на секреты (gitleaks в CI)
- MCP-сервер не стартует без настроенного издателя токенов
- Пример Docker Compose генерирует секреты при первом запуске
