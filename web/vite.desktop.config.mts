import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv, type Plugin } from "vite";

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, here("."), ""), ...process.env };
  const apiUrl = (env.HUGZ_URL || "http://localhost:3000").replace(/\/+$/, "");

  const injectApiUrl: Plugin = {
    name: "hugz-api-url",
    transformIndexHtml: (html) => html.replace("__HUGZ_API__", apiUrl),
  };

  return {
    root: here("desktop-ui"),
    plugins: [react(), tailwindcss(), injectApiUrl],
    resolve: {
      alias: {
        "@": here("src"),
        "next/link": here("desktop-ui/shims/next-link.tsx"),
        "next/navigation": here("desktop-ui/shims/next-navigation.ts"),
      },
    },
    define: {
      "process.env.NEXT_PUBLIC_SUPABASE_URL": JSON.stringify(env.NEXT_PUBLIC_SUPABASE_URL ?? ""),
      "process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ""),
      "process.env.NODE_ENV": JSON.stringify(mode === "production" ? "production" : "development"),
    },
    build: { outDir: here("../desktop/dist"), emptyOutDir: true, target: "safari16", chunkSizeWarningLimit: 1500 },
    server: { port: 5173, strictPort: true },
    clearScreen: false,
    logLevel: "info",
  };
});
