self.addEventListener("push", (event) => {
  if (!event.data) return;

  try {
    const payload = event.data.json();
    const { title, body, url, image } = payload;

    const options = {
      body: body || "",
      icon: "/images/logo-icon-jahat.png",
      badge: "/favicon.ico",
      image: image || undefined,
      dir: "rtl",
      data: {
        url: url || "/dashboard",
      },
    };

    event.waitUntil(
      self.registration.showNotification(title || "پیام جدید", options)
    );
  } catch (err) {
    console.error("Failed to parse push event:", err);
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const urlToOpen = event.notification.data?.url || "/dashboard";

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (let i = 0; i < windowClients.length; i++) {
        const client = windowClients[i];
        if (client.url === urlToOpen && "focus" in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});
