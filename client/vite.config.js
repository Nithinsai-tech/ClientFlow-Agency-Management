import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const proxyTarget = env.VITE_DEV_PROXY_TARGET || "http://127.0.0.1:4000";

  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        "/api": { target: proxyTarget, changeOrigin: true },
        "/mcp": { target: proxyTarget, changeOrigin: true },
      },
    },
  };
});
