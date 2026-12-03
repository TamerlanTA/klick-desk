import { useState } from "react";
import { addDays, getAlmatyDate } from "../utils/tasks.js";
import {
  PROJECT_COLORS,
  PROJECT_COLOR_LABELS,
  PROJECT_STATUSES,
  PROJECT_STATUS_LABELS,
  validateProject,
} from "../utils/projects.js";
import Icon from "./Icon.jsx";
import FormField from "./FormField.jsx";

// Форма создания и редактирования проекта. Проверяет поля до запроса,
// ошибки «сервера» (например, дубликат названия) показывает под формой.
export default function ProjectForm({ project, onSave, onClose }) {
  const [values, setValues] = useState({
    name: project?.name ?? "",
    client: project?.client ?? "",
    description: project?.description ?? "",
    status: project?.status ?? "active",
    color: project?.color ?? "blue",
    budgetHours: String((project?.budgetMinutes ?? 1200) / 60),
    deadline: project?.deadline ?? addDays(getAlmatyDate(), 30),
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  function change(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function submit(event) {
    event.preventDefault();
    const { budgetHours, ...rest } = values;
    const hours = Number(String(budgetHours).replace(",", "."));
    const payload = {
      ...rest,
      name: values.name.trim(),
      client: values.client.trim(),
      description: values.description.trim(),
      budgetMinutes: Number.isFinite(hours) ? Math.round(hours * 60) : NaN,
    };
    const nextErrors = validateProject(payload);
    if (nextErrors.budgetMinutes) nextErrors.budgetHours = nextErrors.budgetMinutes;
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    setSaving(true);
    setSaveError("");
    try {
      await onSave(payload);
    } catch (failure) {
      setSaveError(failure.message);
      setSaving(false);
    }
  }

  return (
    <section className="task-dialog task-editor" aria-labelledby="project-form-heading">
      <div className="dialog-heading">
        <h2 id="project-form-heading">
          {project ? "Редактировать проект" : "Новый проект"}
        </h2>
        <button
          type="button"
          className="icon-button"
          onClick={onClose}
          aria-label="Закрыть форму"
          disabled={saving}
        >
          <Icon name="close" />
        </button>
      </div>
      <form onSubmit={submit} noValidate>
        <fieldset disabled={saving}>
          <FormField id="project-name" label="Название проекта" error={errors.name}>
            <input name="name" value={values.name} onChange={change} maxLength={60} autoFocus />
          </FormField>
          <FormField id="project-client" label="Клиент" error={errors.client}>
            <input name="client" value={values.client} onChange={change} maxLength={60} />
          </FormField>
          <FormField id="project-description" label="Описание" error={errors.description}>
            <textarea
              name="description"
              value={values.description}
              onChange={change}
              rows={3}
              maxLength={500}
            />
          </FormField>
          <div className="form-columns">
            <FormField id="project-status" label="Статус" error={errors.status}>
              <select name="status" value={values.status} onChange={change}>
                {PROJECT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {PROJECT_STATUS_LABELS[status]}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField id="project-color" label="Цвет" error={errors.color}>
              <select name="color" value={values.color} onChange={change}>
                {PROJECT_COLORS.map((color) => (
                  <option key={color} value={color}>
                    {PROJECT_COLOR_LABELS[color]}
                  </option>
                ))}
              </select>
            </FormField>
          </div>
          <div className="form-columns">
            <FormField id="project-budget" label="Бюджет, часов" error={errors.budgetHours}>
              <input
                name="budgetHours"
                type="number"
                inputMode="decimal"
                min="1"
                max="1000"
                step="0.5"
                value={values.budgetHours}
                onChange={change}
              />
            </FormField>
            <FormField id="project-deadline" label="Дедлайн" error={errors.deadline}>
              <input name="deadline" type="date" value={values.deadline} onChange={change} />
            </FormField>
          </div>
          <div className="dialog-actions">
            <button className="secondary-button" type="button" onClick={onClose}>
              Отмена
            </button>
            <button className="primary-button" type="submit">
              {saving ? "Сохраняем…" : project ? "Сохранить" : "Создать проект"}
            </button>
          </div>
        </fieldset>
        {saveError && (
          <p className="field-error" role="alert">
            {saveError}
          </p>
        )}
      </form>
    </section>
  );
}
