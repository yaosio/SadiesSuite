// Geometry and pixel resolution are independent knobs. Preserve 60 Hz
// sharpness even on a 120 Hz display; extra refreshes are a bonus, never
// a reason to degrade the image. Fixed benchmark always uses baseline.
export const QUALITY_LEVELS=Object.freeze([
 Object.freeze({tolerance:2.5,pixelRatioCap:1.35}),
 Object.freeze({tolerance:3.0,pixelRatioCap:1.20}),
 Object.freeze({tolerance:3.8,pixelRatioCap:1.05}),
 Object.freeze({tolerance:4.5,pixelRatioCap:.90})
]);
export function directPixelRatioCap(coarse,override=null){
 const n=override===null?NaN:Number(override);return Number.isFinite(n)&&n>=1&&n<=2?n:coarse?1.35:1.5;
}
// The A36 matched 4000-record stress run established a benefit from
// guarded broad batches in the dense near tier. Only touch devices opt
// in by default; desktop and explicit comparison overrides stay stable.
export function denseNearBatches(coarse,override=null){
 return override===null?!!coarse:override!=='0';
}
// Physical A36 matched v36 showed fewer calls and lower near/first-cache
// wall time for pigment batching. Keep desktop separate and comparison
// flags authoritative; the benchmark remains explicitly controlled.
export function staticPigmentBatches(coarse,override=null){return override===null?!!coarse:override==='1'}
export function createQualityGovernor(){
 let detail=0,pixels=0,period=16.67,bad=0,good=0,badSince=null,lastChange=-Infinity,reason='full';
 const setting=()=>({tolerance:QUALITY_LEVELS[detail].tolerance,pixelRatioCap:QUALITY_LEVELS[pixels].pixelRatioCap});
 const clear=()=>{bad=good=0;badSince=null};
 return Object.freeze({
  get level(){return Math.max(detail,pixels)},get detailLevel(){return detail},get pixelLevel(){return pixels},get period(){return period},get reason(){return reason},get setting(){return setting()},
  observe({time,interval,cpu,selection=undefined,submit=undefined,triangles=undefined,gpuMs=undefined,active=true,settled=true,warm=true}){
   if(!active||!settled||!warm||!Number.isFinite(interval)||interval<=0||interval>250){clear();return false}
   if(cpu<=interval*.60)period=Math.max(1000/120,Math.min(period,interval));
   // Even a device that has demonstrated 120 Hz may settle at a clean
   // 60 Hz on a large scene. Don't trade quality for that extra cadence.
   const budget=1000/60,slowDisplay=interval>budget*1.55,slowCpu=cpu>budget*.94,slowGpu=Number.isFinite(gpuMs)&&gpuMs>budget*1.12;
   if(slowDisplay||slowCpu||slowGpu){if(!bad)badSince=time;bad++;good=0}else{bad=Math.max(0,bad-2);if(!bad)badSince=null;good++}
   if(bad>=8&&time-badSince>=130&&time-lastChange>=650){
    // Distinguish measured CPU pressure from plausible GPU/pixel pressure.
    // On a device without timer queries, slow cadence with low CPU is
    // only a hint; require a sustained geometry-detail trial first.
    const cpuBound=slowCpu||(Number.isFinite(selection)&&selection>=7&&selection>=cpu*.55);
    const pixelHint=!cpuBound&&(slowGpu||slowDisplay&&cpu<budget*.72);
    const smallGeometry=Number.isFinite(triangles)&&triangles<100000;
    if(pixelHint&&detail>0&&(detail>=2||smallGeometry)&&pixels<QUALITY_LEVELS.length-1){pixels++;reason=slowGpu?'gpu timing':'sustained display pressure';}
    else if(detail<QUALITY_LEVELS.length-1){detail++;reason=cpuBound?'geometry / CPU pressure':'geometry trial';}
    else if(pixelHint&&pixels<QUALITY_LEVELS.length-1){pixels++;reason='sustained GPU / display pressure';}
    else return false; // CPU trouble is not a reason to blur the image.
    clear();lastChange=time;return true
   }
   if(good>=16&&time-lastChange>=350&&(detail||pixels)){if(pixels)pixels--;else detail--;reason=detail||pixels?'recovering':'full';clear();lastChange=time;return true}
   return false
  },
  idle(){const changed=detail!==0||pixels!==0;detail=pixels=0;reason='full';clear();lastChange=-Infinity;return changed}
 })
}
