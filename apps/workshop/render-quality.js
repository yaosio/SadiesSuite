// Frame-pressure safety net, not a replacement for optimizing the renderer.
// Observe only consecutive active-draw probes; stream/cold and idle samples
// are ignored. The benchmark always uses level zero.
export const QUALITY_LEVELS=Object.freeze([
 Object.freeze({tolerance:2.5,pixelRatioCap:1.35}),
 Object.freeze({tolerance:3.0,pixelRatioCap:1.20}),
 Object.freeze({tolerance:3.8,pixelRatioCap:1.05}),
 Object.freeze({tolerance:4.5,pixelRatioCap:.90})
]);
export function createQualityGovernor(){
 let level=0,period=16.67,bad=0,good=0,lastChange=-Infinity;
 return Object.freeze({
  get level(){return level},get period(){return period},get setting(){return QUALITY_LEVELS[level]},
  observe({time,interval,cpu,active=true,settled=true,warm=true}){
   if(!active||!settled||!warm||!Number.isFinite(interval)||interval<=0||interval>250)return false;
   // Faster clean probes establish the achievable display cadence. Never
   // set a target higher than 120Hz or lower than 60Hz.
   if(cpu<=interval*.60)period=Math.max(1000/120,Math.min(period,interval));
   const pressured=interval>period*1.55||cpu>period*.92;
   if(pressured){bad++;good=0}else{bad=Math.max(0,bad-1);good++}
   if(time-lastChange<450)return false;
   if(bad>=4&&level<QUALITY_LEVELS.length-1){level++;bad=good=0;lastChange=time;return true}
   if(good>=24&&level>0){level--;bad=good=0;lastChange=time;return true}
   return false
  },
  idle(){const changed=level!==0;level=0;bad=good=0;lastChange=-Infinity;return changed}
 })
}
