import { useDispatch, useSelector } from "react-redux";
import {
  fetchTasks,
  mutateTask,
  selectTaskList,
  selectTaskRevision,
} from "../features/tasks/tasksSlice.js";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useOutletContext } from "react-router-dom";
import TaskSummary from "../components/TaskSummary.jsx";
import TaskFilters from "../components/TaskFilters.jsx";
import TaskList from "../components/TaskList.jsx";
import TaskForm from "../components/TaskForm.jsx";
import DeleteDialog from "../components/DeleteDialog.jsx";
import Pagination from "../components/Pagination.jsx";
import Icon from "../components/Icon.jsx";
import { readSettings, saveSettings } from "../services/settingsApi.js";
import { taskService } from "../services/taskService.js";
import { useTaskFilters } from "../hooks/useTaskFilters.js";
import { useDebounce } from "../hooks/useDebounce.js";
import { useProjectOptions } from "../hooks/useProjects.js";
import { useFavorites } from "../hooks/useFavorites.js";

export default function TasksPage() {
  const dispatch = useDispatch();
  const result = useSelector(selectTaskList);
  const taskRevision = useSelector(selectTaskRevision);
  const loadState = result.status === "idle" ? "loading" : result.status;
  const error = result.error;
  const { setSummary, focusTask, setFocusTask } = useOutletContext();
  const location = useLocation();
  // Настройки читаются один раз и служат значениями по умолчанию для URL.
  const [settings] = useState(readSettings);
  const { filters, updateFilters } = useTaskFilters(settings);
  const { search, category, status, priority, projectId, due, sort, page, pageSize } =
    filters;
  // URL меняется сразу при вводе, запрос к API — после паузы 300 мс.
  const debouncedSearch = useDebounce(search, 300);
  const { projects } = useProjectOptions(taskRevision);
  const projectsById = useMemo(
    () => new Map(projects.map((project) => [project.id, project])),
    [projects],
  );
  const { isFavorite, toggleFavorite } = useFavorites();

  const [formTask, setFormTask] = useState(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [deleteTask, setDeleteTask] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  // Сообщение могло прийти со страницы карточки (например, после удаления).
  const [notice, setNotice] = useState(location.state?.notice ?? "");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    saveSettings({ sort, pageSize });
  }, [sort, pageSize]);

  useEffect(() => {
    const request = dispatch(
      fetchTasks({
        search: debouncedSearch,
        category,
        status,
        priority,
        projectId,
        due,
        sort,
        page,
        pageSize,
      }),
    );
    return () => request.abort();
  }, [
    dispatch,
    debouncedSearch,
    category,
    status,
    priority,
    projectId,
    due,
    sort,
    page,
    pageSize,
    revision,
    taskRevision,
  ]);

  useEffect(() => {
    if (loadState === "success") setSummary(result.summary);
  }, [loadState, result.summary, setSummary]);

  // Сбрасываем кэш, иначе повторный запрос с теми же фильтрами вернул бы старый ответ.
  function reload() {
    taskService.refresh();
    setRevision((value) => value + 1);
  }

  function changeFilter(changes) {
    updateFilters(changes);
    setNotice("");
  }

  function resetFilters() {
    updateFilters({
      search: "",
      category: "Все",
      status: "all",
      priority: "all",
      projectId: "all",
      due: "all",
    });
  }

  function openForm(task = null) {
    setFormTask(task);
    setIsFormOpen(true);
    setNotice("");
    setActionError("");
  }

  async function saveTask(values) {
    if (busy) return;
    setBusy(true);
    try {
      if (formTask)
        await dispatch(
          mutateTask({ operation: "update", id: formTask.id, values }),
        ).unwrap();
      else await dispatch(mutateTask({ operation: "create", values })).unwrap();
      setIsFormOpen(false);
      setNotice(formTask ? "Изменения сохранены." : "Задача добавлена.");
      // Новая задача должна оказаться первой: сбрасываем фильтры и сортируем по новизне.
      if (!formTask) {
        updateFilters({
          search: "",
          category: "Все",
          status: "all",
          priority: "all",
          projectId: "all",
          due: "all",
          sort: "newest",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function toggleTask(task) {
    if (busy) return;
    setBusy(true);
    setActionError("");
    try {
      await dispatch(
        mutateTask({
          operation: "update",
          id: task.id,
          values: { completed: !task.completed },
        }),
      ).unwrap();
      setNotice(
        task.completed ? "Задача возвращена в работу." : "Задача выполнена.",
      );
    } catch (failure) {
      setActionError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function favorite(task) {
    setActionError("");
    try {
      await toggleFavorite(task);
      setNotice(
        isFavorite(task.id) ? "Убрано из избранного." : "Добавлено в избранное.",
      );
    } catch (failure) {
      setActionError(failure.message);
    }
  }

  function focus(task) {
    setFocusTask(task);
    setNotice(`Фокус на задаче «${task.title}». Запусти таймер справа.`);
  }

  function requestDelete(task) {
    setDeleteTask(task);
    setActionError("");
  }

  async function confirmDelete() {
    if (busy || !deleteTask) return;
    const itemId = deleteTask.id;
    setBusy(true);
    setActionError("");
    try {
      await dispatch(mutateTask({ operation: "remove", id: itemId })).unwrap();
      setDeleteTask(null);
      setNotice("Задача удалена.");
    } catch (failure) {
      setActionError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="panel-heading">
        <h2 id="tasks-heading">Мои задачи</h2>
        <button
          className="secondary-button"
          type="button"
          disabled={busy || loadState === "loading"}
          onClick={reload}
        >
          Обновить список
        </button>
        <button
          className="text-button"
          type="button"
          disabled={busy || loadState === "loading"}
          onClick={() => {
            taskService.failNextRequest();
            setRevision((value) => value + 1);
          }}
        >
          Проверить ошибку API
        </button>
        {!isFormOpen && (
          <button
            className="primary-button"
            type="button"
            disabled={busy || loadState !== "success"}
            onClick={() => openForm()}
          >
            <Icon name="plus" />
            Новая задача
          </button>
        )}
      </div>
      <TaskSummary summary={result.summary} />
      {notice && (
        <p className="success-message" role="status">
          {notice}
        </p>
      )}
      {deleteTask && (
        <DeleteDialog
          task={deleteTask}
          busy={busy}
          error={actionError}
          onClose={() => {
            setDeleteTask(null);
            setActionError("");
          }}
          onConfirm={confirmDelete}
        />
      )}
      {actionError && !deleteTask && (
        <p className="field-error" role="alert">
          {actionError}
        </p>
      )}
      {isFormOpen ? (
        <TaskForm
          key={formTask?.id ?? "new"}
          task={formTask}
          projects={projects}
          onSave={saveTask}
          onClose={() => setIsFormOpen(false)}
        />
      ) : (
        <>
          <TaskFilters
            filters={filters}
            projects={projects}
            onChange={changeFilter}
          />
          {loadState === "loading" ? (
            <p className="list-loading" role="status">
              Загружаем задачи…
            </p>
          ) : loadState === "error" ? (
            <div className="list-error">
              <p role="alert">{error}</p>
              <button
                type="button"
                className="secondary-button"
                onClick={reload}
              >
                Повторить загрузку задач
              </button>
            </div>
          ) : (
            <>
              <TaskList
                tasks={result.items}
                totalCount={result.summary.total}
                busy={busy}
                onToggle={toggleTask}
                projectsById={projectsById}
                isFavorite={isFavorite}
                onFavorite={favorite}
                focusTaskId={focusTask?.id}
                onFocus={focus}
                onEdit={openForm}
                onDelete={requestDelete}
                onResetFilters={resetFilters}
              />
              <Pagination
                page={result.page}
                pageSize={result.pageSize}
                totalPages={result.totalPages}
                total={result.total}
                onPageChange={(value) => updateFilters({ page: value })}
                disabled={busy}
              />
            </>
          )}
        </>
      )}
    </>
  );
}
