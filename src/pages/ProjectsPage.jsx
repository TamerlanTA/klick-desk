import { useCallback, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import ProjectCard from "../components/ProjectCard.jsx";
import ProjectForm from "../components/ProjectForm.jsx";
import DeleteDialog from "../components/DeleteDialog.jsx";
import Pagination from "../components/Pagination.jsx";
import Icon from "../components/Icon.jsx";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "../components/StatusMessages.jsx";
import { useUrlFilters } from "../hooks/useUrlFilters.js";
import { useDebounce } from "../hooks/useDebounce.js";
import { useFetch } from "../hooks/useFetch.js";
import { projectService } from "../services/projectService.js";
import {
  PROJECT_SORTS,
  PROJECT_STATUSES,
  PROJECT_STATUS_LABELS,
} from "../utils/projects.js";

// Схема фильтров в URL: ?q=&status=&sort=&size=&page=
const FILTERS = {
  search: { param: "q", fallback: "" },
  status: { param: "status", fallback: "all", allowed: PROJECT_STATUSES },
  sort: { param: "sort", fallback: "name", allowed: PROJECT_SORTS },
  pageSize: { param: "size", fallback: 6, allowed: [6, 12, 24], number: true },
  page: { param: "page", fallback: 1, number: true },
};

// Управление второй сущностью — проектами: список, создание, изменение, удаление.
export default function ProjectsPage() {
  const location = useLocation();
  const { filters, updateFilters } = useUrlFilters(FILTERS);
  const { search, status, sort, pageSize, page } = filters;
  const debouncedSearch = useDebounce(search, 300);

  // Новые параметры → новая функция → useFetch отменит старый запрос и начнёт новый.
  const loader = useCallback(
    ({ signal }) =>
      projectService.list({
        search: debouncedSearch,
        status,
        sort,
        page,
        pageSize,
        signal,
      }),
    [debouncedSearch, status, sort, page, pageSize],
  );
  const { data, status: loadState, error, reload } = useFetch(loader);

  const [formProject, setFormProject] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [deleteProject, setDeleteProject] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState(location.state?.notice ?? "");

  const totals = useMemo(() => {
    const items = data?.items ?? [];
    return {
      shown: items.length,
      overBudget: items.filter((item) => item.spentMinutes > item.budgetMinutes).length,
    };
  }, [data]);

  function openForm(project = null) {
    setFormProject(project);
    setIsFormOpen(true);
    setNotice("");
    setActionError("");
  }

  async function saveProject(values) {
    if (formProject) await projectService.update(formProject.id, values);
    else await projectService.create(values);
    setIsFormOpen(false);
    setNotice(formProject ? "Проект сохранён." : "Проект создан.");
    reload();
  }

  async function confirmDelete() {
    if (busy || !deleteProject) return;
    setBusy(true);
    setActionError("");
    try {
      const result = await projectService.remove(deleteProject.id);
      setDeleteProject(null);
      setNotice(
        result.unlinkedTasks
          ? `Проект удалён. Задач без проекта стало больше на ${result.unlinkedTasks}.`
          : "Проект удалён.",
      );
      reload();
    } catch (failure) {
      setActionError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="page projects-page" aria-labelledby="projects-heading">
      <div className="panel-heading">
        <h1 id="projects-heading">Проекты</h1>
        <button
          type="button"
          className="secondary-button"
          disabled={loadState === "loading"}
          onClick={() => {
            projectService.refresh();
            reload();
          }}
        >
          Обновить
        </button>
        <button
          type="button"
          className="text-button"
          disabled={loadState === "loading"}
          onClick={() => {
            projectService.failNextRequest();
            reload();
          }}
        >
          Проверить ошибку API
        </button>
        {!isFormOpen && (
          <button type="button" className="primary-button" onClick={() => openForm()}>
            <Icon name="plus" />
            Новый проект
          </button>
        )}
      </div>
      <p className="muted-text">
        Проект объединяет задачи и бюджет времени. Время попадает в проект из
        фокус-сессий по его задачам.
      </p>
      {notice && (
        <p className="success-message" role="status">
          {notice}
        </p>
      )}
      {deleteProject && (
        <DeleteDialog
          task={deleteProject}
          title="Удалить проект?"
          message={`«${deleteProject.name}» будет удалён. Его задачи (${deleteProject.taskCount}) останутся, но станут «Без проекта».`}
          busy={busy}
          error={actionError}
          onClose={() => {
            setDeleteProject(null);
            setActionError("");
          }}
          onConfirm={confirmDelete}
        />
      )}
      {isFormOpen ? (
        <ProjectForm
          key={formProject?.id ?? "new"}
          project={formProject}
          onSave={saveProject}
          onClose={() => setIsFormOpen(false)}
        />
      ) : (
        <>
          <div className="task-filters">
            <div className="search-row">
              <label className="search-field">
                <Icon name="search" />
                <span className="sr-only">Поиск проектов</span>
                <input
                  type="search"
                  value={search}
                  maxLength={60}
                  placeholder="Название, клиент или описание…"
                  onChange={(event) => updateFilters({ search: event.target.value })}
                />
              </label>
              <select
                aria-label="Статус проектов"
                value={status}
                onChange={(event) => updateFilters({ status: event.target.value })}
              >
                <option value="all">Все статусы</option>
                {PROJECT_STATUSES.map((item) => (
                  <option key={item} value={item}>
                    {PROJECT_STATUS_LABELS[item]}
                  </option>
                ))}
              </select>
            </div>
            <div className="sort-row">
              <label>
                Сортировка
                <select
                  aria-label="Сортировка проектов"
                  value={sort}
                  onChange={(event) => updateFilters({ sort: event.target.value })}
                >
                  <option value="name">По названию</option>
                  <option value="deadline">По дедлайну</option>
                  <option value="budgetUsed">По расходу бюджета</option>
                </select>
              </label>
              <label>
                На странице
                <select
                  aria-label="Проектов на странице"
                  value={pageSize}
                  onChange={(event) =>
                    updateFilters({ pageSize: Number(event.target.value) })
                  }
                >
                  {[6, 12, 24].map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          {loadState === "error" ? (
            <ErrorState message={error} onRetry={reload} retryLabel="Повторить загрузку" />
          ) : !data ? (
            <LoadingState text="Загружаем проекты…" />
          ) : data.items.length === 0 ? (
            <EmptyState
              title="Проекты не найдены"
              text="Измени запрос или создай новый проект."
              action={
                (search || status !== "all") && (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => updateFilters({ search: "", status: "all" })}
                  >
                    Сбросить фильтры
                  </button>
                )
              }
            />
          ) : (
            <>
              {loadState === "loading" && <LoadingState text="Обновляем…" />}
              {totals.overBudget > 0 && (
                <p className="warning-message">
                  Бюджет превышен у проектов на странице: {totals.overBudget}.
                </p>
              )}
              <ul className="project-grid" aria-label="Проекты">
                {data.items.map((project) => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    busy={busy}
                    onEdit={openForm}
                    onDelete={(item) => {
                      setDeleteProject(item);
                      setActionError("");
                    }}
                  />
                ))}
              </ul>
              <Pagination
                page={data.page}
                pageSize={data.pageSize}
                totalPages={data.totalPages}
                total={data.total}
                onPageChange={(value) => updateFilters({ page: value })}
                disabled={busy}
                label="Страницы проектов"
              />
            </>
          )}
        </>
      )}
    </section>
  );
}
