import { useCallback, useEffect, useRef, useState } from "react";

// Хук загрузки данных: { data, error, status, notFound, reload }.
// loader({ signal }) — функция сервиса, обёрнутая в useCallback у вызывающего:
// новая функция (другие параметры) → новый запрос, прежний отменяется.
// Ответ применяется, только если это последний начатый запрос: поздний
// ответ старого запроса не перезапишет новый результат.
export function useFetch(loader, { enabled = true } = {}) {
  const [state, setState] = useState({
    data: null,
    error: "",
    status: enabled ? "loading" : "idle",
    notFound: false,
  });
  const [attempt, setAttempt] = useState(0);
  const lastRequest = useRef(0);

  useEffect(() => {
    if (!enabled) return undefined;
    const requestId = ++lastRequest.current;
    const controller = new AbortController();
    // Старые данные остаются на экране, пока идёт новый запрос.
    setState((current) => ({ ...current, status: "loading", error: "", notFound: false }));
    loader({ signal: controller.signal }).then(
      (data) => {
        if (requestId !== lastRequest.current) return;
        setState({ data, error: "", status: "success", notFound: false });
      },
      (failure) => {
        if (requestId !== lastRequest.current || failure.name === "AbortError") return;
        setState((current) => ({
          ...current,
          status: "error",
          error: failure.message,
          notFound: failure.name === "NotFoundError",
        }));
      },
    );
    return () => controller.abort();
  }, [loader, enabled, attempt]);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  return { ...state, reload };
}
