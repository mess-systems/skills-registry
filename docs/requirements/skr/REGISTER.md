# Реестр требований

*Сгенерирован `scripts/generate.py`, не редактировать вручную.*

Всего: **13**. По статусам: draft 13

| Область | Тип | Кол-во |
|---|---|---|
| skr-catalog | FR | 4 |
| skr-catalog | INT | 2 |
| skr-delivery | SEC | 2 |
| skr-governance | FR | 3 |
| skr-governance | OPS | 1 |
| skr-governance | SEC | 1 |

| ID | Название | Тип | Статус | Приоритет | Владелец | Область | ADR |
|---|---|---|---|---|---|---|---|
| [SKR-FR-001](requirements/skr-catalog/SKR-FR-001.md) | Неизменяемые версии skill по semver с каналами и указателем latest | FR | draft | P1 | role-skr-maintainers | skr-catalog |  |
| [SKR-FR-002](requirements/skr-catalog/SKR-FR-002.md) | Повторный выпуск той же версии с другим содержимым запрещён | FR | draft | P1 | role-skr-maintainers | skr-catalog |  |
| [SKR-FR-003](requirements/skr-governance/SKR-FR-003.md) | Статусы жизненного цикла: active, deprecated, archived, revoked | FR | draft | P1 | role-skr-maintainers | skr-governance |  |
| [SKR-FR-004](requirements/skr-governance/SKR-FR-004.md) | Пространства имён команд с владельцами и политикой публикации | FR | draft | P1 | role-skr-maintainers | skr-governance |  |
| [SKR-FR-005](requirements/skr-governance/SKR-FR-005.md) | Два уровня ревью: команда внутри своего пространства, платформа для общего | FR | draft | P2 | role-skr-maintainers | skr-governance |  |
| [SKR-FR-006](requirements/skr-catalog/SKR-FR-006.md) | Наборы skills: версионируемая коллекция с точкой входа | FR | draft | P3 | role-skr-maintainers | skr-catalog |  |
| [SKR-FR-007](requirements/skr-catalog/SKR-FR-007.md) | Поиск и фильтры в статическом каталоге | FR | draft | P2 | role-skr-maintainers | skr-catalog |  |
| [SKR-INT-001](requirements/skr-catalog/SKR-INT-001.md) | Ссылка на источник выпуска: git сейчас, OCI на следующем этапе | INT | draft | P2 | role-skr-maintainers | skr-catalog |  |
| [SKR-INT-002](requirements/skr-catalog/SKR-INT-002.md) | Экспорт каталога в формат реестра ToolHive | INT | draft | P3 | role-skr-maintainers | skr-catalog |  |
| [SKR-OPS-001](requirements/skr-governance/SKR-OPS-001.md) | Журнал действий управления | OPS | draft | P1 | role-skr-maintainers | skr-governance |  |
| [SKR-SEC-001](requirements/skr-delivery/SKR-SEC-001.md) | Видимость по группам: пользователь получает только разрешённые skills | SEC | draft | P1 | role-skr-maintainers | skr-delivery |  |
| [SKR-SEC-002](requirements/skr-governance/SKR-SEC-002.md) | Владелец skill закреплён: следующие версии публикует тот же владелец | SEC | draft | P2 | role-skr-maintainers | skr-governance |  |
| [SKR-SEC-003](requirements/skr-delivery/SKR-SEC-003.md) | Никаких учётных данных по умолчанию | SEC | draft | P1 | role-skr-maintainers | skr-delivery |  |
