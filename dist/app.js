import * as THREE from './vendor/three.module.js';
import {calculate,defaults,defaultLimits,assess,scanAll,integrate,toDb,toLin,DF,EDGE} from './model.js';
const $=id=>document.getElementById(id);
let params={...defaults},limits=defaultLimits.map(s=>({...s})),chapter=0,view='3d',reading=false,center=14,bw=1,auto=false;
let manualClock=new URLSearchParams(location.search).has('render'),focusKind='',integrationVisible=false,integrationProgress=1;
const cameraTarget=new THREE.Vector3(0,2.1,0);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let data=calculate(params,true),allRows=scanAll(data,limits),dirty=true,toastTimer;
const chapters=[
 ['理想信号与频谱边界','信道之外，仍有能量。','青色结构占据主信道，透明切面标出 ±10 MHz 信道边缘。OBUE 关注边缘之外规定区域内的额外发射。','THE SPECTRAL FRONTIER'],
 ['非线性造成的谱再生','峰值被压缩，能量向外生长。','包络峰值撞上功放的软饱和区，产生失真和频谱再生。增加驱动不仅改变高度，还改变边缘外能量的分布。','WHEN THE AMPLIFIER BENDS'],
 ['扫描窗口如何测量','测量一段频谱，而非一个点。','曲线高度是功率谱密度 dBm/MHz；扫描窗把带宽内的 mW 相加，结果是 dBm。移动窗口或切换带宽，看读数如何变化。','COLLECT THE ENERGY'],
 ['测量结果如何与限值比较','每次穿透，都必须有数值证据。','约束曲面是限值的等效密度展示；局部红色由窗口总功率超限触发。点击红色测量标记或下方记录，查看偏移、带宽与裕量。','MEET THE CONSTRAINT'],
 ['通过回退、线性化和滤波改善','改变原因，才会改变边界。','回退降低峰值驱动；线性化补偿可逆的非线性；滤波抑制带外能量。尝试回退 8 dB、开启线性化、滤波 18 dB，比较改善与输出功率代价。','SHAPE WHAT ESCAPES']
];
function toast(message){$('toast').textContent=message;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3000);}
function signed(v,d=1){return `${v>=0?'+':'−'}${Math.abs(v).toFixed(d)}`;}
function updateSlider(el){el.style.setProperty('--progress',`${100*(+el.value-+el.min)/(+el.max-+el.min)}%`);}
function recalculate(){data=calculate(params,chapter===0);allRows=scanAll(data,limits);dirty=true;updateNumerics();updateTable();if(worldReady)rebuild();}
function setChapter(i){chapter=Math.min(4,Math.max(0,i));const c=chapters[chapter];$('sceneIndex').textContent=`0${chapter+1} / 05`;$('sceneTag').textContent=c[3];$('chapterCount').innerHTML=`0${chapter+1}<span>/05</span>`;$('chapterEyebrow').textContent=c[0];$('chapterTitle').textContent=c[1];$('chapterText').textContent=c[2];document.querySelectorAll('[data-scene]').forEach(el=>{el.classList.toggle('active',+el.dataset.scene===chapter);el.setAttribute('aria-current',+el.dataset.scene===chapter?'step':'false');});$('prev').disabled=chapter===0;$('next').disabled=chapter===4;$('scanReadout').hidden=chapter<2;$('measurementControls').hidden=chapter<2;$('comparison').hidden=chapter<3;$('waveJourney').hidden=chapter!==1;document.body.classList.toggle('is-measuring',chapter>=2);$('controlNote').textContent=chapter===0?'第一幕采用线性参考，进入第二幕启用非线性功放。':chapter===4?'共同观察：谱再生减少，也可能牺牲输出功率。':'改变驱动与回退，看频谱形状如何联动。';auto=false;updateAutoButton();recalculate();resize();}
function updateNumerics(){
 for(const key of ['power','backoff','filter']){const el=$(key);$(key+'Out').innerHTML=`${Number(el.value)} <small>${key==='power'?'dBm':'dB'}</small>`;updateSlider(el);}
 $('actualPower').textContent=`${data.actual.toFixed(1)} dBm`;
 $('scanPosition').value=center;$('scanPositionOut').textContent=`${signed(center)} MHz`;updateSlider($('scanPosition'));
 $('axisNote').hidden=chapter<3;$('axisNote').textContent=`曲面纵轴：PSD / dBm/MHz；窗口功率与限值以 P/BW 投影为等效密度。\n实际判定：测量面板的 dBm 读数 + 规定带宽（当前 ${bw} MHz）。`;
 const r=assess(data,center,bw,limits);$('measured').innerHTML=`${r.value.toFixed(1).replace('-','−')} <small>dBm</small>`;
 $('offsetValue').textContent=r.offset>=0?`${r.offset.toFixed(1)} MHz`:'信道内';$('bandwidthValue').textContent=bw<1?`${bw*1000} kHz`:`${bw.toFixed(2)} MHz`;
 $('limitValue').textContent=r.valid?`${r.limit.toFixed(1)} dBm`:'不适用';$('marginValue').textContent=r.valid?`${signed(r.margin)} dB`:'不可判定';
 $('verdict').textContent=r.valid?(r.pass?'满足当前示意限值':'超出当前示意限值'):'当前窗口不可判定';$('verdict').className='verdict '+(r.valid?(r.pass?'':'fail'):'na');
 $('sampleNote').textContent=r.valid?'裕量 = 限值 − 测得功率；正值表示满足当前示意约束。':Math.abs(center)-bw/2<EDGE?'窗口覆盖主信道，不能用带外限值判定。':!r.seg?'窗口跨分段边界，或超出示意测量范围。':`本段要求 ${r.seg.bw} MHz 带宽；当前带宽仅演示功率积分。`;
 let inPeak=0,outPeak=0;for(let i=0;i<data.waveform.input.length;i++){inPeak=Math.max(inPeak,Math.abs(data.waveform.input[i]));outPeak=Math.max(outPeak,Math.abs(data.waveform.output[i]));}$('compression').textContent=chapter===0?'线性参考':params.dpd?'限幅逆模型':`峰值压缩 ${(20*Math.log10(inPeak/outPeak)).toFixed(1)} dB`;
 drawWave('waveInput',data.waveform.input,'#85f1e0');drawWave('waveOutput',data.waveform.output,'#f4bb76');
 if(worldReady)updateWindow();if(integrationVisible)updateIntegration(integrationProgress);dirty=true;
}
function drawWave(id,wave,color,shift=0){const canvas=$(id),ctx=canvas.getContext('2d'),w=canvas.clientWidth||180,h=40;canvas.width=w*2;canvas.height=h*2;ctx.scale(2,2);let peak=1;for(const v of data.waveform.input)peak=Math.max(peak,Math.abs(v));const scale=17/peak;ctx.strokeStyle='#29453e';ctx.beginPath();ctx.moveTo(0,20);ctx.lineTo(w,20);ctx.stroke();ctx.strokeStyle=color;ctx.lineWidth=1;ctx.beginPath();for(let i=0;i<160;i++){const x=i/159*w,y=20-wave[(i+shift)%wave.length]*scale;i?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.stroke();}
function selectReading(r){center=r.center;bw=r.bw;$('mbw').value=bw;if(!$('mbw').value){const option=new Option(`${bw} MHz（配置值）`,bw);$('mbw').add(option);$('mbw').value=bw;}auto=false;updateAutoButton();updateNumerics();}
function updateTable(){const rows=[];for(const side of [-1,1])for(let s=0;s<limits.length;s++){const candidates=allRows.filter(r=>Math.sign(r.center)===side&&r.seg===limits[s]);if(candidates.length)rows.push(candidates.reduce((a,b)=>a.margin<b.margin?a:b));}
 $('results').replaceChildren();for(const r of rows){const tr=document.createElement('tr');tr.className=r.pass?'pass-row':'fail-row';tr.tabIndex=0;tr.setAttribute('aria-label',`选择 ${signed(r.center)} MHz 测量位置`);tr.innerHTML=`<td>${r.center<0?'左':'右'} ${r.offset.toFixed(1)} MHz</td><td>${r.bw} MHz</td><td>${r.value.toFixed(2)} dBm</td><td>${r.limit.toFixed(1)} dBm</td><td>${signed(r.margin,2)} dB</td><td>${r.pass?'✓ 满足':'! 超限'}</td>`;const click=()=>{selectReading(r);$('world').scrollIntoView({behavior:reduced?'auto':'smooth',block:'center'});};tr.addEventListener('click',click);tr.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();click();}});$('results').append(tr);}}
for(const key of ['power','backoff','filter'])$(key).addEventListener('input',e=>{params[key]=+e.target.value;recalculate();});
$('dpd').addEventListener('change',e=>{params.dpd=e.target.checked;recalculate();});
$('reset').addEventListener('click',()=>{params={...defaults};for(const key of ['power','backoff','filter'])$(key).value=params[key];$('dpd').checked=false;limits=defaultLimits.map(s=>({...s}));center=14;bw=1;$('mbw').value='1';auto=false;updateAutoButton();recalculate();toast('已恢复模型、窗口与示意限值');});
document.querySelectorAll('[data-scene]').forEach(el=>el.addEventListener('click',()=>setChapter(+el.dataset.scene)));$('prev').addEventListener('click',()=>setChapter(chapter-1));$('next').addEventListener('click',()=>setChapter(chapter+1));$('begin').addEventListener('click',()=>setChapter(2));
document.addEventListener('keydown',e=>{if(document.body.classList.contains('video-mode')||document.querySelector('dialog[open]')||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;if(e.key==='ArrowRight')setChapter(chapter+1);if(e.key==='ArrowLeft')setChapter(chapter-1);});
$('scanPosition').addEventListener('input',e=>{center=+e.target.value;auto=false;updateAutoButton();updateNumerics();});$('mbw').addEventListener('change',e=>{bw=+e.target.value;updateNumerics();});
function updateAutoButton(){$('autoScan').textContent=auto?'Ⅱ 暂停扫描':'▷ 自动扫描';$('autoScan').setAttribute('aria-pressed',String(auto));}
$('autoScan').addEventListener('click',()=>{auto=!auto;updateAutoButton();});
$('saveScan').addEventListener('click',()=>{const r=assess(data,center,bw,limits);const text='\ufeff场景,中心相对频率_MHz,距最近边缘偏移_MHz,测量带宽_MHz,测得功率_dBm,示意限值_dBm,裕量_dB,判断,实际输出_dBm,数据说明\n'+[chapter+1,center.toFixed(2),r.offset.toFixed(2),bw,r.value.toFixed(3),r.limit??'',r.margin?.toFixed(3)??'',r.valid?(r.pass?'满足':'超限'):'不可判定',data.actual.toFixed(3),'示意模型与限值；不是3GPP认证结果'].join(',')+'\n';const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='OBUE-示意窗口读数.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);toast('当前窗口读数已导出，单位与示意标注已保留');});
for(const id of ['modelInfo','footerModel'])$(id).addEventListener('click',()=>{auto=false;updateAutoButton();$('infoDialog').showModal();});
document.querySelectorAll('.dialog-close,.dialog-done').forEach(el=>el.addEventListener('click',()=>el.closest('dialog').close()));
document.querySelectorAll('dialog').forEach(el=>el.addEventListener('click',e=>{if(e.target===el){const r=el.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)el.close();}}));
$('limitEditor').addEventListener('click',()=>{$('limitInputs').innerHTML=limits.map((s,i)=>`<div class="limit-row"><span>${s.start}–${s.end} MHz</span><label>限值 / dBm<input aria-label="第${i+1}段限值" id="l${i}" type="number" min="-70" max="30" step=".5" value="${s.limit}"></label><label>带宽 / MHz<input aria-label="第${i+1}段带宽" id="b${i}" type="number" min=".1" max="5" step=".1" value="${s.bw}"></label></div>`).join('');$('limitsDialog').showModal();});
$('applyLimits').addEventListener('click',()=>{const next=limits.map((s,i)=>({...s,limit:+$('l'+i).value,bw:+$('b'+i).value}));if(next.some(s=>!Number.isFinite(s.limit)||s.limit< -70||s.limit>30||!Number.isFinite(s.bw)||s.bw<.1||s.bw>5)){toast('请填写 −70 至 30 dBm 限值、0.1 至 5 MHz 带宽');return;}limits=next;$('limitsDialog').close();recalculate();toast('已应用自定义示意限值；不构成标准认证');});
function changeView(v){view=v;document.body.classList.toggle('is-2d',v==='2d');$('world').hidden=v==='2d';$('spectrum2d').hidden=v==='3d';$('plotLabels').hidden=v==='2d';$('view3d').classList.toggle('active',v==='3d');$('view2d').classList.toggle('active',v==='2d');$('view3d').setAttribute('aria-pressed',String(v==='3d'));$('view2d').setAttribute('aria-pressed',String(v==='2d'));$('worldHint').textContent=v==='3d'?'拖动旋转空间 · 滚轮缩放 · 频率轴单位 MHz':'点击频谱移动窗口 · 阴影面积对应窗口积分';dirty=true;resize();}
$('view3d').addEventListener('click',()=>changeView('3d'));$('view2d').addEventListener('click',()=>changeView('2d'));
$('readMode').addEventListener('click',()=>{reading=!reading;document.body.classList.toggle('is-reading',reading);$('readMode').setAttribute('aria-pressed',String(reading));$('readMode').querySelector('span').textContent=reading?'清晰模式已开':'清晰模式';if(worldReady)rebuild();dirty=true;});
$('fullscreen').addEventListener('click',async()=>{try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen();}catch{toast('当前浏览器不支持全屏，可使用浏览器全屏快捷键');}});

// Spatial coordinates are shared by every surface, axis and measurement marker.
const X=.16,HEIGHT=.047,BASE=-65,DEPTH=3.4;
const yOf=db=>Math.max(0,Math.min(5.1,(db-BASE)*HEIGHT));
let renderer,scene,camera,energy,scanGroup,maskGroup,measureGroup,focusGroup,particles,material,worldReady=false,viewport;
let cameraYaw=.36,cameraPitch=.49,cameraRadius=17,drag=null,clickStart=null,animationT=0;
const labels=[],hitMarkers=[],raycaster=new THREE.Raycaster();
const timeUniform={value:0};
const lineMaterial=color=>new THREE.LineBasicMaterial({color,transparent:true,opacity:.55});
function line(points,color,opacity=1){const obj=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points.map(p=>new THREE.Vector3(...p))),new THREE.LineBasicMaterial({color,transparent:true,opacity}));return obj;}
function cleanup(group){while(group.children.length){const obj=group.children.pop();obj.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>{if(m!==material)m.dispose();});}});obj.parent=null;}}
function spectrumAt(f){const pos=(f+40)/DF,index=Math.min(data.smooth.length-2,Math.max(0,Math.floor(pos))),t=pos-index;return data.smooth[index]*(1-t)+data.smooth[index+1]*t;}
function label(text,point,cls=''){const el=document.createElement('span');el.className='plot-label '+cls;el.textContent=text;$('plotLabels').append(el);labels.push({el,point:new THREE.Vector3(...point)});}
function buildSurface(){
 const segs=640,rows=32,positions=[],colors=[],uvs=[],indices=[];
 for(let z=0;z<=rows;z++)for(let i=0;i<=segs;i++){const f=-40+i*80/segs,db=spectrumAt(f),depth=(z/rows-.5)*DEPTH;
  // Depth is display extrusion only: it never changes the PSD value.
  positions.push(f*X,yOf(db),depth);const color=new THREE.Color(Math.abs(f)<10?'#75f8e3':'#e7a861');colors.push(color.r,color.g,color.b);uvs.push(i/segs,z/rows);
 }
 for(let z=0;z<rows;z++)for(let i=0;i<segs;i++){const a=z*(segs+1)+i,b=a+segs+1;indices.push(a,b,a+1,b,b+1,a+1);}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));geo.setIndex(indices);geo.computeVertexNormals();
 energy.add(new THREE.Mesh(geo,material));
 for(const depth of [-DEPTH/2,DEPTH/2]){const p=[],uv=[],c=[],ind=[];for(let i=0;i<=segs;i++){const f=-40+i*80/segs,db=spectrumAt(f);p.push(f*X,0,depth,f*X,yOf(db),depth);uv.push(i/segs,0,i/segs,1);const col=new THREE.Color(Math.abs(f)<10?'#54dccc':'#daa05a');c.push(col.r,col.g,col.b,col.r,col.g,col.b);if(i<segs){const a=i*2;ind.push(a,a+1,a+2,a+1,a+3,a+2);}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(ind);g.computeVertexNormals();energy.add(new THREE.Mesh(g,material));}
 for(let r=0;r<20;r++){const z=-DEPTH/2+r/(19)*DEPTH,points=[];for(let i=0;i<=segs;i++){const f=-40+i*80/segs;points.push([f*X,yOf(spectrumAt(f))+.008,z]);}energy.add(line(points,r%4===0?'#86ffef':'#3f9c93',reading?.22:.34));}
 // Ordered ribs inside the channel; sparser filaments in the outer region.
 for(let f=-38;f<39;f+=.3){const inside=Math.abs(f)<10,h=yOf(spectrumAt(f));if(h>.03){energy.add(line([[f*X,0,DEPTH/2],[f*X,h,DEPTH/2],[f*X,h,-DEPTH/2]],inside?'#6effe6':'#e9a65d',inside?.18:.14));}}
 const count=reading?1600:4200,pos=new Float32Array(count*3),col=new Float32Array(count*3),phases=new Float32Array(count);let seed=612;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<count;i++){const f=i<count*.75?(random()-.5)*18:(random()-.5)*76,h=yOf(spectrumAt(f));pos[i*3]=f*X;pos[i*3+1]=random()*h;pos[i*3+2]=(random()-.5)*DEPTH;const c=new THREE.Color(Math.abs(f)<10?'#94ffe9':'#efb46b');col.set([c.r,c.g,c.b],i*3);phases[i]=random();}
 const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pos,3));pg.setAttribute('color',new THREE.BufferAttribute(col,3));pg.setAttribute('phase',new THREE.BufferAttribute(phases,1));
 const pm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexColors:true,blending:THREE.AdditiveBlending,uniforms:{time:timeUniform,quiet:{value:reading||reduced?1:0}},vertexShader:`attribute float phase; varying vec3 vColor; uniform float time; uniform float quiet; varying float vPhase; void main(){vColor=color;vPhase=phase;vec3 p=position;p.z+=quiet<.5?sin(time*.55+phase*6.283)*.035:0.;vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=(1.4+mod(phase*11.,2.))*36./max(1.,-mv.z);gl_Position=projectionMatrix*mv;}`,fragmentShader:`varying vec3 vColor;varying float vPhase;uniform float time;uniform float quiet;void main(){float d=length(gl_PointCoord-.5);float a=exp(-d*d*23.);float pulse=quiet>.5?.5:.3+.5*pow(.5+.5*sin(time*1.6+vPhase*20.),4.);gl_FragColor=vec4(vColor,a*pulse*.45);}`});particles=new THREE.Points(pg,pm);energy.add(particles);
}
function buildMask(){
 cleanup(maskGroup);cleanup(measureGroup);hitMarkers.length=0;if(chapter<3)return;
 for(const side of [-1,1])for(const s of limits){const x1=side*(EDGE+s.start)*X,x2=side*(EDGE+s.end)*X,h=yOf(s.limit-10*Math.log10(s.bw));const g=new THREE.PlaneGeometry(Math.abs(x2-x1),DEPTH+1.4);g.rotateX(-Math.PI/2);const m=new THREE.MeshBasicMaterial({color:'#d5dab5',transparent:true,opacity:reading?.055:.08,side:THREE.DoubleSide,depthWrite:false});const plane=new THREE.Mesh(g,m);plane.position.set((x1+x2)/2,h,0);maskGroup.add(plane);for(const z of [-2.35,2.35])maskGroup.add(line([[x1,h,z],[x2,h,z]],'#cad1ac',.7));for(const x of [x1,x2])maskGroup.add(line([[x,h,-2.35],[x,h,2.35]],'#b7c399',.32));}
 // Project integrated measurements, not individual PSD peaks, onto the common PSD-equivalent axis.
 for(const side of [-1,1])for(const s of limits){const rows=allRows.filter(r=>Math.sign(r.center)===side&&r.seg===s);const points=rows.map(r=>[r.center*X,yOf(r.value-10*Math.log10(r.bw)),2.36]);if(points.length)measureGroup.add(line(points,'#efbf7a',.85));
  rows.forEach((r,i)=>{if(r.pass||i%6!==0)return;const yh=yOf(r.value-10*Math.log10(r.bw)),yl=yOf(r.limit-10*Math.log10(r.bw));measureGroup.add(line([[r.center*X,yl,2.36],[r.center*X,yh,2.36]],'#ff6e66',.8));const sphere=new THREE.Mesh(new THREE.SphereGeometry(.045,7,5),new THREE.MeshBasicMaterial({color:'#ff8276'}));sphere.position.set(r.center*X,yh,2.36);sphere.userData.reading=r;measureGroup.add(sphere);hitMarkers.push(sphere);});
 }
}
function rebuild(){cleanup(energy);buildSurface();buildMask();updateWindow();}
function updateWindow(){
 cleanup(scanGroup);if(chapter<2)return;
 const result=assess(data,center,bw,limits),colour=result.valid&&!result.pass?'#ff8a76':'#a1e8cb',x=center*X,width=bw*X,top=5.2;
 const box=new THREE.Mesh(new THREE.BoxGeometry(Math.max(width,.015),top,DEPTH+.4),new THREE.MeshBasicMaterial({color:colour,transparent:true,opacity:reading?.035:.07,depthWrite:false}));box.position.set(x,top/2,0);scanGroup.add(box);
 const edges=new THREE.LineSegments(new THREE.EdgesGeometry(box.geometry),new THREE.LineBasicMaterial({color:colour,transparent:true,opacity:.7}));edges.position.copy(box.position);scanGroup.add(edges);
 const y=yOf(result.value-10*Math.log10(bw));scanGroup.add(line([[x,0,2.6],[x,y,2.6],[x+.25,y,2.6]],colour,.95));const dot=new THREE.Mesh(new THREE.SphereGeometry(.065,10,8),new THREE.MeshBasicMaterial({color:colour}));dot.position.set(x,y,2.6);scanGroup.add(dot);
}
function initWorld(){
 try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setClearColor('#090e12',0);renderer.outputColorSpace=THREE.SRGBColorSpace;$('world').append(renderer.domElement);$('loading').remove();}
 catch(error){$('loading').textContent='WebGL 不可用；切换二维频谱继续实验';toast('WebGL 不可用，二维测量仍可完整使用');changeView('2d');return;}
 scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(36,1,.1,100);
 energy=new THREE.Group();maskGroup=new THREE.Group();scanGroup=new THREE.Group();measureGroup=new THREE.Group();focusGroup=new THREE.Group();scene.add(energy,maskGroup,scanGroup,measureGroup,focusGroup);
 material=new THREE.ShaderMaterial({vertexColors:true,transparent:true,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{time:timeUniform,quiet:{value:0}},vertexShader:`varying vec3 vColor;varying vec2 vUv;varying vec3 vNormal;varying vec3 vView;void main(){vColor=color;vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vNormal=normalize(normalMatrix*normal);vView=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,fragmentShader:`varying vec3 vColor;varying vec2 vUv;varying vec3 vNormal;varying vec3 vView;uniform float time;uniform float quiet;float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}void main(){float f=pow(1.-abs(dot(normalize(vNormal),normalize(vView))),2.);float flow=pow(.5+.5*sin(vUv.y*130.-time*.65),20.);float ribs=pow(.5+.5*sin(vUv.x*1300.),26.);float n=hash(floor(vUv*vec2(500.,100.)));float a=.06+f*.25+flow*.035+ribs*.09;float pulse=quiet>.5?1.:.91+.09*sin(time*.9+vUv.x*6.);gl_FragColor=vec4(vColor*(.65+f*.8+n*.14)*pulse,a*(quiet>.5?.6:1.));}`});
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(13.5,8),new THREE.MeshBasicMaterial({color:'#173236',transparent:true,opacity:.18,side:THREE.DoubleSide}));floor.rotation.x=-Math.PI/2;floor.position.y=-.025;scene.add(floor);
 for(let f=-40;f<=40;f+=5)scene.add(line([[f*X,0,-3.2],[f*X,0,3.2]],Math.abs(f)===10?'#6cbaaf':'#315c5b',Math.abs(f)===10?.7:.3));
 for(let z=-3;z<=3;z+=.5)scene.add(line([[-6.4,0,z],[6.4,0,z]],'#315c5b',.3));
 for(const f of [-10,10]){const plane=new THREE.Mesh(new THREE.PlaneGeometry(DEPTH+.2,5.0),new THREE.MeshBasicMaterial({color:'#8becdd',transparent:true,opacity:.045,side:THREE.DoubleSide,depthWrite:false}));plane.rotation.y=Math.PI/2;plane.position.set(f*X,2.5,0);scene.add(plane);scene.add(line([[f*X,0,1.8],[f*X,4.95,1.8],[f*X,4.95,-1.8],[f*X,0,-1.8]],'#93e4d2',.35));label(f<0?'信道左边缘':'信道右边缘',[f*X,5.16,1.8],'edge');}
 scene.add(line([[-6.9,0,2.5],[6.9,0,2.5]],'#84a69c',.5));scene.add(line([[-6.9,0,2.5],[-6.9,4.85,2.5]],'#84a69c',.5));
 for(let f=-40;f<=40;f+=10){scene.add(line([[f*X,0,2.45],[f*X,0,2.6]],'#94b5a8',.6));label(f===0?'f꜀':signed(f,0),[f*X,-.17,2.7]);}
 for(const db of [-60,-40,-20,0,20]){scene.add(line([[-6.98,yOf(db),2.5],[-6.78,yOf(db),2.5]],'#81a69b',.5));label(String(db),[-7.23,yOf(db),2.5],'power');}label('PSD · dBm/MHz',[-6.75,5.12,2.5],'power');label('f − f꜀ · MHz',[6.75,-.2,2.75],'power');
 // Low-frequency glow is selective: additive sprite halos are restricted to the energy footprint.
 const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=128;const ctx=glowCanvas.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64);grad.addColorStop(0,'rgba(90,235,218,.45)');grad.addColorStop(.35,'rgba(45,143,150,.13)');grad.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);const texture=new THREE.CanvasTexture(glowCanvas);const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:.6}));sprite.position.set(0,1.5,0);sprite.scale.set(11,8,1);sprite.name='halo';scene.add(sprite);
 const c=renderer.domElement;c.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,yaw:cameraYaw,pitch:cameraPitch};clickStart={x:e.clientX,y:e.clientY};c.setPointerCapture(e.pointerId);});c.addEventListener('pointermove',e=>{if(drag){cameraYaw=drag.yaw+(e.clientX-drag.x)*.004;cameraPitch=Math.min(.95,Math.max(.15,drag.pitch+(e.clientY-drag.y)*.003));dirty=true;}});c.addEventListener('pointerup',e=>{if(clickStart&&Math.hypot(e.clientX-clickStart.x,e.clientY-clickStart.y)<6&&chapter>=3){const rect=c.getBoundingClientRect(),px=e.clientX-rect.left,py=rect.height-(e.clientY-rect.top);raycaster.setFromCamera(new THREE.Vector2((px-viewport.x)/viewport.width*2-1,(py-viewport.y)/viewport.height*2-1),camera);const hits=raycaster.intersectObjects(hitMarkers);if(hits.length){selectReading(hits[0].object.userData.reading);toast('已选中真实超限测量点');}}drag=null;clickStart=null;});c.addEventListener('pointercancel',()=>drag=null);c.addEventListener('wheel',e=>{e.preventDefault();cameraRadius=Math.min(24,Math.max(12,cameraRadius+e.deltaY*.005));dirty=true;},{passive:false});
 worldReady=true;rebuild();resize();
}
function resize(){
 const rect=$('theater')?.getBoundingClientRect()??document.querySelector('.theater').getBoundingClientRect(),w=rect.width,h=rect.height,mobile=w<=760;
 if(renderer){renderer.setSize(w,h);viewport=document.body.classList.contains('video-mode')?{x:w*.21,y:195,width:w*.69,height:h-205}:mobile?(chapter>=2?{x:0,y:325,width:w,height:h-565}:chapter===1?{x:0,y:215,width:w,height:h-500}:{x:0,y:86,width:w,height:h-395}):{x:w*.20,y:50,width:w*.80,height:h-73};camera.fov=mobile?46:36;camera.aspect=viewport.width/viewport.height;camera.updateProjectionMatrix();}
 const cv=$('spectrum2d');cv.width=w*Math.min(devicePixelRatio,2);cv.height=h*Math.min(devicePixelRatio,2);cv.style.width=w+'px';cv.style.height=h+'px';dirty=true;drawWave('waveInput',data.waveform.input,'#85f1e0');drawWave('waveOutput',data.waveform.output,'#f4bb76');
}
let plotRect;
function draw2D(){
 const canvas=$('spectrum2d'),ctx=canvas.getContext('2d'),w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio,2);ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
 const mobile=w<=760,film=document.body.classList.contains('video-mode');plotRect=film?{x:430,y:210,w:w-890,h:425}:mobile?{x:48,y:255,w:w-75,h:chapter>=2?200:335}:{x:Math.max(330,w*.29),y:118,w:w-Math.max(330,w*.29)-55,h:chapter===0?350:240};
 const p=plotRect,fx=f=>p.x+(f+40)/80*p.w,fy=db=>p.y+p.h-(db+65)/100*p.h;
 ctx.fillStyle='#09171bcc';ctx.fillRect(p.x,p.y,p.w,p.h);ctx.font=film?'18px "Noto Sans SC", sans-serif':'9px Consolas, monospace';
 for(let f=-40;f<=40;f+=10){ctx.strokeStyle='#294440';ctx.lineWidth=.6;ctx.beginPath();ctx.moveTo(fx(f),p.y);ctx.lineTo(fx(f),p.y+p.h);ctx.stroke();ctx.fillStyle='#8ba99c';ctx.textAlign='center';ctx.fillText(f===0?'fc':signed(f,0),fx(f),p.y+p.h+18);}
 for(let db=-60;db<=30;db+=10){ctx.strokeStyle='#294440';ctx.beginPath();ctx.moveTo(p.x,fy(db));ctx.lineTo(p.x+p.w,fy(db));ctx.stroke();ctx.fillStyle='#8ba99c';ctx.textAlign='right';ctx.fillText(db,p.x-8,fy(db)+3);}
 ctx.textAlign='left';ctx.fillStyle='#adc4b5';ctx.fillText('PSD / dBm/MHz',p.x,p.y-18);ctx.textAlign='right';ctx.fillText('相对中心频率 / MHz',p.x+p.w,p.y+p.h+36);
 ctx.fillStyle='#4ecbba0c';ctx.fillRect(fx(-10),p.y,fx(10)-fx(-10),p.h);
 for(const f of [-10,10]){ctx.setLineDash([3,4]);ctx.strokeStyle='#92d4be';ctx.beginPath();ctx.moveTo(fx(f),p.y);ctx.lineTo(fx(f),p.y+p.h);ctx.stroke();ctx.setLineDash([]);ctx.textAlign='center';ctx.fillStyle='#b5deca';ctx.fillText(f<0?'左边缘 −10':'右边缘 +10',fx(f),p.y-5);}
 if(chapter>=3){for(const side of [-1,1])for(const s of limits){const x1=fx(side*(10+s.start)),x2=fx(side*(10+s.end)),y=fy(s.limit-10*Math.log10(s.bw));ctx.fillStyle='#ddd4a30a';ctx.fillRect(Math.min(x1,x2),y,Math.abs(x1-x2),p.y+p.h-y);ctx.strokeStyle='#d5d4b0';ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(x1,y);ctx.lineTo(x2,y);ctx.stroke();ctx.setLineDash([]);}}
 if(chapter>=2){const x1=fx(center-bw/2),x2=fx(center+bw/2);ctx.save();ctx.beginPath();ctx.rect(Math.max(p.x,x1),p.y,Math.max(0,Math.min(p.x+p.w,x2)-Math.max(p.x,x1)),p.h);ctx.clip();ctx.fillStyle='#a6f6d033';ctx.beginPath();ctx.moveTo(fx(-40),p.y+p.h);for(let i=0;i<data.freqs.length;i++)ctx.lineTo(fx(data.freqs[i]),fy(data.smooth[i]));ctx.lineTo(fx(40),p.y+p.h);ctx.closePath();ctx.fill();ctx.restore();ctx.strokeStyle='#bbe8cf';ctx.strokeRect(x1,p.y,x2-x1,p.h);}
 // Trace colours encode domain only; compliance uses the separate integrated-measurement trace.
 for(const range of [[-40,-10,'#eeba77'],[-10,10,'#80f5da'],[10,40,'#eeba77']]){ctx.strokeStyle=range[2];ctx.lineWidth=reading?1:1.3;ctx.beginPath();let started=false;for(let i=0;i<data.freqs.length;i++){const f=data.freqs[i];if(f<range[0]||f>range[1])continue;const x=fx(f),y=fy(data.smooth[i]);started?ctx.lineTo(x,y):ctx.moveTo(x,y);started=true;}ctx.stroke();}
 if(chapter>=3){for(const side of [-1,1])for(const s of limits){const rows=allRows.filter(r=>Math.sign(r.center)===side&&r.seg===s);ctx.lineWidth=2;for(let i=1;i<rows.length;i++){const a=rows[i-1],b=rows[i];ctx.strokeStyle=b.pass?'#aac8b7':'#ff8178';ctx.beginPath();ctx.moveTo(fx(a.center),fy(a.value-10*Math.log10(a.bw)));ctx.lineTo(fx(b.center),fy(b.value-10*Math.log10(b.bw)));ctx.stroke();}}ctx.fillStyle='#95b5a0';ctx.textAlign='left';ctx.fillText(mobile?'细：PSD  /  粗：积分等效密度  /  虚：限值等效密度':'细线：PSD  ·  粗线：积分功率等效密度  ·  虚线：限值等效密度',p.x,p.y-35);}
}
$('spectrum2d').addEventListener('click',e=>{if(chapter<2||!plotRect)return;const r=$('spectrum2d').getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,p=plotRect;if(x<p.x||x>p.x+p.w||y<p.y||y>p.y+p.h)return;const f=(x-p.x)/p.w*80-40;if(chapter>=3){const candidates=allRows.filter(r=>Math.abs(r.center-f)<.6);if(candidates.length){selectReading(candidates.reduce((a,b)=>Math.abs(a.center-f)<Math.abs(b.center-f)?a:b));return;}}center=Math.min(35,Math.max(-35,f));updateNumerics();});
let lastTime=0,scanElapsed=0;
function animate(time){requestAnimationFrame(animate);if(manualClock)return;const dt=Math.min(.05,(time-lastTime)/1000||0);lastTime=time;animationT+=dt;if(auto&&chapter>=2&&!document.hidden){scanElapsed+=dt;if(scanElapsed>.06){center+=scanElapsed*4;if(center>35)center=-35;updateNumerics();scanElapsed=0;}}renderGraphics();}
function renderGraphics(){
 if(chapter===1&&!reading&&!reduced&&!document.hidden){const shift=Math.floor(animationT*35);drawWave('waveInput',data.waveform.input,'#85f1e0',shift);drawWave('waveOutput',data.waveform.output,'#f4bb76',shift);}
 if(view==='2d'){if(dirty){draw2D();dirty=false;}return;}
 if(!worldReady||document.hidden)return;
 if(reduced&&!dirty&&!auto&&!manualClock)return;
 material.uniforms.quiet.value=reading||reduced?1:0;timeUniform.value=reading||reduced?0:animationT;
 const halo=scene.getObjectByName('halo');halo.visible=!reading;
 const radius=cameraRadius*(renderer.domElement.clientWidth<=760?1.13:1);camera.position.set(Math.sin(cameraYaw)*radius,Math.sin(cameraPitch)*radius+1.2,Math.cos(cameraYaw)*Math.cos(cameraPitch)*radius);camera.lookAt(cameraTarget);camera.updateMatrixWorld();renderer.setViewport(viewport.x,viewport.y,viewport.width,viewport.height);renderer.setScissor(viewport.x,viewport.y,viewport.width,viewport.height);renderer.setScissorTest(true);let stableOrder=0;scene.traverse(o=>{o.userData.stableOrder=stableOrder++;});renderer.setTransparentSort((a,b)=>a.groupOrder-b.groupOrder||a.renderOrder-b.renderOrder||b.z-a.z||a.object.userData.stableOrder-b.object.userData.stableOrder);renderer.render(scene,camera);
 const w=renderer.domElement.clientWidth,h=renderer.domElement.clientHeight;for(const item of labels){const p=item.point.clone().project(camera),x=viewport.x+(p.x+1)/2*viewport.width,y=h-viewport.y-(p.y+1)/2*viewport.height;item.el.style.left=x+'px';item.el.style.top=y+'px';item.el.hidden=p.z>1||x<0||x>w||y<0||y>h;}
 dirty=false;
}
window.addEventListener('resize',resize);initWorld();setChapter(0);requestAnimationFrame(animate);
// Read-only diagnostics for verification and explanation; all UI uses these same values.
window.obue={get state(){return {chapter,params:{...params},limits:limits.map(s=>({...s})),center,bw,view,actual:data.actual,reading,measurement:assess(data,center,bw,limits),failures:allRows.filter(r=>!r.pass).length};},get data(){return data;}};

// Video orchestration uses the exact same chapter, controls, DSP, geometry and draw calls as interaction.
export function applyState(s){
 const previous=JSON.stringify(params);if(s.params){params={...params,...s.params};for(const key of ['power','backoff','filter'])$(key).value=params[key];$('dpd').checked=params.dpd;}
 let moved=false;if(s.center!==undefined&&Math.abs(center-s.center)>1e-8){center=s.center;moved=true;}if(s.bw!==undefined&&bw!==s.bw){bw=s.bw;$('mbw').value=bw;moved=true;}
 if(s.chapter!==undefined&&chapter!==s.chapter)setChapter(s.chapter);else if(previous!==JSON.stringify(params))recalculate();else if(moved)updateNumerics();
 if(s.view&&view!==s.view)changeView(s.view);
 if(s.reading!==undefined&&reading!==s.reading){reading=s.reading;document.body.classList.toggle('is-reading',reading);$('readMode').setAttribute('aria-pressed',String(reading));if(worldReady)rebuild();dirty=true;}
 if(s.camera){cameraYaw=s.camera.yaw??cameraYaw;cameraPitch=s.camera.pitch??cameraPitch;cameraRadius=s.camera.radius??cameraRadius;cameraTarget.set(s.camera.targetX??0,s.camera.targetY??2.1,s.camera.targetZ??0);}
 if(s.focus!==undefined&&focusKind!==s.focus)setFocus(s.focus);
 if(s.integration!==undefined){integrationVisible=s.integration;$('integrationPanel').hidden=!integrationVisible;}
 if(s.progress!==undefined)integrationProgress=s.progress;
 if(integrationVisible)updateIntegration(integrationProgress);
 dirty=true;
}
export function renderFrameAt(t,s){manualClock=true;animationT=Math.max(0,t);auto=false;if(s)applyState(s);dirty=true;renderGraphics();return window.obue.state;}
export function setManualClock(enabled){manualClock=enabled;lastTime=performance.now();}
export function setPresentation(enabled){if(document.body.classList.contains('video-mode')===enabled)return;document.body.classList.toggle('video-mode',enabled);resize();}
export function setFocus(kind){focusKind=kind;if(!worldReady)return;cleanup(focusGroup);const regions=kind==='channel'?[[-10,10,'#8ce9dc']]:kind==='measurement'?[[-40,-10,'#eebb75'],[10,40,'#eebb75']]:kind==='operating'?[[-40,40,'#8ce9dc']]:[];
 for(const [f1,f2,color] of regions){const mesh=new THREE.Mesh(new THREE.BoxGeometry((f2-f1)*X,.10,6),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.10,depthWrite:false}));mesh.position.set((f1+f2)/2*X,-.06,0);focusGroup.add(mesh);focusGroup.add(line([[f1*X,0,3],[f2*X,0,3],[f2*X,0,-3],[f1*X,0,-3],[f1*X,0,3]],color,.9));}
 if(kind==='edges')for(const f of [-10,10])focusGroup.add(line([[f*X,0,2],[f*X,5.05,2],[f*X,5.05,-2],[f*X,0,-2]],'#b5fff0',.95));
 $('scopeNote').hidden=!kind;$('scopeNote').textContent={channel:'主信道：中心 3.500 GHz，信道带宽 20 MHz',edges:'信道边缘：3.490 / 3.510 GHz；偏移从边缘计量',operating:'工作频段示意：3.460–3.540 GHz，不是 OBUE 范围的通用定义',measurement:'琥珀范围仅为当前单载波教学测量区；真实 OBUE 域由标准和配置确定'}[kind]||'';dirty=true;
}
export function updateIntegration(progress=1){
 const p=Math.min(1,Math.max(0,progress));integrationProgress=p;const powers=Array.from({length:8},(_,i)=>toLin(integrate(data,center-bw/2+(i+.5)*bw/8,bw/8))),max=Math.max(...powers);
 $('integrationCells').replaceChildren();powers.forEach((v,i)=>{const el=document.createElement('div');el.className='integration-cell';el.style.setProperty('--bar',Math.max(3,80*v/max)+'%');el.classList.toggle('collected',p>i/8);el.innerHTML=`<i></i><span>P${i+1}</span>`;$('integrationCells').append(el);});
 const value=p>0?toLin(integrate(data,center-bw/2+bw*p/2,bw*p)):0;
 $('integrationValue').textContent=`Σ Pᵢ = ${value.toFixed(6)} mW`;$('integrationDb').textContent=p>0?`${toDb(value).toFixed(2)} dBm`:'等待累加';$('integrationProgress').value=p;
 $('integrationPanel').querySelector('p').textContent=`累加进度 ${Math.round(p*100)}%：下方为已收集部分。完整窗口读数见测量面板。先在线性 mW 域积分，再转 dBm。`;
}
const scopes=['','channel','edges','operating','measurement'];$('scopeToggle').addEventListener('click',()=>setFocus(scopes[(scopes.indexOf(focusKind)+1)%scopes.length]));
$('integrationToggle').addEventListener('click',()=>{integrationVisible=!integrationVisible;$('integrationPanel').hidden=!integrationVisible;updateIntegration(1);});
$('integrationProgress').addEventListener('input',e=>updateIntegration(+e.target.value));
window.obueAPI={applyState,renderFrameAt,setPresentation,setManualClock,setFocus,updateIntegration,get ready(){return worldReady;}};
