# ЗаписьНареснички

PWA для записи на наращивание ресниц: каталог услуг, заявка, предложение свободных слотов, панель мастера.

## Стек

- React 19 + TypeScript + Vite
- React Router, Zustand, Axios
- Tailwind CSS 4 + shadcn/ui
- React Hook Form + Zod (подключены для форм)
- Бэкенд: Fastify + Prisma + PostgreSQL — каркас в `server/`
- PWA: `vite-plugin-pwa` — манифест, service worker и офлайн-очередь
- Уведомления: Web Push (`web-push`) + опциональный Telegram для мастера

## Документация

- [Архитектура, CJM и риски](docs/АРХИТЕКТУРА.md)
- [REST API и DTO](docs/API.md)
- [Схема БД и ограничения](docs/СХЕМА-БД.md)
- [Сценарий демонстрации](docs/ДЕМОНСТРАЦИЯ.md)

## Запуск

```bash
npm install
npm run dev          # фронтенд: http://localhost:5173
npm run dev:server   # API: http://localhost:3001/api/services
```

В dev-режиме Vite проксирует `/api` на `http://localhost:3001`.

## PWA и офлайн

Сборка и проверка PWA:

```bash
npm run build
npm run preview      # http://localhost:4173
```

`vite-plugin-pwa` генерирует манифест и service worker. Кэшируются оболочка
приложения, каталог услуг (`NetworkFirst`), фотографии услуг и шрифты.
Без сети каталог и форма записи открываются из кэша, заявка сохраняется
в `localStorage` и отправляется автоматически, когда сеть появляется.
В шапке показывается предупреждение «Нет сети», ожидающие заявки видны
в «Моих заявках».

## Демонстрация

Полный сценарий показа на 15 минут, чек-лист и резервные скриншоты —
в [docs/ДЕМОНСТРАЦИЯ.md](docs/ДЕМОНСТРАЦИЯ.md).

Кратко:

```bash
npm run demo:prepare   # создать демо-день и заявку, напечатать дату и ссылки
npm run demo           # собрать и запустить preview на http://localhost:4173
# ... показ ...
npm run demo:clean     # удалить только демонстрационные данные
```

API запускается отдельно: `npm run dev:server`.

## Push-уведомления

Сервер отправляет уведомления через Web Push. Ключи задаются в `server/.env`:

```
VAPID_PUBLIC_KEY="..."
VAPID_PRIVATE_KEY="..."
VAPID_SUBJECT="mailto:master@example.com"
```

Сгенерировать ключи: `cd server && npx web-push generate-vapid-keys`.

Мастер включает уведомления в панели («Уведомления о заявках»), клиент —
на экране своей заявки. Приходят:

- мастеру — новая заявка и подтверждение записи клиентом;
- клиенту — предложенные мастером слоты.

Клик по уведомлению открывает нужный экран. Сообщения мастеру можно
дублировать в Telegram: задайте `TELEGRAM_BOT_TOKEN` и `TELEGRAM_CHAT_ID`;
без них канал пропускается.

Ограничение iOS: Web Push работает только после добавления приложения
на экран «Домой» (iOS 16.4+). В интерфейсе есть соответствующая подсказка.

## База данных

Нужен PostgreSQL 17. Строка подключения задаётся в `server/.env`:

```
DATABASE_URL="postgres://postgres:postgres@127.0.0.1:5433/zapis_naresnichki?sslmode=disable"
```

Применение схемы и заполнение каталога:

```bash
cd server
npx prisma migrate dev
npm run db:seed
```

Локальная установка на этой машине: бинарники в
`C:\Users\Public\pgsql-17-native`, данные в `C:\Users\Public\pgdata\zapis`,
порт 5433. Запуск и остановка:

```bash
"C:\Users\Public\pgsql-17-native\bin\pg_ctl.exe" -D "C:\Users\Public\pgdata\zapis" -l "C:\Users\Public\pgdata\zapis\logfile" -o "-p 5433 -c listen_addresses=127.0.0.1" start
"C:\Users\Public\pgsql-17-native\bin\pg_ctl.exe" -D "C:\Users\Public\pgdata\zapis" stop
```

В продакшене достаточно заменить `DATABASE_URL` на строку подключения
к рабочему PostgreSQL.

## Структура

```
src/
  app/        роутер, layout, Zustand-стор
  api/        HTTP-клиент и обработка ошибок
  components/ общие компоненты и shadcn/ui
  lib/        утилиты
  pages/      экраны приложения
  features/   бизнес-модули (добавляются по мере разработки)
server/       Fastify + Prisma (PostgreSQL)
docs/         архитектура, API, схема БД, демонстрация
public/icons/ PWA-иконки 192/512 и maskable
```

## Переменные окружения

- `VITE_API_URL` — адрес API, по умолчанию `/api` (см. `.env.example`).
- `server/.env` — `DATABASE_URL`, `PORT`, VAPID-ключи и необязательные
  `TELEGRAM_BOT_TOKEN`/`TELEGRAM_CHAT_ID` (см. `server/.env.example`).

## Текущий статус

Работают каталог, карточка услуги, форма заявки, экран «Заявка отправлена»,
история заявок клиента, панель мастера, календарь занятости, предложение
слотов, переписка клиента с мастером, встречное время, подтверждение записи,
офлайн-режим и push-уведомления. Клиент может выбрать желаемое время при
записи, отказаться от предложенного слота, написать причину и предложить своё
время. Токены заявок клиента хранятся в `localStorage`, поэтому история
привязана к браузеру. Данные хранятся в PostgreSQL. Маршруты загружаются
лениво, поэтому стартовый бандл меньше 500 КБ.

Реализованные эндпоинты:

- `GET /api/services`, `GET /api/services/:slug`
- `POST /api/requests`, `GET /api/requests/:token`
- `POST /api/requests/:token/confirm-slot`
- `POST /api/requests/:token/messages`
- `GET /api/master/status`, `POST /api/master/setup`, `POST /api/master/login`
- `GET /api/master/requests`
- `PATCH /api/master/requests/:id/status`
- `DELETE /api/master/requests/:id`
- `GET /api/master/requests/:id`
- `GET /api/master/requests/:id/free-slots?date=`
- `POST /api/master/requests/:id/slots`
- `POST /api/master/requests/:id/messages`
- `POST /api/master/requests/:id/accept-client-time`
- `GET /api/master/schedule?month=`, `GET|PUT /api/master/schedule/:date`
- `POST /api/master/busy-blocks`, `DELETE /api/master/busy-blocks/:id`
- `GET /api/push/public-key`
- `POST|DELETE /api/push/subscriptions`
- `POST /api/push/subscriptions/status`

Слоты для предложения фиксированные: 09:00, 11:30, 14:30 и 18:00. Они
фильтруются рабочим днём, перерывом, ручными занятыми блоками и уже
подтверждёнными записями; на одну дату можно выбрать от одного до четырёх
вариантов.
Клиент подтверждает предложенный слот или пишет мастеру, почему время
не подходит, и предлагает своё. Мастер может ответить в переписке или
подтвердить встречное время одним действием. Пересечение с существующей
записью блокируется в API и на уровне PostgreSQL: exclusion-ограничение
`request_slots_confirmed_no_overlap` не даёт подтвердить два пересекающихся
слота даже при одновременных запросах.

Вход мастера — по паролю, который задаётся при первом запуске на
`/master/setup` и хранится в БД в виде scrypt-хэша. Задайте пароль сразу
после публикации: пока он не задан, страница настройки открыта всем.
Если пароль забыт, удалите строку из `master_credentials` и задайте его
заново. Следующий
этап — финальная полировка интерфейса, мониторинг и расширение сценариев
(отмена заявки клиентом, перенос записи).
