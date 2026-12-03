import { CATEGORIES, DUE_FILTERS, DUE_LABELS, PRIORITIES } from "../utils/tasks.js";
import Icon from "./Icon.jsx";

// Только отображение: значения приходят из URL через useTaskFilters,
// изменения уходят наверх через onChange({ поле: значение }).
export default function TaskFilters({ filters, projects, onChange }) {
  const { search, category, status, priority, projectId, due, sort, pageSize } =
    filters;
  return (
    <div className="task-filters">
      <div className="search-row">
        <label className="search-field">
          <Icon name="search" />
          <span className="sr-only">Поиск задач</span>
          <input
            type="search"
            value={search}
            onChange={(event) => onChange({ search: event.target.value })}
            placeholder="Найти задачу…"
            maxLength={120}
          />
        </label>
        <select
          aria-label="Статус задач"
          value={status}
          onChange={(event) => onChange({ status: event.target.value })}
        >
          <option value="all">Все статусы</option>
          <option value="active">В работе</option>
          <option value="completed">Готово</option>
        </select>
      </div>
      <div className="filter-row">
        <label>
          Проект
          <select
            aria-label="Проект задач"
            value={projectId}
            onChange={(event) => onChange({ projectId: event.target.value })}
          >
            <option value="all">Все проекты</option>
            <option value="none">Без проекта</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Приоритет
          <select
            aria-label="Приоритет задач"
            value={priority}
            onChange={(event) => onChange({ priority: event.target.value })}
          >
            <option value="all">Любой</option>
            {PRIORITIES.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label>
          Срок
          <select
            aria-label="Срок задач"
            value={due}
            onChange={(event) => onChange({ due: event.target.value })}
          >
            {DUE_FILTERS.map((item) => (
              <option key={item} value={item}>
                {DUE_LABELS[item]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="sort-row">
        <label>
          Сортировка
          <select
            aria-label="Сортировка задач"
            value={sort}
            onChange={(event) => onChange({ sort: event.target.value })}
          >
            <option value="newest">Сначала новые</option>
            <option value="dueDate">По сроку</option>
            <option value="priority">По приоритету</option>
            <option value="title">По названию</option>
            <option value="spent">По затраченному времени</option>
          </select>
        </label>
        <label>
          На странице
          <select
            aria-label="Задач на странице"
            value={pageSize}
            onChange={(event) => onChange({ pageSize: Number(event.target.value) })}
          >
            {[6, 12, 24].map((size) => (
              <option value={size} key={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div
        className="category-filters"
        role="group"
        aria-label="Направление задач"
      >
        {["Все", ...CATEGORIES].map((item) => (
          <button
            key={item}
            className="filter-button"
            type="button"
            aria-pressed={category === item}
            onClick={() => onChange({ category: item })}
          >
            {item}
          </button>
        ))}
      </div>
    </div>
  );
}
