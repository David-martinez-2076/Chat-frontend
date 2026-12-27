/* eslint-disable no-restricted-globals */
// Service Worker for caching static assets

const CACHE_NAME = 'chat-app-v3';
const STATIC_CACHE_NAME = 'chat-app-static-v3';
const DECORATION_CACHE_NAME = 'chat-app-decorations-v1';
const API_CACHE_NAME = 'chat-app-api-v1';

// Assets to cache on install
const STATIC_ASSETS = [
  '/',
  '/index.html',
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting(); // Activate immediately
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((cacheName) => {
            return cacheName !== CACHE_NAME &&
                   cacheName !== STATIC_CACHE_NAME &&
                   cacheName !== DECORATION_CACHE_NAME &&
                   cacheName !== API_CACHE_NAME;
          })
          .map((cacheName) => caches.delete(cacheName))
      );
    })
  );
  return self.clients.claim();
});

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }

  // Cache Cloudinary decoration images with cache-first strategy
  if (url.origin === 'https://res.cloudinary.com' && url.pathname.includes('/dblxnlpnw/image/upload/')) {
    event.respondWith(
      caches.open(DECORATION_CACHE_NAME).then((cache) => {
        return cache.match(request).then((cached) => {
          if (cached) return cached;
          return fetch(request).then((response) => {
            if (response && (response.ok || response.type === 'opaque')) {
              cache.put(request, response.clone());
            }
            return response;
          });
        });
      })
    );
    return;
  }

  // Skip cross-origin requests (except same-origin)
  if (url.origin !== location.origin) {
    return;
  }

  // Cache strategy for static assets (JS, CSS, images)
  if (
    url.pathname.startsWith('/assets/') ||
    url.pathname.endsWith('.js') ||
    url.pathname.endsWith('.css') ||
    url.pathname.match(/\.(jpg|jpeg|png|gif|webp|svg|ico)$/i)
  ) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(request).then((response) => {
          // Don't cache if not a valid response
          if (!response || response.status !== 200 || response.type !== 'basic') {
            return response;
          }
          const responseToCache = response.clone();
          caches.open(STATIC_CACHE_NAME).then((cache) => {
            cache.put(request, responseToCache);
          });
          return response;
        });
      })
    );
    return;
  }

  // Cache strategy for API calls (stale-while-revalidate)
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      caches.open(API_CACHE_NAME).then((cache) => {
        return cache.match(request).then((cachedResponse) => {
          const fetchPromise = fetch(request).then((networkResponse) => {
            // Cache successful GET responses
            if (networkResponse.status === 200) {
              cache.put(request, networkResponse.clone());
            }
            return networkResponse;
          });

          // Return cached response immediately, update in background
          return cachedResponse || fetchPromise;
        });
      })
    );
    return;
  }

  // Handle SPA navigation routes - serve index.html for all navigation requests
  if (request.mode === 'navigate' || 
      (request.method === 'GET' && request.headers.get('accept')?.includes('text/html'))) {
    event.respondWith((async () => {
      try {
        return await fetch(request);
      } catch {
        const cached = await caches.match('/index.html');
        return cached || new Response('Offline', { status: 503, statusText: 'Offline', headers: { 'Content-Type': 'text/plain' } });
      }
    })());
    return;
  }

  // Default: network first, fallback to cache
  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.status === 200) {
        const cache = await caches.open(CACHE_NAME);
        cache.put(request, response.clone());
      }
      return response;
    } catch {
      const cached = await caches.match(request);
      if (cached) return cached;
      if (request.mode === 'navigate') {
        const index = await caches.match('/index.html');
        if (index) return index;
      }
      return new Response('Offline', { status: 503, statusText: 'Offline', headers: { 'Content-Type': 'text/plain' } });
    }
  })());
});



// Push notifications
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: 'Pulse', body: event.data ? event.data.text() : 'New message' };
  }

  const payload = data.data || data;
  const title = data.title || 'Pulse';
  const options = {
    body: data.body || 'New message',
    icon: data.icon || '/icons/icon-192.png',
    badge: data.badge || '/favicon-32x32.png',
    tag: data.tag || 'pulse-notification',
    renotify: !!data.renotify,
    data: {
      url: data.url || payload.url || '/chat',
      conversationId: data.conversationId || payload.conversationId || null,
      type: data.type || payload.type || 'message'
    }
  };

  event.waitUntil((async () => {
    // Avoid duplicate system notification when app is already focused
    const windowClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const hasFocused = windowClients.some((c) => c.focused);
    if (hasFocused) return;
    await self.registration.showNotification(title, options);
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetUrl = data.url || '/chat';

  event.waitUntil((async () => {
    const allClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    // Try to focus an existing app window
    for (const client of allClients) {
      const clientUrl = new URL(client.url);
      const sameOrigin = clientUrl.origin === self.location.origin;
      if (sameOrigin && 'focus' in client) {
        await client.focus();
        // Tell the app to navigate to the conversation
        if (data.conversationId) {
          client.postMessage({ type: 'PUSH_NOTIFICATION_CLICK', conversationId: data.conversationId, url: targetUrl });
        }
        // If the client is already on the target, we're done; otherwise navigate it
        if (clientUrl.pathname + clientUrl.search !== targetUrl) {
          try { await client.navigate(targetUrl); } catch { /* ignore */ }
        }
        return;
      }
    }
    // No existing window — open one
    if (self.clients.openWindow) {
      await self.clients.openWindow(targetUrl);
    }
  })());
});
