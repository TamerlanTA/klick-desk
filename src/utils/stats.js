import { CATEGORIES, PRIORITIES, getAlmatyDate } from "./tasks.js";

// Обычная функция: получает задачи из API и возвращает числа для дашборда.
export function getDashboardStats(tasks, category = "Все", projects = []) {
  const today = getAlmatyDate();
  const selected =
    category === "Все" ? tasks : tasks.filter((task) => task.category === category);
  const completed = selected.filter((task) => task.completed).length;
  const active = selected.filter((task) => !task.completed);
  const overdue = active
    .filter((task) => task.dueDate < today)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return {
    total: selected.length,
    completed,
    active: active.length,
    overdue: overdue.length,
    progress: selected.length ? Math.round((completed / selected.length) * 100) : 0,
    urgent: active.filter((task) => task.priority === PRIORITIES[0]).length,
    // Разбивка 1: по направлениям (считается по всем задачам, чтобы сравнивать).
    byCategory: CATEGORIES.map((name) => {
      const items = tasks.filter((task) => task.category === name);
      return {
        name,
        total: items.length,
        completed: items.filter((task) => task.completed).length,
      };
    }),
    // Разбивка 2: по приоритетам среди выбранных задач.
    byPriority: PRIORITIES.map((name) => ({
      name,
      total: selected.filter((task) => task.priority === name).length,
      active: active.filter((task) => task.priority === name).length,
    })),
    // Фокус-время: сколько минут записано сессиями по выбранным задачам.
    spentMinutes: selected.reduce((sum, task) => sum + (task.spentMinutes ?? 0), 0),
    // Разбивка 3: по проектам — время против бюджета и готовые задачи.
    byProject: [
      ...projects.map((project) => {
        const items = selected.filter((task) => task.projectId === project.id);
        return {
          id: project.id,
          name: project.name,
          color: project.color,
          total: items.length,
          completed: items.filter((task) => task.completed).length,
          spentMinutes: items.reduce((sum, task) => sum + task.spentMinutes, 0),
          budgetMinutes: project.budgetMinutes,
        };
      }),
      ...[selected.filter((task) => !task.projectId)]
        .filter((items) => items.length)
        .map((items) => ({
          id: "none",
          name: "Без проекта",
          color: "gray",
          total: items.length,
          completed: items.filter((task) => task.completed).length,
          spentMinutes: items.reduce((sum, task) => sum + task.spentMinutes, 0),
          budgetMinutes: 0,
        })),
    ].filter((row) => row.total > 0),
    // Пять самых давних просроченных задач — ссылки на их карточки.
    overdueTasks: overdue.slice(0, 5),
  };
}
