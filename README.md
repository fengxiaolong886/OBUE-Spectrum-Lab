# 边界之外 · OBUE 频谱实验室

[在线体验](https://fengxiaolong886.github.io/OBUE-Spectrum-Lab/)

以 Three.js r170 实现的五幕交互射频教学课件，包含二维/三维频谱、简化 OFDM 与功放模型、测量带宽积分、示意限值判断和 120 秒中文视频演示。2026-11-01 从历史工作区整理为独立项目。

## 一键打开（Windows）

在资源管理器中双击本项目的 **`一键打开.cmd`**，会启动本地服务并自动在默认浏览器打开 http://127.0.0.1:4173/ 。需要已安装 Node.js 18+，无需安装 npm 依赖，也无需调整 PowerShell 执行策略。

启动后保留服务窗口；关闭窗口或按 Ctrl+C 停止。重复双击会复用本项目已有服务。两个项目的一键入口分别固定使用 4173（OBUE）和 4174（成长罗盘），可以同时打开；端口若被其他程序占用，会明确提示，不会打开错误站点。

成长罗盘请始终使用同一入口：浏览器数据按来源和端口隔离，之前在 4173 使用的记录不会自动出现在 4174；可先从原地址导出备份。新入口不影响下方原始手动启动命令，后者仍使用原来的 4173。

`local-open.cjs` 是一键入口使用的本地静态服务器。命令行只启动服务而不自动开浏览器时，运行 `node local-open.cjs --no-browser`。

## 快速启动

需要 Node.js 18+，无需安装 npm 依赖、无需构建。

```powershell
Set-Location -LiteralPath 'D:\ProjectCenter\OBUE频谱实验室'
node server.mjs
```

打开 http://127.0.0.1:4173 ，关闭终端或按 Ctrl+C 停止。也可以运行 `启动课件.ps1`。不要直接双击 `dist/index.html`，ES modules 需要 HTTP。两项目原服务器都用 4173，勿同时启动原服务器；若要并行运行，有 Python 时可在本项目执行 `python -m http.server 4174 --bind 127.0.0.1 --directory dist`，改开 4174。

字体、Three.js 和演示音轨均已本地包含。现有成片直接打开 [中文技术解释视频](deliverables/OBUE-中文技术解释视频.mp4)，无需视频制作环境。

## 使用方式

按顺序体验频谱边界、非线性失真、窗口测量、穿越限值、控制泄漏。左右方向键切换，拖动/滚轮控制空间视图；可切二维图、测量带宽、编辑限值、自动扫描、导出 CSV 和切换清晰模式。顶部“视频演示”可进入有声时间轴；`?video=1` 为演示模式，`?render=1` 为离线渲染布局。

## 文件与资料

| 路径 | 内容 |
| --- | --- |
| `dist/` | 可直接部署的源码、字体、供应商库、音轨与字幕时间轴；不是需要重新生成的缓存 |
| `server.mjs`、`启动课件.ps1` | 本地预览入口 |
| `tests/model-check.mjs` | 从原工作区保留并修正相对路径的模型验证 |
| `video/` | 旁白、混音、分镜、字幕、逐帧渲染/合成/质检脚本及历史报告 |
| `deliverables/` | 完成的 MP4、独立旁白 WAV、SRT、旁白稿、分镜与交付说明 |
| `docs/screenshots/` | 历史桌面、移动端及测量截图 |
| `docs/history/` | 历史审查/补丁脚本；仅作过程资料，不要直接当作现行命令 |
| `.openai/hosting.json` | 原 Sites 托管身份；本地启动不需要调用它 |

- [技术与视频制作完整说明](docs/原始README.md)
- [架构与维护](docs/架构与维护.md)
- [迁移记录](docs/迁移记录.md)、[来源清单](docs/source-manifest.json)
- [本次验证](docs/验证记录.md)

## 校验

```powershell
npm run check
node --check dist/movie.js
node tests/model-check.mjs
```

## 使用边界

这是教学模型。默认 −12 / −20 / −28 dBm 限值、频率坐标和部分泄漏项为示意数据，不能用来给真实产品出具合规结论。模型没有完整 NR 栅格、PA 记忆效应、仪表滤波形状和测量不确定度。工程背景、标准版本、公式、单位及不可判定条件见完整说明和界面“模型与标准”。Third-party 许可证见 `dist/vendor/THREE-LICENSE.txt` 和 `dist/fonts/OFL.txt`；本次未为项目补造开源许可证。
