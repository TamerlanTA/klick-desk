import { useMemo } from "react";
import {
  CATEGORIES,
  DUE_FILTERS,
  PRIORITIES,
  SORT_OPTIONS,
  STATUSES,
} from "../utils/tasks.js";
import { useUrlFilters } from "./useUrlFilters.js";

// Фильтры списка задач в URL:
// ?q=&category=&status=&priority=&project=&due=&sort=&size=&page=
export function useTaskFilters(defaults) {
  const schema = useMemo(
    () => ({
      search: { param: "q", fallback: "" },
      category: { param: "category", fallback: "Все", allowed: CATEGORIES },
      status: { param: "status", fallback: "all", allowed: STATUSES },
      priority: { param: "priority", fallback: "all", allowed: PRIORITIES },
      // all — все проекты, none — без проекта, иначе ID проекта.
      projectId: { param: "project", fallback: "all" },
      due: { param: "due", fallback: "all", allowed: DUE_FILTERS },
      sort: {
        param: "sort",
        fallback: defaults.sort,
        allowed: SORT_OPTIONS,
        alwaysWrite: true,
      },
      pageSize: {
        param: "size",
        fallback: defaults.pageSize,
        allowed: [6, 12, 24],
        number: true,
        alwaysWrite: true,
      },
      page: { param: "page", fallback: 1, number: true },
    }),
    [defaults.sort, defaults.pageSize],
  );
  return useUrlFilters(schema);
}
