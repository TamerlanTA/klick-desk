import { getAlmatyDate } from "./tasks.js";

export const MAX_SESSION_MINUTES = 240;

// Сколько полных минут прошло в сессии (минимум 1, если сессия вообще шла).
export function elapsedMinutes(totalSeconds, secondsLeft) {
  const seconds = Math.max(0, totalSeconds - secondsLeft);
  return seconds < 30 ? 0 : Math.max(1, Math.round(seconds / 60));
}

// Итоги истории сессий для профиля: всего, сегодня, по проектам.
export function getSessionStats(sessions) {
  const today = getAlmatyDate();
  const byProject = new Map();
  let total = 0;
  let todayMinutes = 0;
  for (const session of sessions) {
    total += session.minutes;
    if (session.day === today) todayMinutes += session.minutes;
    const key = session.projectName || "Без проекта";
    byProject.set(key, (byProject.get(key) ?? 0) + session.minutes);
  }
  return {
    count: sessions.length,
    totalMinutes: total,
    todayMinutes,
    byProject: [...byProject]
      .map(([name, minutes]) => ({ name, minutes }))
      .sort((a, b) => b.minutes - a.minutes),
  };
}
