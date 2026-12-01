const CACHE = 'running-weather-v1';
const SHELL = ['./', './index.html', './app.js', './scoring.js', './manifest.json', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('running-weather-') && key !== CACHE).map(key => caches.delete(key)))));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === 'https://api.open-meteo.com' && url.pathname === '/v1/forecast') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(request);
        if (!response.ok) throw new Error('天气请求失败');
        const headers = new Headers(response.headers);
        headers.set('X-Weather-Cached-At', String(Date.now()));
        const stored = new Response(await response.clone().blob(), { status: response.status, statusText: response.statusText, headers });
        await cache.put(request, stored);
        return response;
      } catch (error) {
        const cached = await cache.match(request);
        if (!cached) throw error;
        const headers = new Headers(cached.headers);
        headers.set('X-Weather-Offline', 'true');
        return new Response(await cached.blob(), { status: cached.status, statusText: cached.statusText, headers });
      }
    })());
  } else if (url.origin === self.location.origin && SHELL.some(item => new URL(item, self.registration.scope).href === url.href)) {
    event.respondWith(caches.match(request).then(cached => cached || fetch(request)));
  }
});
