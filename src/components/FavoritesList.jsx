import { useState } from "react";
import { Link } from "react-router-dom";
import { useFavorites } from "../hooks/useFavorites.js";
import { EmptyState, ErrorState, LoadingState } from "./StatusMessages.jsx";

// Избранные задачи владельца: просмотр, заметка (изменение) и удаление.
export default function FavoritesList({ limit }) {
  const { favorites, status, error, saving, updateNote, remove } = useFavorites();
  const [editing, setEditing] = useState(null);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState({ text: "", error: false });

  async function run(action, success) {
    try {
      await action();
      setMessage({ text: success, error: false });
      setEditing(null);
    } catch (failure) {
      setMessage({ text: failure.message, error: true });
    }
  }

  if (status === "loading" && favorites.length === 0)
    return <LoadingState text="Загружаем избранное…" />;
  if (status === "error" && favorites.length === 0) return <ErrorState message={error} />;
  if (favorites.length === 0)
    return (
      <EmptyState
        title="Избранного пока нет"
        text="Нажми звёздочку у задачи в списке или в карточке."
      />
    );

  const items = limit ? favorites.slice(0, limit) : favorites;
  return (
    <>
      {message.text && (
        <p className={message.error ? "field-error" : "success-message"} role="status">
          {message.text}
        </p>
      )}
      <ul className="favorite-list" aria-label="Избранные задачи">
        {items.map((favorite) => (
          <li key={favorite.taskId}>
            <Link to={`/tasks/${favorite.taskId}`}>{favorite.title}</Link>
            {editing === favorite.taskId ? (
              <form
                className="note-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  run(() => updateNote(favorite, note), "Заметка сохранена.");
                }}
              >
                <label className="sr-only" htmlFor={`note-${favorite.taskId}`}>
                  Заметка к задаче
                </label>
                <input
                  id={`note-${favorite.taskId}`}
                  value={note}
                  maxLength={200}
                  autoFocus
                  onChange={(event) => setNote(event.target.value)}
                />
                <button type="submit" className="primary-button" disabled={saving}>
                  Сохранить
                </button>
                <button type="button" className="text-button" onClick={() => setEditing(null)}>
                  Отмена
                </button>
              </form>
            ) : (
              <>
                <span className="muted-text">{favorite.note || "Без заметки"}</span>
                <div className="task-actions">
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => {
                      setEditing(favorite.taskId);
                      setNote(favorite.note);
                      setMessage({ text: "", error: false });
                    }}
                  >
                    Заметка
                  </button>
                  <button
                    type="button"
                    className="text-button danger"
                    disabled={saving}
                    onClick={() => run(() => remove(favorite.taskId), "Убрано из избранного.")}
                  >
                    Убрать
                  </button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
