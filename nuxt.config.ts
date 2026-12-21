import path from "node:path";
import { fileURLToPath } from "node:url";

// next-auth 4.24.15 still ships core/index.js but removed the "./core" entry
// from its package exports map, which @sidebase/nuxt-auth imports. Point the
// subpath to the real file so Nitro bundles it instead of externalizing it.
const nextAuthCorePath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "node_modules/next-auth/core/index.js",
);

export default defineNuxtConfig({
  components: [
    {
      path: "~/components",
      pathPrefix: false,
    },
  ],
  compatibilityDate: "2025-07-15",
  experimental: {
    appManifest: false,
  },
  // Inlinea el CSS crítico (fuentes + tema + Tailwind) en el HTML del primer render
  // para que los estilos lleguen antes que cualquier otro recurso.
  features: {
    inlineStyles: true,
  },
  devtools: { enabled: false },
  css: [
    "~/assets/css/fonts.css",
    "material-symbols/outlined.css",
    "~/assets/css/main.css",
  ],
  alias: {
    "vue-demi": "vue",
    "next-auth/core": nextAuthCorePath,
    "@panva/hkdf": path.resolve("./server/shims/hkdf.cjs"),
    "@babel/runtime/helpers/interopRequireDefault": path.resolve(
      "./server/shims/interopRequireDefault.cjs",
    ),
  },
  build: {
    transpile: [
      "next-auth",
      "@sidebase/nuxt-auth",
      "@babel/runtime",
      "@panva/hkdf",
      "jose",
    ],
  },
  vite: {
    optimizeDeps: {
      include: ["leaflet"],
    },
  },
  postcss: {
    plugins: {
      tailwindcss: {},
      autoprefixer: {},
    },
  },
  modules: ["@pinia/nuxt", "@sidebase/nuxt-auth"],
  runtimeConfig: {
    public: {
      apiUrl:
        process.env.NUXT_PUBLIC_API_URL ||
        "https://z79mmps5xk.execute-api.us-east-1.amazonaws.com",
      wsUrl:
        process.env.NUXT_PUBLIC_WS_URL ||
        "wss://v9b53l2zr2.execute-api.us-east-1.amazonaws.com/prod",
      vapidPublicKey: process.env.NUXT_PUBLIC_VAPID_KEY || "",
      cognitoClientId:
        process.env.COGNITO_CLIENT_ID || "4ef8k4tofjj4ounvo8nf7d9pep",
      cognitoDomain:
        process.env.COGNITO_DOMAIN ||
        "jobnet-auth-prod.auth.us-east-1.amazoncognito.com",
    },
  },
  app: {
    head: {
      meta: [
        { name: "theme-color", content: "#2450E6" },
        { name: "mobile-web-app-capable", content: "yes" },
        { name: "apple-mobile-web-app-capable", content: "yes" },
        { name: "apple-mobile-web-app-status-bar-style", content: "default" },
        { name: "apple-mobile-web-app-title", content: "JobNet" },
      ],
      script: [
        {
          children: `(function(){try{var t=localStorage.getItem('jobnet-theme');var d=t==='dark'||((!t||t==='system')&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d){document.documentElement.classList.add('dark');document.documentElement.setAttribute('data-theme','dark');}else{document.documentElement.classList.remove('dark');document.documentElement.setAttribute('data-theme','light');}}catch(e){}})()`,
        },
      ],
      link: [
        { rel: "icon", type: "image/svg+xml", href: "/logotipo.svg" },
        { rel: "manifest", href: "/manifest.webmanifest" },
        {
          rel: "apple-touch-icon",
          sizes: "180x180",
          href: "/apple-touch-icon.png",
        },
        // Fuentes Meridian auto-hospedadas en /fonts: se precargan antes que
        // cualquier otro recurso (sin peticiones a fonts.googleapis.com).
        {
          rel: "preload",
          as: "font",
          type: "font/woff2",
          href: "/fonts/inter-400-latin.woff2",
          crossorigin: "anonymous",
        },
        {
          rel: "preload",
          as: "font",
          type: "font/woff2",
          href: "/fonts/sora-600-latin.woff2",
          crossorigin: "anonymous",
        },
        {
          rel: "preload",
          as: "font",
          type: "font/woff2",
          href: "/fonts/jetbrains-mono-400-latin.woff2",
          crossorigin: "anonymous",
        },
      ],
    },
  },
  auth: {
    globalAppMiddleware: false,
    origin:
      process.env.NUXT_AUTH_ORIGIN ||
      (process.env.NODE_ENV === "production"
        ? "https://dsty3j5u0b31g.cloudfront.net"
        : "http://localhost:3000"),
    secret: process.env.NUXT_AUTH_SECRET || process.env.NEXTAUTH_SECRET,
    provider: {
      type: "authjs",
      pages: {
        signIn: "/login",
      },
    },
  },
  nitro: {
    preset: "aws-lambda",
    alias: {
      "next-auth/core": nextAuthCorePath,
      "@panva/hkdf": path.resolve("./server/shims/hkdf.cjs"),
      "@babel/runtime/helpers/interopRequireDefault": path.resolve(
        "./server/shims/interopRequireDefault.cjs",
      ),
    },
    externals: {
      inline: [
        "@babel/runtime",
        "@panva/hkdf",
        "jose",
        "@sidebase/nuxt-auth",
        "next-auth",
      ],
    },
  },
});
