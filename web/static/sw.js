// 러너웨이 서비스 워커. build.mjs가 BUILD(앱)와 SOUNDVER(녹음 묶음)를 채운다
// 첫 화면: 네트워크 우선(새 버전이 바로 반영). 4초 안에 안 오면 캐시. 시작 주소의 정상 응답만 캐시한다
//   (예전에는 개인정보처리방침이나 404를 열면 그 응답이 첫 화면 캐시를 덮어써 오프라인에서 엉뚱한 페이지가 떴다)
// 녹음: 캐시 우선. 녹음이 바뀔 때만 캐시 이름이 바뀐다. 앱만 고친 배포에 녹음을 다시 받지 않는다
// 폰트(Google Fonts)는 한 번 받으면 캐시 우선. 신호가 약한 곳에서 출발해도 거리 숫자 글꼴이 바뀌지 않게. 그 밖의 외부 요청은 건드리지 않는다
const CACHE = 'rw-<!--BUILD-->', SND = 'rw-snd-<!--SOUNDVER-->', FONT = 'rw-font-1';
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const START = new URL('./', self.registration.scope).pathname;
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'])).catch(() => { }));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('rw-') && k !== CACHE && k !== SND && k !== FONT).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method === 'GET' && FONT_HOSTS.includes(u.hostname)) {
    e.respondWith(caches.open(FONT).then(c => c.match(r).then(hit => hit || fetch(r).then(res => { if (res.ok || res.type === 'opaque') c.put(r, res.clone()); return res; }))));
    return;
  }
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (r.mode === 'navigate') {
    const isStart = u.pathname === START || u.pathname === START + 'index.html';
    if (!isStart) return;   // 개인정보처리방침 등은 그냥 네트워크로
    const net = fetch(r).then(res => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put('./', c)); } return res; });
    e.respondWith(timeout(net, 4000).catch(() => caches.match('./').then(h => h || net)));
    return;
  }
  const bucket = u.pathname.includes('/sounds/') ? SND : CACHE;
  const key = bucket === SND ? u.pathname : r;   // 녹음 주소의 ?v= 는 빼고 캐시한다
  e.respondWith(caches.open(bucket).then(c => c.match(key).then(hit => hit || fetch(r).then(res => {
    if (res.ok) c.put(key, res.clone());
    return res;
  }))));
});
