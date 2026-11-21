import { defineConfig } from "vite";

export default defineConfig({
  server: {
    port: 5173,
    host: true,
    proxy: { "/ws": { target: "ws://localhost:2567", ws: true }, "/api": "http://localhost:2567" },
  },
  define: { "process.env": {} },
  build: { target: "es2022", chunkSizeWarningLimit: 1500 },
});
