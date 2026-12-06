from pathlib import Path
p=Path(__file__).resolve().parents[1]/'obue-site/dist/index.html'
s=p.read_text(encoding='utf-8')
s=s.replace('<link rel="stylesheet" href="style.css">','<link rel="stylesheet" href="style.css"><link rel="stylesheet" href="movie.css">')
s=s.replace('<button id="modelInfo"','<button id="videoButton" class="text-button">▷ 视频演示</button><button id="modelInfo"')
s=s.replace('<button id="fullscreen"','<button id="scopeToggle" class="icon-button" title="依次突出主信道、边缘、工作频段和示意测量区">▱ <span>范围层</span></button><button id="fullscreen"')
s=s.replace('<div class="scene-kicker">','<div id="scopeNote" class="scope-note" hidden></div><div class="scene-kicker">')
s=s.replace('<button class="outline" id="saveScan">','<button class="outline" id="integrationToggle">Σ 看积分</button><button class="outline" id="saveScan">')
s=s.replace('</section>\n<section id="comparison"','''</section>
<section id="integrationPanel" class="integration-panel" hidden><div class="eyebrow">LINEAR POWER INTEGRATION</div><h3>先加毫瓦，再取对数</h3><p>将同一窗口分为八段，按实际覆盖积分。不是把 dBm 相加。</p><div id="integrationCells" class="integration-cells"></div><div class="integration-sum"><b id="integrationValue"></b><span>→ 10 log₁₀ →</span><strong id="integrationDb"></strong></div><label>累加进度<input id="integrationProgress" type="range" min="0" max="1" value="1" step=".01"></label></section>
<section id="comparison"''')
s=s.replace('<script type="module" src="app.js"></script>','''<div id="movieOverlay" hidden><div id="movieHeadline"></div><div id="movieDetail"></div><div id="movieParameters"></div><div id="movieAssumptions"></div><div id="movieCredits" hidden></div><div id="movieSubtitle" aria-live="off"></div><div class="movie-controls"><button id="moviePlay">Ⅱ 暂停</button><input id="movieSeek" type="range" min="0" max="120" step=".033333" value="0"><output id="movieTime">00:00</output><button id="movieExit">返回交互 ↗</button></div></div><audio id="movieAudio" preload="auto" src="media/narration.m4a"></audio>
<script type="module" src="app.js"></script><script type="module" src="movie.js"></script>''')
s=s.replace('step=".5" value="40"','step=".1" value="40"').replace('step=".5" value="3"','step=".1" value="3"')
p.write_text(s,encoding='utf-8')
# Local deterministic fonts replace the network import for both modes.
p=p.with_name('style.css');s=p.read_text(encoding='utf-8');s='\n'.join(l for l in s.splitlines() if not l.startswith('@import'))+'\n';p.write_text(s,encoding='utf-8')
