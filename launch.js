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

  async function main() {
    status('正在初始化 Java 25 浏览器运行时（首次需下载约 60MB）…', 15);
    await cheerpjInit({
      version: 25,
      status: 'default',
      clipboardMode: 'system',
      // CheerpJ 会把 /app/... 解析到站点根目录；GitHub Pages 部署在子路径
      // （/triplea-web/）下时必须显式指定文档基准，否则 JAR 会被请求到域名根而 404。
      overrideDocumentBase: new URL('.', window.location.href).href,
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
