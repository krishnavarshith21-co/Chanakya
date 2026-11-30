import type { NextConfig } from "next";
import path from "node:path";

function normalizeOrigin(raw?: string): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

const nextConfig: NextConfig = {
  distDir: process.env.CHANAKYA_BUILD_DIR || ".next",
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    root: path.resolve(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    if (process.env.RENDER === "true") {
      return [];
    }
    const backendOrigin = normalizeOrigin(process.env.RENDER_BACKEND_URL);
    const selfRenderOrigin = normalizeOrigin(process.env.RENDER_EXTERNAL_URL);
    if (!backendOrigin || backendOrigin === selfRenderOrigin) {
      return [];
    }
    return {
      beforeFiles: [
        {
          source: "/api/:path*",
          destination: `${backendOrigin}/api/:path*`,
        },
      ],
    };
  },
};

export default nextConfig;
