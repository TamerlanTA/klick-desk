// Ресурс 1 — задачи (основная сущность). Схема записи — в docs/API.md.
// Поиск, фильтры, сортировка и пагинация выполняются «на сервере»: UI получает
// только одну страницу и никогда не фильтрует уже загруженные данные сам.
import {
  PRIORITIES,
  addDays,
  getAlmatyDate,
  validateTask,
} from "../utils/tasks.js";
import { MAX_SESSION_MINUTES } from "../utils/focus.js";
import { readProjects, readTasks, saveTasks } from "./db.js";
import {
  badRequest,
  failNextRequest,
  notFound,
  paginate,
  request,
} from "./fakeServer.js";

export { TASKS_KEY } from "./db.js";

const taskNotFound = () => notFound("Задача не найдена.");

function validate(values) {
  const errors = validateTask(values);
  if (Object.keys(errors).length) throw badRequest(Object.values(errors)[0]);
  if (
    values.projectId !== null &&
    !readProjects().some((project) => project.id === values.projectId)
  ) {
    throw badRequest("Выбранный проект не найден.");
  }
}

// Фильтр срока: overdue — просрочено, today — сегодня, week — 7 дней, later — позже.
function matchesDue(task, due, today) {
  if (due === "all") return true;
  if (due === "overdue") return !task.completed && task.dueDate < today;
  if (due === "today") return task.dueDate === today;
  if (due === "week")
    return task.dueDate >= today && task.dueDate <= addDays(today, 7);
  if (due === "later") return task.dueDate > addDays(today, 7);
  return true;
}

const COMPARE = {
  newest: (a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""),
  dueDate: (a, b) => a.dueDate.localeCompare(b.dueDate),
  priority: (a, b) =>
    PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority),
  title: (a, b) => a.title.localeCompare(b.title, "ru"),
  spent: (a, b) => b.spentMinutes - a.spentMinutes,
};

// Поля карточки в списке. Описание и дата создания приходят только в get(id).
const toListItem = ({
  id,
  title,
  description,
  category,
  priority,
  dueDate,
  completed,
  projectId,
  estimateMinutes,
  spentMinutes,
}) => ({
  id,
  title,
  description,
  category,
  priority,
  dueDate,
  completed,
  projectId,
  estimateMinutes,
  spentMinutes,
});

export const taskApi = {
  failNextRequest,

  // GET /tasks?q=&category=&status=&priority=&project=&due=&sort=&page=&size=
  list({
    search = "",
    category = "Все",
    status = "all",
    priority = "all",
    projectId = "all",
    due = "all",
    sort = "newest",
    page = 1,
    pageSize = 6,
    signal,
  } = {}) {
    return request(
      () => {
        const tasks = readTasks();
        const today = getAlmatyDate();
        const completed = tasks.filter((task) => task.completed).length;
        const query = search.trim().toLocaleLowerCase("ru");
        const filtered = tasks.filter(
          (task) =>
            `${task.title} ${task.description ?? ""}`
              .toLocaleLowerCase("ru")
              .includes(query) &&
            (category === "Все" || task.category === category) &&
            (status === "all" ||
              (status === "completed" ? task.completed : !task.completed)) &&
            (priority === "all" || task.priority === priority) &&
            (projectId === "all" ||
              (projectId === "none"
                ? task.projectId === null
                : task.projectId === projectId)) &&
            matchesDue(task, due, today),
        );
        const compare = COMPARE[sort] ?? COMPARE.title;
        filtered.sort((a, b) => compare(a, b) || a.id.localeCompare(b.id));
        const pageData = paginate(filtered, page, pageSize, [6, 12, 24]);
        return {
          ...pageData,
          items: pageData.items.map(toListItem),
          summary: { total: tasks.length, completed },
        };
      },
      { signal },
    );
  },

  // GET /tasks/all — все задачи без пагинации, для статистики дашборда.
  listAll(options) {
    return request(() => readTasks(), options);
  },

  // GET /tasks/:id
  get(id, options) {
    return request(() => {
      const task = readTasks().find((item) => item.id === id);
      if (!task) throw taskNotFound();
      return task;
    }, options);
  },

  // POST /tasks
  create(values) {
    return request(() => {
      const task = {
        projectId: null,
        estimateMinutes: 60,
        ...values,
        title: values.title.trim(),
        description: values.description?.trim() ?? "",
        id: crypto.randomUUID(),
        completed: false,
        spentMinutes: 0,
        createdAt: new Date().toISOString(),
      };
      validate(task);
      saveTasks([task, ...readTasks()]);
      return task;
    });
  },

  // PATCH /tasks/:id. spentMinutes меняется только через logTime.
  update(id, values) {
    return request(() => {
      const tasks = readTasks();
      const previous = tasks.find((task) => task.id === id);
      if (!previous) throw taskNotFound();
      const updated = {
        ...previous,
        ...values,
        id: previous.id,
        createdAt: previous.createdAt,
        spentMinutes: previous.spentMinutes,
      };
      validate(updated);
      saveTasks(tasks.map((task) => (task.id === id ? updated : task)));
      return updated;
    });
  },

  // POST /tasks/:id/time — бизнес-операция: фокус-сессия добавляет время задаче.
  // Правила проверяются на «сервере», а не только в форме.
  logTime(id, minutes) {
    return request(() => {
      const tasks = readTasks();
      const task = tasks.find((item) => item.id === id);
      if (!task) throw taskNotFound();
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > MAX_SESSION_MINUTES)
        throw badRequest(`Сессия должна длиться от 1 до ${MAX_SESSION_MINUTES} минут.`);
      if (task.completed)
        throw badRequest("Задача уже выполнена. Верни её в работу, чтобы записать время.");
      const project = readProjects().find((item) => item.id === task.projectId);
      if (project?.status === "done")
        throw badRequest(`Проект «${project.name}» завершён: время больше не записывается.`);
      const updated = { ...task, spentMinutes: task.spentMinutes + minutes };
      saveTasks(tasks.map((item) => (item.id === id ? updated : item)));
      return { task: updated, project: project ?? null };
    });
  },

  // DELETE /tasks/:id
  remove(id) {
    return request(() => {
      const tasks = readTasks();
      if (!tasks.some((task) => task.id === id)) throw taskNotFound();
      saveTasks(tasks.filter((task) => task.id !== id));
      return { id };
    });
  },
};
