import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  cacheDir: process.env.ARK_TEST ? "../../node_modules/.vite-test" : undefined,
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/three/build/three.core")) return "three-core";
          if (id.includes("/three/build/three.module")) return "three-renderer";
        },
      },
    },
  },
  plugins: [react(), tailwind()],
  server: {
    host: "127.0.0.1",
    fs: { allow: [process.cwd()] },
    proxy: {
      "/api": process.env.ARK_TEST
        ? "http://127.0.0.1:8029"
        : "http://127.0.0.1:8019",
    },
  },
});
