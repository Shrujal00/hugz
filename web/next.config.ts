import { existsSync, readdirSync } from "node:fs";
import type { NextConfig } from "next";

const landingLangs = existsSync("public/l") ? readdirSync("public/l").filter((f) => f.endsWith(".html")).map((f) => f.slice(0, -5)) : [];

const nextConfig: NextConfig = {
  cacheComponents: true,
  serverExternalPackages: ["pdfmake", "exceljs", "pptxgenjs", "mammoth", "docx", "pdf-lib", "jszip", "unpdf", "fast-formula-parser"],
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/landing.html" }, ...landingLangs.map((l) => ({ source: `/${l}`, destination: `/l/${l}.html` }))], afterFiles: [], fallback: [] };
  },
};

export default nextConfig;
