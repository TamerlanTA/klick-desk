import { configureStore } from "@reduxjs/toolkit";
import tasks from "../features/tasks/tasksSlice.js";
import movies from "../features/movies/moviesSlice.js";
import pwa from "../features/pwa/pwaSlice.js";
import personal from "../features/personal/personalSlice.js";
export const createAppStore = () =>
  configureStore({ reducer: { tasks, movies, pwa, personal } });
export const store = createAppStore();
