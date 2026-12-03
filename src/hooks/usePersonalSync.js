import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { useAuth } from "../auth/AuthContext.jsx";
import { loadPersonalData } from "../features/personal/personalSlice.js";

// Загружает личные данные владельца при входе, выходе и смене пользователя.
// Вызывается один раз в RootLayout.
export function usePersonalSync() {
  const dispatch = useDispatch();
  const { user, loading } = useAuth();
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (loading) return;
    dispatch(loadPersonalData(uid));
  }, [dispatch, uid, loading]);
}
