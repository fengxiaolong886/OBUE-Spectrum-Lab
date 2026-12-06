# 边界之外 · OBUE 频谱实验室

基于 Three.js r170 的五幕交互课件，采用“频谱边界上的能量”作为视觉语言。无需构建、无需安装 npm 依赖。

## 本地运行

需要 Node.js 18 或更新版本。在本目录启动终端：

```sh
node server.mjs
```

浏览器打开 http://127.0.0.1:4173 。ES modules 需要 HTTP 服务，请勿直接双击 index.html。若使用其他静态服务器，将网站根目录设为 dist。

Windows 也可在本目录右键运行 `启动课件.ps1`；它会检查 Node.js 并在前台启动服务。关闭终端即可停止服务。Noto Sans SC、Inter 与 Three.js 均包含在本地，交互版与视频版无需在线字体或素材。

## 体验路径

1. 频谱边界：线性参考、有用信号、工作频段与信道边缘。
2. 非线性失真：真实的简化 OFDM → Rapp 功放 → FFT 链路，输入/输出包络共用幅度标度。
3. 窗口测量：滑动扫描窗或在二维图上点击，切换 100 kHz / 1 MHz / 5 MHz，观察线性功率积分。
4. 穿越限值：分段约束面、真实积分超限标记、窗口读数与最小裕量记录；可编辑各段限值及参考带宽。
5. 控制泄漏：改变功率、回退、理想化 DPD 与滤波。示例：回退 8 dB、开启线性化、滤波 18 dB。

左右方向键切换场景；空间视图拖动旋转、滚轮缩放；“清晰模式”关闭光晕与粒子运动。“导出读数”保存当前窗口的 CSV，含带宽、单位、示意说明。五幕均可直接跳转。

## 工程边界与来源

概念依据：[3GPP TS 38.104 V18.6.0 / Release 18](https://www.etsi.org/deliver/etsi_ts/138100_138199/138104/18.06.00_60/ts_138104v180600p.pdf)，§6.6.3 ACLR、§6.6.4 OBUE、§6.6.5 杂散发射。

教学背景为单载波 NR 概念、FR1、BS type 1-C、Wide Area；3.500 GHz、20 MHz 信道和 3.46–3.54 GHz 工作频段均为示意坐标。未指定真实频段、基站类别配置与测试条件，默认 −12 / −20 / −28 dBm 限值是可修改的教学数据，不是 3GPP 通用门限，不构成认证结论。

界面“边缘偏移”表示窗口中心相对最近信道边缘的距离，类似标准 f_offset；不能混同于标准中测量滤波器最近 −3 dB 点的 Δf。真实标准 OBUE 域可能延伸到工作频段之外，并涉及多载波、子块间隔、地区要求及各连接器功率求和；此处简化为当前显示范围的单载波带外区域。

80 MHz 采样、2048 点、464 个 QPSK 子载波、8 符号平均。Rapp p=2，限幅逆模型 DPD。没有 CP、NR 资源栅格、PA 记忆效应、仪表滤波器形状或测量不确定度。附加线性裙边、噪底与 +21.2 MHz 独立窄带泄漏均为明确标注的教学项。全部公式见界面“模型与标准”和 model.js。

空间高度与二维纵轴是 dBm/MHz；扫描结果是矩形带宽内的 mW 积分转 dBm。边界 bin 按覆盖比例积分，判断使用未平滑线性数据，绘图单独使用五 bin 线性平均。约束面是限值的均匀 PSD 等效高度，实际判断始终比较积分功率。整窗跨段、覆盖信道或测量带宽不匹配时显示“不可判定”。0.1 MHz 抽样检查不等于全频段连续认证。

OBUE 是发射端频谱合规指标，可能关联邻频干扰，不等同于网速或覆盖。

## 文件

- dist/app.js：场景、GLSL、交互与二维绘图
- dist/model.js：FFT、PA、DPD、功率积分与示意判定
- dist/style.css / index.html：布局、叙事与工程说明
- dist/vendor/three.module.js：Three.js，MIT 许可证在同目录
- server.mjs：只读静态预览服务

验证已覆盖 FFT Parseval 守恒、带宽单位换算、分数 bin 积分可加性、边界与带宽排除，以及浏览器五幕交互、限值修改、CSV、自动扫描、清晰模式与移动端。

## 有声视频演示与逐帧导出

点击顶部「视频演示」，自动播放完整120秒中文演示，可暂停、拖动时间条，并返回原交互。`?video=1` 进入演示；浏览器首次自动播放可能要求点击播放按钮。`?render=1` 为离线渲染布局，隐藏播放按钮并停用实时时钟。

两种模式共用 `dist/app.js`、`dist/model.js`、GLSL、粒子种子、坐标与判定。`dist/movie.js` 只编排原有机制；新增范围层和八段积分说明也能在交互模式点击「范围层」「Σ 看积分」复现。`window.movie.ready` 等字体及字幕资源；`movie.renderAtTime(t)` 驱动相机、参数、测量窗口、Shader、标签及字幕；每帧以 `t=i/30` 采样，不用实时录屏。

相机和状态接口：`obueAPI.applyState(s)`、`renderFrameAt(t,s)`、`setFocus(kind)`、`updateIntegration(progress)`。模型数值与随机种子固定；同一浏览器内重复seek实测透明混合及Canvas抗锯齿存在极小像素差异（详见验收报告），不保证跨GPU逐字节一致。

安装导出依赖：Node.js 18+、Python3、FFmpeg/FFprobe、Playwright及Edge。课件本身无需这些导出依赖。

```sh
npm install --no-save playwright
node video/render_movie.cjs --out video/rendered --resume
python video/compose_movie.py --frames video/rendered --audio video/mix.wav --srt video/subtitles.srt --out OBUE.mp4
```

如未安装Edge，可传 `--browser chrome`，或先安装对应浏览器。FFmpeg可传 `--ffmpeg` 绝对路径，FFprobe可传 `--ffprobe`。Windows可直接运行 `video/制作视频.ps1` 完成渲染、合成与检查。脚本默认启动本站服务器，也可传 `--url http://127.0.0.1:4173/` 复用已启动服务。六个20秒片段各600帧，先写临时文件再原子替换，合成前完整解码验证；`--resume` 只复用帧数正确的完整片段。

MP4已烧录中文字幕；外部SRT独立交付，MP4不再内嵌软字幕轨，避免播放器自动叠出两套字幕。替换音轨可重新运行 `compose_movie.py --audio 新混音.wav ...`；保持120秒及原稿时间点即可无需重渲画面。改旁白节奏时，应同步更新 `timed-cues.json`、SRT与时间轴并重渲，不能仅替换声音。

`video/tts.ps1` 在Windows PowerShell使用Microsoft Huihui Desktop中文系统音色生成分句WAV；`prepare_audio.py` 需numpy，裁切及轻微变速后生成旁白、低音量程序合成底音与细微操作音、同步字幕，更新网页音轨。已附完成的混音与独立旁白，不需再次生成。

新增镜头能力包括范围层高亮、线性功率累加、固定时间相机预设、本地中文字体、字幕安全区和可拖动的有声演示。判断场景常驻注明PSD纵轴与积分/限值的P/BW等效密度投影，实际判定使用测量面板dBm读数及规定带宽。全部技术图形仍出自本项目，无外部图像、视频或另一个动画引擎。原场景为GLSL噪声/Fresnel、透明叠加、粒子与加性光晕；未添加会影响读数的后期景深。
