// Ресурс 2 — проекты (вторая сущность, полный CRUD). Схема — в docs/API.md.
// Каждый ответ содержит вычисляемые поля по задачам проекта (время, прогресс).
import {
  PROJECT_STATUSES,
  validateProject,
  withProjectStats,
} from "../utils/projects.js";
import { readProjects, readTasks, saveProjects, saveTasks } from "./db.js";
import {
  badRequest,
  failNextRequest,
  notFound,
  paginate,
  request,
} from "./fakeServer.js";

export { PROJECTS_KEY } from "./db.js";

const projectNotFound = () => notFound("Проект не найден.");

function clean(values) {
  return {
    name: values.name?.trim() ?? "",
    client: values.client?.trim() ?? "",
    description: values.description?.trim() ?? "",
    status: values.status,
    color: values.color,
    budgetMinutes: values.budgetMinutes,
    deadline: values.deadline,
  };
}

function validate(project, projects) {
  const errors = validateProject(project);
  if (Object.keys(errors).length) throw badRequest(Object.values(errors)[0]);
  const sameName = projects.find(
    (item) =>
      item.id !== project.id &&
      item.name.toLocaleLowerCase("ru") === project.name.toLocaleLowerCase("ru"),
  );
  if (sameName) throw badRequest("Проект с таким названием уже есть.");
}

const COMPARE = {
  name: (a, b) => a.name.localeCompare(b.name, "ru"),
  deadline: (a, b) => a.deadline.localeCompare(b.deadline),
  budgetUsed: (a, b) => b.budgetUsed - a.budgetUsed,
};

export const projectApi = {
  failNextRequest,

  // GET /projects?q=&status=&sort=&page=&size=
  list({
    search = "",
    status = "all",
    sort = "name",
    page = 1,
    pageSize = 6,
    signal,
  } = {}) {
    return request(
      () => {
        const tasks = readTasks();
        const query = search.trim().toLocaleLowerCase("ru");
        const items = readProjects()
          .map((project) => withProjectStats(project, tasks))
          .filter(
            (project) =>
              `${project.name} ${project.client} ${project.description}`
                .toLocaleLowerCase("ru")
                .includes(query) &&
              (status === "all" ||
                (PROJECT_STATUSES.includes(status) && project.status === status)),
          );
        const compare = COMPARE[sort] ?? COMPARE.name;
        items.sort((a, b) => compare(a, b) || a.id.localeCompare(b.id));
        return paginate(items, page, pageSize, [6, 12, 24]);
      },
      { signal },
    );
  },

  // GET /projects/options — короткий список для выпадающих меню и дашборда.
  options({ signal } = {}) {
    return request(() => {
      const tasks = readTasks();
      return readProjects()
        .map((project) => withProjectStats(project, tasks))
        .sort(COMPARE.name);
    }, { signal });
  },

  // GET /projects/:id
  get(id, { signal } = {}) {
    return request(() => {
      const project = readProjects().find((item) => item.id === id);
      if (!project) throw projectNotFound();
      return withProjectStats(project, readTasks());
    }, { signal });
  },

  // POST /projects
  create(values) {
    return request(() => {
      const projects = readProjects();
      const project = {
        ...clean(values),
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
      };
      validate(project, projects);
      saveProjects([...projects, project]);
      return withProjectStats(project, readTasks());
    });
  },

  // PUT /projects/:id
  update(id, values) {
    return request(() => {
      const projects = readProjects();
      const previous = projects.find((item) => item.id === id);
      if (!previous) throw projectNotFound();
      const updated = { ...previous, ...clean({ ...previous, ...values }) };
      validate(updated, projects);
      saveProjects(projects.map((item) => (item.id === id ? updated : item)));
      return withProjectStats(updated, readTasks());
    });
  },

  // DELETE /projects/:id — задачи проекта не удаляются, а становятся «Без проекта».
  remove(id) {
    return request(() => {
      const projects = readProjects();
      if (!projects.some((item) => item.id === id)) throw projectNotFound();
      const tasks = readTasks();
      const unlinked = tasks.filter((task) => task.projectId === id).length;
      saveTasks(
        tasks.map((task) =>
          task.projectId === id ? { ...task, projectId: null } : task,
        ),
      );
      saveProjects(projects.filter((item) => item.id !== id));
      return { id, unlinkedTasks: unlinked };
    });
  },
};
