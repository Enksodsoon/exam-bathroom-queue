self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "ExamQ · Next Student",
    body: "A student is ready. Tap to open the queue.",
    tag: "examq-next",
    url: "/",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === "object") {
        if (typeof parsed.title === "string") payload.title = parsed.title;
        if (typeof parsed.body === "string") payload.body = parsed.body;
        if (typeof parsed.tag === "string") payload.tag = parsed.tag;
        if (typeof parsed.url === "string") payload.url = parsed.url;
      }
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      tag: payload.tag,
      renotify: true,
      silent: false,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      vibrate: [180, 80, 180],
      requireInteraction: false,
      data: { url: payload.url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data && event.notification.data.url) || "/";

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        let targetPath = targetUrl;
        try {
          targetPath = new URL(targetUrl, self.location.origin).pathname;
        } catch {
          // keep fallback string
        }
        for (const client of clientList) {
          if (!("focus" in client)) continue;
          try {
            const clientPath = new URL(client.url).pathname;
            if (clientPath === targetPath) {
              return client.focus();
            }
          } catch {
            if (client.url.includes(targetUrl)) {
              return client.focus();
            }
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      }),
  );
});
