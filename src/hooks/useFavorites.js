import { useCallback, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  removeFavorite,
  saveFavorite,
  selectPersonal,
} from "../features/personal/personalSlice.js";

// Бизнес-логика избранного: проверка, добавление, заметка, удаление.
// Компоненты не знают, где лежат данные (Firestore аккаунта или браузер гостя).
export function useFavorites() {
  const dispatch = useDispatch();
  const { favorites, uid, status, error, mutation, merged } =
    useSelector(selectPersonal);

  // Set строится только при изменении списка, а не при каждом рендере строки.
  const favoriteIds = useMemo(
    () => new Set(favorites.map((item) => item.taskId)),
    [favorites],
  );
  const isFavorite = useCallback((taskId) => favoriteIds.has(taskId), [favoriteIds]);

  const toggleFavorite = useCallback(
    (task) =>
      dispatch(
        favoriteIds.has(task.id) ? removeFavorite(task.id) : saveFavorite({ task }),
      ).unwrap(),
    [dispatch, favoriteIds],
  );

  const updateNote = useCallback(
    (favorite, note) =>
      dispatch(
        saveFavorite({ task: { id: favorite.taskId, title: favorite.title }, note }),
      ).unwrap(),
    [dispatch],
  );

  const remove = useCallback(
    (taskId) => dispatch(removeFavorite(taskId)).unwrap(),
    [dispatch],
  );

  return {
    favorites,
    isGuest: uid === null,
    status: status === "idle" ? "loading" : status,
    error,
    saving: mutation.status === "loading",
    merged,
    isFavorite,
    toggleFavorite,
    updateNote,
    remove,
  };
}
