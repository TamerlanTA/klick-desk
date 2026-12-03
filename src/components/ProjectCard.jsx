import { Link } from "react-router-dom";
import { formatDueDate, formatMinutes } from "../utils/tasks.js";
import { PROJECT_STATUS_LABELS } from "../utils/projects.js";
import Icon from "./Icon.jsx";

// Карточка проекта: прогресс задач и расход бюджета времени.
export default function ProjectCard({ project, onEdit, onDelete, busy }) {
  const overBudget = project.spentMinutes > project.budgetMinutes;
  return (
    <li className={`project-card color-${project.color}`}>
      <div className="project-card-head">
        <h3>
          <Link to={`/projects/${project.id}`}>{project.name}</Link>
        </h3>
        <span className={`project-status status-${project.status}`}>
          {PROJECT_STATUS_LABELS[project.status]}
        </span>
      </div>
      <p className="muted-text">
        {project.client} · дедлайн {formatDueDate(project.deadline)}
      </p>
      <dl className="project-numbers">
        <div>
          <dt>Задачи</dt>
          <dd>
            {project.completedCount} из {project.taskCount}
          </dd>
        </div>
        <div>
          <dt>Время</dt>
          <dd className={overBudget ? "overdue" : ""}>
            {formatMinutes(project.spentMinutes)} / {formatMinutes(project.budgetMinutes)}
          </dd>
        </div>
      </dl>
      <progress
        max={100}
        value={Math.min(100, project.budgetUsed)}
        aria-label={`Бюджет проекта ${project.name} израсходован на ${project.budgetUsed}%`}
      />
      <div className="task-actions">
        <Link className="text-button" to={`/tasks?project=${project.id}&sort=dueDate`}>
          Задачи проекта
        </Link>
        <button
          type="button"
          className="icon-button"
          onClick={() => onEdit(project)}
          aria-label={`Редактировать проект: ${project.name}`}
          disabled={busy}
        >
          <Icon name="edit" />
        </button>
        <button
          type="button"
          className="icon-button danger"
          onClick={() => onDelete(project)}
          aria-label={`Удалить проект: ${project.name}`}
          disabled={busy}
        >
          <Icon name="trash" />
        </button>
      </div>
    </li>
  );
}
