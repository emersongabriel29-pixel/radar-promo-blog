// Service Worker para Web Push e notificações nativas no Google Chrome — Radar Promo Brasil

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'Radar Promo Brasil',
    body: 'Nova oferta compatível com seu alerta de preço.',
    url: '/',
    tag: `radar-push-${Date.now()}`,
    icon: '/pwa-192x192.png',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        payload = {
          title: typeof parsed.title === 'string' && parsed.title ? parsed.title : payload.title,
          body: typeof parsed.body === 'string' && parsed.body ? parsed.body : payload.body,
          url: typeof parsed.url === 'string' && parsed.url ? parsed.url : payload.url,
          tag: typeof parsed.tag === 'string' && parsed.tag ? parsed.tag : payload.tag,
          icon: typeof parsed.icon === 'string' && parsed.icon ? parsed.icon : payload.icon,
        };
      }
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon,
      badge: '/pwa-192x192.png',
      tag: payload.tag,
      renotify: true,
      data: { url: payload.url },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const rawUrl =
    (event.notification && event.notification.data && event.notification.data.url) || '/';

  let targetUrl = self.location.origin + '/';
  try {
    const candidate = new URL(rawUrl, self.location.origin);
    if ((candidate.origin === self.location.origin || candidate.protocol === 'https:') && !candidate.username && !candidate.password) targetUrl = candidate.href;
  } catch { /* Keep home URL for invalid links. */ }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      if (targetUrl.startsWith('http://') || targetUrl.startsWith('https://')) {
        const sameOrigin = new URL(targetUrl).origin === self.location.origin;
        if (!sameOrigin && self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      }

      for (const client of windowClients) {
        if ('focus' in client) {
          if (new URL(client.url).href !== targetUrl && 'navigate' in client) return client.navigate(targetUrl).then(updated => updated?.focus());
          return client.focus();
        }
      }

      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
