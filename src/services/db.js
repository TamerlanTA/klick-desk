// «База данных» демо-API: две связанные таблицы в localStorage.
// tasks.projectId → projects.id. Только taskApi и projectApi вызывают эти функции.
import initialTasks from "../data/tasks.json";
import initialProjects from "../data/projects.json";
import { isValidTask, normalizeTask } from "../utils/tasks.js";
import { isValidProject } from "../utils/projects.js";
import { readTable, writeTable } from "./fakeServer.js";

export const TASKS_KEY = "klick-desk.tasks.v2";
export const PROJECTS_KEY = "klick-desk.projects.v1";
const LEGACY_KEY = "jarvis-desk.tasks.v1";

const projectIdByName = new Map(
  initialProjects.map((project) => [project.name, project.id]),
);

// Старые сохранённые задачи не знали о проектах: связь восстанавливается
// по названию проекта в заголовке («… · Клиентский портал»).
function upgradeTask(task) {
  const projectName = task.title?.split(" · ").at(-1);
  return normalizeTask({
    ...task,
    projectId:
      task.projectId === undefined
        ? (projectIdByName.get(projectName) ?? null)
        : task.projectId,
  });
}

function parseTasks(raw, version) {
  const saved = JSON.parse(raw);
  if (
    saved?.version !== version ||
    !Array.isArray(saved.tasks) ||
    new Set(saved.tasks.map((task) => task?.id)).size !== saved.tasks.length
  ) {
    throw new Error("Invalid saved tasks");
  }
  const tasks = saved.tasks.map(upgradeTask);
  if (!tasks.every(isValidTask)) throw new Error("Invalid saved tasks");
  return tasks;
}

export function saveTasks(tasks) {
  try {
    localStorage.setItem(TASKS_KEY, JSON.stringify({ version: 2, tasks }));
  } catch {
    throw new Error(
      "Не удалось сохранить задачи. Проверь доступ к хранилищу браузера.",
    );
  }
}

export function readTasks() {
  let tasks;
  try {
    const raw = localStorage.getItem(TASKS_KEY);
    if (raw !== null) return parseTasks(raw, 2);
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy === null) {
      tasks = initialTasks;
    } else {
      const oldTasks = parseTasks(legacy, 1).map((task) => ({
        ...task,
        createdAt: task.createdAt ?? new Date().toISOString(),
      }));
      // Пустой список сохраняем пустым. Старые записи не удаляем.
      const oldIds = new Set(oldTasks.map((task) => task.id));
      tasks = oldTasks.length
        ? [...oldTasks, ...initialTasks.filter((task) => !oldIds.has(task.id))]
        : [];
    }
  } catch {
    throw new Error(
      "Не удалось прочитать задачи. Сохранённые данные не перезаписаны.",
    );
  }
  saveTasks(tasks);
  return tasks;
}

export function saveProjects(projects) {
  writeTable(
    PROJECTS_KEY,
    1,
    projects,
    "Не удалось сохранить проекты. Проверь доступ к хранилищу браузера.",
  );
}

export function readProjects() {
  let projects;
  try {
    projects = readTable(PROJECTS_KEY, 1, isValidProject);
  } catch {
    throw new Error(
      "Не удалось прочитать проекты. Сохранённые данные не перезаписаны.",
    );
  }
  if (projects) return projects;
  saveProjects(initialProjects);
  return initialProjects;
}
