# ЗаписьНареснички

PWA для записи на наращивание ресниц: каталог услуг, заявка, предложение свободных слотов, панель мастера.

## Стек

- React 19 + TypeScript + Vite
- React Router, Zustand, Axios
- Tailwind CSS 4 + shadcn/ui
- React Hook Form + Zod (подключены для форм)
- Бэкенд: Fastify + Prisma + PostgreSQL — каркас в `server/`
- PWA: `vite-plugin-pwa` — следующий этап

## Запуск

```bash
npm install
npm run dev          # фронтенд: http://localhost:5173
npm run dev:server   # API: http://localhost:3001/api/health
```

В dev-режиме Vite проксирует `/api` на `http://localhost:3001`.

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
```

## Переменные окружения

- `VITE_API_URL` — адрес API, по умолчанию `/api` (см. `.env.example`).
- `server/.env` — `DATABASE_URL` и `PORT` (см. `server/.env.example`).

## Текущий статус

Каркас: маршруты всех экранов, светлая и тёмная темы, дизайн-токены FOX_LASHES.
Экраны — заглушки; на бэкенде реализован только `GET /api/health`.
