# CarPlanner — план работ (по состоянию на 2026-12-31, ревизия 2)

## Завершено (для истории)

- [x] #22, #23 — docs/architecture + 03-sync (offline-first flow).
- [x] #31 — layer-based → feature-based структура бэкенда.
- [x] #24 — Fuel records: модель, миграции, CRUD, валидация, 31 тест, доки.
      Релиз backend-v0.4.0 (2026-12-15). Follow-up #43 закрыт.
- [x] #43 — carId: FK + фильтр `?carId=` в списке. Зафиксирован в контракте
      заправок и 02-backend.md.
- [x] #35 — [Bug] resolveError: fallback INTERNAL_SERVER_ERROR для
      неизвестных кодов. backend-v0.5.1.
- [x] Проход по документации (2026-12-15…31): README + README_RU,
      CONTRIBUTING, 00-overview, 02-backend, 03-sync (push-контракт),
      контракт заправок. ADR-0001…0003 чисты. 01-frontend.md отложен
      (фронтенд пуст; пересмотреть при старте #56). Версии не двигались.
- ⚠️ Поправка (2026-12-31): ранее в плане был ошибочно записан #36 как
  закрытый — таблица кодов в 02-backend.md есть, но сами auth-коды
  VALIDATION\_\* в реестре и таблицу не занесены. #36 снова в работе.

## Сейчас — In Progress

- [ ] #36 — VALIDATION\_\* коды auth: регистрация в shared/errors, контроллер
      через общий error-механизм (behavior-neutral, 13 auth-тестов зелёные —
      inline-ответы не проходят через fallback, регрессии от #35 нет).
      Ветка: `task/36-validation-codes-registry`. Коммиты: `refactor:`.
      Диф готов: две записи в реестр, два throw createError в контроллере,
      две строки в таблицу 02-backend.md. После — полный suite тестов.

## ToDo (следующие)

- [ ] #27 — Реальная PostgreSQL в CI (service container, миграции в CI,
      чистая тестовая БД). Ветка: `ci/27-real-db-in-ci`. Коммиты: `ci:`.
      Лучше до #25: интеграционные тесты статистики сразу лягут на реальную
      БД. Локально тесты уже идут на реальной PostgreSQL.
- [ ] #53 — Маскировка секрета/токена в логах (спутник #35). Ветка:
      `task/53-...`. Коммиты: `fix:` (security fix).
- [ ] #38 — Уровни логирования в global error handler: 4xx → info/debug
      без стека, 5xx/unknown → error со стеком. Логгер —
      `src/shared/utils/logger.js` (расширить level-поддержкой при
      необходимости). HTTP-ответы не меняются. Smoke-критерий: 409 при
      регистрации не даёт error-level строки. Ветка: `task/38-...`.
      Коммиты: `refactor:` (логирование only). Medium.
      ⚠️ Дубль #54 закрыт в пользу #38 (2026-12-31).
- [ ] #56 — Local-first client storage: Drift, repositories, fuel feature.
      Ветка: `feature/56-...`. Коммиты: `feat:` (frontend).
      Не зависит от #25 — можно начинать параллельно с бэкендом.
      Схема fuel_records сразу по sync-ready конвенциям (UUID PK,
      created_at/updated_at/deleted_at), mutation log groundwork —
      очередь создаётся, но не дренируется (дренаж — #55).
      Acceptance criteria — в issue #56.
      При старте: пересмотреть 01-frontend.md (отложенный файл).

→ #36 закрывается первым, затем #27; #53, #38, #56 — параллельный фон.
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

- [ ] #55 — Custom sync layer: серверные дельта-эндпоинты + SyncService + conflict handling. Контракт зафиксирован в 03-sync.md (push/pull,
      `since`-мапа, `base_updated_at`, LWW + tombstones, ack). Порядок:
      delta endpoints → SyncService → scheduling → conflict tests.
      Ветка: `feature/55-...`. Коммиты: `feat:`.
      Бэкенд-часть не зависит от #56; клиентская ждёт #56. При старте:
      docs/api/sync.md и правка формулировки D1 в контракте заправок —
      в acceptance criteria #55.

## Этап 2. Auth на клиенте (параллельно с бэкендом, блокирует #26)

- [ ] #29 — Login screen + auth state (Riverpod).
      Ветка: `feature/29-auth-flow`. Коммиты: `feat:` (frontend).
- [ ] #30 — JWT в flutter_secure_storage + auto-login при старте.
      Ветка: `feature/30-token-storage`. Коммиты: `feat:` (frontend).
      minSdk держим >= 23.
      → Последовательно: 29 → 30.

## Этап 5. Связка фронта с API

- [ ] #26 — Fuel-карточка HomeScreen берёт данные из API,
      Riverpod-провайдеры, loading/error/empty состояния.
      Ветка: `feature/26-fuel-card-api`. Коммиты: `feat:` (frontend).
      Зависит от #25, #29, #30.

## Техдолг (в порядке полезности)

- [ ] #37 — Дедупликация error-code enum'ов: auth.service и auth.middleware
      берут строки кодов из shared/errors вместо локальных литералов.
      Behavior-neutral. Medium. После #36 — коды уже в реестре, останется
      перевести чтение на него.
- [ ] ESLint warnings (app.js:70 `next`, auth.middleware.js:58 `error`) —
      underscore-конвенция или исключение в конфиге. Ветка: `task/`.
      Коммиты: `refactor:`.
- [ ] #39 — Хардкод JWT-секрета в auth.middleware-тесте. ⚠️ Тесты сейчас
      получают секрет через env (`JWT_SECRET=dummy_secret`) — проверить,
      остался ли хардкод или уже починено. Коммиты: `refactor:`.
      (Отдельно от #53: там маскировка секрета в логах, здесь — в тестах.)
- [ ] #40 — Пул Sequelize в env (DB_POOL_MAX/MIN/ACQUIRE/IDLE) с дефолтами.
      Behavior-neutral. Low.
- [ ] #41 — protected.routes.js жив, разблокирован: удалить demo-роуты и
      перецепить middleware-тесты на /api/fuel-records.
      Ветка: `task/41-...`. Коммиты: `refactor:`.

## Бэклог

- [ ] #28 — Service reminders (maintenance records + interval settings).
      Не трогать, пока не закрыты #23 (✅), #24 (✅), #25, #26.

## Общие правила (не забыть)

- Issues: Feature-шаблон для фич, Task-шаблон для задач, Bug Report — для
  багов (#35).
- Ветка: `type/<issue#>-<short-name>`.
- release-please: `docs:`, `ci:`, `refactor:` версии не двигают.
- Перед созданием нового issue — проверять бэклог на дубль (урок #54/#38).
- Кросс-ссылки: реальные номера (#55, #56, #36).
