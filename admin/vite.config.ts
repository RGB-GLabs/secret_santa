import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

function resolveProxyTarget(env: Record<string, string>): string | undefined {
  const explicit = (env.VITE_API_PROXY_TARGET ?? "").trim();
  if (explicit) return explicit.replace(/\/+$/, "");

  const apiBase = (env.VITE_API_BASE_URL ?? "").trim();
  if (/^https?:\/\//i.test(apiBase)) {
    try {
      return new URL(apiBase).origin;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const proxyTarget = resolveProxyTarget(env);

  if (process.env.VERCEL) {
    const apiBase = (env.VITE_API_BASE_URL ?? "").trim();
    if (!/^https?:\/\//i.test(apiBase)) {
      throw new Error(
        "Vercel build requires VITE_API_BASE_URL to be the absolute backend URL, " +
          "for example https://your-backend.example.com/api/v1. " +
          "Set it in Vercel Project Settings -> Environment Variables and redeploy.",
      );
    }
  }

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    server: {
      port: 5174,
      strictPort: true,
      proxy: proxyTarget
        ? {
            "/api": {
              target: proxyTarget,
              changeOrigin: true,
              secure: true,
              configure(proxy) {
                proxy.on("proxyRes", (proxyRes) => {
                  const raw = proxyRes.headers["set-cookie"];
                  if (!raw) return;
                  const cookies = Array.isArray(raw) ? raw : [raw];
                  proxyRes.headers["set-cookie"] = cookies.map((cookie) =>
                    cookie
                      .replace(/;\s*Secure/gi, "")
                      .replace(/;\s*SameSite=None/gi, "; SameSite=Lax")
                  );
                });
              },
            },
          }
        : undefined,
    },
  };
});
