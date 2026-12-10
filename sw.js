// 오프라인에서도 열리도록 캐시. 그림을 고친 뒤 배포할 때는 VERSION 숫자를 올린다.
const VERSION = 'banjjak-28';
// 목소리·동물 소리(v/, a/ 약 8MB)는 판이 바뀌어도 그대로라 따로 둔다. 판을 올릴 때마다 다시 받지 않게.
const MEDIA = 'banjjak-media-1';
const isMedia = u => /\/(v|a)\/[^/]+\.m4a$/.test(u);
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './fonts/Jua-sub.woff'];
const FONT_HOSTS = []; // 글꼴은 앱 안(fonts/)에 들어 있어 외부 요청 없음
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
// 옛 판 캐시를 지우기 전에, 그 안의 목소리 파일은 MEDIA로 옮겨 담는다(한 번만 일어남).
const moveMedia = k => caches.open(k).then(old => old.keys().then(reqs => caches.open(MEDIA).then(m =>
  Promise.all(reqs.filter(r => isMedia(r.url)).map(r => old.match(r).then(res => res && m.put(r, res)))))));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== MEDIA).map(k => moveMedia(k).catch(() => {}).then(() => caches.delete(k)))))
    .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url), font = FONT_HOSTS.includes(url.hostname);
  if (url.origin !== location.origin && !font) return;
  const keep = res => {
    if (res && (res.ok || (font && res.type === 'opaque'))) { const cp = res.clone(); caches.open(isMedia(req.url) ? MEDIA : VERSION).then(c => c.put(req, cp)); }
    return res;
  };
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
      .then(res => { if (res.ok) { const cp = res.clone(); caches.open(VERSION).then(c => c.put('./index.html', cp)); } return res; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  if (font) { // 글꼴: 저장본을 먼저 쓰고 뒤에서 새로 받아 두기
    e.respondWith(caches.match(req).then(hit => { const net = fetch(req).then(keep).catch(() => hit); return hit || net; }));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(keep)));
});
