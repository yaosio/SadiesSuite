import {createSadieAnimationView} from '../../packages/view3d/index.js?v=0.17.19';
const canvas=document.querySelector('canvas'),status=document.querySelector('#status'),pause=document.querySelector('#pause'),walk=document.querySelector('#walk'),idleButton=document.querySelector('#idle'),parameters=new URLSearchParams(location.search);
const view=await createSadieAnimationView(canvas,{assetURL:new URL('../../content/character-lab/sadie-walk.glb?rev=4',import.meta.url),metaURL:new URL('../../content/character-lab/sadie-walk.json?rev=4',import.meta.url)});
let slow=parameters.has('slow');let stopped=parameters.has('test'),moving=true,idle=false,travelTime=0,yaw=parameters.has('side')?0:.76,pitch=parameters.has('top')?1.50:parameters.has('side')?.12:.47,span=2.35,time=0,last=0,stats,pointers=new Map();
function render(t){if(!stopped&&last){const dt=Math.min((t-last)/1000,.08);time+=dt*(slow?.5:1);if(!idle&&moving)travelTime+=dt*(slow?.5:1)}last=t;stats=view.draw(time,{moving, idle,travelTime,angle:yaw,elevation:pitch,zoom:span});if(status.dataset.clip!==stats.clip){status.dataset.clip=stats.clip;status.textContent=(idle?'Quiet idle':'Four-beat walk')+' · '+stats.bones+' joint skin · '+stats.triangles.toLocaleString()+' triangles'}if(!stopped)requestAnimationFrame(render)}
function redraw(){if(stopped)render(performance.now())}
pause.onclick=()=>{stopped=!stopped;pause.setAttribute('aria-pressed',String(stopped));pause.textContent=stopped?'Play':'Pause';last=0;if(!stopped)requestAnimationFrame(render)};
walk.onclick=()=>{moving=!moving;walk.setAttribute('aria-pressed',String(moving));walk.textContent=moving?'Walk':'In place';redraw()};
const speedButton=document.querySelector('#speed');speedButton.setAttribute('aria-pressed',String(slow));speedButton.onclick=()=>{slow=!slow;speedButton.setAttribute('aria-pressed',String(slow));speedButton.textContent=slow?'½×':'1×'};speedButton.textContent=slow?'½×':'1×';
idleButton.onclick=()=>{idle=!idle;idleButton.setAttribute('aria-pressed',String(idle));time=0;redraw()};
document.querySelector('#turn').onclick=()=>{yaw+=Math.PI/2;redraw()};document.querySelector('#home').onclick=()=>{yaw=.76;pitch=.47;span=2.35;redraw()};
canvas.addEventListener('wheel',e=>{e.preventDefault();span=Math.max(1.2,Math.min(5.5,span*Math.exp(e.deltaY*.0015)));redraw()},{passive:false});
const gap=()=>{const a=[...pointers.values()];return a.length===2?Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]):0};
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY])});
canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const d=gap(),[x,y]=pointers.get(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);const next=gap();if(d&&next)span=Math.max(1.2,Math.min(5.5,span*d/next));else{yaw-=(e.clientX-x)*.008;pitch=Math.max(.05,Math.min(1.3,pitch+(e.clientY-y)*.006))}redraw()});
for(const ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,e=>pointers.delete(e.pointerId));
addEventListener('resize',redraw);requestAnimationFrame(render);
if(parameters.has('test'))window.sadieLab={set(q){time=q.time??time;travelTime=q.time??travelTime;moving=q.moving??moving;idle=q.idle??idle;yaw=q.yaw??yaw;pitch=q.pitch??pitch;span=q.span??span;redraw();return stats},stats:()=>stats};
