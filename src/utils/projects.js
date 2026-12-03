import { isValidDate } from "./tasks.js";

export const PROJECT_STATUSES = ["active", "paused", "done"];
export const PROJECT_STATUS_LABELS = {
  active: "В работе",
  paused: "На паузе",
  done: "Завершён",
};
export const PROJECT_COLORS = ["blue", "green", "orange", "purple", "gray"];
export const PROJECT_COLOR_LABELS = {
  blue: "Синий",
  green: "Зелёный",
  orange: "Оранжевый",
  purple: "Фиолетовый",
  gray: "Серый",
};
export const PROJECT_SORTS = ["name", "deadline", "budgetUsed"];

export function validateProject(values) {
  const errors = {};
  const name = values.name?.trim() ?? "";
  if (name.length < 2 || name.length > 60)
    errors.name = "Название проекта — от 2 до 60 символов.";
  const client = values.client?.trim() ?? "";
  if (client.length < 2 || client.length > 60)
    errors.client = "Укажи клиента: от 2 до 60 символов.";
  if ((values.description ?? "").length > 500)
    errors.description = "Описание — не более 500 символов.";
  if (!PROJECT_STATUSES.includes(values.status))
    errors.status = "Выбери статус проекта.";
  if (!PROJECT_COLORS.includes(values.color)) errors.color = "Выбери цвет.";
  if (
    !Number.isInteger(values.budgetMinutes) ||
    values.budgetMinutes < 60 ||
    values.budgetMinutes > 60000
  )
    errors.budgetMinutes = "Бюджет — от 1 до 1000 часов.";
  if (!isValidDate(values.deadline ?? ""))
    errors.deadline = "Укажи корректный дедлайн.";
  return errors;
}

export function isValidProject(project) {
  return (
    project !== null &&
    typeof project === "object" &&
    typeof project.id === "string" &&
    project.id.length > 0 &&
    Object.keys(validateProject(project)).length === 0
  );
}

// Вычисляемые поля проекта: считаются по задачам при каждом ответе API,
// поэтому никогда не расходятся с данными задач.
export function withProjectStats(project, tasks) {
  const own = tasks.filter((task) => task.projectId === project.id);
  const spentMinutes = own.reduce((sum, task) => sum + task.spentMinutes, 0);
  const estimateMinutes = own.reduce((sum, task) => sum + task.estimateMinutes, 0);
  const completedCount = own.filter((task) => task.completed).length;
  return {
    ...project,
    taskCount: own.length,
    completedCount,
    spentMinutes,
    estimateMinutes,
    progress: own.length ? Math.round((completedCount / own.length) * 100) : 0,
    budgetUsed: Math.round((spentMinutes / project.budgetMinutes) * 100),
  };
}
