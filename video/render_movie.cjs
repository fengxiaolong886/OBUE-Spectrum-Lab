/** Fixed-step capture of the shared interactive project. No screen recording. */
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawn,spawnSync}=require('node:child_process'),{once}=require('node:events');
function option(name,fallback){const i=process.argv.indexOf('--'+name);return i<0?fallback:process.argv[i+1];}
let playwright;try{playwright=require('playwright');}catch{playwright=require(path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));}
const root=path.resolve(__dirname,'..'),out=path.resolve(option('out',path.join(root,'video','rendered'))),url=option('url','http://127.0.0.1:4173/'),ffmpeg=option('ffmpeg',process.env.FFMPEG||'ffmpeg'),fps=30,total=3600;
(async()=>{
 fs.mkdirSync(out,{recursive:true});let server,browser;
 try{
  try{const r=await fetch(url);if(!r.ok)throw Error('HTTP '+r.status);}catch(e){if(process.argv.includes('--url'))throw e;server=spawn(process.execPath,[path.join(root,'server.mjs')],{cwd:root,stdio:'ignore',windowsHide:true});for(let i=0;i<100;i++){await new Promise(r=>setTimeout(r,100));try{if((await fetch(url)).ok)break;}catch{}}}
  browser=await playwright.chromium.launch({headless:true,channel:option('browser','msedge')});
  const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const cdp=await page.context().newCDPSession(page);
  await page.goto(url+'?render=1',{waitUntil:'networkidle'});await page.evaluate(()=>movie.ready);await page.waitForFunction(()=>obueAPI.ready);await page.evaluate(()=>document.fonts.ready);
  const manifest={width:1920,height:1080,fps,duration:120,frames:total,visualSource:'dist/app.js + dist/model.js + dist/movie.js',segments:[]};
  for(let part=0;part<6;part++){
   const file=path.join(out,`part-${part}.mp4`),count=600,start=part*count;
   if(fs.existsSync(file)&&process.argv.includes('--resume')){const probe=spawnSync(option('ffprobe','ffprobe'),['-v','error','-count_frames','-select_streams','v:0','-show_entries','stream=nb_read_frames','-of','csv=p=0',file],{encoding:'utf8',windowsHide:true});if(probe.status===0&&!probe.stderr.trim()&&probe.stdout.trim()==='600'){console.log('Reuse verified segment '+part);manifest.segments.push({part,startFrame:start,count,file});continue;}}
   const temporary=file+'.'+process.pid+'.partial.mp4';
   const encoder=spawn(ffmpeg,['-y','-hide_banner','-loglevel','warning','-f','image2pipe','-vcodec','png','-framerate','30','-i','pipe:0','-an','-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p','-r','30','-movflags','+faststart',temporary],{windowsHide:true,stdio:['pipe','ignore','pipe']});let log='';encoder.stderr.on('data',d=>{log+=d;});const completion=once(encoder,'close');
   const began=Date.now();
   for(let j=0;j<count;j++){
    const frame=start+j;await page.evaluate(t=>movie.renderAtTime(t),frame/fps);const png=Buffer.from((await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false,optimizeForSpeed:true})).data,'base64');if(!encoder.stdin.write(png))await once(encoder.stdin,'drain');
    if(j%60===0)console.log(JSON.stringify({part,frame,time:(frame/fps).toFixed(2),percent:(100*frame/total).toFixed(1),renderFps:(j/((Date.now()-began)/1000)).toFixed(1)}));
   }
   encoder.stdin.end();const [code]=await completion;if(code!==0)throw Error('ffmpeg failed '+log);if(fs.existsSync(file))fs.unlinkSync(file);fs.renameSync(temporary,file);manifest.segments.push({part,startFrame:start,count,file});fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({...manifest,errors},null,2));console.log('Completed segment '+part);
  }
  fs.writeFileSync(path.join(out,'manifest.json'),JSON.stringify({...manifest,errors},null,2));
  if(errors.length)throw Error(errors.join('\n'));console.log('DONE: 3600 fixed-step frames; audio added by compose_movie.py.');
 }finally{if(browser)await browser.close();if(server)server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
