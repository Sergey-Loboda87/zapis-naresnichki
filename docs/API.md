# REST API «ЗаписьНареснички»

Базовый префикс: `/api`. Формат — JSON, кодировка UTF-8.

## Общие правила

- Даты передаются строками `YYYY-MM-DD`.
- Время — строкой `HH:mm` в 24-часовом формате.
- Даты в ответах приходят в ISO 8601 (`2026-12-04T00:00:00.000Z`) и
  соответствуют календарному дню в UTC.
- Ошибки имеют вид `{ "message": "Текст ошибки" }`.
- Мастер авторизуется заголовком `Authorization: Bearer <JWT>`.
  Токен живёт 12 часов.
- Клиент не регистрируется: доступ к своей заявке даёт `publicToken`
  (UUID) в URL.

### Коды ответов

| Код | Когда используется |
| --- | --- |
| 200 | Успешный запрос |
| 201 | Создана заявка |
| 400 | Ошибка валидации или бизнес-правила |
| 401 | Неверный пароль или отсутствует JWT мастера |
| 404 | Объект не найден |
| 409 | Конфликт: запись уже подтверждена, время занято |
| 500 | Внутренняя ошибка |

## Каталог

### `GET /api/services`

Список активных услуг, отсортированный по `sortOrder`.

```json
[
  {
    "id": "cmx...",
    "slug": "classic",
    "title": "Классика",
    "description": "Одна искусственная ресница на каждую натуральную.",
    "price": 2300,
    "durationMin": 120,
    "photoUrl": "/images/services/classic.jpg",
    "active": true,
    "sortOrder": 0,
    "createdAt": "2026-12-03T01:00:00.000Z",
    "updatedAt": "2026-12-03T01:00:00.000Z"
  }
]
```

### `GET /api/services/:slug`

Одна активная услуга. `404`, если услуга не найдена или отключена.

## Заявки клиента

### `POST /api/requests`

Создаёт заявку в статусе `NEW`, сохраняет токен и уведомляет мастера.

```json
{
  "serviceSlug": "classic",
  "clientName": "Екатерина",
  "contact": "+7 900 123-45-67",
  "desiredDate": "2026-12-04",
  "comment": "Классика, естественный изгиб"
}
```

Ответ `201`:

```json
{
  "token": "8bc52522-28f9-40c2-acf0-a72500372493",
  "status": "NEW"
}
```

Ошибки:

- `400` — пустые/слишком длинные поля, неверная дата, дата в прошлом.
- `404` — услуга не найдена.

### `GET /api/requests/:token`

Публичная карточка заявки и её слоты.

```json
{
  "publicToken": "8bc5...",
  "clientName": "Екатерина",
  "desiredDate": "2026-12-04T00:00:00.000Z",
  "comment": "Демонстрационная заявка",
  "status": "SLOTS_PROPOSED",
  "createdAt": "2026-12-03T12:31:00.000Z",
  "service": {
    "slug": "classic",
    "title": "Классика",
    "price": 2300,
    "durationMin": 120,
    "photoUrl": "/images/services/classic.jpg"
  },
  "slots": [
    {
      "id": "cmx...",
      "date": "2026-12-04T00:00:00.000Z",
      "startTime": "09:00",
      "endTime": "11:00",
      "status": "PROPOSED"
    }
  ]
}
```

`404`, если токен неизвестен.

### `POST /api/requests/:token/confirm-slot`

Клиент подтверждает один из предложенных слотов.

```json
{ "slotId": "cmx..." }
```

Ответ `200` — обновлённая публичная карточка заявки со статусом `CONFIRMED`
и одним подтверждённым слотом.

Ошибки:

- `400` — не передан `slotId`.
- `404` — заявка или слот не найдены.
- `409` — заявка уже подтверждена/отменена, слоты ещё не предложены или
  выбранное время пересекается с другой подтверждённой записью.

При успехе остальные предложенные слоты этой заявки удаляются.

## Мастер

### `POST /api/master/login`

```json
{ "password": "секрет" }
```

Ответ `200`:

```json
{ "token": "<JWT>" }
```

`400` — пустой пароль, `401` — неверный пароль. Пароль берётся из
`MASTER_PASSWORD` в `server/.env`.

### `GET /api/master/requests`

Список заявок по убыванию даты создания. Требует JWT.

```json
[
  {
    "id": "cmx...",
    "clientName": "Екатерина",
    "contact": "+7 900 123-45-67",
    "desiredDate": "2026-12-04T00:00:00.000Z",
    "comment": "Демонстрационная заявка",
    "status": "NEW",
    "createdAt": "2026-12-03T12:31:00.000Z",
    "service": {
      "slug": "classic",
      "title": "Классика",
      "price": 2300,
      "durationMin": 120
    }
  }
]
```

### `PATCH /api/master/requests/:id/status`

Ручная смена статуса.

```json
{ "status": "IN_PROGRESS" }
```

Допустимые значения: `NEW`, `IN_PROGRESS`, `SLOTS_PROPOSED`, `CONFIRMED`,
`CANCELLED`. Ответ `200`:

```json
{ "id": "cmx...", "status": "IN_PROGRESS", "updatedAt": "..." }
```

Если новый статус не `SLOTS_PROPOSED`, все неподтверждённые предложения
(`PROPOSED`) этой заявки удаляются.

### `GET /api/master/requests/:id`

Детали заявки с массивом слотов (`id`, `date`, `startTime`, `endTime`,
`status`).

### `GET /api/master/requests/:id/free-slots?date=YYYY-MM-DD`

Свободные фиксированные старты для услуги этой заявки.

```json
{
  "date": "2026-12-04",
  "serviceTitle": "Классика",
  "durationMin": 120,
  "schedule": {
    "startTime": "09:00",
    "endTime": "22:00",
    "breakStart": null,
    "breakEnd": null,
    "isClosed": false,
    "note": null,
    "custom": false
  },
  "busy": [{ "startTime": "12:00", "endTime": "13:00", "reason": "Обед" }],
  "confirmed": [
    { "startTime": "15:00", "endTime": "17:00", "clientName": "Мария" }
  ],
  "slots": [
    { "startTime": "09:00", "endTime": "11:00" },
    { "startTime": "14:30", "endTime": "16:30" },
    { "startTime": "18:00", "endTime": "20:00" }
  ]
}
```

Старты фиксированы: `09:00`, `11:30`, `14:30`, `18:00`. Слот попадает
в ответ, только если вся услуга помещается в свободный интервал.

### `POST /api/master/requests/:id/slots`

Предложить клиенту от 1 до 4 слотов.

```json
{
  "slots": [
    { "date": "2026-12-04", "startTime": "09:00" },
    { "date": "2026-12-04", "startTime": "14:30" }
  ]
}
```

Ответ `200` — детали заявки со статусом `SLOTS_PROPOSED` и массивом
`PROPOSED`-слотов. Предыдущие предложения заменяются.

Ошибки:

- `400` — количество слотов вне 1–4, повтор, прошедшая дата или время уже
  недоступно.
- `404` — заявка не найдена.
- `409` — заявка уже подтверждена или отменена.

## Календарь мастера

### `GET /api/master/schedule?month=YYYY-MM`

Сводка по месяцу для календаря.

```json
{
  "month": "2026-12",
  "days": [
    {
      "date": "2026-12-04",
      "isClosed": false,
      "startTime": "09:00",
      "endTime": "22:00",
      "custom": true,
      "busyCount": 1,
      "confirmedCount": 1,
      "proposedCount": 2
    }
  ]
}
```

Дни без настроек, блоков и слотов в массив не попадают.

### `GET /api/master/schedule/:date`

Полная информация о дне.

```json
{
  "date": "2026-12-04",
  "schedule": {
    "startTime": "09:00",
    "endTime": "22:00",
    "breakStart": null,
    "breakEnd": null,
    "isClosed": false,
    "note": "Демо",
    "custom": true
  },
  "busyBlocks": [
    {
      "id": "cmx...",
      "startTime": "12:00",
      "endTime": "13:00",
      "reason": "Обед"
    }
  ],
  "slots": [
    {
      "id": "cmx...",
      "requestId": "cmx...",
      "clientName": "Екатерина",
      "serviceTitle": "Классика",
      "startTime": "09:00",
      "endTime": "11:00",
      "status": "PROPOSED"
    }
  ]
}
```

Если для дня нет записи, возвращается стандартный график
`09:00–22:00` с `custom: false`.

### `PUT /api/master/schedule/:date`

Сохраняет график дня.

```json
{
  "startTime": "09:00",
  "endTime": "22:00",
  "breakStart": "13:00",
  "breakEnd": "14:00",
  "isClosed": false,
  "note": "Плотный день"
}
```

Правила:

- начало дня раньше окончания;
- перерыв задаётся парой полей и должен быть внутри дня;
- `isClosed: true` делает день выходным;
- сохранение стандартных значений без заметки удаляет кастомную запись.

### `POST /api/master/busy-blocks`

```json
{
  "date": "2026-12-04",
  "startTime": "16:00",
  "endTime": "17:00",
  "reason": "Личные дела"
}
```

Ответ — созданный блок. `400` при неверном интервале.

### `DELETE /api/master/busy-blocks/:id`

Удаляет блок. `404`, если блок не найден.

## Уведомления

### `GET /api/push/public-key`

```json
{ "publicKey": "BD7V..." }
```

`null`, если VAPID-ключи не настроены.

### `POST /api/push/subscriptions`

Регистрирует подписку браузера.

```json
{
  "audience": "CLIENT",
  "token": "8bc5...",
  "subscription": {
    "endpoint": "https://fcm.googleapis.com/fcm/send/...",
    "keys": {
      "p256dh": "...",
      "auth": "..."
    }
  }
}
```

Для `MASTER` нужен JWT мастера и поле `token` не передаётся. Для `CLIENT`
нужен `token` заявки. Один браузер может быть подписан на несколько заявок:
сервер хранит массив `requestIds`.

Ответ: `{ "ok": true }`. Ошибки: `400`, `401`, `404`.

### `POST /api/push/subscriptions/status`

```json
{
  "audience": "CLIENT",
  "token": "8bc5...",
  "endpoint": "https://fcm.googleapis.com/..."
}
```

Ответ: `{ "enabled": true }`. Авторизация та же, что при подписке.

### `DELETE /api/push/subscriptions`

Тело:

```json
{
  "audience": "CLIENT",
  "token": "8bc5...",
  "endpoint": "https://fcm.googleapis.com/..."
}
```

Клиентская подписка отвязывается только от указанной заявки; если других
заявок нет, запись удаляется. Мастерская подписка удаляется целиком.
Ответ: `{ "ok": true }`.

### Формат push-сообщения

```json
{
  "title": "Новая заявка",
  "body": "Екатерина · Классика",
  "url": "/master/requests/cmx...",
  "tag": "request-cmx..."
}
```

События:

- новая заявка → мастеру;
- предложенные слоты → клиенту;
- подтверждение записи → мастеру.
