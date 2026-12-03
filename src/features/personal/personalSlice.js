import {
  createAsyncThunk,
  createSlice,
  isFulfilled,
  isPending,
  isRejected,
} from "@reduxjs/toolkit";
import { personalService } from "../../services/personalService.js";
import { taskService } from "../../services/taskService.js";
import { getAlmatyDate } from "../../utils/tasks.js";

// Личные данные текущего владельца: uid вошедшего пользователя или гость (null).
// Глобальное состояние: избранное нужно в списке, карточке, на главной и в профиле.

export const loadPersonalData = createAsyncThunk("personal/load", (uid) =>
  personalService.load(uid),
);

export const saveFavorite = createAsyncThunk(
  "personal/saveFavorite",
  async ({ task, note = "" }, { getState }) => {
    const { uid, favorites } = getState().personal;
    const previous = favorites.find((item) => item.taskId === task.id);
    const favorite = {
      taskId: task.id,
      title: task.title,
      note: note.trim().slice(0, 200),
      addedAt: previous?.addedAt ?? new Date().toISOString(),
    };
    const result = await personalService.saveFavorite(uid, favorite);
    return { favorite, queued: Boolean(result?.queued) };
  },
);

export const removeFavorite = createAsyncThunk(
  "personal/removeFavorite",
  async (taskId, { getState }) => {
    const result = await personalService.removeFavorite(
      getState().personal.uid,
      taskId,
    );
    return { taskId, queued: Boolean(result?.queued) };
  },
);

// Бизнес-операция: фокус-сессия на задаче.
// 1) API добавляет время задаче (и тем самым расход бюджета проекта);
// 2) сессия записывается в личную историю владельца.
export const logFocusSession = createAsyncThunk(
  "personal/logFocusSession",
  async ({ task, minutes }, { getState }) => {
    const { task: updated, project } = await taskService.logTime(task.id, minutes);
    const session = {
      id: crypto.randomUUID(),
      taskId: updated.id,
      taskTitle: updated.title,
      projectId: project?.id ?? null,
      projectName: project?.name ?? "",
      minutes,
      day: getAlmatyDate(),
      createdAt: new Date().toISOString(),
    };
    let historyError = "";
    try {
      await personalService.addSession(getState().personal.uid, session);
    } catch (failure) {
      // Время задаче уже записано — сообщаем только о сбое истории.
      historyError = failure.message;
    }
    return { task: updated, project, session, historyError };
  },
);

const personalSlice = createSlice({
  name: "personal",
  initialState: {
    uid: null,
    status: "idle",
    error: "",
    requestId: null,
    merged: 0,
    favorites: [],
    sessions: [],
    mutation: { status: "idle", error: "" },
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadPersonalData.pending, (state, action) => {
        // Смена владельца: чужие данные сразу убираем с экрана.
        if (state.uid !== action.meta.arg) {
          state.favorites = [];
          state.sessions = [];
        }
        state.uid = action.meta.arg;
        state.status = "loading";
        state.error = "";
        state.requestId = action.meta.requestId;
      })
      .addCase(loadPersonalData.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.status = "success";
        state.favorites = action.payload.favorites;
        state.sessions = action.payload.sessions;
        state.merged = action.payload.merged;
      })
      .addCase(loadPersonalData.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return;
        state.status = "error";
        state.error = action.error.message;
      })
      .addCase(saveFavorite.fulfilled, (state, { payload }) => {
        state.favorites = [
          payload.favorite,
          ...state.favorites.filter((item) => item.taskId !== payload.favorite.taskId),
        ].sort((a, b) => b.addedAt.localeCompare(a.addedAt));
      })
      .addCase(removeFavorite.fulfilled, (state, { payload }) => {
        state.favorites = state.favorites.filter(
          (item) => item.taskId !== payload.taskId,
        );
      })
      .addCase(logFocusSession.fulfilled, (state, { payload }) => {
        if (!payload.historyError) state.sessions.unshift(payload.session);
      });
    // Общее состояние записи для всех изменений личных данных.
    const writes = [saveFavorite, removeFavorite, logFocusSession];
    builder
      .addMatcher(isPending(...writes), (state) => {
        state.mutation = { status: "loading", error: "" };
      })
      .addMatcher(isFulfilled(...writes), (state) => {
        state.mutation = { status: "success", error: "" };
      })
      .addMatcher(isRejected(...writes), (state, action) => {
        state.mutation = { status: "error", error: action.error.message };
      });
  },
});

export default personalSlice.reducer;
export const selectPersonal = (state) => state.personal;
export const selectFavorites = (state) => state.personal.favorites;
export const selectSessions = (state) => state.personal.sessions;
