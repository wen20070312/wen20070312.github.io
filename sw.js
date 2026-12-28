/*
 * Service Worker：接管 TripleA 运行时资源的加载，为 CheerpJ 提供稳定的 HTTP Range 支持。
 *
 * 背景：CheerpJ 5.1 以 HTTP Range 分块读取 jar 与地图文件。GitHub Pages 前置的
 * Fastly CDN 对同一个缓存条目并发返回多个 Range 区间时会出现区间错位，
 * CheerpJ 因此判定“服务器不支持 Range”而中止启动。
 *
 * 方案：把同源资源先完整下载一次并存入 Cache Storage，再按请求的 Range 头
 * 在本地切片返回 206。这样每次响应都严格对应请求区间，且全站只下载一次。
 */

const CACHE_NAME = 'triplea-assets-v4';

/** 需要由 SW 接管的资源（同源，相对部署目录）。 */
function isManagedAsset(pathname) {
  return (
    pathname.endsWith('/bin/triplea.jar') ||
    pathname.endsWith('/bin/preset.jar') ||
    pathname.includes('/maps/')
  );
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))
      );
      await self.clients.claim();
    })()
  );
});

/** 取回完整资源（带缓存）。 */
async function fetchWholeAsset(url) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(url);
  if (cached) {
    return cached;
  }
  const response = await fetch(url, { cache: 'reload' });
  if (!response.ok) {
    return response;
  }
  // 存一份完整副本，供后续 Range 切片使用
  await cache.put(url, response.clone());
  return response;
}

/** 按 Range 头切片返回。 */
async function serveWithRange(request, url) {
  const response = await fetchWholeAsset(url);
  if (!response.ok) {
    return response;
  }
  const blob = await response.blob();
  const rangeHeader = request.headers.get('range');
  const type = response.headers.get('content-type') || 'application/octet-stream';
  const total = blob.size;

  if (!rangeHeader) {
    return new Response(blob, {
      status: 200,
      headers: {
        'Content-Type': type,
        'Content-Length': String(total),
        'Accept-Ranges': 'bytes'
      }
    });
  }

  const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
  if (!match) {
    return new Response(null, { status: 416 });
  }
  const start = match[1] ? parseInt(match[1], 10) : 0;
  const end = match[2] ? parseInt(match[2], 10) : total - 1;
  if (start >= total || start > end) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${total}` }
    });
  }
  const last = Math.min(end, total - 1);
  // blob.slice 的结束位置是开区间，HTTP Range 的 end 是闭区间，因此要 +1
  const slice = blob.slice(start, last + 1);
  return new Response(slice, {
    status: 206,
    headers: {
      'Content-Type': type,
      'Content-Length': String(slice.size),
      'Content-Range': `bytes ${start}-${last}/${total}`,
      'Accept-Ranges': 'bytes'
    }
  });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') {
    return;
  }
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }
  if (!isManagedAsset(url.pathname)) {
    return;
  }
  event.respondWith(serveWithRange(request, url));
});
