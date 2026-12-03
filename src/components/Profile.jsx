import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext.jsx";
import { useFavorites } from "../hooks/useFavorites.js";
import { useFocusSessions } from "../hooks/useFocusSessions.js";
import { formatMinutes } from "../utils/tasks.js";
import FavoritesList from "./FavoritesList.jsx";
import { EmptyState, LoadingState } from "./StatusMessages.jsx";

const formatDateTime = (value) =>
  new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Almaty",
  }).format(new Date(value));

export default function Profile() {
  const { user, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const { favorites, merged } = useFavorites();
  const { sessions, stats, status } = useFocusSessions();

  return (
    <div className="profile-layout">
      <div className="login-card">
        <h1 id="profile-heading">Профиль</h1>
        <dl className="task-details profile-details">
          <div>
            <dt>Email</dt>
            <dd>{user.email}</dd>
          </div>
          <div>
            <dt>UID</dt>
            <dd>{user.uid}</dd>
          </div>
          <div>
            <dt>Способ входа</dt>
            <dd>
              {user.providerData[0]?.providerId === "google.com" ? "Google" : "Email и пароль"}
            </dd>
          </div>
          <div>
            <dt>Аккаунт создан</dt>
            <dd>
              {user.metadata?.creationTime
                ? formatDateTime(user.metadata.creationTime)
                : "—"}
            </dd>
          </div>
        </dl>
        {merged > 0 && (
          <p className="success-message" role="status">
            Записи гостя из этого браузера перенесены в аккаунт: {merged}.
          </p>
        )}
        <button
          className="primary-button"
          type="button"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            // После выхода user станет null, и ProtectedRoute сам отправит на /login.
            signOut();
          }}
        >
          {busy ? "Выходим…" : "Выйти"}
        </button>
      </div>

      <div className="stat-grid" aria-label="Моя активность">
        <div className="stat-card">
          <span>Фокус-сессий</span>
          <strong>{stats.count}</strong>
        </div>
        <div className="stat-card">
          <span>Всего в фокусе</span>
          <strong>{formatMinutes(stats.totalMinutes)}</strong>
        </div>
        <div className="stat-card">
          <span>Сегодня</span>
          <strong>{formatMinutes(stats.todayMinutes)}</strong>
        </div>
        <div className="stat-card">
          <span>В избранном</span>
          <strong>{favorites.length}</strong>
        </div>
      </div>

      <section className="breakdown" aria-labelledby="favorites-heading">
        <h2 id="favorites-heading">Избранные задачи</h2>
        <FavoritesList />
      </section>

      <section className="breakdown" aria-labelledby="sessions-heading">
        <h2 id="sessions-heading">История фокус-сессий</h2>
        {stats.byProject.length > 0 && (
          <p className="muted-text">
            По проектам:{" "}
            {stats.byProject
              .map((row) => `${row.name} — ${formatMinutes(row.minutes)}`)
              .join(" · ")}
          </p>
        )}
        {status === "loading" && sessions.length === 0 ? (
          <LoadingState text="Загружаем историю…" />
        ) : sessions.length === 0 ? (
          <EmptyState
            title="Сессий пока нет"
            text="Выбери задачу кнопкой «Фокус» и запусти таймер."
            action={
              <Link className="secondary-button" to="/tasks">
                К задачам
              </Link>
            }
          />
        ) : (
          <ul aria-label="Фокус-сессии">
            {sessions.slice(0, 20).map((session) => (
              <li key={session.id}>
                <Link to={`/tasks/${session.taskId}`}>{session.taskTitle}</Link>
                <span>
                  {session.minutes} мин · {session.projectName || "Без проекта"} ·{" "}
                  {formatDateTime(session.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
