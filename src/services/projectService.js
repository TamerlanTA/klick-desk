import { projectApi } from "./projectApi.js";
import { cachedQuery, invalidateQueries } from "./queryCache.js";
import { taskKeys } from "./taskService.js";

export const PROJECTS_CACHE_TTL_MS = 60 * 1000;

export const projectKeys = {
  all: ["projects"],
  list: (params) => ["projects", "list", params],
  options: () => ["projects", "options"],
  detail: (id) => ["projects", "detail", id],
};

// UI работает с проектами только через этот модуль: чтения кэшируются по ключам,
// изменения сбрасывают кэш проектов. Удаление меняет и задачи — сбрасываем оба.
export const projectService = {
  list({ signal, ...params } = {}) {
    return cachedQuery(
      projectKeys.list(params),
      () => projectApi.list({ ...params, signal }),
      PROJECTS_CACHE_TTL_MS,
    );
  },
  options({ signal } = {}) {
    return cachedQuery(
      projectKeys.options(),
      () => projectApi.options({ signal }),
      PROJECTS_CACHE_TTL_MS,
    );
  },
  get(id, { signal } = {}) {
    return cachedQuery(
      projectKeys.detail(id),
      () => projectApi.get(id, { signal }),
      PROJECTS_CACHE_TTL_MS,
    );
  },
  async create(values) {
    const project = await projectApi.create(values);
    invalidateQueries(projectKeys.all);
    return project;
  },
  async update(id, values) {
    const project = await projectApi.update(id, values);
    invalidateQueries(projectKeys.all);
    return project;
  },
  async remove(id) {
    const result = await projectApi.remove(id);
    invalidateQueries(projectKeys.all);
    invalidateQueries(taskKeys.all);
    return result;
  },
  refresh() {
    invalidateQueries(projectKeys.all);
  },
  failNextRequest() {
    invalidateQueries(projectKeys.all);
    projectApi.failNextRequest();
  },
};
