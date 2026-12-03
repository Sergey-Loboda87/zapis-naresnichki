# ЗаписьНареснички

PWA для записи на наращивание ресниц: каталог услуг, заявка, предложение свободных слотов, панель мастера.

## Стек

- React 19 + TypeScript + Vite
- React Router, Zustand, Axios
- Tailwind CSS 4 + shadcn/ui
- React Hook Form + Zod (подключены для форм)
- Бэкенд: Fastify + Prisma + PostgreSQL — каркас в `server/`
- PWA: `vite-plugin-pwa` — манифест, service worker и офлайн-очередь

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
в «Моих заявках». Push-уведомления пока не реализованы.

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
docs/         архитектура, API, CJM (следующий этап)
public/icons/ PWA-иконки 192/512 и maskable
```

## Переменные окружения

- `VITE_API_URL` — адрес API, по умолчанию `/api` (см. `.env.example`).
- `server/.env` — `DATABASE_URL` и `PORT` (см. `server/.env.example`).

## Текущий статус

Работают каталог, карточка услуги, форма заявки, экран «Заявка отправлена»,
история заявок клиента, панель мастера, календарь занятости, предложение
слотов, подтверждение записи клиентом и офлайн-режим. Токены заявок клиента
хранятся в `localStorage`, поэтому история привязана к браузеру. Данные
хранятся в PostgreSQL. Маршруты загружаются лениво, поэтому стартовый бандл
меньше 500 КБ.

Реализованные эндпоинты:

- `GET /api/services`, `GET /api/services/:slug`
- `POST /api/requests`, `GET /api/requests/:token`
- `POST /api/requests/:token/confirm-slot`
- `POST /api/master/login`, `GET /api/master/requests`
- `PATCH /api/master/requests/:id/status`
- `GET /api/master/requests/:id`
- `GET /api/master/requests/:id/free-slots?date=`
- `POST /api/master/requests/:id/slots`
- `GET /api/master/schedule?month=`, `GET|PUT /api/master/schedule/:date`
- `POST /api/master/busy-blocks`, `DELETE /api/master/busy-blocks/:id`

Слоты для предложения фиксированные: 09:00, 11:30, 14:30 и 18:00. Они
фильтруются рабочим днём, перерывом, ручными занятыми блоками и уже
подтверждёнными записями; на одну дату можно выбрать от одного до четырёх
вариантов.
Клиент подтверждает один из предложенных слотов; пересечение с существующей
записью блокируется.

Вход мастера — по паролю из `MASTER_PASSWORD` в `server/.env`. Следующие
этапы — push-уведомления, документация (CJM, API, схема БД) и защита от
двойного бронирования на уровне PostgreSQL.
