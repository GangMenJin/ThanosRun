# 灭霸快跑

《灭霸快跑》（Thanos Run）是一款零运行时依赖的 HTML5 伪 3D 三车道跑酷游戏。灭霸与肛门紧可随时切换，追兵会跟着换人；障碍不断加速，拾取星星充能，能量电池直接充满，普通模式充能满后自动释放一次技能，危险度满格即被抓住。网页版支持键盘、鼠标与触屏，Windows 桌面版保持完全相同的原有界面，并支持任意窗口纵横比。

## 试玩与下载

- **在线试玩：** 打开 [灭霸快跑](https://xn--66t708a79vbli.xn--0b0ar4eoz0a.xn--0iv.gay/)，或直接进入 [在线游戏](https://xn--66t708a79vbli.xn--0b0ar4eoz0a.xn--0iv.gay/game)。
- **本地网页：** 直接用浏览器打开 `docs/index.html` 或 `docs/game.html`，无需服务器、安装依赖或联网。
- **Windows 桌面版：** [下载单文件 ThanosRun.exe](https://cdn.gh-proxy.org/https://github.com/GangMenJin/ThanosRun/releases/latest/download/ThanosRun.exe)。文件托管在 GitHub Release，实际下载走 `cdn.gh-proxy.org` 代理 CDN；无需安装 Python 或解压依赖，双击运行即可。

开发时也可以从源码启动单窗口桌面版：

```powershell
python -m pip install -r desktop/requirements.txt
python desktop/desktop_app.py
```

桌面版默认尝试使用 GPU 加速。可加 `--software` 使用软件渲染，或加 `--enable-gpu` 尝试绕过 Chromium 的 GPU 兼容性黑名单。启动时若连续检测到空白帧，会仅在当前次运行自动回退到软件渲染。

## 操作说明

- **移动：** 方向键、WASD、整屏滑动或鼠标拖动。
- **跳跃：** `↑`、`W`、`Space`、上滑或轻点。
- **滑铲：** `↓`、`S` 或下滑。
- **切换角色：** `Q`、`E`、`Shift`、长按、鼠标右键或界面按钮；追兵会同步更换并拉开距离。
- **充能与技能：** 每颗星星增加 5% 充能（20 颗充满），电池直接充满；技能环就是充能条。普通模式充满后自动释放一次技能并清空充能，灭霸把附近障碍变成星星，肛门紧触发螺旋屁冲与短暂加速。
- **作弊模式：** 连续点击分数 5 次或按 `G` 开启。作弊模式整合无敌、技能固定每秒释放 5 次，且本局不会写入历史最高分；开启后本局锁定，需等结算或回主菜单后才能关闭。
- **暂停 / 继续：** `P` 或 `Esc`。
- **开始 / 重开：** `Enter` 或界面按钮。
- **静音：** `M` 或音效按钮。

连续吃到星星会提高连击、得分与充能。撞到障碍会提高追兵危险度；护盾泡泡可挡下一次撞击，能量电池会使充能立即充满并触发一次技能。追兵逼近条满格后游戏结束。

## 全纵横比适配

- Canvas 始终填满当前视口，不再限制最大宽度或最小高度。
- 竖屏、横屏、方形、4:3、16:9、16:10、21:9 与 32:9 会使用不同的投影焦距和角色显示比例。
- 超宽屏会把主要 HUD 收进中间安全区，避免分数与按钮甩到屏幕两端。
- 矮屏、横屏手机和分屏窗口会自动压缩开始页、结算页与 HUD，原有界面顺序和操作方式保持不变。
- 桌面窗口可自由缩放，拖动窗口边缘时画面与 HUD 会即时重排。

## Windows 单窗口桌面版

桌面版使用 PySide6 与 QWebEngine，与浏览器版共用同一套 `docs/game.html` 与 `docs/play/` 资源：

- 只创建一个可调整大小的主窗口，不拆分子窗口，不移动原有 DOM 节点。
- 菜单、战场、暂停页和结算页全部沿用网页版原有 UI。
- 支持任意窗口纵横比；最小窗口尺寸为 `320 × 360`。
- 单文件 `ThanosRun.exe` 内置 Python、Qt WebEngine 与游戏资源，双击即可离线启动。
- 硬件支持时默认使用 GPU 加速，异常时自动回退到软件渲染。

## 项目结构

| 路径 | 内容 |
| --- | --- |
| `docs/` | GitHub Pages 静态官网、在线试玩页与图片资源 |
| `docs/game.html`、`docs/play/` | 浏览器版与桌面版共用的游戏页面、样式、模块和图标 |
| `desktop/` | 单窗口 PySide6 启动器与 PyInstaller 打包脚本 |
| `mobile/` | 原生移动端预留目录；当前直接使用手机浏览器触屏游玩 |
| `tools/` | 核心逻辑、网页端到端、单窗口 Qt 与 EXE 自检脚本 |

网页端不加载任何第三方前端运行时。所有角色、障碍、场景、音效和粒子都由 Canvas 与 WebAudio 程序化生成。

在线页面使用 `docs/play/game.bundle.js` 单文件脚本包，避免逐个请求十多个模块；修改 `docs/play/js/` 后运行：

```powershell
node tools/build-bundle.js
```

## 构建 EXE 与发布

单文件 EXE 使用 PyInstaller 构建，输出到 `dist/ThanosRun.exe`：

```powershell
python -m pip install -r desktop/build-requirements.txt
python desktop/build_exe.py
python tools/test-exe.py
```

`dist/ThanosRun.exe` 体积较大，不提交到 Git 仓库。发布时作为 GitHub Release 资产上传到 `GangMenJin/ThanosRun`，标签使用 `v1.0.0` 或更高版本，资源名保持 `ThanosRun.exe`。站点与 README 使用 `https://cdn.gh-proxy.org/https://github.com/GangMenJin/ThanosRun/releases/latest/download/ThanosRun.exe`，由代理 CDN 拉取最新 Release 资产。

在仓库的 **Settings > Pages** 中，将来源设为 **Deploy from a branch**，选择 `main` 分支与 `/docs` 目录。`docs/CNAME` 已绑定自定义域名，站点首页为 `https://xn--66t708a79vbli.xn--0b0ar4eoz0a.xn--0iv.gay/`，游戏页为 `https://xn--66t708a79vbli.xn--0b0ar4eoz0a.xn--0iv.gay/game`。

## 回归测试

```powershell
# 无头逻辑、碰撞、技能、压力与文件契约
node tools/build-bundle.js
node tools/test-core.js

# 官网、响应式游戏页、本地 file:// 入口与全纵横比
python tools/test-pages.py

# PySide6 单窗口桌面壳与任意尺寸缩放
python tools/test-desktop.py

# 单文件 EXE 启动自检
python tools/test-exe.py
```

网页端到端测试使用 Playwright Chromium，也可回退到本机 Edge/Chrome；Qt 测试需要 `desktop/requirements.txt` 中的 PySide6；EXE 自检需要先运行 `desktop/build_exe.py`。

## 许可证

本项目采用 Apache 许可证 2.0 版（`Apache-2.0`），不提供任何担保。详见 [LICENSE](LICENSE)。桌面启动器会单独安装 PySide6，相关第三方许可说明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
