import { useCallback, useState } from "react";
import { Outlet } from "react-router-dom";
import Mascot from "../components/Mascot.jsx";
import FocusTimer from "../components/FocusTimer.jsx";
import WeatherWidget from "../components/WeatherWidget.jsx";
import { useFocusSessions } from "../hooks/useFocusSessions.js";
import { formatMinutes } from "../utils/tasks.js";

// Общая часть /tasks и /tasks/:id. Таймер живёт здесь, поэтому
// переход «список → карточка → список» не сбрасывает сессию фокуса.
export default function TasksLayout() {
  const [isFocusing, setIsFocusing] = useState(false);
  const [summary, setSummary] = useState({ total: 0, completed: 0 });
  // Задача, на которую идёт фокус. Выбирается кнопкой «Фокус» в списке или карточке.
  const [focusTask, setFocusTask] = useState(null);
  const { logSession } = useFocusSessions();

  // Бизнес-операция: время сессии → задаче и проекту, сессия → в историю.
  const finishSession = useCallback(
    async (minutes) => {
      const { task, project, historyError } = await logSession(focusTask, minutes);
      setFocusTask(task);
      const parts = [
        `Записано ${minutes} мин в «${task.title}».`,
        `Всего по задаче: ${formatMinutes(task.spentMinutes)} из ${formatMinutes(task.estimateMinutes)}.`,
      ];
      if (task.spentMinutes > task.estimateMinutes) parts.push("Оценка превышена.");
      if (project) parts.push(`Проект «${project.name}» обновлён.`);
      if (historyError) parts.push(`История не сохранена: ${historyError}`);
      return parts.join(" ");
    },
    [focusTask, logSession],
  );

  return (
    <>
      <section className="intro">
        <div className="intro-copy">
          <h1>Дела на сегодня.</h1>
          <p>Задачи, фокус и погода в Алматы.</p>
          <time className="today">
            {new Intl.DateTimeFormat("ru-RU", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
              timeZone: "Asia/Almaty",
            }).format(new Date())}
          </time>
        </div>
        <Mascot
          isFocusing={isFocusing}
          allCompleted={summary.total > 0 && summary.completed === summary.total}
        />
      </section>
      <div className="dashboard-grid">
        <section className="panel tasks-panel" aria-labelledby="tasks-heading">
          {/* Дочерняя страница сообщает итоги через context, маскот их показывает. */}
          <Outlet context={{ setSummary, focusTask, setFocusTask }} />
        </section>
        <aside className="utility-rail" aria-label="Фокус и погода">
          <FocusTimer
            onRunningChange={setIsFocusing}
            task={focusTask}
            onFinish={finishSession}
            onClearTask={() => setFocusTask(null)}
          />
          <WeatherWidget />
        </aside>
      </div>
    </>
  );
}
