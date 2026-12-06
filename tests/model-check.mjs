import assert from 'node:assert/strict';
import {fft,calculate,defaults,integrate,assess,scanAll,toLin,toDb,N,DF} from '../dist/model.js';
// Physical conservation: arbitrary complex signal has the same energy after the FFT.
const re=Float64Array.from({length:N},(_,i)=>Math.sin(i*.231)+.25*Math.cos(i*.053)),im=Float64Array.from({length:N},(_,i)=>.2*Math.cos(i*.149));
const timeEnergy=re.reduce((s,r,i)=>s+r*r+im[i]*im[i],0)/N;fft(re,im);const freqEnergy=re.reduce((s,r,i)=>s+(r*r+im[i]*im[i])/(N*N),0);assert(Math.abs(timeEnergy-freqEnergy)<1e-10);
// Unit conversion: a flat -30 dBm/MHz density yields -30 dBm/1 MHz and -40 dBm/100 kHz.
const flat={freqs:Float64Array.from({length:N},(_,i)=>(i-N/2)*DF),power:Float64Array.from({length:N},()=>toLin(-30)*DF)};
assert(Math.abs(integrate(flat,14,1)+30)<1e-10);assert(Math.abs(integrate(flat,14,.1)+40)<1e-10);
// Fractional-bin additivity: splitting any window conserves linear power.
const d=calculate(defaults);assert(Math.abs(toLin(integrate(d,14,1))-(toLin(integrate(d,13.75,.5))+toLin(integrate(d,14.25,.5))))<1e-10);
// Use the specified measurement bandwidth and exclude windows overlapping the occupied channel or two mask segments.
assert.equal(assess(d,14,.1).valid,false);assert.equal(assess(d,10,1).valid,false);assert.equal(assess(d,15,1).valid,false);assert.equal(assess(d,14,1).valid,true);
const ideal=calculate(defaults,true),backed=calculate({...defaults,backoff:8}),treated=calculate({...defaults,backoff:8,dpd:true,filter:18});
assert.equal(scanAll(ideal).filter(r=>!r.pass).length,0);assert(scanAll(d).some(r=>!r.pass));assert(integrate(backed,14,1)<integrate(d,14,1)-15);assert(scanAll(backed).some(r=>!r.pass));assert.equal(scanAll(treated).filter(r=>!r.pass).length,0);assert(backed.actual<d.actual);
console.log('PASS: FFT Parseval conservation; dBm/MHz bandwidth integration; fractional-bin additivity; invalid-window exclusion; causal backoff/DPD/filter improvement and output-power tradeoff.');
