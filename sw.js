/*
 * Service Worker：接管 TripleA 运行时资源的加载，为 CheerpJ 提供稳定的 HTTP Range 支持。
 *
 * 背景：CheerpJ 5.1 以 HTTP Range 分块读取 jar 与地图文件。GitHub Pages 前置的
 * Fastly CDN 对同一个缓存条目并发返回多个 Range 区间时会出现区间错位，
 * CheerpJ 因此判定“服务器不支持 Range”而中止启动。
 *
 * 方案：把同源资源完整下载一次，存入 Cache Storage（跨会话复用）并在内存中保留
 * Blob；之后所有 Range 请求都在本地切片返回 206，响应区间严格对应请求。
 */

const CACHE_NAME = 'triplea-assets-v4';

/** 内存中的完整 Blob，避免每个分块都从 Cache Storage 重新读取 42MB。 */
const blobCache = new Map();
/** 进行中的完整下载，避免并发分块重复下载。 */
const pendingLoads = new Map();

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

/** 取回完整资源（Cache Storage + 内存 Blob 两级缓存）。 */
async function loadWholeAsset(url) {
  const key = url.toString();
  if (blobCache.has(key)) {
    return blobCache.get(key);
  }
  if (pendingLoads.has(key)) {
    return pendingLoads.get(key);
  }

  const task = (async () => {
    const cache = await caches.open(CACHE_NAME);
    let response = await cache.match(key);
    if (!response) {
      response = await fetch(key, { cache: 'reload' });
      if (!response.ok) {
        return { error: response };
      }
      await cache.put(key, response.clone());
    }
    const blob = await response.blob();
    const entry = {
      blob,
      type: response.headers.get('content-type') || 'application/octet-stream'
    };
    blobCache.set(key, entry);
    return entry;
  })();

  pendingLoads.set(key, task);
  try {
    return await task;
  } finally {
    pendingLoads.delete(key);
  }
}

/** 按 Range 头切片返回。 */
async function serveWithRange(request, url) {
  const entry = await loadWholeAsset(url);
  if (entry.error) {
    return entry.error;
  }
  const blob = entry.blob;
  const type = entry.type;
  const total = blob.size;
  const rangeHeader = request.headers.get('range');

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
