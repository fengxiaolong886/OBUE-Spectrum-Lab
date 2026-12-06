import {applyState,renderFrameAt,setPresentation,setManualClock} from './app.js';
import {defaults} from './model.js';
export const DURATION=120;
const $=id=>document.getElementById(id),clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
const tween=(t,a,b,from,to)=>from+(to-from)*ease((t-a)/(b-a));
const tenth=x=>Math.round(x*10)/10;
let cues=[],ready=false,playing=false,movieEnabled=false,playOrigin=0,playStart=0,lastTime=0;
const audio=$('movieAudio');
const query=new URLSearchParams(location.search);
export function stateAt(t){
 t=clamp(t,0,DURATION);const s={chapter:0,params:{...defaults},center:14,bw:1,view:'3d',reading:false,focus:'',integration:false,progress:1,camera:{yaw:.36,pitch:.49,radius:19,targetX:0,targetY:2.1,targetZ:0},headline:'边界之外',detail:'频谱边界上的能量\n从看见泄漏，到读懂合规。',relations:false,credits:false};
 if(t<12){s.camera.radius=t<4?tween(t,0,4,21,19):t<8?tween(t,4,8,19,16.5):16.5;s.camera.yaw=tween(t,4,8,.36,.44);s.camera.targetX=tween(t,4,8,0,.8);s.headline=t<6?'信号，\n为何越界？':'OBUE\n工作频段无用发射';s.detail='有用信号有边界。\n额外能量可能进入邻近频率。';}
 else if(t<30){s.focus=t<16?'channel':t<20?'edges':t<24?'operating':'measurement';s.camera.radius=19;s.camera.yaw=.36;s.headline={channel:'信号\n占据哪里？',edges:'边缘\n从哪里算？',operating:'工作频段\n≠ 测量范围',measurement:'OBUE\n检查哪里？'}[s.focus];s.detail=s.focus==='measurement'?'适用频率范围由标准和配置确定。\n不能等同于所有信道外发射。':'中心 3.500 GHz\n信道带宽 20 MHz\n工作频段仅为示意坐标。';}
 else if(t<52){s.chapter=1;s.params.backoff=t<32?8:t<36?tenth(tween(t,32,36,8,3)):t<46.3?3:t<50.2?tenth(tween(t,46.3,50.2,3,8)):8;s.camera.radius=19;s.camera.yaw=.36;s.headline=t<36?'峰值，\n被压缩了。':t<41?'谱再生\n从边缘生长':t<46.3?'成因\n不止一种':t<50.2?'给峰值\n留出空间':'改善，\n也有代价';s.detail=t<41?'同一输入 → Rapp 非线性功放 → FFT\np = 2，无记忆效应的教学模型。':t<46.3?'功放再生与独立窄带泄漏分开建模。\n不是把所有频点等比例变亮。':'增加回退：3 → 8 dB\n减少谱再生，同时降低实际输出。';}
 else if(t<78){s.chapter=2;s.reading=true;s.camera.radius=19;s.center=t<57.3?tween(t,52,57.3,11.2,14):14;s.view=t<57.6?'3d':'2d';s.bw=t>=68.4&&t<72.2?.1:1;s.integration=t>=62.9&&t<68.4;s.progress=tween(t,62.9,66.2,0,1);s.headline=t<57.6?'窗口，\n收集一段功率':t<62.9?'曲线高度\n≠ 窗口功率':t<68.4?'先加毫瓦，\n再取对数':t<73.4?'改变带宽，\n读数也改变':'数值 · 单位\n带宽一起看';s.detail=t<62.9?'纵轴：功率谱密度 dBm/MHz\n窗口：带宽内积分功率 dBm':t<68.4?'相同窗口分成八段，\n按真实覆盖累加线性功率。':t<73.4?'100 kHz 仅演示积分。\n本段示意限值规定使用 1 MHz，\n带宽不匹配时不作判定。':'恢复规定的 1 MHz 测量带宽。\n偏移是窗口中心到最近边缘的距离。';}
 else if(t<103){s.chapter=t<88.2?3:4;s.reading=true;s.camera.radius=19;s.center=14;s.bw=1;s.params.backoff=t<88.2?3:t<91.8?tenth(tween(t,88.2,91.8,3,8)):8;s.params.dpd=t>=92.6;s.params.filter=t<97.4?0:t<100.8?Math.round(tween(t,97.4,100.8,0,18)):18;s.headline=t<83.8?'在这里，\n能量穿透约束':t<88.2?'超出\n约 6.7 dB':t<92.6?'先回退：\n降低驱动':t<97.4?'再线性化：\n补偿失真':'再滤波：\n抑制带外能量';s.detail=t<88.2?'测得 −5.3 dBm · 限值 −12.0 dBm\n1 MHz 带宽 · 中心 +14 MHz\n只针对当前示意限值。':t<92.6?'比较条件保持不变。\n输出功率下降；独立泄漏可能保留。':t<97.4?'限幅逆模型 DPD，属于理想化演示。\n真实实现有复杂度与性能边界。':'示意抑制强度 0 → 18 dB\n实际滤波器还涉及损耗、\n过渡带与实现代价。';}
 else{s.chapter=4;s.params={...defaults,backoff:8,dpd:true,filter:18};s.reading=t<113.6;s.relations=t<113.6;s.credits=t>=113.6;s.camera.radius=t<113.6?19:tween(t,113.6,117.2,19,21);s.camera.yaw=.36;s.headline=t<113.6?'同一频谱，\n不同的提问':'边界之外\n读懂发射合规';s.detail=t<113.6?'OBUE、ACLR 与杂散发射，\n具有不同定义与评价方法。':'范围 → 测量条件 → 适用限值\n发射端频谱合规指标，\n不直接代表网速或覆盖能力。';}
 return s;
}
export function renderAtTime(t){
 if(!ready)throw new Error('Await movie.ready before rendering');t=clamp(t,0,DURATION);const s=stateAt(t);setPresentation(true);movieEnabled=true;$('movieOverlay').hidden=false;document.body.classList.toggle('show-relations',s.relations);document.body.classList.toggle('show-integration',s.integration);const state=renderFrameAt(t,s);
 $('movieHeadline').textContent=s.headline;$('movieHeadline').style.opacity=t<6?ease((t-2.4)/1.4):1;$('movieDetail').textContent=s.detail;$('movieDetail').style.opacity=t<6?ease((t-3.4)/1.4):1;
 $('movieParameters').innerHTML=`<span>标称输出<b>${s.params.power.toFixed(1)} dBm</b></span><span>功放回退<b>${s.params.backoff.toFixed(1)} dB</b></span><span>带外滤波<b>${s.params.filter.toFixed(0)} dB</b></span><span>理想化 DPD<b>${s.params.dpd?'开启':'关闭'}</b></span><span>实际输出<b>${state.actual.toFixed(1)} dBm</b></span>`;
 $('movieHeadline').style.fontSize=s.headline.includes('工作频段无用发射')?'38px':'';
 $('movieDetail').style.top=($('movieHeadline').getBoundingClientRect().bottom+25)+'px';
 $('movieParameters').hidden=t<30||s.relations||s.integration;
 $('movieAssumptions').innerHTML='<span>示意配置 / 演示数据 / 非设备认证</span><span>OFDM + Rapp p = 2 · 无功放记忆效应</span>';
 $('movieCredits').hidden=!s.credits;$('movieCredits').innerHTML='概念依据：3GPP TS 38.104 V18.6.0（Release 18），§6.6.3 / §6.6.4 / §6.6.5<br>教学背景：NR 概念 · FR1 · BS type 1-C · Wide Area；20 MHz / 3.500 GHz 为示意坐标<br>可配置示意限值 −12 / −20 / −28 dBm，规定带宽 1 MHz；不构成真实设备合规结论';
 const cue=cues.find(c=>t>=c.start&&t<c.end);$('movieSubtitle').textContent=cue?.subtitle||'';$('movieSeek').value=t;$('movieTime').textContent=`${Math.floor(t/60).toString().padStart(2,'0')}:${Math.floor(t%60).toString().padStart(2,'0')}`;lastTime=t;
 return {time:t,...state,scope:s.focus,subtitle:cue?.text||'',camera:s.camera,integrationProgress:s.progress};
}
async function startPlayback(time=0){await readyPromise;setPresentation(true);$ ('movieOverlay').hidden=false;movieEnabled=true;audio.currentTime=clamp(time,0,119.99);playStart=audio.currentTime;playOrigin=performance.now();try{await audio.play();}catch{audio.pause();}playing=true;setManualClock(true);$('moviePlay').textContent='Ⅱ 暂停';renderAtTime(time);}
function pausePlayback(){playing=false;audio.pause();$('moviePlay').textContent='▷ 播放';}
function exitPlayback(){pausePlayback();movieEnabled=false;$('movieOverlay').hidden=true;document.body.classList.remove('show-relations','show-integration');setPresentation(false);applyState({chapter:0,params:defaults,center:14,bw:1,view:'3d',reading:false,focus:'',integration:false,camera:{yaw:.36,pitch:.49,radius:17}});setManualClock(false);window.scrollTo(0,0);}
function clock(now){requestAnimationFrame(clock);if(!playing||!movieEnabled||!ready)return;const time=audio.paused?playStart+(now-playOrigin)/1000:audio.currentTime;renderAtTime(Math.min(time,DURATION));if(time>=DURATION)pausePlayback();}
const readyPromise=(async()=>{const r=await fetch('timed-cues.json');if(!r.ok)throw new Error('Missing narration cues');cues=await r.json();await Promise.all([document.fonts.load('500 30px "Noto Sans SC"'),document.fonts.load('700 30px "Noto Sans SC"'),document.fonts.load('500 30px "OBUE Inter"')]);await document.fonts.ready;ready=true;return true;})();
$('videoButton').addEventListener('click',()=>startPlayback(0));$('moviePlay').addEventListener('click',()=>playing?pausePlayback():startPlayback(lastTime>=120?0:lastTime));$('movieSeek').addEventListener('input',async e=>{pausePlayback();await readyPromise;const t=+e.target.value;audio.currentTime=Math.min(t,119.99);renderAtTime(t);});$('movieExit').addEventListener('click',exitPlayback);
requestAnimationFrame(clock);
window.movie={ready:readyPromise,renderAtTime,stateAt,duration:DURATION,start:startPlayback,pause:pausePlayback,exit:exitPlayback,get currentTime(){return lastTime;}};
if(query.has('render')){document.body.classList.add('recording');readyPromise.then(()=>renderAtTime(0));}else if(query.has('video')){readyPromise.then(()=>startPlayback(0));}
