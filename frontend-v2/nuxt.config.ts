import { defineNuxtConfig } from "nuxt/config";

export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: true },
  modules: ["@pinia/nuxt"],
  css: ["~/assets/css/main.css"],
  runtimeConfig: {
    public: { apiBase: process.env.NUXT_PUBLIC_API_BASE || "/api" },
  },
  vite: {
    server: {
      proxy: {
        "/api": { target: "http://localhost:3000", changeOrigin: true },
      },
    },
  },
  app: {
    head: {
      title: "AirLink | Fly closer to what matters",
      meta: [
        {
          name: "description",
          content:
            "Search domestic Philippine flights, compare cabin fares, and book your seats.",
        },
      ],
      link: [
        { rel: "icon", type: "image/png", href: "/images/airlink-logo.png" },
        { rel: "preconnect", href: "https://fonts.googleapis.com" },
        {
          rel: "preconnect",
          href: "https://fonts.gstatic.com",
          crossorigin: "",
        },
        {
          rel: "stylesheet",
          href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Poppins:wght@500;600;700;800&display=swap",
        },
      ],
    },
  },
});
