// Notifications de l'équipe KALIMA. Ce fichier ne met rien en cache et ne touche pas aux pages du site.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data.json();
  } catch {
    // Contenu illisible : on prévient quand même.
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "KALIMA", {
      body: data.body || "Du nouveau dans l'administration.",
      icon: "/icons/icon-192.png",
      tag: data.tag || undefined,
      renotify: Boolean(data.tag),
      // Son demandé explicitement : sans cette ligne, le choix revient au téléphone.
      silent: false,
      data: { url: data.url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = String(event.notification.data?.url || "");
  // Seules les pages de l'administration peuvent s'ouvrir.
  const url = new URL(path.startsWith("/admin") ? path : "/admin", self.location.origin).href;
  event.waitUntil(self.clients.openWindow(url));
});
