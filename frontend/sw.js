const CACHE_NAME = 'deadlineoii-static-v4';
const APP_SHELL = [
  '/',
  '/',
  '/css/style.css',
  '/manifest.webmanifest',
  '/icons/icon.svg',
  '/icons/deadlineoii-icon.webp',
  '/assets/deadlineoii-logo.webp',
  '/assets/deadlineoii-wordmark.webp',
  '/tugas',
  '/kalender',
  '/mata-kuliah',
  '/proyek',
  '/catatan',
  '/nilai',
  '/pengaturan',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('deadlineoii-static-') && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.location.origin)) return;
  const url = new URL(event.request.url);
  if (!/\.(html?|js|css|svg|webmanifest)$/.test(url.pathname)) return;
  event.respondWith((async () => {
    const cached = await caches.match(event.request);
    const network = fetch(event.request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
      }
      return response;
    }).catch(() => cached);
    return cached || network;
  })());
});

self.addEventListener('push', (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch (_) {}
  event.waitUntil(self.registration.showNotification(payload.title || 'DeadlineOii', {
    body: payload.body || 'Ada pengingat tugas baru.',
    icon: '/icons/deadlineoii-icon.webp',
    badge: '/icons/deadlineoii-icon.webp',
    tag: payload.tag || 'deadlineoii-reminder',
    data: { url: payload.url || '/kalender' },
    vibrate: [200, 100, 200],
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/kalender', self.location.origin).href;
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const current = list.find((client) => client.url.startsWith(self.location.origin));
    return current ? current.focus().then(() => current.navigate(target)) : clients.openWindow(target);
  }));
});
