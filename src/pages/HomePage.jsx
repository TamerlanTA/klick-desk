import { Link } from "react-router-dom";
import Mascot from "../components/Mascot.jsx";
import FavoritesList from "../components/FavoritesList.jsx";
import { useAuth } from "../auth/AuthContext.jsx";

const SECTIONS = [
  { to: "/tasks", title: "Задачи", text: "100+ задач: поиск, 5 фильтров, сортировка, страницы и карточки." },
  { to: "/projects", title: "Проекты", text: "Клиенты, бюджеты времени и прогресс. Создание, правка, удаление." },
  { to: "/dashboard", title: "Дашборд", text: "Сколько сделано, что просрочено и куда уходит время." },
  { to: "/profile", title: "Профиль", text: "Избранное и история фокус-сессий в аккаунте Firebase." },
];

export default function HomePage() {
  const { user } = useAuth();
  return (
    <>
      <section className="intro">
        <div className="intro-copy">
          <h1>Klick Desk — время под контролем.</h1>
          <p>
            Рабочее место агентства: задачи привязаны к проектам, а фокус-сессии
            записывают реальное время в задачу и бюджет проекта.
          </p>
          <div className="hero-actions">
            <Link className="primary-button" to="/tasks">
              Открыть задачи
            </Link>
            <Link className="secondary-button" to="/dashboard">
              Посмотреть дашборд
            </Link>
          </div>
        </div>
        <Mascot isFocusing={false} allCompleted={false} />
      </section>
      <nav className="section-cards" aria-label="Разделы приложения">
        {SECTIONS.map((section) => (
          <Link key={section.to} className="section-card" to={section.to}>
            <strong>{section.title} →</strong>
            <span>{section.text}</span>
          </Link>
        ))}
      </nav>
      <section className="breakdown" aria-labelledby="home-favorites">
        <h2 id="home-favorites">Избранные задачи</h2>
        {!user && (
          <p className="muted-text">
            Ты гость: избранное хранится только в этом браузере. После входа оно
            перенесётся в аккаунт.
          </p>
        )}
        <FavoritesList limit={5} />
      </section>
    </>
  );
}
