import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 3000,
    host: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (id.includes("@refinedev")) {
              return "refine-vendor";
            }
            if (id.includes("@supabase")) {
              return "supabase-vendor";
            }
            if (id.includes("@tanstack")) {
              return "query-vendor";
            }
            if (id.includes("lucide-react")) {
              return "icons-vendor";
            }
            if (
              id.includes("/framer-motion/") ||
              id.includes("/motion-dom/") ||
              id.includes("/motion-utils/")
            ) {
              return "motion-vendor";
            }
            if (id.includes("/tailwind-merge/") || id.includes("/canvas-confetti/")) {
              return "ui-vendor";
            }
            if (id.includes("/zod/")) {
              return "zod-vendor";
            }
            if (id.includes("pdf-lib")) {
              return "pdf-vendor";
            }
            if (
              id.includes("papaparse") ||
              id.includes("read-excel-file") ||
              id.includes("write-excel-file")
            ) {
              return "excel-vendor";
            }
            if (id.includes("dexie")) {
              return "offline-db-vendor";
            }
            if (id.includes("sonner")) {
              return "feedback-vendor";
            }
            if (id.includes("@tiptap")) {
              return "editor-vendor";
            }
            if (
              id.includes("html5-qrcode") ||
              id.includes("qrcode.react") ||
              id.includes("jsbarcode")
            ) {
              return "barcode-vendor";
            }
            if (id.includes("/xlsx/")) {
              return "xlsx-vendor";
            }
            if (id.includes("recharts")) {
              return "recharts-vendor";
            }
            if (
              id.includes("react/") ||
              id.includes("react-dom/") ||
              id.includes("react-router/") ||
              id.includes("react-router-dom/")
            ) {
              return "react-vendor";
            }
          }
          if (id.includes("/src/app/presets/")) {
            return "presets-data";
          }
        },
      },
    },
    chunkSizeWarningLimit: 600,
  },
  esbuild: {
    drop: process.env.NODE_ENV === "production" ? ["console", "debugger"] : [],
  },
});
