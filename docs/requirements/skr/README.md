<!-- Черновик 27.11.2026, status draft. Формат: шаблон mess-systems/requirements (один файл на требование). Сверка с редакцией 2: ../skr-reconciliation.ru.md -->
# Требования skills-registry, взятые у SkillHub и ToolHive

Свою реализацию пишем сами. У двух ближайших открытых проектов берём только требования: что они уже решили и что пригодится нам. Код и архитектуру не берём.

- iflytek SkillHub: https://github.com/iflytek/skillhub (README, раздел Highlights; Skill Suites).
- Stacklok ToolHive: https://docs.stacklok.com/toolhive/concepts/skills и https://docs.stacklok.com/toolhive/guides-registry/skills.

Ссылка на источник есть в поле `source` каждого файла. Реестр `REGISTER.md` собран скриптами шаблона [mess-systems/requirements](https://github.com/mess-systems/requirements) (`scripts/generate.py`, `scripts/validate.py`); проверка проходит без ошибок (13 требований, 0 ошибок). Сами скрипты в этом репозитории не копируются.

| ID | Что | Откуда |
|---|---|---|
| SKR-FR-001 | Версии semver, каналы, `latest` только вперёд | SkillHub, ToolHive |
| SKR-FR-002 | Выпущенную версию нельзя перезаписать | ToolHive |
| SKR-FR-003 | Статусы active, deprecated, archived и наш revoked | ToolHive |
| SKR-FR-004 | Пространства имён команд с владельцами | SkillHub, ToolHive |
| SKR-FR-005 | Ревью командой и отдельно платформой для общего набора | SkillHub |
| SKR-FR-006 | Наборы skills (P3) | SkillHub |
| SKR-FR-007 | Поиск и фильтры в статическом каталоге | SkillHub, ToolHive |
| SKR-INT-001 | Ссылка на источник: git сейчас, OCI потом | ToolHive |
| SKR-INT-002 | Выгрузка в формат ToolHive Registry (P3) | ToolHive |
| SKR-OPS-001 | Журнал действий управления | SkillHub |
| SKR-SEC-001 | Видимость по группам на каждом запросе | SkillHub, ToolHive |
| SKR-SEC-002 | Владелец закреплён за skill | ToolHive |
| SKR-SEC-003 | Никаких учётных данных по умолчанию | SkillHub (как урок) |

Как перенести в репозиторий требований проекта: скопировать `reqs.config.yaml` и каталог `requirements/` в копию шаблона `mess-systems/requirements`, запустить `make check`. Статус `approved` ставит человек, не агент.
