# CarPlanner — план работ (по состоянию на 2026-12-31)

## Завершено (для истории)

- [x] #22, #23 — docs/architecture + 03-sync (offline-first flow).
- [x] #31 — layer-based → feature-based структура бэкенда.
- [x] #24 — Fuel records: модель, миграции, CRUD, валидация, 31 тест, доки.
      Релиз backend-v0.4.0 (2026-12-15). Follow-up #43 закрыт.
- [x] #43 — carId: FK + фильтр `?carId=` в списке (смарт: фильтр без 404,
      VALIDATION_CARID_INVALID на не-UUID). Зафиксирован в контракте
      заправок и 02-backend.md.
- [x] #35 — [Bug] resolveError: fallback INTERNAL_SERVER_ERROR для
      неизвестных кодов. backend-v0.5.1. Спавн двух backlog-issue: #53
      (маскировка секрета/токена в логах), #54 (уровни логирования 4xx/5xx).
- [x] #36 — закрыт полностью: таблица error-кодов есть в 02-backend.md
      («Error codes (as implemented & planned)»), после #35 дополнена
      INTERNAL_SERVER_ERROR.
- [x] Проход по документации (2026-12-15…31): README + README_RU,
      CONTRIBUTING, 00-overview, 02-backend, 03-sync (push-контракт:
      `since`-мапа по таблицам, `base_updated_at`, ack applied/superseded,
      piggyback-пулл), контракт заправок (D1 без #23, лейблы ссылок).
      ADR-0001…0003 проверены — чисты. 01-frontend.md отложен сознательно
      (фронтенд пуст; пересмотреть при старте #56). Версии не двигались
      (`docs:`).

## Сейчас — мелкие задачи (независимы, любой порядок)

- [ ] #27 — Реальная PostgreSQL в CI (service container, миграции в CI,
      чистая тестовая БД). Ветка: `ci/27-real-db-in-ci`. Коммиты: `ci:`.
      Лучше до #25: интеграционные тесты статистики сразу лягут на реальную
      БД. Локально тесты уже идут на реальной PostgreSQL
      (`carplanner_test_db`), в CI — по плану #27.
- [ ] #53 — Маскировка секрета/токена в логах (спутник #35: «internals
      are logged» не должен утекать JWT). Ветка: `task/53-...`.
      Коммиты: `fix:` (утечка секрета — по сути security fix).
- [ ] #54 — Уровни логирования в error handler: 4xx → info/debug,
      5xx/unknown → error со стеком. Ветка: `task/54-...`.
      Коммиты: `refactor:` (behavior-neutral для API). При этом проверить,
      не требует ли формулировка «internals are logged» в 02-backend.md
      уточнения (впрочем, когда будем чинить #54, при необходимости
      уточним в том же PR).
- [ ] #41 — Судьба protected.routes.js: **жив** (02-backend.md честно
      помечает demo-роуты как placeholders) и **разблокирован** — реальные
      защищённые фичи появились (#24 fuel-records). Удалить demo-роуты и
      перецепить middleware-тесты на /api/fuel-records.
      Ветка: `task/41-...`. Коммиты: `refactor:`.

→ #27, #53, #54, #41 независимы: любой порядок, можно параллельно.
→ #25 стартовать после (или вместе с) #27.

## Следующая фича — #25 Fuel consumption

- [ ] #25 — GET /api/fuel-stats/consumption (L/100km).
      Ветка: `feature/25-fuel-consumption`. Коммиты: `feat:` (backend).
      Порядок как в #24: контракт `docs/api/fuel-stats.md` сначала, потом код.
      Краевые случаи решаются на этапе контракта, не в коде: - первая запись (нет предыдущей точки отсчёта) — не считать или
      считать от нуля? - равные одометры (дозаправка в тот же день/на месте) — деление на ноль; - частичные заправки — расход считается только на отрезках, закрытых
      полным баком (пригодится `fullTank`); - мягко удалённые записи: исключать из расчёта или учитывать одометр?
      (схема с `deleted_at` впервые встречается с агрегатами).

## Этап offline-first (после клиентского storage)

- [ ] #56 — Local-first client storage: Drift, repositories, fuel feature.
      Ветка: `feature/56-...`. Коммиты: `feat:` (frontend).
      Не зависит от #25 — можно начинать параллельно с бэкендом.
      Схема fuel_records сразу по sync-ready конвенциям (UUID PK,
      created_at/updated_at/deleted_at), mutation log groundwork —
      очередь создаётся, но не дренируется (дренаж — #55).
      Acceptance criteria и ограничения — в issue #56.
      При старте: пересмотреть 01-frontend.md (отложенный файл).
- [ ] #55 — Custom sync layer: серверные дельта-эндпоинты + SyncService + conflict handling. Контракт уже зафиксирован в 03-sync.md
      (push/pull, `since`-мапа, `base_updated_at`, LWW + tombstones,
      ack). Порядок: delta endpoints → SyncService → scheduling →
      conflict tests.
      Ветка: `feature/55-...` (возможно, разделить на backend/frontend,
      если разрастётся — по принципу родитель→дети). Коммиты: `feat:`.
      Бэкенд-часть не зависит от #56 (можно сразу после #25); клиентская
      ждёт #56. При старте: docs/api/sync.md (один файл на фичу) и правка
      формулировки D1 в контракте заправок («accepted via the sync delta
      endpoint») — уже в acceptance criteria #55.

## Этап 2. Auth на клиенте (можно параллельно с бэкендом, блокирует #26)

- [ ] #29 — Login screen + auth state (Riverpod).
      Ветка: `feature/29-auth-flow`. Коммиты: `feat:` (frontend).
- [ ] #30 — JWT в flutter_secure_storage + auto-login при старте.
      Ветка: `feature/30-token-storage`. Коммиты: `feat:` (frontend).
      minSdk держим >= 23.
      → Последовательно: 29 → 30.

## Этап 5. Связка фронта с API

- [ ] #26 — Fuel-карточка HomeScreen берёт данные из API,
      Riverpod-провайдеры, loading/error/empty состояния.
      Ветка: `feature/26-fuel-card-api` (в старых планах было
      `feature/26-fuel-stats-api` — конфликт по смыслу с #25, лучше новое
      имя). Коммиты: `feat:` (frontend). Зависит от #25, #29, #30.

## Техдолг (в порядке полезности)

- [ ] #37 — Дедупликация error-code enum'ов: auth.service и auth.middleware
      берут строки кодов из shared/errors вместо локальных литералов.
      Behavior-neutral. Medium. (Проверить в репо: возможно, #35 уже
      частично почистил.)
- [ ] ESLint warnings (app.js:70 `next`, auth.middleware.js:58 `error`) —
      договорились прибрать отдельно: underscore-конвенция или исключение
      в конфиге. Ветка: `task/`. Коммиты: `refactor:`.
- [ ] #39 — Хардкод JWT-секрета в auth.middleware-тесте. ⚠️ Сейчас тесты
      получают секрет через env (`JWT_SECRET=dummy_secret`) — проверить,
      остался ли хардкод или уже починено. Коммиты: `refactor:`.
      (Отдельно от #53: там маскировка секрета в логах, здесь — в тестах.)
- [ ] #40 — Пул Sequelize в env (DB_POOL_MAX/MIN/ACQUIRE/IDLE) с дефолтами.
      Behavior-neutral. Low.

## Бэклог

- [ ] #28 — Service reminders (maintenance records + interval settings).
      Не трогать, пока не закрыты #23 (✅), #24 (✅), #25, #26.

## Общие правила (не забыть)

- Issues: Feature-шаблон для фич, Task-шаблон для задач, Bug Report — для
  багов (#35).
- Ветка: `type/<issue#>-<short-name>`.
- release-please: `docs:`, `ci:`, `refactor:` версии не двигают.
- Кросс-ссылки: все прежние заглушки («new issue», «#23 follow-up»)
  заменены реальными номерами (#55, #56). Новые issues создавать по мере
  необходимости, привязывать номер в доке тем же коммитом.

## Открытые вопросы — решены (2026-12-31)

1. Таблица error-кодов в 02-backend.md есть → остаток #36 закрыт.
2. protected.routes.js жив → #41 актуален и разблокирован (см. Сейчас).
