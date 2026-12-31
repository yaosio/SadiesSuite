// Local-only benchmark: no network upload, account information or user data.
const round=n=>Math.round(n*10)/10;
export function distribution(samples){
 const xs=samples.filter(n=>Number.isFinite(n)&&n>=0).sort((a,b)=>a-b),n=xs.length;
 if(!n)return {n:0};
 const pct=p=>round(xs[Math.min(n-1,Math.ceil(p*n)-1)]);
 return {n,median:pct(.5),p95:pct(.95),max:round(xs[n-1]),mean:round(xs.reduce((a,b)=>a+b,0)/n),over33:xs.filter(x=>x>33.33).length,over100:xs.filter(x=>x>100).length};
}
export function phaseReport(samples){
 const resource=key=>{const xs=samples.map(s=>s[key]).filter(Number.isFinite).sort((a,b)=>a-b);return xs.length?{min:xs[0],median:xs[Math.floor(xs.length/2)],max:xs.at(-1)}:{min:0,median:0,max:0}};
 return {frameIntervalMs:distribution(samples.map(s=>s.interval)),renderDispatchMs:distribution(samples.map(s=>s.draw)),visibleMeshes:resource('realized'),drawCalls:resource('calls'),triangles:resource('triangles')};
}
// UI controls timing and the model; each phase is deliberately bounded.
export async function benchmarkPhase({frames=18,maxMs=12000,nextFrame,now,step,render,stats}){
 let previous=await nextFrame(),start=now();const samples=[];
 for(let i=0;i<frames;i++){
  step(i/Math.max(1,frames-1));const begin=now();render();const end=now(),counts=stats(),frame=await nextFrame();
  samples.push({interval:frame-previous,draw:end-begin,...counts});previous=frame;
  if(now()-start>=maxMs)break;
 }
 return phaseReport(samples);
}
