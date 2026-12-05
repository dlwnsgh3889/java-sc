// 앱(PWA)용 서비스 워커: 화면 파일을 저장해 두었다가 인터넷이 끊겨도 마지막 화면을 보여줍니다.
// - 항상 서버의 최신 파일을 먼저 받아오고(네트워크 우선), 실패할 때만 저장본을 사용합니다.
// - 교수님 랭킹 API(/api/)와 카카오맵·날씨·뉴스 같은 외부 요청은 저장하지 않습니다.
const CACHE = 'campus-app-v6';
const APP_FILES = [
  '/',
  '/index.html',
  '/맛집.html',
  '/css/style.css',
  '/js/data.js',
  '/js/academic.js',
  '/js/schedule.js',
  '/js/feedback.js',
  '/js/weather-fx.js',
  '/js/app.js',
  '/js/menu.js',
  '/js/notices.js',
  '/js/ui.js',
  '/js/food-map.js',
  '/js/pwa.js',
  '/js/prof-fx.js',
  '/js/deadline-alert.js',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(APP_FILES.map((url) => cache.add(encodeURI(url)).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

// 마감 알림을 누르면 열려 있는 앱 창으로 이동하거나 새로 열기
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      const win = wins.find((w) => new URL(w.url).origin === self.location.origin);
      return win ? win.focus() : self.clients.openWindow(event.notification.data?.url || '/');
    })
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  // 같은 서버의 GET 화면 파일만 처리 (API·외부 요청·카카오 키 파일은 그대로 통과)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.endsWith('kakao-config.js')) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || caches.match('/')))
  );
});
