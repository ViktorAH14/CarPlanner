# CarPlanner — план работ (по состоянию на 2026-12-15)

## Завершено (для истории)
- [x] #22, #23 — docs/architecture + 03-sync (offline-first flow).
- [x] #31 — layer-based → feature-based структура бэкенда.
- [x] #24 — Fuel records: модель, миграции, CRUD, валидация, 31 тест, доки.
      Релиз backend-v0.4.0 (2026-12-15). Follow-up #43 заведён.

## Сейчас — выбор между тремя мелкими задачами и следующей фичей
- [ ] #43 — follow-up по carId: FK на cars и фильтр `?carId=` в списке.
      Ветка: `task/43-carid-fk-and-filter`. Коммиты: `feat:` (backend — новый
      параметр списка) или `fix:` (только FK, behavior-neutral снаружи).
      Small, разминка перед #25. Уточнение в свете #23: если появляется FK,
      миграция должна оставаться sync-friendly (nullable, без cascade-удалений,
      ломающих pull).
- [ ] #35 — [Bug] resolveError отдаёт err.message для неизвестных кодов.
      Behavior change — отдельная ветка `bugfix/35-...`. High. Хорошая пара
      к #43: тоже мелкая, после неё #25 пишет в чистый error-контракт.
- [ ] #27 — Реальная PostgreSQL в CI (service container, миграции в CI,
      чистая тестовая БД). Ветка: `ci/27-real-db-in-ci`. Коммиты: `ci:`.
      Лучше до #25: интеграционные тесты статистики сразу лягут на реальную
      БД. Локально тесты уже идут на реальной PostgreSQL (`carplanner_test_db`),
      в CI — по плану #27.

→ #43, #35 и #27 независимы: любой порядок, можно параллельно.
→ #25 стартовать после (или вместе с) #27.

## Следующая фича — #25 Fuel consumption
- [ ] #25 — GET /api/fuel-stats/consumption (L/100km).
      Ветка: `feature/25-fuel-consumption`. Коммиты: `feat:` (backend).
      Порядок как в #24: контракт `docs/api/fuel-stats.md` сначала, потом код.
      Краевые случаи решаются на этапе контракта, не в коде:
      - первая запись (нет предыдущей точки отсчёта) — не считать или
        считать от нуля?
      - равные одометры (дозаправка в тот же день/на месте) — деление на ноль;
      - частичные заправки — расход считается только на отрезках, закрытых
        полным баком (пригодится `fullTank`);
      - мягко удалённые записи: исключать из расчёта или учитывать одометр?
        (схема с `deleted_at` впервые встречается с агрегатами).

## Техдолг (в порядке полезности)
- [ ] #36 — частично сделано в #24: VALIDATION_* коды в реестре есть.
      Осталось проверить, есть ли таблица кодов в 02-backend.md — если нет,
      однострочный docs-PR (можно вместе с #25).
- [ ] #41 — Судьба protected.routes.js: в релизе 0.4.0 refactor-коммита нет,
      статус неизвестен. Если демо-роуты ещё живы — пора: удалить их и
      перецепить middleware-тесты на реальный защищённый роут
      /api/fuel-records. Ветка: `task/41-...`. Коммиты: `refactor:`.
- [ ] #37 — Дедупликация error-code enum'ов: auth.service и auth.middleware
      берут строки кодов из shared/errors вместо локальных литералов.
      Behavior-neutral. Medium.
- [ ] #38 — Уровни логирования в error handler: 4xx → info/debug,
      5xx/unknown → error со стеком. Behavior-neutral. Medium.
- [ ] ESLint warnings (app.js:70 `next`, auth.middleware.js:58 `error`) —
      договорились прибрать отдельно: underscore-конвенция или исключение
      в конфиге. Ветка: `task/`. Коммиты: `refactor:`.
- [ ] #39 — Хардкод JWT-секрета в auth.middleware-тесте. ⚠️ Сейчас тесты
      получают секрет через env (`JWT_SECRET=dummy_secret`) — проверить,
      остался ли хардкод или уже починено. Коммиты: `refactor:`.
- [ ] #40 — Пул Sequelize в env (DB_POOL_MAX/MIN/ACQUIRE/IDLE) с дефолтами.
      Behavior-neutral. Low.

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

## Бэклог
- [ ] #28 — Service reminders (maintenance records + interval settings).
      Не трогать, пока не закрыты #23 (✅), #24 (✅), #25, #26.

## Общие правила (не забыть)
- Issues: Feature-шаблон для фич, Task-шаблон для задач, Bug Report — для
  багов (#35).
- Ветка: `type/<issue#>-<short-name>`.
- release-please: `docs:`, `ci:`, `refactor:` версии не двигают.
- В кросс-ссылках использовать реальные номера (#43 вместо заглушки
  follow-up в старых планах).

## Открытые вопросы (проверить в репо перед стартом)
1. Есть ли таблица error-кодов в 02-backend.md? (закрывает остаток #36)
2. Жив ли protected.routes.js? (судьба #41)
