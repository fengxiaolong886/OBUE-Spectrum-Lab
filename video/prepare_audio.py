"""Build a timed Chinese narration stem, quiet laboratory ambience, SRT and browser cues.
Only audio is generated here. All video graphics come from the existing browser project.
"""
from pathlib import Path
import json, wave, subprocess, numpy as np, shutil
ROOT=Path(__file__).resolve().parent
SITE=ROOT.parent
SR=48000; DURATION=120
def read_wave(path):
 with wave.open(str(path),'rb') as w:
  sr=w.getframerate(); channels=w.getnchannels(); width=w.getsampwidth(); raw=w.readframes(w.getnframes())
 assert width==2
 arr=np.frombuffer(raw,dtype='<i2').astype(np.float64)/32768
 if channels>1: arr=arr.reshape(-1,channels).mean(axis=1)
 return arr,sr
def write_wave(path,a,sr=SR):
 path.parent.mkdir(parents=True,exist_ok=True)
 with wave.open(str(path),'wb') as w:
  w.setnchannels(1 if a.ndim==1 else a.shape[1]);w.setsampwidth(2);w.setframerate(sr);w.writeframes((np.clip(a,-.99,.99)*32767).astype('<i2').tobytes())
def stamp(t):
 ms=round(t*1000);return f'{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02},{ms%1000:03}'
def wrap(text):
 # Maximum two lines. Prefer punctuation around the midpoint for natural reading.
 if len(text)<=24:return text
 midpoint=len(text)//2;cuts=[i+1 for i,c in enumerate(text) if c in '，；。' and 9<i<len(text)-8]
 cut=min(cuts,key=lambda i:abs(i-midpoint)) if cuts else midpoint
 return text[:cut]+'\n'+text[cut:]
cues=json.loads((ROOT/'narration.json').read_text(encoding='utf-8'))
speech=np.zeros(SR*DURATION,dtype=np.float64);report=[]
for i,c in enumerate(cues):
 a,sr=read_wave(ROOT/'voice-raw'/f'{i:02}.wav')
 active=np.flatnonzero(np.abs(a)>max(.002,np.max(np.abs(a))*.008))
 assert len(active)>0,'Empty voice synthesis'
 a=a[max(0,active[0]-int(sr*.035)):min(len(a),active[-1]+int(sr*.11))]
 source=ROOT/'voice-trim'/f'{i:02}.wav';write_wave(source,a,sr)
 available=c['end']-c['start'];dur=len(a)/sr;speed=max(1.,dur/(available-.06))
 assert speed<1.35,f'Voice cue {i} too rushed: {speed:.2f}'
 out=ROOT/'voice-fit'/f'{i:02}.wav';out.parent.mkdir(exist_ok=True)
 subprocess.run(['ffmpeg','-y','-loglevel','error','-i',str(source),'-af',f'atempo={speed:.8f},highpass=f=75,lowpass=f=10500','-ar',str(SR),'-ac','1',str(out)],check=True)
 fitted,_=read_wave(out);start=round(c['start']*SR);speech[start:start+len(fitted)]+=fitted
 c['end']=min(c['end'],c['start']+len(fitted)/SR+.04);c['subtitle']=wrap(c['text']);report.append({'cue':i,'rawTrimSeconds':round(dur,3),'atempo':round(speed,4),'finalSeconds':round(len(fitted)/SR,3)})
# Normalize voice independently, then mix low-volume procedural ambience and soft UI cues.
speech*=.79/max(np.max(np.abs(speech)),1e-6)
t=np.arange(SR*DURATION)/SR;fade=np.minimum(1,t/2)*np.minimum(1,(DURATION-t)/2)
bed=fade*(.005*np.sin(2*np.pi*73.416*t)+.0025*np.sin(2*np.pi*110*t)+.0016*np.sin(2*np.pi*146.832*t))
for at,freq,dur,gain in [(52,880,.13,.019),(57,740,.11,.012),(68.4,920,.12,.015),(78,330,.25,.025),(88.2,660,.16,.018),(92.6,760,.16,.015),(97.4,880,.18,.018)]:
 n=int(dur*SR);lt=np.arange(n)/SR;effect=gain*np.sin(2*np.pi*freq*lt)*np.sin(np.pi*lt/dur)**2*np.exp(-lt*8);k=int(at*SR);bed[k:k+n]+=effect
write_wave(ROOT/'narration.wav',speech);write_wave(ROOT/'ambience.wav',bed)
write_wave(ROOT/'mix-raw.wav',np.column_stack([speech+bed,speech+bed*.92]))
subprocess.run(['ffmpeg','-y','-loglevel','error','-i',str(ROOT/'mix-raw.wav'),'-af','loudnorm=I=-16:TP=-1.5:LRA=8','-ar',str(SR),str(ROOT/'mix.wav')],check=True)
(ROOT/'subtitles.srt').write_text('\n\n'.join(f'{i+1}\n{stamp(c["start"])} --> {stamp(c["end"])}\n{c["subtitle"]}' for i,c in enumerate(cues))+'\n',encoding='utf-8')
(ROOT/'timed-cues.json').write_text(json.dumps(cues,ensure_ascii=False,indent=2),encoding='utf-8')
(ROOT/'audio-report.json').write_text(json.dumps({'voice':'Microsoft Huihui Desktop, zh-CN, rate 2','duration':DURATION,'sampleRate':SR,'cues':report},ensure_ascii=False,indent=2),encoding='utf-8')
(ROOT/'旁白稿.txt').write_text('\n\n'.join(f'{c["start"]:05.1f}–{c["end"]:05.1f} 秒\n{c["text"]}' for c in cues)+'\n',encoding='utf-8')
shutil.copyfile(ROOT/'timed-cues.json',SITE/'dist'/'timed-cues.json')
(SITE/'dist'/'media').mkdir(exist_ok=True)
subprocess.run(['ffmpeg','-y','-loglevel','error','-i',str(ROOT/'mix.wav'),'-c:a','aac','-b:a','192k',str(SITE/'dist'/'media'/'narration.m4a')],check=True)
print(json.dumps({'audioSeconds':DURATION,'cueCount':len(cues),'maximumTempo':max(r['atempo'] for r in report),'maximumSubtitleLines':max(c['subtitle'].count('\n')+1 for c in cues)},ensure_ascii=False))
