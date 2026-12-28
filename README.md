# TripleA 原版 · 简体中文网页版

把 [triplea-game/triplea](https://github.com/triplea-game/triplea) 的**原版 Java 25 Swing 程序**原封不动搬进浏览器：不是重写界面，也不是简化玩法，而是用 [CheerpJ 5.1](https://cheerpj.com/)（WebAssembly 版 OpenJDK 25）直接运行原版编译后的 `triplea.jar`，因此**界面、菜单、地图、AI、规则与完整玩法全部与原版一致**，并接入了 [wen20070312/triplea](https://github.com/wen20070312/triplea) 的简体中文汉化（默认简体中文）。

## 在线游玩

**主站（推荐）：<https://wen20070312.github.io/>**

本站源码镜像：<https://github.com/wen20070312/triplea-web>
（部署仓库：<https://github.com/wen20070312/wen20070312.github.io>）

> 为什么主站在域名根：CheerpJ 5.1 会把 `/app/xxx` 固定解析到**站点根路径**，在 GitHub Pages 项目子路径（`/triplea-web/`）下会导致 JAR 404。因此部署到用户站点仓库 `wen20070312.github.io`，路径映射才正确。`/triplea-web/` 现为自动跳转页。

## 已包含内容

- `bin/triplea.jar`：由汉化版源码用 JDK 25 构建的完整 `game-headed:shadowJar`（42MB，Java 25 字节码 major 69，含全部依赖、图标、音效与资源）
- `bin/preset.jar`：仅用于将内置地图复制到浏览器持久化存储 `/files/triplea/maps`，不修改原版逻辑
- `maps/ww2v4/`：完整原版 World War II v4「1942」地图（819 个原版文件，含 `WW2v4.xml` 主剧本与两个 Free-For-All 变体），启动即预置到浏览器存储，开局立即可选
- `extras/ww2v3.zip`：额外的官方 World War II v3 地图包，可放入 TripleA 地图目录导入
- `.triplea-root`：原版便携版安装根目录标记

原版主程序入口：`org.triplea.game.client.HeadedGameRunner`。

## 玩法

打开后是原版 TripleA 主菜单：选择单机游戏 → 选择内置地图与剧本（如 World War II v4）→ 选择阵营与 AI 难度即可开局。原版的购买、战斗移动、掷骰战斗、战斗计算器、两栖登陆、科技、胜利条件、存档/读档、地图编辑器、引擎设置等全部保留；设置中可切换语言（已默认简体中文）。

## 首次启动说明

CheerpJ 需在浏览器下载 Java 25 运行时（约 60MB）并解释执行 42MB 原版 JAR，**首次进入主菜单通常需 1–3 分钟**，之后由浏览器缓存与 JIT 加速。请耐心等待，不要反复刷新。

## 浏览器沙箱限制

- 原版联网功能（在线大厅、自动更新、官方服务器地图在线下载）依赖 `prod.triplea-game.org`，该服务器未开放 CORS，浏览器内无法访问。启动器通过原版自带属性 `triplea.game=__browser__` 跳过启动时的自动联网检查，避免弹错；本地单机、AI、热座、内置地图、存档、规则与全部离线玩法不受影响。
- 存档、设置与下载地图保存在浏览器 IndexedDB（`/files`），清除站点数据会清空；与原版桌面端一样可通过窗口标题栏上传按钮导入 `.tsvg` 存档。

## 许可与署名

- TripleA 原版源码与构建产物：GPL-3.0，见 <https://github.com/triplea-game/triplea>
- 内置地图来自 `triplea-maps` 社区仓库
- Built with **CheerpJ**（个人与非商业开源项目免费许可）
