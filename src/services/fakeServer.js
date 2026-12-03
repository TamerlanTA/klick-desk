// Общая часть демо-API (Fake API): задержка сети, отмена запроса, случайные сбои
// и хранение «таблиц» в localStorage. taskApi и projectApi работают только через неё,
// поэтому для UI это обычный асинхронный сервер.

let failNext = false;

// Следующий запрос завершится ошибкой: кнопка «Проверить ошибку API».
export function failNextRequest() {
  failNext = true;
}

function abortError() {
  return new DOMException("Запрос отменён", "AbortError");
}

// Задержка имитирует сеть. action выполняется только после задержки,
// поэтому отменённый или «упавший» запрос ничего не меняет в данных.
export async function request(action, { signal } = {}) {
  const shouldFail = failNext;
  failNext = false;
  const delay = 200 + Math.floor(Math.random() * 500);
  await new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const abort = () => {
      clearTimeout(timeout);
      reject(abortError());
    };
    const timeout = setTimeout(() => {
      signal?.removeEventListener("abort", abort);
      resolve();
    }, delay);
    signal?.addEventListener("abort", abort, { once: true });
  });
  if (signal?.aborted) throw abortError();
  if (shouldFail || Math.random() < 0.05) {
    throw new Error("Временная ошибка API. Повтори запрос.");
  }
  // Копия ответа: UI не может случайно изменить «серверные» данные.
  return JSON.parse(JSON.stringify(action()));
}

// Отдельное имя ошибки: страница отличит «записи нет» от временного сбоя сети.
export function notFound(message) {
  const error = new Error(message);
  error.name = "NotFoundError";
  return error;
}

export function badRequest(message) {
  const error = new Error(message);
  error.name = "ValidationError";
  return error;
}

// Одна «таблица» в localStorage: { version, items }.
export function readTable(key, version, isValid) {
  const raw = localStorage.getItem(key);
  if (raw === null) return null;
  const saved = JSON.parse(raw);
  if (
    saved?.version !== version ||
    !Array.isArray(saved.items) ||
    !saved.items.every(isValid) ||
    new Set(saved.items.map((item) => item.id)).size !== saved.items.length
  ) {
    throw new Error("Invalid saved table");
  }
  return saved.items;
}

export function writeTable(key, version, items, message) {
  try {
    localStorage.setItem(key, JSON.stringify({ version, items }));
  } catch {
    throw new Error(message);
  }
}

// Общая пагинация для всех списков API.
export function paginate(items, page, pageSize, allowedSizes) {
  const size = allowedSizes.includes(pageSize) ? pageSize : allowedSizes[0];
  const totalPages = Math.max(1, Math.ceil(items.length / size));
  const currentPage = Math.min(totalPages, Math.max(1, Math.trunc(page) || 1));
  return {
    items: items.slice((currentPage - 1) * size, currentPage * size),
    total: items.length,
    page: currentPage,
    pageSize: size,
    totalPages,
  };
}
