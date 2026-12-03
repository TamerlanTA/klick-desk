import { useCallback, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import ProjectForm from "../components/ProjectForm.jsx";
import DeleteDialog from "../components/DeleteDialog.jsx";
import { ErrorState, LoadingState } from "../components/StatusMessages.jsx";
import { useFetch } from "../hooks/useFetch.js";
import { projectService } from "../services/projectService.js";
import { taskService } from "../services/taskService.js";
import { PROJECT_STATUS_LABELS } from "../utils/projects.js";
import { formatDueDate, formatMinutes } from "../utils/tasks.js";

const formatDate = (value) =>
  new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeZone: "Asia/Almaty" }).format(
    new Date(value),
  );

export default function ProjectDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");

  // Карточка проекта и его задачи — два отдельных запроса к API.
  const projectLoader = useCallback(
    ({ signal }) => projectService.get(id, { signal }),
    [id],
  );
  const project = useFetch(projectLoader);
  const tasksLoader = useCallback(
    ({ signal }) =>
      taskService.list({ projectId: id, status: "active", sort: "dueDate", pageSize: 6, signal }),
    [id],
  );
  const tasks = useFetch(tasksLoader);

  async function save(values) {
    await projectService.update(id, values);
    setEditing(false);
    setNotice("Проект сохранён.");
    project.reload();
  }

  async function confirmDelete() {
    setBusy(true);
    setActionError("");
    try {
      await projectService.remove(id);
      navigate("/projects", { state: { notice: "Проект удалён. Его задачи стали «Без проекта»." } });
    } catch (failure) {
      setActionError(failure.message);
      setBusy(false);
    }
  }

  const data = project.data;

  return (
    <section className="page detail-view" aria-labelledby="detail-heading">
      <nav className="detail-links" aria-label="Навигация по проектам">
        <Link className="text-button" to="/projects">
          ← Все проекты
        </Link>
      </nav>
      {notice && (
        <p className="success-message" role="status">
          {notice}
        </p>
      )}
      {project.notFound ? (
        <div className="list-error">
          <h2 id="detail-heading">Проект не найден</h2>
          <p>Проекта с ID «{id}» нет. Возможно, он удалён или ссылка неверная.</p>
        </div>
      ) : project.status === "error" && !data ? (
        <ErrorState message={project.error} onRetry={project.reload} />
      ) : !data ? (
        <LoadingState text="Загружаем проект…" />
      ) : editing ? (
        <ProjectForm project={data} onSave={save} onClose={() => setEditing(false)} />
      ) : (
        <>
          <h2 id="detail-heading">{data.name}</h2>
          <p className="detail-description">{data.description || "Описание не добавлено."}</p>
          <dl className="task-details">
            <div>
              <dt>Клиент</dt>
              <dd>{data.client}</dd>
            </div>
            <div>
              <dt>Статус</dt>
              <dd>{PROJECT_STATUS_LABELS[data.status]}</dd>
            </div>
            <div>
              <dt>Дедлайн</dt>
              <dd>
                {formatDueDate(data.deadline)} {data.deadline.slice(0, 4)}
              </dd>
            </div>
            <div>
              <dt>Задачи</dt>
              <dd>
                {data.completedCount} из {data.taskCount} готово ({data.progress}%)
              </dd>
            </div>
            <div>
              <dt>Бюджет</dt>
              <dd>{formatMinutes(data.budgetMinutes)}</dd>
            </div>
            <div>
              <dt>Затрачено</dt>
              <dd className={data.spentMinutes > data.budgetMinutes ? "overdue" : ""}>
                {formatMinutes(data.spentMinutes)} ({data.budgetUsed}%)
              </dd>
            </div>
            <div>
              <dt>Оценка задач</dt>
              <dd>{formatMinutes(data.estimateMinutes)}</dd>
            </div>
            <div>
              <dt>Создан</dt>
              <dd>{formatDate(data.createdAt)}</dd>
            </div>
          </dl>
          <progress
            className="time-progress"
            max={100}
            value={Math.min(100, data.budgetUsed)}
            aria-label="Расход бюджета проекта"
          />
          {deleting && (
            <DeleteDialog
              task={data}
              title="Удалить проект?"
              message={`«${data.name}» будет удалён. Задачи (${data.taskCount}) останутся без проекта.`}
              busy={busy}
              error={actionError}
              onClose={() => setDeleting(false)}
              onConfirm={confirmDelete}
            />
          )}
          <div className="detail-actions">
            <Link className="primary-button" to={`/tasks?project=${data.id}&sort=dueDate`}>
              Все задачи проекта
            </Link>
            <button type="button" className="primary-button" onClick={() => setEditing(true)}>
              Редактировать проект
            </button>
            <button type="button" className="secondary-button" onClick={() => setDeleting(true)}>
              Удалить проект
            </button>
          </div>

          <section className="breakdown" aria-labelledby="project-tasks-heading">
            <h2 id="project-tasks-heading">Ближайшие задачи в работе</h2>
            {tasks.status === "error" ? (
              <ErrorState message={tasks.error} onRetry={tasks.reload} />
            ) : !tasks.data ? (
              <LoadingState text="Загружаем задачи…" />
            ) : tasks.data.items.length === 0 ? (
              <p className="muted-text">Активных задач нет.</p>
            ) : (
              <ul>
                {tasks.data.items.map((task) => (
                  <li key={task.id}>
                    <Link to={`/tasks/${task.id}`}>{task.title}</Link>
                    <span>
                      {formatDueDate(task.dueDate)} · {formatMinutes(task.spentMinutes)} из{" "}
                      {formatMinutes(task.estimateMinutes)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </section>
  );
}
