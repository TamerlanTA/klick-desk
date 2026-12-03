import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "./Icon.jsx";
import { elapsedMinutes } from "../utils/focus.js";

// task — задача, на которую идёт фокус (или null).
// onFinish(minutes) — записывает сессию и возвращает текст результата.
export default function FocusTimer({ onRunningChange, task = null, onFinish, onClearTask }) {
  const [minutes, setMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [endsAt, setEndsAt] = useState(null);
  const [isComplete, setIsComplete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState({ text: "", error: false });
  const isRunning = endsAt !== null;
  // Последние props для колбэка интервала, чтобы не перезапускать интервал.
  const finishRef = useRef(null);
  finishRef.current = { task, onFinish, total: minutes * 60 };

  async function finish(sessionMinutes) {
    const { task: current, onFinish: save } = finishRef.current;
    if (!current || !save || sessionMinutes < 1) return;
    setSaving(true);
    try {
      setResult({ text: await save(sessionMinutes), error: false });
    } catch (failure) {
      setResult({ text: failure.message, error: true });
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    if (endsAt === null) return;
    // Считаем от времени окончания: фоновая вкладка не замедлит отсчёт.
    const intervalId = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0) {
        setEndsAt(null);
        setIsComplete(true);
        onRunningChange?.(false);
        finish(Math.round(finishRef.current.total / 60));
      }
    }, 200);
    return () => clearInterval(intervalId);
  }, [endsAt, onRunningChange]);

  function chooseDuration(value) {
    setMinutes(value);
    setSecondsLeft(value * 60);
    setEndsAt(null);
    setIsComplete(false);
    onRunningChange?.(false);
  }

  function currentSecondsLeft() {
    return isRunning ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)) : secondsLeft;
  }

  function toggleTimer() {
    if (isRunning) {
      setSecondsLeft(currentSecondsLeft());
      setEndsAt(null);
      onRunningChange?.(false);
    } else {
      const remaining = secondsLeft || minutes * 60;
      setSecondsLeft(remaining);
      setEndsAt(Date.now() + remaining * 1000);
      setIsComplete(false);
      setResult({ text: "", error: false });
      onRunningChange?.(true);
    }
  }

  // Завершить досрочно: записываем фактически прошедшие минуты.
  function finishNow() {
    const spent = elapsedMinutes(minutes * 60, currentSecondsLeft());
    chooseDuration(minutes);
    finish(spent);
  }

  const time = `${String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:${String(secondsLeft % 60).padStart(2, "0")}`;
  const canFinishNow =
    Boolean(task && onFinish) && elapsedMinutes(minutes * 60, secondsLeft) > 0;
  const status = saving
    ? "Записываем сессию…"
    : result.text ||
      (isComplete ? "Сессия завершена. Время сделать перерыв." : "");

  return (
    <section className="panel focus-panel" aria-labelledby="focus-heading">
      <h2 id="focus-heading">Время для фокуса</h2>
      {onFinish && (
        <div className="focus-task">
          {task ? (
            <>
              <span>Фокус на задаче</span>
              <Link to={`/tasks/${task.id}`}>{task.title}</Link>
              <button
                type="button"
                className="text-button"
                disabled={isRunning || saving}
                onClick={onClearTask}
              >
                Убрать задачу
              </button>
            </>
          ) : (
            <span>
              Выбери задачу кнопкой «Фокус» — время сессии запишется в задачу и
              проект.
            </span>
          )}
        </div>
      )}
      <div
        className="duration-options"
        role="group"
        aria-label="Длительность сессии"
      >
        {[25, 15, 5].map((value) => (
          <button
            type="button"
            className="duration-button"
            key={value}
            aria-pressed={minutes === value}
            disabled={saving}
            onClick={() => chooseDuration(value)}
          >
            {value} мин
          </button>
        ))}
      </div>
      <output
        className={`timer-display${isRunning ? " is-running" : ""}`}
        role="timer"
        aria-live="off"
        aria-label="Осталось времени"
      >
        {time}
      </output>
      <div className="timer-controls">
        <button
          type="button"
          className="primary-button"
          disabled={saving}
          onClick={toggleTimer}
        >
          <Icon name={isRunning ? "pause" : "play"} />
          {isRunning ? "Пауза" : isComplete ? "Ещё раз" : "Начать"}
        </button>
        <button
          type="button"
          className="secondary-button timer-reset"
          aria-label="Сбросить таймер"
          title="Сбросить таймер"
          disabled={saving}
          onClick={() => chooseDuration(minutes)}
        >
          <Icon name="reset" />
        </button>
      </div>
      {canFinishNow && !isComplete && (
        <button
          type="button"
          className="secondary-button focus-finish"
          disabled={saving}
          onClick={finishNow}
        >
          Завершить и записать {elapsedMinutes(minutes * 60, secondsLeft)} мин
        </button>
      )}
      <p
        className={
          status ? (result.error ? "field-error" : "timer-message") : "sr-only"
        }
        role="status"
      >
        {status}
      </p>
    </section>
  );
}
