import process from "node:process";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const { VITE_SOCKET_URL } = loadEnv(mode, process.cwd(), "VITE_SOCKET_URL");
  const backend = process.env.DEV_API_ORIGIN || "http://localhost:3000";

  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        "/uploads/": backend,
        "/socket.io/": {
          target: VITE_SOCKET_URL || backend,
          changeOrigin: true,
          ws: true,
        },
        "/api": {
          target: backend,
          changeOrigin: true,
        },
      },
    },
  };
});
