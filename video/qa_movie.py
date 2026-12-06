"""Machine checks and decoded keyframes of the actual final MP4."""
from pathlib import Path
import json,subprocess,argparse,re
from PIL import Image,ImageDraw,ImageFont
p=argparse.ArgumentParser();p.add_argument('--video',required=True);p.add_argument('--out',required=True);p.add_argument('--ffmpeg',default='ffmpeg');p.add_argument('--ffprobe',default='ffprobe');a=p.parse_args();v=Path(a.video).resolve();o=Path(a.out).resolve();o.mkdir(parents=True,exist_ok=True)
def run(args):return subprocess.run(args,capture_output=True,text=True,encoding='utf-8',errors='replace')
r=run([a.ffprobe,'-v','error','-count_frames','-show_streams','-show_format','-of','json',str(v)]);assert r.returncode==0 and not r.stderr,r.stderr
info=json.loads(r.stdout);video=next(s for s in info['streams'] if s['codec_type']=='video');audio=next(s for s in info['streams'] if s['codec_type']=='audio')
assert (video['width'],video['height'],video['r_frame_rate'],video['codec_name'],video['pix_fmt'],int(video['nb_read_frames']))==(1920,1080,'30/1','h264','yuv420p',3600)
assert abs(float(info['format']['duration'])-120)<.05;assert audio['codec_name']=='aac' and audio['sample_rate']=='48000'
r=run([a.ffmpeg,'-v','error','-xerror','-i',str(v),'-map','0:v:0','-map','0:a:0','-f','null','-']);assert r.returncode==0 and not r.stderr,r.stderr
black=run([a.ffmpeg,'-hide_banner','-i',str(v),'-vf','blackdetect=d=0.1:pix_th=0.04:pic_th=0.98','-an','-f','null','-']);(o/'blackdetect.log').write_text(black.stderr,encoding='utf-8');assert not re.search(r'black_start:',black.stderr)
loud=run([a.ffmpeg,'-hide_banner','-i',str(v),'-af','loudnorm=I=-16:TP=-1.5:LRA=8:print_format=json','-vn','-f','null','-']);m=re.findall(r'\{\s*"input_i".*?\}',loud.stderr,re.S);loudness=json.loads(m[-1]) if m else {};assert float(loudness['input_i'])>-30
frames=[]
for t in [1,8,18,26,33,38,49,54,59,65,70,75,81,86,90,95,101,106,111,117,119]:
 f=o/f'{t:03}.png';r=run([a.ffmpeg,'-v','error','-ss',str(t),'-i',str(v),'-frames:v','1','-y',str(f)]);assert r.returncode==0 and f.exists();frames.append({'time':t,'path':str(f)})
thumbs=[8,26,38,54,65,70,81,90,95,101,106,117];sheet=Image.new('RGB',(1920,4*385),(8,14,17));draw=ImageDraw.Draw(sheet)
for i,t in enumerate(thumbs):
 im=Image.open(o/f'{t:03}.png').resize((640,360));x=i%3*640;y=i//3*385;sheet.paste(im,(x,y));draw.text((x+12,y+364),f't = {t} s',fill=(210,236,225))
sheet.save(o/'contact-sheet.jpg',quality=95)
report={'file':str(v),'format':info,'decodeErrors':False,'blackFramesDetected':False,'loudness':loudness,'keyframes':frames};(o/'qa.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps({'status':'PASS','duration':info['format']['duration'],'frames':video['nb_read_frames'],'loudness':loudness},ensure_ascii=False))
