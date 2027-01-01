import {createGreenhouseLabView} from '../../packages/view3d/index.js?v=0.17.6';
const canvas=document.querySelector('canvas'),stats=document.querySelector('#stats');
const params=new URLSearchParams(location.search),select=document.querySelector('#hero'),finishSelect=document.querySelector('#finish'),requested=params.get('asset')??'greenhouse',asset=[...select.options].some(o=>o.value===requested)?requested:'greenhouse',simpleAssets=new Set(['garden-bench','storybook-cottage']);
const requestedFinish=params.get('finish')??'original',finish=asset==='greenhouse'?'original':requestedFinish==='soft'?'soft':requestedFinish==='simple'?(simpleAssets.has(asset)?'simple':'soft'):'original';
select.value=asset;finishSelect.value=finish;finishSelect.disabled=asset==='greenhouse';finishSelect.querySelector('[value="simple"]').disabled=!simpleAssets.has(asset);
function navigate(key,value){const url=new URL(location.href);url.searchParams.set(key,value);if(key==='asset'&&value==='greenhouse')url.searchParams.set('finish','original');location.href=url.href}
select.onchange=()=>navigate('asset',select.value);finishSelect.onchange=()=>navigate('finish',finishSelect.value);
const urlFor=name=>{const url=new URL(name==='greenhouse'?'../../content/sculta-study/greenhouse.glb':'../../content/hero-assets/'+(finish==='original'?'':finish+'/')+name+'.glb',import.meta.url);if(name!=='greenhouse'&&finish!=='original')url.searchParams.set('art',name==='park-gazebo'&&finish==='soft'?'4':'3');return url};
const assetURL=asset==='plaza'?null:urlFor(asset);
const placements=asset==='plaza'?[
 ['greenhouse',0,-7.2,0],['storybook-cottage',-5.0,-4.0,.13],['storybook-shop',4.9,-4.0,-.12],['garden-fountain',0,0,0],['park-gazebo',-5.5,2.9,.25],['flower-stall',5.2,1.5,-Math.PI/2],['garden-bench',-3.04,.35,-Math.PI/2],['garden-bench',3.04,.35,Math.PI/2]
].map(([name,x,z,yaw])=>({assetURL:urlFor(name),x,z,yaw})):null;

if(asset!=='greenhouse'){document.querySelector('h1').textContent='Little Town · Hero assets';document.querySelector('header p').textContent='Reusable Sculta components · '+finishSelect.selectedOptions[0].textContent+' art study';document.querySelector('#heroTitle').textContent=select.selectedOptions[0].textContent;const link=document.querySelector('#heroDownload');if(assetURL)link.href=assetURL.href;else link.hidden=true;document.querySelector('#glass').hidden=true;canvas.setAttribute('aria-label','Interactive 3D model of '+select.selectedOptions[0].textContent)}
let view=null,yaw=.67,pitch=.61,zoom=1,frame=0,townScale=params.get('scale')==='town';
const townButton=document.querySelector('#town-scale');function updateScale(){townButton.setAttribute('aria-pressed',String(townScale));townButton.textContent=townScale?'Inspect close':'Town scale'}
updateScale();townButton.onclick=()=>{townScale=!townScale;zoom=1;updateScale();const url=new URL(location.href);if(townScale)url.searchParams.set('scale','town');else url.searchParams.delete('scale');history.replaceState(null,'',url);schedule()}
function schedule(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;view?.draw({yaw,pitch,zoom,townScale})})}
document.querySelector('#glass').onclick=e=>{const show=view?.toggleGlass();e.target.textContent=show?'Glass on':'Glass off';schedule()};
document.querySelector('#reset').onclick=()=>{yaw=.67;pitch=.61;zoom=1;schedule()};
const pointers=new Map(),clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),point=e=>[e.clientX,e.clientY],distance=a=>a.length>1?Math.hypot(a[0][0]-a[1][0],a[0][1]-a[1][1]):1;
canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,point(e))});
canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const before=[...pointers.values()],prev=pointers.get(e.pointerId);pointers.set(e.pointerId,point(e));if(pointers.size>1)zoom=clamp(zoom*distance([...pointers.values()])/Math.max(distance(before),1),.7,3.7);else{yaw-=(e.clientX-prev[0])*.007;pitch=clamp(pitch+(e.clientY-prev[1])*.006,.10,1.38)}schedule()});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>pointers.delete(e.pointerId));
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.0014),.7,3.7);schedule()},{passive:false});window.addEventListener('resize',schedule);
try{view=await createGreenhouseLabView(canvas,{assetURL,placements,fit:asset!=='greenhouse'});const a=view.stats();stats.textContent=a.sourceParts+' source parts · '+a.triangleCount.toLocaleString()+' triangles · '+a.meshCount+' batches';window.greenhouseStats=()=>({...view.stats(),asset,finish,townScale,yaw,pitch,zoom});schedule()}catch(e){stats.textContent=e.message;console.error(e)}
