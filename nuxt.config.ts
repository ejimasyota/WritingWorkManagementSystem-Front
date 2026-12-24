export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: true },
  css: ["~/assets/css/main.css"],
  nitro: {
    prerender: {
      routes: ["/", "/login", "/regist", "/portal", "/main", "/work"],
    },
  },
  runtimeConfig: {
    public: {
      apiBase: "/Back/Api",
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: "ja" },
      link: [
        {
          rel: "stylesheet",
          href: "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css",
        },
        {
          rel: "icon",
          type: "image/svg+xml",
          href: "/images/portal/desk.svg",
        },
      ],
    },
  },
});
