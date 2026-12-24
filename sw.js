/* ═══════════════════════════════════════════════
   Service Worker —— 让页面离线可用（oiioii 暗黑点阵风 v8）
   策略：网络优先，断网才用缓存；按 scope 隔离缓存名避免多课互删。
   ═══════════════════════════════════════════════ */

const SCOPE_TAG = encodeURIComponent((self.registration && self.registration.scope) || 'root');
const CACHE = 'course-shell-v8-' + SCOPE_TAG;

const SHELL = [
  './',
  './index.html',
  './review.html',
  './report.html',
  './manifest.webmanifest',
  './assets/lock.js',
  './assets/app.js',
  './assets/review.js',
  './assets/style.css?v=oiioii1',
  './assets/review.css?v=oiioii1',
  './assets/icon-180.png',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c =>
      Promise.all(SHELL.map(u =>
        c.add(new Request(u, { cache: 'reload' })).catch(() => null)
      ))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(k => k !== CACHE && (/^course-shell-v\d+$/.test(k) || (k.startsWith('course-shell-v') && k.endsWith('-' + SCOPE_TAG))))
        .map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (/\.(mp4|m4v|m4a|webm|mov|mkv|avi|ts|mp3|aac|enc)$/i.test(url.pathname)) return;
  if (url.origin !== self.location.origin) return;
  if (url.searchParams.has('token')) return;

  if (/\.(png|jpg|jpeg|svg|ico|webp)$/i.test(url.pathname)) {
    e.respondWith(
      caches.open(CACHE).then(c =>
        c.match(req).then(hit => hit || fetch(req).then(res => {
          const cc = res.headers.get('cache-control') || '';
          if (res.ok && res.type === 'basic' && !/no-store/i.test(cc)) {
            c.put(req, res.clone()).catch(() => {});
          }
          return res;
        }))
      )
    );
    return;
  }

  e.respondWith(
    fetch(req, { cache: 'no-store' })
      .then(res => {
        const cc = (res && res.headers && res.headers.get('cache-control')) || '';
        if (res && res.ok && res.type === 'basic' && !/no-store/i.test(cc)) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        const c = await caches.open(CACHE);
        const hit = await c.match(req);
        if (hit) return hit;
        if (req.mode === 'navigate') {
          const home = await c.match('./index.html');
          if (home) return home;
        }
        return new Response('离线，而且这个资源没有缓存', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      })
  );
});
