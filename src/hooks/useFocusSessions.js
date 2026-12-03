import { useCallback, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  logFocusSession,
  selectPersonal,
} from "../features/personal/personalSlice.js";
import { getSessionStats } from "../utils/focus.js";

// Бизнес-логика фокус-сессий: запись времени на задачу и итоги по истории.
export function useFocusSessions() {
  const dispatch = useDispatch();
  const { sessions, status } = useSelector(selectPersonal);
  const stats = useMemo(() => getSessionStats(sessions), [sessions]);

  // Возвращает { task, project, session, historyError } или бросает ошибку API.
  const logSession = useCallback(
    (task, minutes) => dispatch(logFocusSession({ task, minutes })).unwrap(),
    [dispatch],
  );

  return {
    sessions,
    stats,
    status: status === "idle" ? "loading" : status,
    logSession,
  };
}
