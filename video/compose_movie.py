"""Join fixed-step rendered segments and replaceable sound; captions already rendered by project."""
from pathlib import Path
import argparse,subprocess,shutil,json
p=argparse.ArgumentParser();p.add_argument('--frames',required=True);p.add_argument('--audio',required=True);p.add_argument('--srt',required=True);p.add_argument('--out',required=True);p.add_argument('--ffmpeg',default='ffmpeg');p.add_argument('--ffprobe',default='ffprobe');a=p.parse_args()
root=Path(a.frames).resolve();listing=root/'concat.txt'
segments=[root/f'part-{i}.mp4' for i in range(6)]
assert all(s.exists() for s in segments),'Render all six segments first'
for segment in segments:
 r=subprocess.run([a.ffprobe,'-v','error','-count_frames','-select_streams','v:0','-show_entries','stream=nb_read_frames','-of','json',str(segment)],capture_output=True,text=True)
 assert r.returncode==0 and not r.stderr and json.loads(r.stdout)['streams'][0]['nb_read_frames']=='600',f'Invalid render segment: {segment}'
# FFmpeg concat quoting; explicit paths only, no shell evaluation.
listing.write_text(''.join("file '"+str(s).replace('\\','/').replace("'","'\\''")+"'\n" for s in segments),encoding='utf-8')
out=Path(a.out).resolve();out.parent.mkdir(parents=True,exist_ok=True)
subprocess.run([a.ffmpeg,'-y','-hide_banner','-loglevel','warning','-xerror','-f','concat','-safe','0','-i',str(listing),'-i',str(Path(a.audio).resolve()),'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','192k','-ar','48000','-t','120','-movflags','+faststart',str(out)],check=True)
print(out)
