self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open('chromashift-store').then((cache) => cache.addAll([
      '.',
      'index.html',
      'main.js',
      'styles.css'
    ])),
  );
});

self.addEventListener('fetch', (e) => {
  e.respondWith(
    caches.match(e.request).then((response) => response || fetch(e.request)),
  );
});