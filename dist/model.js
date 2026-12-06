// Teaching model. Frequencies in MHz, bin powers in mW. No standards mask is hard-coded.
export const N=2048, FS=80, DF=FS/N, EDGE=10;
export const defaults={power:40,backoff:3,filter:0,dpd:false};
export const defaultLimits=[{start:0,end:5,bw:1,limit:-12},{start:5,end:15,bw:1,limit:-20},{start:15,end:30,bw:1,limit:-28}];
export const toDb=p=>10*Math.log10(Math.max(p,1e-20));
export const toLin=db=>10**(db/10);
export function fft(re,im,inverse=false){
 const n=re.length;
 for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]];}}
 for(let len=2;len<=n;len<<=1){const angle=(inverse?2:-2)*Math.PI/len,cr=Math.cos(angle),ci=Math.sin(angle);for(let i=0;i<n;i+=len){let wr=1,wi=0;for(let j=0;j<len/2;j++){const a=i+j,b=a+len/2,tr=re[b]*wr-im[b]*wi,ti=re[b]*wi+im[b]*wr;re[b]=re[a]-tr;im[b]=im[a]-ti;re[a]+=tr;im[a]+=ti;const nw=wr*cr-wi*ci;wi=wr*ci+wi*cr;wr=nw;}}}
 if(inverse)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n;}
}
let seed=84231;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
const symbols=Array.from({length:8},()=>{const re=new Float64Array(N),im=new Float64Array(N);for(let k=-232;k<=232;k++){if(!k)continue;const i=(k+N)%N;re[i]=rand()>.5?1:-1;im[i]=rand()>.5?1:-1;}fft(re,im,true);let rms=0;for(let i=0;i<N;i++)rms+=re[i]**2+im[i]**2;rms=Math.sqrt(rms/N);for(let i=0;i<N;i++){re[i]/=rms;im[i]/=rms;}return {re,im};});
export function calculate(params,ideal=false){
 const power=new Float64Array(N),drive=10**((params.power-43-params.backoff)/20),calibration=toLin(43);
 let waveform;
 for(const symbol of symbols){const re=new Float64Array(N),im=new Float64Array(N),input=new Float64Array(N),output=new Float64Array(N);
  for(let i=0;i<N;i++){let xr=symbol.re[i]*drive,xi=symbol.im[i]*drive;input[i]=xr;
   if(!ideal&&params.dpd){const mag=Math.hypot(xr,xi),target=Math.min(mag,.94),pred=target/(1-target**4)**.25;const scale=pred/Math.max(mag,1e-12);xr*=scale;xi*=scale;}
   const a=ideal?1:1/(1+(xr*xr+xi*xi)**2)**.25;re[i]=xr*a;im[i]=xi*a;output[i]=re[i];
  }
  if(!waveform)waveform={input,output};fft(re,im);for(let k=0;k<N;k++){const bin=(k+N/2)%N;power[bin]+=(re[k]**2+im[k]**2)*calibration/(N*N*symbols.length);}
 }
 const freqs=new Float64Array(N),psd=new Float64Array(N),smooth=new Float64Array(N);
 for(let i=0;i<N;i++){
  const f=(i-N/2)*DF,d=Math.max(Math.abs(f)-EDGE,0);freqs[i]=f;
  // Separate illustrative linear skirt and discrete leakage; neither is attributed to PA regeneration.
  const skirt=toLin(params.power-params.backoff-54)*Math.exp(-d/2.5)/(1+d*d),noise=toLin(-65);
  const spur=ideal?0:toLin(-13)*Math.exp(-.5*((f-21.2)/.085)**2)/(.085*Math.sqrt(2*Math.PI));
  const attenuation=toLin(-params.filter*(1-Math.exp(-d/3)));
  power[i]=(power[i]+(skirt+noise+spur)*DF)*attenuation;psd[i]=toDb(power[i]/DF);
 }
 // Visual trace only uses a 5-bin linear average. All integration reads the unsmoothed bin powers.
 for(let i=0;i<N;i++){let p=0,n=0;for(let j=Math.max(0,i-2);j<=Math.min(N-1,i+2);j++){p+=power[j];n++;}smooth[i]=toDb(p/(n*DF));}
 const total=power.reduce((a,b)=>a+b,0);
 return {freqs,power,psd,smooth,waveform,actual:toDb(total)};
}
export function integrate(data,center,bw){
 const low=center-bw/2,high=center+bw/2;let p=0;
 for(let i=Math.max(0,Math.floor((low+FS/2)/DF)-1);i<N&&data.freqs[i]-DF/2<high;i++){
  const overlap=Math.max(0,Math.min(high,data.freqs[i]+DF/2)-Math.max(low,data.freqs[i]-DF/2));p+=data.power[i]*overlap/DF;
 }
 return toDb(p);
}
export function assess(data,center,bw,limits=defaultLimits){
 const value=integrate(data,center,bw),offset=Math.abs(center)-EDGE;
 const seg=limits.find(s=>offset-bw/2>=s.start-1e-8&&offset+bw/2<=s.end+1e-8);
 const valid=!!seg&&Math.abs(seg.bw-bw)<1e-8;
 return {center,bw,offset,value,seg,valid,limit:valid?seg.limit:null,margin:valid?seg.limit-value:null,pass:valid?value<=seg.limit:null};
}
export function scanAll(data,limits=defaultLimits){
 const rows=[];for(const side of [-1,1])for(const seg of limits){for(let d=seg.start+seg.bw/2;d<=seg.end-seg.bw/2+1e-8;d+=.1){rows.push(assess(data,side*(EDGE+d),seg.bw,limits));}}
 return rows;
}
