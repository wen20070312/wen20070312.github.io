/* TripleA 原版浏览器启动器：CheerpJ 5.1 + Java 25，直接运行未修改的原版 Swing 字节码 */
(function () {
  'use strict';

  var bootEl = document.getElementById('boot');
  var bootMsg = document.getElementById('boot-msg');
  var bootBar = document.getElementById('boot-bar');

  function status(msg, pct) {
    bootMsg.textContent = msg;
    if (pct) bootBar.style.width = pct + '%';
  }
  function hideBoot() {
    bootEl.classList.add('hidden');
    setTimeout(function () { bootEl.style.display = 'none'; }, 550);
  }
  function fail(err) {
    var text = (err && (err.stack || err.message)) || String(err);
    status('启动失败', 100);
    var box = document.createElement('div');
    box.className = 'err';
    box.textContent = text;
    bootMsg.parentNode.appendChild(box);
    console.error('[TripleA]', err);
  }

  async function registerRangeServiceWorker() {
    if (!('serviceWorker' in navigator)) {
      return;
    }
    try {
      await navigator.serviceWorker.register('sw.js', { scope: './' });
      await navigator.serviceWorker.ready;
      // 首次访问时 SW 可能尚未接管当前页面，等它 claim 完成再继续
      if (!navigator.serviceWorker.controller) {
        await new Promise((resolve) => {
          const timer = setTimeout(resolve, 8000);
          navigator.serviceWorker.addEventListener(
            'controllerchange',
            () => {
              clearTimeout(timer);
              resolve();
            },
            { once: true }
          );
        });
      }
    } catch (err) {
      console.warn('[TripleA] Range Service Worker 注册失败，将直连服务器：', err);
    }
  }

  async function main() {
    status('正在准备资源加载通道…', 8);
    await registerRangeServiceWorker();

    // 与 Java 运行时下载并行预热：只取 1 字节，但会触发 Service Worker
    // 把完整 JAR 下载并缓存，后续所有 Range 读取都直接命中内存/缓存。
    try {
      fetch('bin/triplea.jar', { headers: { Range: 'bytes=0-0' } }).catch(function () {});
      fetch('bin/preset.jar', { headers: { Range: 'bytes=0-0' } }).catch(function () {});
    } catch (e) {
      console.warn('[TripleA] 资源预热失败：', e);
    }

    status('正在初始化 Java 25 浏览器运行时（首次需下载约 60MB）…', 15);
    await cheerpjInit({
      version: 25,
      status: 'default',
      clipboardMode: 'system',
      javaProperties: [
        'user.home=/files',
        'user.language=zh',
        'user.country=CN',
        // 浏览器沙箱内无法访问 TripleA 官方服务器的 CORS 受限接口，
        // 以非文件参数跳过启动时的自动更新/地图列表联网检查，保留完整本地玩法与菜单。
        'triplea.game=__browser__',
        'triplea.browser.maps.manifest=/app/maps/browser-maps.txt'
      ],
      env: ['HOME=/files']
    });

    status('正在创建原版 Swing 窗口画布…', 30);
    cheerpjCreateDisplay(-1, -1, document.getElementById('display-host'));

    status('正在准备浏览器存档目录…', 50);
    await cheerpjRunMain('preset.Preset', '/app/bin/preset.jar');

    status('正在启动 TripleA 原版主程序（简体中文）…', 85);
    hideBoot();
    await cheerpjRunMain('org.triplea.game.client.HeadedGameRunner', '/app/bin/triplea.jar');
  }

  main().catch(fail);
})();
