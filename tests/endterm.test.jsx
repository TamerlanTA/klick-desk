import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { taskApi, TASKS_KEY } from "../src/services/taskApi.js";
import { projectApi } from "../src/services/projectApi.js";
import { personalService } from "../src/services/personalService.js";
import { createAppStore } from "../src/store/store.js";
import {
  fetchTaskDetails,
  selectCurrentTask,
} from "../src/features/tasks/tasksSlice.js";
import {
  loadPersonalData,
  logFocusSession,
  saveFavorite,
} from "../src/features/personal/personalSlice.js";
import { useDebounce } from "../src/hooks/useDebounce.js";
import { useFetch } from "../src/hooks/useFetch.js";
import { getDashboardStats } from "../src/utils/stats.js";
import { addDays, getAlmatyDate } from "../src/utils/tasks.js";
import initialTasks from "../src/data/tasks.json";
import initialProjects from "../src/data/projects.json";

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(Math, "random").mockReturnValue(0.5);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const projectValues = {
  name: "Итоговый проект",
  client: "Университет",
  description: "",
  status: "active",
  color: "blue",
  budgetMinutes: 600,
  deadline: "2026-12-30",
};

describe("projects API (second entity, full CRUD)", () => {
  it("seeds projects linked to all 100 tasks with computed stats", async () => {
    const result = await projectApi.list({ pageSize: 24 });
    expect(result.total).toBe(initialProjects.length);
    expect(result.items.reduce((sum, item) => sum + item.taskCount, 0)).toBe(100);
    const portal = result.items.find((item) => item.id === "prj-portal");
    const own = initialTasks.filter((task) => task.projectId === "prj-portal");
    expect(portal.spentMinutes).toBe(own.reduce((sum, task) => sum + task.spentMinutes, 0));
  });

  it("searches, filters by status, sorts and paginates on the API side", async () => {
    const paused = await projectApi.list({ status: "paused" });
    expect(paused.items.map((item) => item.id)).toEqual(["prj-site"]);
    const search = await projectApi.list({ search: "студия" });
    expect(search.items.map((item) => item.id)).toEqual(["prj-portal"]);
    const byDeadline = await projectApi.list({ sort: "deadline", pageSize: 24 });
    const deadlines = byDeadline.items.map((item) => item.deadline);
    expect(deadlines).toEqual([...deadlines].sort());
    const page = await projectApi.list({ page: 99, pageSize: 6 });
    expect(page.page).toBe(1);
  });

  it("creates, reads, updates and deletes with persistence and validation", async () => {
    const created = await projectApi.create(projectValues);
    expect((await projectApi.get(created.id)).name).toBe("Итоговый проект");
    await expect(projectApi.create(projectValues)).rejects.toThrow("уже есть");
    await expect(projectApi.create({ ...projectValues, name: "X" })).rejects.toThrow(
      "от 2 до 60",
    );
    const updated = await projectApi.update(created.id, { status: "done" });
    expect(updated.status).toBe("done");
    expect(JSON.parse(localStorage.getItem("klick-desk.projects.v1")).items).toHaveLength(
      initialProjects.length + 1,
    );
    await projectApi.remove(created.id);
    await expect(projectApi.get(created.id)).rejects.toMatchObject({
      name: "NotFoundError",
    });
  });

  it("keeps the tasks of a deleted project and unlinks them", async () => {
    const result = await projectApi.remove("prj-crm");
    expect(result.unlinkedTasks).toBe(20);
    const orphans = await taskApi.list({ projectId: "none", pageSize: 24 });
    expect(orphans.total).toBe(20);
    expect((await taskApi.listAll()).length).toBe(100);
  });
});

describe("task API filters", () => {
  it("filters by priority, project and due date together with search", async () => {
    const result = await taskApi.list({
      priority: "Высокий",
      projectId: "prj-react",
      pageSize: 24,
    });
    const expected = initialTasks.filter(
      (task) => task.priority === "Высокий" && task.projectId === "prj-react",
    );
    expect(result.total).toBe(expected.length);
    expect(result.items.every((task) => task.projectId === "prj-react")).toBe(true);

    const overdue = await taskApi.list({ due: "overdue", pageSize: 24 });
    const today = getAlmatyDate();
    expect(overdue.total).toBe(
      initialTasks.filter((task) => !task.completed && task.dueDate < today).length,
    );
  });

  it("sorts by spent time and rejects tasks linked to unknown projects", async () => {
    const result = await taskApi.list({ sort: "spent", pageSize: 6 });
    const spent = result.items.map((task) => task.spentMinutes);
    expect(spent).toEqual([...spent].sort((a, b) => b - a));
    await expect(
      taskApi.create({
        title: "Новая задача",
        category: "Учёба",
        priority: "Средний",
        dueDate: addDays(getAlmatyDate(), 3),
        projectId: "missing",
      }),
    ).rejects.toThrow("проект не найден");
  });

  it("upgrades old saved tasks without project fields", async () => {
    const old = initialTasks.slice(0, 3).map((task) => {
      const copy = { ...task };
      delete copy.projectId;
      delete copy.estimateMinutes;
      delete copy.spentMinutes;
      return copy;
    });
    localStorage.setItem(TASKS_KEY, JSON.stringify({ version: 2, tasks: old }));
    const task = await taskApi.get(old[0].id);
    expect(task.projectId).toBe(initialTasks[0].projectId);
    expect(task.spentMinutes).toBe(0);
  });
});

describe("business operation: focus session", () => {
  const activeTask = initialTasks.find((task) => !task.completed && task.projectId === "prj-react");

  it("adds time to the task and to the project budget", async () => {
    const before = await projectApi.get("prj-react");
    const { task, project } = await taskApi.logTime(activeTask.id, 25);
    expect(task.spentMinutes).toBe(activeTask.spentMinutes + 25);
    expect(project.id).toBe("prj-react");
    expect((await projectApi.get("prj-react")).spentMinutes).toBe(before.spentMinutes + 25);
  });

  it("enforces business rules on the API side", async () => {
    const done = initialTasks.find((task) => task.completed);
    await expect(taskApi.logTime(done.id, 10)).rejects.toThrow("уже выполнена");
    await expect(taskApi.logTime(activeTask.id, 0)).rejects.toThrow("от 1 до");
    await projectApi.update("prj-react", { status: "done" });
    await expect(taskApi.logTime(activeTask.id, 10)).rejects.toThrow("завершён");
    expect((await taskApi.get(activeTask.id)).spentMinutes).toBe(activeTask.spentMinutes);
  });

  it("updates Redux and the owner's session history", async () => {
    const store = createAppStore();
    await store.dispatch(loadPersonalData(null));
    await store.dispatch(fetchTaskDetails(activeTask.id));
    await store
      .dispatch(logFocusSession({ task: activeTask, minutes: 15 }))
      .unwrap();
    expect(selectCurrentTask(store.getState()).spentMinutes).toBe(
      activeTask.spentMinutes + 15,
    );
    expect(store.getState().tasks.revision).toBe(1);
    expect(store.getState().tasks.entities[activeTask.id].spentMinutes).toBe(
      activeTask.spentMinutes + 15,
    );
    expect(store.getState().personal.sessions[0]).toMatchObject({
      taskId: activeTask.id,
      minutes: 15,
      projectName: "Курс React",
    });
    expect((await personalService.load(null)).sessions).toHaveLength(1);
  });
});

describe("personal data", () => {
  it("keeps guest favorites and moves them into the account after login", async () => {
    const store = createAppStore();
    await store.dispatch(loadPersonalData(null));
    await store.dispatch(saveFavorite({ task: initialTasks[0], note: "важно" }));
    expect(store.getState().personal.favorites).toHaveLength(1);

    await store.dispatch(loadPersonalData("user-a"));
    expect(store.getState().personal.merged).toBe(1);
    expect(store.getState().personal.favorites[0].note).toBe("важно");
    // Гостевая копия очищена, у другого пользователя чужих данных нет.
    expect((await personalService.load(null)).favorites).toHaveLength(0);
    await store.dispatch(loadPersonalData("user-b"));
    expect(store.getState().personal.favorites).toHaveLength(0);
    // После повторного входа данные первого пользователя на месте.
    await store.dispatch(loadPersonalData("user-a"));
    expect(store.getState().personal.favorites).toHaveLength(1);
  });
});

describe("custom hooks", () => {
  it("useDebounce returns the value only after a pause", () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(({ value }) => useDebounce(value, 300), {
      initialProps: { value: "a" },
    });
    rerender({ value: "ab" });
    rerender({ value: "abc" });
    act(() => vi.advanceTimersByTime(299));
    expect(result.current).toBe("a");
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe("abc");
  });

  it("useFetch ignores an out-of-order response of an old request", async () => {
    const resolvers = {};
    const makeLoader = (key) => () =>
      new Promise((resolve) => {
        resolvers[key] = resolve;
      });
    const first = makeLoader("first");
    const second = makeLoader("second");
    const { result, rerender } = renderHook(({ loader }) => useFetch(loader), {
      initialProps: { loader: first },
    });
    rerender({ loader: second });
    await act(async () => resolvers.second("new"));
    await act(async () => resolvers.first("old"));
    await waitFor(() => expect(result.current.status).toBe("success"));
    expect(result.current.data).toBe("new");
  });

  it("useFetch reports NotFoundError separately", async () => {
    const loader = () => projectApi.get("missing");
    const { result } = renderHook(() => useFetch(loader));
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.notFound).toBe(true);
  });
});

it("dashboard stats include a per-project breakdown", () => {
  const stats = getDashboardStats(initialTasks, "Все", initialProjects);
  expect(stats.byProject).toHaveLength(initialProjects.length);
  expect(stats.spentMinutes).toBe(
    initialTasks.reduce((sum, task) => sum + task.spentMinutes, 0),
  );
});

it("signup requires 8+ characters, a digit and a special character", async () => {
  const { validateSignup } = await import("../src/auth/validation.js");
  const base = { email: "a@b.kz" };
  expect(validateSignup({ ...base, password: "a1!", confirm: "a1!" })).toContain("8");
  expect(validateSignup({ ...base, password: "abcdefgh!", confirm: "abcdefgh!" })).toContain("цифру");
  expect(validateSignup({ ...base, password: "abcdefg1", confirm: "abcdefg1" })).toContain("спецсимвол");
  expect(validateSignup({ ...base, password: "abcdef1!", confirm: "abcdef1!" })).toBe("");
  expect(validateSignup({ email: "bad", password: "abcdef1!", confirm: "abcdef1!" })).toContain("email");
});
