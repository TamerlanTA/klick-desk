# API и модели данных Klick Desk

Три связанных ресурса. Задачи и проекты обслуживает демо-API в браузере
(`src/services/fakeServer.js`): каждый вызов возвращает Promise, ждёт 200–699 мс,
в 5% случаев завершается ошибкой «Временная ошибка API» и поддерживает отмену через
`AbortSignal`. Данные хранятся в localStorage и не теряются после перезагрузки.
Поиск, фильтры, сортировка и пагинация выполняются внутри API: интерфейс получает
только нужную страницу.

Личные данные хранятся в Firestore (`src/services/personalService.js`).

Слои: страница → хук (`useFetch`, Redux-thunk) → сервис с кэшем
(`taskService`, `projectService`, TTL 60 с, ключи запросов) → API.

## Связи

```
projects (1) ──< tasks (N)        tasks.projectId → projects.id (или null)
tasks (1) ──< sessions (N)        users/{uid}/sessions.taskId → tasks.id
users/{uid} ──< favorites (N)     favorites.taskId → tasks.id
```

## Ресурс 1 — задачи (`src/services/taskApi.js`)

| Поле | Тип | Описание |
| --- | --- | --- |
| `id` | string | `seed-001` … или UUID |
| `title` | string | 3–120 символов |
| `description` | string | до 1000 символов |
| `category` | `Агентство` \| `Контент` \| `Учёба` | направление |
| `priority` | `Высокий` \| `Средний` \| `Низкий` | приоритет |
| `dueDate` | `YYYY-MM-DD` | срок |
| `completed` | boolean | статус |
| `projectId` | string \| null | связь с проектом |
| `estimateMinutes` | integer 15–6000 | оценка |
| `spentMinutes` | integer ≥ 0 | меняется только фокус-сессией |
| `createdAt` | ISO-дата | только в `get` |

| Операция | Аналог REST | Параметры |
| --- | --- | --- |
| `list` | `GET /tasks` | `search`, `category`, `status` (`all/active/completed`), `priority`, `projectId` (`all/none/<id>`), `due` (`all/overdue/today/week/later`), `sort` (`newest/dueDate/priority/title/spent`), `page`, `pageSize` (6/12/24) |
| `listAll` | `GET /tasks/all` | — (для дашборда) |
| `get` | `GET /tasks/:id` | `NotFoundError`, если ID нет |
| `create` | `POST /tasks` | поля задачи; проверка проекта |
| `update` | `PATCH /tasks/:id` | любые поля, кроме `spentMinutes` |
| `logTime` | `POST /tasks/:id/time` | `minutes` 1–240 |
| `remove` | `DELETE /tasks/:id` | — |

Ответ `list`: `{ items, total, page, pageSize, totalPages, summary: { total, completed } }`.
URL списка: `/tasks?q=&category=&status=&priority=&project=&due=&sort=&size=&page=`.

## Ресурс 2 — проекты (`src/services/projectApi.js`)

| Поле | Тип | Описание |
| --- | --- | --- |
| `id` | string | `prj-…` или UUID |
| `name` | string | 2–60, уникальное |
| `client` | string | 2–60 |
| `description` | string | до 500 |
| `status` | `active` \| `paused` \| `done` | |
| `color` | `blue/green/orange/purple/gray` | цвет метки |
| `budgetMinutes` | integer 60–60000 | бюджет времени |
| `deadline` | `YYYY-MM-DD` | |
| `createdAt` | ISO-дата | |
| вычисляемые | `taskCount`, `completedCount`, `progress`, `spentMinutes`, `estimateMinutes`, `budgetUsed` | считаются по задачам в каждом ответе |

| Операция | Аналог REST | Параметры |
| --- | --- | --- |
| `list` | `GET /projects` | `search`, `status`, `sort` (`name/deadline/budgetUsed`), `page`, `pageSize` |
| `options` | `GET /projects/options` | все проекты для выпадающих списков |
| `get` | `GET /projects/:id` | `NotFoundError` |
| `create` | `POST /projects` | валидация, дубликаты названий запрещены |
| `update` | `PUT /projects/:id` | |
| `remove` | `DELETE /projects/:id` | задачи проекта получают `projectId: null`; ответ `{ id, unlinkedTasks }` |

## Ресурс 3 — фокус-сессии и личные данные (`src/services/personalService.js`)

Бизнес-операция `logFocusSession` (`src/features/personal/personalSlice.js`):

1. `taskService.logTime(taskId, minutes)` — API проверяет правила (задача не
   выполнена, проект не завершён, 1–240 минут) и увеличивает `spentMinutes`;
   вместе с ним растёт расход бюджета проекта.
2. Сессия `{ id, taskId, taskTitle, projectId, projectName, minutes, day, createdAt }`
   записывается в историю владельца.
3. Redux обновляет задачу и `revision`, открытые список, карточка и дашборд
   загружаются заново; кэш задач и проектов сброшен.

Хранилище:

| Владелец | Где | Путь |
| --- | --- | --- |
| вошедший пользователь | Firestore | `users/{uid}/favorites/{taskId}` — `{ taskId, title, note, addedAt }` |
| | | `users/{uid}/sessions/{id}` — сессия |
| гость | localStorage | `klick-desk.personal.guest.v1` |

После входа гостевые записи копируются в аккаунт и удаляются из браузера.
Firestore включает `persistentLocalCache`: профиль открывается без сети, а записи
без сети ставятся в очередь. Правила — `firestore.rules`: доступ только у
`request.auth.uid == uid`, история сессий только дополняется.

## Внешний API

Open-Meteo `GET /v1/forecast` — погода в Алматы (без ключа), кэш network-first в
Service Worker.
