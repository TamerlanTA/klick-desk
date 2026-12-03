import { useCallback } from "react";
import { projectService } from "../services/projectService.js";
import { useFetch } from "./useFetch.js";

// Все проекты коротким списком (для select в формах, фильтров и дашборда).
// revision — счётчик изменений: новое значение → свежий запрос.
export function useProjectOptions(revision = 0) {
  const loader = useCallback(
    ({ signal }) => projectService.options({ signal }),
    // revision нужен только как сигнал «данные изменились».
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [revision],
  );
  const result = useFetch(loader);
  return { ...result, projects: result.data ?? [] };
}
