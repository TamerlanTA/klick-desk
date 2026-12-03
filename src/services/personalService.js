// Ресурс 3 — личные данные пользователя: избранные задачи и история фокус-сессий.
// Вошедший пользователь → Firestore users/{uid}/favorites и users/{uid}/sessions
// (правила firestore.rules пускают только владельца). Гость → localStorage этого
// браузера. После входа гостевые записи переносятся в аккаунт.
import { getDb } from "../auth/firebase.js";

const GUEST = "guest";
const localKey = (owner) => `klick-desk.personal.${owner}.v1`;
const MAX_SESSIONS = 100;

function emptyData() {
  return { favorites: [], sessions: [] };
}

const sortFavorites = (items) =>
  [...items].sort((a, b) => b.addedAt.localeCompare(a.addedAt));
const sortSessions = (items) =>
  [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, MAX_SESSIONS);

// --- Хранилище в браузере (гость или Firebase не настроен) ---
const localRepo = (owner) => ({
  read() {
    try {
      const saved = JSON.parse(localStorage.getItem(localKey(owner)));
      return {
        favorites: Array.isArray(saved?.favorites) ? saved.favorites : [],
        sessions: Array.isArray(saved?.sessions) ? saved.sessions : [],
      };
    } catch {
      return emptyData();
    }
  },
  write(data) {
    try {
      localStorage.setItem(localKey(owner), JSON.stringify(data));
    } catch {
      throw new Error("Не удалось сохранить личные данные в этом браузере.");
    }
  },
  async load() {
    return this.read();
  },
  async saveFavorite(favorite) {
    const data = this.read();
    this.write({
      ...data,
      favorites: [
        favorite,
        ...data.favorites.filter((item) => item.taskId !== favorite.taskId),
      ],
    });
  },
  async removeFavorite(taskId) {
    const data = this.read();
    this.write({
      ...data,
      favorites: data.favorites.filter((item) => item.taskId !== taskId),
    });
  },
  async addSession(session) {
    const data = this.read();
    this.write({ ...data, sessions: sortSessions([session, ...data.sessions]) });
  },
  clear() {
    try {
      localStorage.removeItem(localKey(owner));
    } catch {
      // Гостевые данные уже скопированы; не удалось только убрать копию.
    }
  },
});

// Без сети Firestore сразу применяет запись к локальному кэшу, но промис
// ждёт сервер. Не держим интерфейс: запись считается поставленной в очередь.
async function commit(write) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    write.catch(() => {});
    return { queued: true };
  }
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve({ queued: true }), 8000);
  });
  try {
    return await Promise.race([write.then(() => ({ queued: false })), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

function firestoreError(failure) {
  if (failure?.code === "permission-denied")
    return new Error("Нет доступа к личным данным. Войди в аккаунт ещё раз.");
  if (failure?.code === "unavailable")
    return new Error("Firestore недоступен. Данные из кэша показаны без синхронизации.");
  return new Error(failure?.message || "Ошибка Firestore.");
}

// --- Firestore: каждый пользователь видит только свою ветку users/{uid} ---
const firestoreRepo = ({ db, firestore }, uid) => {
  const {
    collection,
    deleteDoc,
    doc,
    getDocs,
    limit,
    orderBy,
    query,
    setDoc,
  } = firestore;
  const favorites = collection(db, "users", uid, "favorites");
  const sessions = collection(db, "users", uid, "sessions");
  return {
    async load() {
      try {
        const [favoriteDocs, sessionDocs] = await Promise.all([
          getDocs(favorites),
          getDocs(query(sessions, orderBy("createdAt", "desc"), limit(MAX_SESSIONS))),
        ]);
        return {
          favorites: favoriteDocs.docs.map((item) => item.data()),
          sessions: sessionDocs.docs.map((item) => item.data()),
        };
      } catch (failure) {
        throw firestoreError(failure);
      }
    },
    saveFavorite(favorite) {
      return commit(setDoc(doc(favorites, favorite.taskId), favorite)).catch((failure) => {
        throw firestoreError(failure);
      });
    },
    removeFavorite(taskId) {
      return commit(deleteDoc(doc(favorites, taskId))).catch((failure) => {
        throw firestoreError(failure);
      });
    },
    addSession(session) {
      return commit(setDoc(doc(sessions, session.id), session)).catch((failure) => {
        throw firestoreError(failure);
      });
    },
  };
};

async function repoFor(owner) {
  if (owner === GUEST) return localRepo(GUEST);
  const connection = await getDb();
  // Firebase не настроен (например, в тестах) — данные аккаунта хранятся по uid локально.
  return connection ? firestoreRepo(connection, owner) : localRepo(owner);
}

export const personalService = {
  // owner — uid вошедшего пользователя или null для гостя.
  async load(uid) {
    const owner = uid ?? GUEST;
    const repo = await repoFor(owner);
    let merged = 0;
    if (owner !== GUEST) {
      const guestRepo = localRepo(GUEST);
      const guest = guestRepo.read();
      for (const favorite of guest.favorites) await repo.saveFavorite(favorite);
      for (const session of guest.sessions) await repo.addSession(session);
      merged = guest.favorites.length + guest.sessions.length;
      if (merged) guestRepo.clear();
    }
    const data = await repo.load();
    return {
      favorites: sortFavorites(data.favorites),
      sessions: sortSessions(data.sessions),
      merged,
    };
  },
  async saveFavorite(uid, favorite) {
    return (await repoFor(uid ?? GUEST)).saveFavorite(favorite);
  },
  async removeFavorite(uid, taskId) {
    return (await repoFor(uid ?? GUEST)).removeFavorite(taskId);
  },
  async addSession(uid, session) {
    return (await repoFor(uid ?? GUEST)).addSession(session);
  },
};
