import { useEffect, useState } from "react";

// Возвращает value, но только после паузы delay мс без изменений.
// Поиск обновляет URL сразу, а запрос к API уходит по «устоявшемуся» значению.
export function useDebounce(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timeout = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timeout);
  }, [value, delay]);
  return debounced;
}
