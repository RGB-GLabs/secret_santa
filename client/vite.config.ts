import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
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

  if (process.env.VERCEL && env.VITE_USE_MOCK_SERVICES !== "true") {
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
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: "autoUpdate",
        devOptions: {
          enabled: true,
          suppressWarnings: true,
        },
        includeAssets: [
          "favicon.svg",
          "logo.svg",
          "offline.html",
          "icons/apple-touch-icon.png",
          "icons/icon-96.png",
          "icons/icon-192.png",
          "icons/icon-512.png",
          "icons/icon-maskable-192.png",
          "icons/icon-maskable-512.png",
        ],
        manifest: {
          id: "/",
          name: "Secret Santa",
          short_name: "Secret Santa",
          description:
            "Bring your favorite people together, draw names secretly, and exchange gifts effortlessly.",
          lang: "en",
          dir: "ltr",
          theme_color: "#922F3E",
          background_color: "#F6F2EA",
          display: "standalone",
          display_override: ["standalone", "minimal-ui"],
          orientation: "any",
          start_url: "/dashboard",
          scope: "/",
          categories: ["social", "lifestyle"],
          prefer_related_applications: false,
          icons: [
            {
              src: "/icons/icon-192.png",
              sizes: "192x192",
              type: "image/png",
              purpose: "any",
            },
            {
              src: "/icons/icon-512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "any",
            },
            {
              src: "/icons/icon-maskable-192.png",
              sizes: "192x192",
              type: "image/png",
              purpose: "maskable",
            },
            {
              src: "/icons/icon-maskable-512.png",
              sizes: "512x512",
              type: "image/png",
              purpose: "maskable",
            },
          ],
          shortcuts: [
            {
              name: "Dashboard",
              short_name: "Dashboard",
              description: "Open your Secret Santa dashboard",
              url: "/dashboard",
              icons: [{ src: "/icons/icon-96.png", sizes: "96x96", type: "image/png" }],
            },
            {
              name: "My Groups",
              short_name: "Groups",
              description: "View and manage your Secret Santa groups",
              url: "/groups",
              icons: [{ src: "/icons/icon-96.png", sizes: "96x96", type: "image/png" }],
            },
            {
              name: "Anonymous Chat",
              short_name: "Chat",
              description: "Open your anonymous Secret Santa chats",
              url: "/chat",
              icons: [{ src: "/icons/icon-96.png", sizes: "96x96", type: "image/png" }],
            },
          ],
        },
        workbox: {
          globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
          navigateFallback: "/index.html",
          navigateFallbackDenylist: [/^\/api\//, /^\/socket\.io\//],
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
              handler: "CacheFirst",
              options: {
                cacheName: "google-fonts-cache",
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/res\.cloudinary\.com\/.*/i,
              handler: "CacheFirst",
              options: {
                cacheName: "cloudinary-images-cache",
                expiration: {
                  maxEntries: 100,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
      }),
    ],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "src"),
      },
    },
    server: proxyTarget
      ? {
          proxy: {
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
            "/socket.io": {
              target: proxyTarget,
              ws: true,
              changeOrigin: true,
              secure: true,
            },
          },
        }
      : undefined,
  };
});
