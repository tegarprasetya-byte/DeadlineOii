const CACHE_NAME = 'deadlineoii-static-v1';
const APP_SHELL = [
  '/',
  '/index.html',
  '/css/style.css',
  '/manifest.webmanifest',
  '/icons/icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.location.origin)) return;
  event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
});

self.addEventListener('push', (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch (_) {}
  event.waitUntil(self.registration.showNotification(payload.title || 'DeadlineOii', {
    body: payload.body || 'Ada pengingat tugas baru.',
    icon: '/icons/icon.svg',
    badge: '/icons/icon.svg',
    tag: payload.tag || 'deadlineoii-reminder',
    data: { url: payload.url || '/kalender.html' },
    vibrate: [200, 100, 200],
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || '/kalender.html', self.location.origin).href;
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const current = list.find((client) => client.url.startsWith(self.location.origin));
    return current ? current.focus().then(() => current.navigate(target)) : clients.openWindow(target);
  }));
});
