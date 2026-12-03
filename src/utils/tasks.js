export const CATEGORIES = ["Агентство", "Контент", "Учёба"];
export const PRIORITIES = ["Высокий", "Средний", "Низкий"];
export const SORT_OPTIONS = ["newest", "dueDate", "priority", "title", "spent"];
export const STATUSES = ["all", "active", "completed"];
export const DUE_FILTERS = ["all", "overdue", "today", "week", "later"];
export const DUE_LABELS = {
  all: "Любой срок",
  overdue: "Просрочено",
  today: "Сегодня",
  week: "Ближайшие 7 дней",
  later: "Позже",
};

export function getAlmatyDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Almaty",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

// Дата YYYY-MM-DD плюс days дней (без часовых поясов).
export function addDays(value, days) {
  const date = new Date(`${value}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// Минуты → «1 ч 30 мин». Используется в задачах, проектах и профиле.
export function formatMinutes(total) {
  const minutes = Math.max(0, Math.round(total || 0));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} мин`;
  return rest ? `${hours} ч ${rest} мин` : `${hours} ч`;
}

export function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export function formatDueDate(value) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${value}T12:00:00Z`));
}

export function validateTask(values) {
  const errors = {};
  if (values.title.trim().length < 3 || values.title.trim().length > 120) {
    errors.title = "Название должно содержать от 3 до 120 символов.";
  }
  if (!CATEGORIES.includes(values.category))
    errors.category = "Выбери направление.";
  if (!PRIORITIES.includes(values.priority))
    errors.priority = "Выбери приоритет.";
  if (!isValidDate(values.dueDate)) errors.dueDate = "Укажи корректную дату.";
  if (
    values.description !== undefined &&
    (typeof values.description !== "string" || values.description.length > 1000)
  ) {
    errors.description = "Описание должно содержать не более 1000 символов.";
  }
  if (
    values.estimateMinutes !== undefined &&
    (!Number.isInteger(values.estimateMinutes) ||
      values.estimateMinutes < 15 ||
      values.estimateMinutes > 6000)
  ) {
    errors.estimateMinutes = "Оценка — от 15 минут до 100 часов.";
  }
  if (
    values.projectId !== undefined &&
    values.projectId !== null &&
    (typeof values.projectId !== "string" || !values.projectId)
  ) {
    errors.projectId = "Выбери проект или «Без проекта».";
  }
  return errors;
}

export function isValidTask(task) {
  return (
    task !== null &&
    typeof task === "object" &&
    typeof task.id === "string" &&
    task.id.length > 0 &&
    typeof task.title === "string" &&
    CATEGORIES.includes(task.category) &&
    PRIORITIES.includes(task.priority) &&
    typeof task.dueDate === "string" &&
    isValidDate(task.dueDate) &&
    typeof task.completed === "boolean" &&
    Number.isInteger(task.spentMinutes) &&
    task.spentMinutes >= 0 &&
    Object.keys(validateTask(task)).length === 0
  );
}

// Недостающие у старых записей поля получают значения по умолчанию.
export function normalizeTask(task) {
  if (task === null || typeof task !== "object") return task;
  return {
    ...task,
    description: task.description ?? "",
    projectId: task.projectId ?? null,
    estimateMinutes: task.estimateMinutes ?? 60,
    spentMinutes: task.spentMinutes ?? 0,
  };
}
