import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "/klick-desk/",
  // Самый крупный файл — SDK Firestore, он грузится лениво (только для личных данных).
  build: { chunkSizeWarningLimit: 650 },
});
