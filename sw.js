/**
 * 重生世界 2D 的 Service Worker
 *
 * 策略：Network-First（網路優先）。
 * - 連線時一律先抓最新版本，避免 12/04 現場修完 bug 重整還拿到舊 JS。
 * - 只有離線（fetch 失敗）時才退回快取，並用 index.html 當 SPA 的離線首頁。
 * - 只處理同源 GET；WebSocket 與跨網域請求直接放行。
 */
const CACHE_NAME = 'rw-app-v1'
const CORE_ASSETS = ['./', './index.html', './manifest.webmanifest', './icons/icon.svg']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS).catch(() => undefined))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/ws')) return
  // 帶 query 的網址（例如 QA 的 ?t=…）不快取，避免快取無限成長。
  if (url.search) return

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => undefined)
        }
        return response
      })
      .catch(() =>
        caches.match(request).then((hit) => hit || (request.mode === 'navigate' ? caches.match('./index.html') : undefined)),
      ),
  )
})
