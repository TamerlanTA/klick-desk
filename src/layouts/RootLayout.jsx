import { Suspense } from "react";
import { Outlet } from "react-router-dom";
import PwaStatus from "../components/PwaStatus.jsx";
import NavBar from "../components/NavBar.jsx";
import { usePersonalSync } from "../hooks/usePersonalSync.js";

// Общая оболочка всех страниц: меню сверху, страница в Outlet, подвал снизу.
export default function RootLayout() {
  // Избранное и история сессий текущего владельца (гость или аккаунт).
  usePersonalSync();
  return (
    <>
      <NavBar />
      <main className="workspace">
        <PwaStatus />
        {/* Пока ленивая страница загружается, показываем fallback. */}
        <Suspense
          fallback={
            <p className="page-loading" role="status">
              Загружаем страницу…
            </p>
          }
        >
          <Outlet />
        </Suspense>
        <footer className="site-footer">
          <span>Klick Desk</span>
          <span>Задачи и проекты — демо-API в браузере · личные данные — в аккаунте</span>
        </footer>
      </main>
    </>
  );
}
