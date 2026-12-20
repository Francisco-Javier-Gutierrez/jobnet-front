/* JobNet PWA & Web Push Service Worker */
const STATIC_CACHE = "jobnet-pwa-static-v1";
const PRECACHE_URLS = [
  "/manifest.webmanifest",
  "/pwa-192x192.png",
  "/pwa-512x512.png",
  "/apple-touch-icon.png",
  "/logo.svg",
  "/logotipo.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS).catch(() => {}))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== STATIC_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  // Cache-first for immutable hashed Nuxt assets and static icons
  if (
    url.pathname.startsWith("/_nuxt/") ||
    PRECACHE_URLS.includes(url.pathname)
  ) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches
                .open(STATIC_CACHE)
                .then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
    return;
  }

  // Network-first for HTML navigations and dynamic routes (never serve stale SSR)
  event.respondWith(fetch(request).catch(() => caches.match(request)));
});

self.addEventListener("push", (event) => {
  let data = {
    title: "JobNet",
    body: "Tienes una nueva notificación en JobNet.",
    icon: "/pwa-192x192.png",
    badge: "/pwa-192x192.png",
    url: "/notifications",
    tag: "jobnet-notification",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      data = { ...data, ...parsed };
    } catch (e) {
      data.body = event.data.text() || data.body;
    }
  }

  const options = {
    body: data.body,
    icon: data.icon || "/pwa-192x192.png",
    badge: data.badge || "/pwa-192x192.png",
    image: data.image || undefined,
    tag: data.tag || "jobnet-notification",
    data: {
      url: data.url || "/notifications",
      ...data.data,
    },
    vibrate: [100, 50, 100],
    actions: [
      { action: "open", title: "Ver ahora" },
      { action: "close", title: "Cerrar" },
    ],
  };

  event.waitUntil(self.registration.showNotification(data.title, options));
});

const JOBNET_PRODUCTION_HOSTS = new Set(["dsty3j5u0b31g.cloudfront.net"]);

function resolvePwaNotificationUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") {
    return "/notifications";
  }

  try {
    const parsed = new URL(rawUrl, self.location.origin);
    if (
      parsed.origin === self.location.origin ||
      JOBNET_PRODUCTION_HOSTS.has(parsed.hostname)
    ) {
      return (
        `${parsed.pathname}${parsed.search}${parsed.hash}` || "/notifications"
      );
    }
    return parsed.href;
  } catch {
    return rawUrl.startsWith("/") ? rawUrl : "/notifications";
  }
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  if (event.action === "close") {
    return;
  }

  const targetUrl = resolvePwaNotificationUrl(
    event.notification.data?.url || "/notifications",
  );

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        const sameOriginClients = clientList.filter((client) => {
          try {
            return new URL(client.url).origin === self.location.origin;
          } catch {
            return false;
          }
        });

        const preferredClient =
          sameOriginClients.find(
            (c) => c.focused || c.visibilityState === "visible",
          ) || sameOriginClients[0];

        if (preferredClient) {
          if ("navigate" in preferredClient) {
            return preferredClient
              .navigate(targetUrl)
              .then((navigatedClient) => {
                const clientToFocus = navigatedClient || preferredClient;
                return "focus" in clientToFocus
                  ? clientToFocus.focus()
                  : clientToFocus;
              })
              .catch(() =>
                "focus" in preferredClient
                  ? preferredClient.focus()
                  : preferredClient,
              );
          }
          return "focus" in preferredClient
            ? preferredClient.focus()
            : preferredClient;
        }

        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      }),
  );
});
