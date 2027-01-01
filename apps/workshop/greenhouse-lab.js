import {createGreenhouseLabView} from '../../packages/view3d/index.js?v=0.17.6';
const canvas=document.querySelector('canvas'),stats=document.querySelector('#stats');
let view=null,yaw=.67,pitch=.61,zoom=1,frame=0;
function schedule(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;view?.draw({yaw,pitch,zoom})})}
document.querySelector('#glass').onclick=e=>{const show=view?.toggleGlass();e.target.textContent=show?'Glass on':'Glass off';schedule()};
document.querySelector('#reset').onclick=()=>{yaw=.67;pitch=.61;zoom=1;schedule()};
const pointers=new Map(),clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),point=e=>[e.clientX,e.clientY],distance=a=>a.length>1?Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]):1;
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,point(e))});
canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const before=[...pointers.values()],prev=pointers.get(e.pointerId);pointers.set(e.pointerId,point(e));if(pointers.size>1)zoom=clamp(zoom*distance([...pointers.values()])/Math.max(distance(before),1),.7,3.7);else{yaw-=(e.clientX-prev[0])*.007;pitch=clamp(pitch+(e.clientY-prev[1])*.006,.10,1.38)}schedule()});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>pointers.delete(e.pointerId));
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0014),.7,3.7);schedule()},{passive:false});window.addEventListener('resize',schedule);
try{view=await createGreenhouseLabView(canvas,{assetURL:new URL('../../content/sculta-study/greenhouse.glb',import.meta.url)});const a=view.stats();stats.textContent=a.sourceParts+' source parts · '+a.triangleCount.toLocaleString()+' triangles · '+a.meshCount+' batches';window.greenhouseStats=()=>({...view.stats(),yaw,pitch,zoom});schedule()}catch(e){stats.textContent=e.message;console.error(e)}
