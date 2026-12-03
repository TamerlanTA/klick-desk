import { Link, useLocation } from "react-router-dom";
import {
  CATEGORIES,
  PRIORITIES,
  formatDueDate,
  formatMinutes,
  getAlmatyDate,
} from "../utils/tasks.js";
import Icon from "./Icon.jsx";

export default function TaskItem({
  task,
  onToggle,
  onEdit,
  onDelete,
  busy,
  projectsById,
  isFavorite,
  onFavorite,
  focusTaskId,
  onFocus,
}) {
  const location = useLocation();
  const overdue = !task.completed && task.dueDate < getAlmatyDate();
  const project = task.projectId ? projectsById?.get(task.projectId) : null;
  const favorite = isFavorite?.(task.id) ?? false;
  const overEstimate = task.spentMinutes > task.estimateMinutes;

  return (
    <li className={`task-item${task.completed ? " is-completed" : ""}`}>
      <label className="task-checkbox">
        <input
          type="checkbox"
          checked={task.completed}
          onChange={() => onToggle(task)}
          disabled={busy}
          aria-label={`Выполнено: ${task.title}`}
        />
        <span className="check-visual">
          <Icon name="check" size={18} />
        </span>
      </label>
      <div className="task-content">
        <h3>
          {/* Ссылка на карточку. В state запоминаем список с фильтрами для «Назад». */}
          <Link
            className="task-title"
            to={`/tasks/${task.id}`}
            state={{ backTo: location.pathname + location.search }}
          >
            {task.title}
          </Link>
        </h3>
        <div className="task-meta">
          <span
            className={`category-label category-${CATEGORIES.indexOf(task.category)}`}
          >
            {task.category}
          </span>
          {project && (
            <Link
              className={`project-chip color-${project.color}`}
              to={`/projects/${project.id}`}
            >
              {project.name}
            </Link>
          )}
          <span className="priority">
            <span
              className={`priority-dot priority-${PRIORITIES.indexOf(task.priority)}`}
            />
            {task.priority}
          </span>
          <span className={overdue ? "due-date overdue" : "due-date"}>
            <Icon name="calendar" size={16} />
            <time dateTime={task.dueDate}>{formatDueDate(task.dueDate)}</time>
            {overdue && " · Просрочено"}
          </span>
          {task.estimateMinutes !== undefined && (
            <span className={overEstimate ? "time-spent overdue" : "time-spent"}>
              {formatMinutes(task.spentMinutes)} / {formatMinutes(task.estimateMinutes)}
            </span>
          )}
        </div>
      </div>
      <div className="task-actions">
        {onFavorite && (
          <button
            type="button"
            className={`icon-button${favorite ? " is-favorite" : ""}`}
            onClick={() => onFavorite(task)}
            aria-pressed={favorite}
            aria-label={`${favorite ? "Убрать из избранного" : "В избранное"}: ${task.title}`}
            title={favorite ? "Убрать из избранного" : "В избранное"}
          >
            <Icon name="star" />
          </button>
        )}
        {onFocus && !task.completed && (
          <button
            type="button"
            className={`icon-button${focusTaskId === task.id ? " is-active" : ""}`}
            onClick={() => onFocus(task)}
            aria-label={`Фокус: ${task.title}`}
            title="Фокус на этой задаче"
          >
            <Icon name="focus" />
          </button>
        )}
        <button
          type="button"
          className="icon-button"
          onClick={() => onEdit(task)}
          aria-label={`Редактировать: ${task.title}`}
          title="Редактировать"
          disabled={busy}
        >
          <Icon name="edit" />
        </button>
        <button
          type="button"
          className="icon-button danger"
          onClick={() => onDelete(task)}
          aria-label={`Удалить: ${task.title}`}
          title="Удалить"
          disabled={busy}
        >
          <Icon name="trash" />
        </button>
      </div>
    </li>
  );
}
