import { initializeApp } from "firebase/app";
import { GoogleAuthProvider, getAuth } from "firebase/auth";

// Конфиг берётся только из переменных окружения (.env.local), не из кода.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Без ключей Firebase не запускаем: приложение работает, а страница входа объясняет, что делать.
export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.appId,
);

const app = isFirebaseConfigured ? initializeApp(firebaseConfig) : null;

export const auth = app ? getAuth(app) : null;
export const googleProvider = new GoogleAuthProvider();

// Firestore (личные данные: избранное и история фокус-сессий) подключается лениво:
// модуль SDK скачивается отдельным файлом при первом обращении, а не в основной сборке.
// persistentLocalCache хранит копию документов в IndexedDB: профиль открывается офлайн,
// а изменения без сети ставятся в очередь и уходят при подключении.
let dbPromise = null;
export function getDb() {
  if (!app) return Promise.resolve(null);
  dbPromise ??= import("firebase/firestore").then((firestore) => {
    let db;
    try {
      db = firestore.initializeFirestore(app, {
        localCache: firestore.persistentLocalCache({
          tabManager: firestore.persistentMultipleTabManager(),
        }),
      });
    } catch {
      // Например, IndexedDB недоступна (приватный режим): работаем без офлайн-кэша.
      db = firestore.getFirestore(app);
    }
    return { db, firestore };
  });
  return dbPromise;
}
