import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";

// Общий хук фильтров в URL. schema: { поле: { param, fallback, allowed?, number? } }.
// Некорректные значения из адреса заменяются на fallback, значения по умолчанию
// в адрес не пишутся. Любое изменение, кроме page, возвращает на первую страницу.
export function useUrlFilters(schema) {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo(() => {
    const result = {};
    for (const [field, rule] of Object.entries(schema)) {
      const raw = searchParams.get(rule.param);
      const value = rule.number ? Number(raw) : raw;
      const valid =
        raw !== null &&
        (rule.allowed
          ? rule.allowed.includes(value)
          : rule.number
            ? Number.isInteger(value) && value > 0
            : true);
      result[field] = valid ? value : rule.fallback;
    }
    return result;
  }, [schema, searchParams]);

  const updateFilters = useCallback(
    (changes) => {
      const next = { ...filters, ...changes };
      if (!("page" in changes) && "page" in schema) next.page = 1;
      const params = new URLSearchParams();
      for (const [field, rule] of Object.entries(schema)) {
        const value = next[field];
        if (rule.alwaysWrite || (value !== rule.fallback && value !== "")) {
          params.set(rule.param, String(value));
        }
      }
      // Ввод в поиске заменяет запись истории, чтобы Back не листал по буквам.
      setSearchParams(params, { replace: "search" in changes });
    },
    [filters, schema, setSearchParams],
  );

  return { filters, updateFilters };
}
