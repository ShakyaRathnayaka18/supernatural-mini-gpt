import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "https://officials-shakya--supernatural-mini-gpt-web-app.us-east.modal.run",
        changeOrigin: true,
        secure: true,
      },
    },
  },
  build: {
    outDir: "../hf_space/dist",
    emptyOutDir: true,
  },
});
