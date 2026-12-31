import {buildToyTown,deriveJoinState,loadDocument,makePiece,TOWN_CELL,TOWN_STORY,MAX_TOWN_CELLS} from '../../packages/model/index.js?v=0.9.2';
import {initialView,viewCommand,cameraFrame} from '../../packages/camera/index.js';
import {createWorkbench} from '../../packages/view3d/index.js?v=0.9.2';
import {buildProjectFile,downloadProjectFile} from './project-files.js?v=0.9.2';
const $=id=>document.getElementById(id),canvas=$('town'),storage='sadies-toy-town-v1';
const initialZoom=()=>innerWidth/innerHeight>1.1?1.35:1.65;
const paints={cream:'#f5dcae',coral:'#e8aa91',sage:'#b9d5a5',azure:'#b2d8e1',plum:'#d8bedf',ochre:'#edce88'};
const hints={build:'Tap ground, a wall or a roof to choose what to build.',reroll:'Tap a house to change its look and layout.',erase:'Tap a room to choose what to remove.',look:'Drag to look around. Pinch to zoom.'};
let town=buildToyTown([]),view=viewCommand(initialView(),{type:'zoom',factor:initialZoom()}),mode='build',color='cream',history=[],pointers=new Map(),multi=false,paintTimer=null,selection=null,ghost=null,busy=false,queued=false,lastDrawn=null;
const mobile=matchMedia('(pointer:coarse)').matches;
const adapter=createWorkbench(canvas,{invalidate:()=>schedule(),pixelRatioCap:mobile?1:1.5,shadowSize:mobile?512:1024,stableInputs:true});
function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;draw()})}
function draw(){adapter.draw(view,town.model,selection?.id??null,ghost,null,town.joins);lastDrawn=town.model}
function refresh(){
 for(const m of ['build','reroll','erase','look'])$(m).setAttribute('aria-pressed',String(mode===m));
 $('undo').disabled=busy||!history.length;$('save').disabled=busy||!town.cells.length;
 $('room-count').textContent=town.cells.length?town.cells.length+(town.cells.length===1?' room':' rooms'):'';
 $('welcome').hidden=town.cells.length>0||!!selection||busy||mode!=='build';
 $('color-dot').style.background=paints[color];
 for(const b of $('colors').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.color===color));
 canvas.setAttribute('aria-label','Toy town, '+town.cells.length+' rooms');
 $('mode-hint').textContent=hints[mode];$('mode-hint').hidden=!!selection||busy||!town.cells.length;
 $('choice').hidden=!selection||busy;
 if(selection){
  $('choice-label').textContent=selection.label==='Change wall'?'Update this wall only':selection.label==='Make house'?'Your new little house':selection.label==='Add room'?'Grow sideways':selection.label==='Add floor'?'Grow upwards':selection.label==='Change house'?'Try a new look':'Ready to remove?';
  $('confirm-action').textContent=selection.label;
  $('confirm-action').disabled=!selection.plan;
  $('change-wall').hidden=!selection.wall;
 }
 $('building').hidden=!busy;$('town').setAttribute('aria-busy',String(busy));
 schedule();
}
function notice(message){$('notice').textContent=message;$('notice').hidden=false;clearTimeout(paintTimer);paintTimer=setTimeout(()=>$('notice').hidden=true,2600)}
function clearSelection(){selection=null;ghost=null}
function setMode(m){clearSelection();if(m==='look')view=viewCommand(view,{type:'mode',mode:'free'});mode=m;refresh()}
function saveLocal(){try{localStorage.setItem(storage,JSON.stringify(town.cells))}catch{notice('Save a copy to keep your toy.')}}
let worker=null,requestId=0,pending=null;
function workerUnavailable(){
 worker?.terminate();worker=null;
 if(pending){const p=pending;pending=null;afterPaint(()=>{try{const built=buildToyTown(p.cells);p.resolve({...built,joins:deriveJoinState(built.model)})}catch(error){p.reject(error)}})}
}
try{
 worker=new Worker(new URL('./toy-worker.js?v=0.9.2',import.meta.url),{type:'module'});
 worker.onmessage=({data})=>{if(!pending||data.id!==pending.id)return;const p=pending;pending=null;if(data.error)p.reject(Error(data.error));else p.resolve(data.town)};
 worker.onerror=workerUnavailable;worker.onmessageerror=workerUnavailable;
}catch{worker=null}
function afterPaint(fn){requestAnimationFrame(()=>requestAnimationFrame(fn))}
function backgroundBuild(cells){
 return new Promise((resolve,reject)=>{
  const id=++requestId;pending={id,cells,resolve,reject};
  if(worker){try{worker.postMessage({id,cells})}catch{workerUnavailable()}}else workerUnavailable();
 });
}
async function replace(cells,{remember=true,persist=true}={}){
 if(busy)return false;
 const before=town.cells;busy=true;clearSelection();refresh();
 try{
  const result=await backgroundBuild(cells);
  town={...result,model:loadDocument(result.model)};
  if(remember){history.push(before);if(history.length>40)history.shift()}
  if(persist)saveLocal();
  // Keep the animated dust visible until the new model has rendered.
  refresh();await new Promise(resolve=>afterPaint(resolve));return true;
 }catch(error){notice(error.message||'Could not build here.');return false}
 finally{busy=false;refresh()}
}
const by=(x,y,z)=>town.cells.find(c=>c.x===x&&c.y===y&&c.z===z);
const same=(a,b)=>a.x===b.x&&a.y===b.y&&a.z===b.z;
const nearby=(t,cells=town.cells)=>[[1,0],[-1,0],[0,1],[0,-1]].some(([x,z])=>cells.some(c=>c.x===t.x+x&&c.y===t.y&&c.z===t.z+z));
const freshSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
function housePlan(anchor,seed,house,paint,rest){
 const shapes=[[[0,0,0]],[[0,0,0],[1,0,0]],[[0,0,0],[1,0,0],[0,0,1]],[[0,0,0],[0,1,0]]];
 const proposed=shapes[seed%shapes.length].map(([x,y,z])=>({x:anchor.x+x,y:anchor.y+y,z:anchor.z+z,color:paint,seed,house}));
 if(proposed.every(c=>Math.abs(c.x)<=12&&Math.abs(c.z)<=12&&!rest.some(p=>same(p,c))&&!nearby(c,rest))&&rest.length+proposed.length<=MAX_TOWN_CELLS)return proposed;
 return [{...anchor,color:paint,seed,house}];
}
function ownerCell(hit){
 const owner=hit.id?town.owners[hit.id]:null;if(!owner)return null;
 const t={x:owner.x,y:owner.y,z:owner.z};
 if(owner.part==='roof'){const x=Math.round(hit.point[0]/TOWN_CELL),z=Math.round(hit.point[2]/TOWN_CELL);if(by(x,t.y,z)){t.x=x;t.z=z}}
 return {owner,t};
}
function makeGhost(cells){return cells.map(c=>({...makePiece('block','azure'),size:[TOWN_CELL,TOWN_STORY,TOWN_CELL],position:[c.x*TOWN_CELL,c.y*TOWN_STORY+TOWN_STORY/2,c.z*TOWN_CELL]}))}
function chooseAt(x,y){
 if(busy||mode==='look')return;
 if(lastDrawn!==town.model)draw();
 const hit=adapter.hitTest(x,y);clearSelection();if(!hit){refresh();return}
 const located=ownerCell(hit),cell=located?.t,owner=located?.owner;
 if(mode==='erase'||mode==='reroll'){
  if(!cell){refresh();return}
  if(mode==='erase'){
   const rest=town.cells.filter(c=>!(c.x===cell.x&&c.z===cell.z&&c.y>=cell.y));
   selection={id:hit.id,label:town.cells.length-rest.length>1?'Remove rooms above':'Remove room',plan:rest};
  }else{
   const selected=by(cell.x,cell.y,cell.z),seed=freshSeed(),members=town.cells.filter(c=>c.house===selected.house),rest=town.cells.filter(c=>c.house!==selected.house);
   const anchor=members.slice().sort((a,b)=>a.y-b.y||a.z-b.z||a.x-b.x)[0];
   const plan=anchor.y===0?[...rest,...housePlan(anchor,seed,selected.house,selected.color,rest)]:null;
   // Do not remove authored support of other houses. Reroll details if unsafe.
   const supported=plan&&plan.every(c=>c.y===0||plan.some(p=>p.x===c.x&&p.z===c.z&&p.y===c.y-1));
   selection={id:hit.id,label:'Change house',plan:supported?plan:[...rest,...members.map(c=>({...c,seed}))]};
  }
  refresh();return;
 }
 let t,label;
 if(!owner){t={x:Math.round(hit.point[0]/TOWN_CELL),y:0,z:Math.round(hit.point[2]/TOWN_CELL)};label=nearby(t)?'Add room':'Make house'}
 else if(owner.face){const {axis,sign}=owner.face;t=axis===0?{...cell,x:cell.x+sign}:{...cell,z:cell.z+sign};label='Add room'}
 else if(owner.part==='roof'||hit.normal[1]>.6){t={...cell,y:cell.y+1};label='Add floor'}
 else{const [nx,,nz]=hit.normal;t=Math.abs(nx)>Math.abs(nz)?{...cell,x:cell.x+Math.sign(nx)}:{...cell,z:cell.z+Math.sign(nz)};label='Add room'}
 const wall=owner?.face?{cell,face:owner.face}:null;
 let plan=null;
 if(!by(t.x,t.y,t.z)&&Math.abs(t.x)<=12&&Math.abs(t.z)<=12&&t.y<=4&&town.cells.length<MAX_TOWN_CELLS&&(t.y===0||by(t.x,t.y-1,t.z))){
  const seed=freshSeed(),house='h'+seed+'_'+t.x+'_'+t.z+'_'+t.y;
  const additions=label==='Make house'?housePlan(t,seed,house,color,town.cells):[{...t,seed,house,color}];
  plan=[...town.cells,...additions];ghost=makeGhost(additions);
 }
 if(!plan&&!wall){notice('Choose a clear spot with room to build.');refresh();return}
 selection={id:hit.id,label,plan,wall};refresh();
}
function changeWall(){
 const target=selection?.wall;if(!target||busy)return;
 const {cell,face}=target,k=face.axis+':'+face.sign;
 const plan=town.cells.map(c=>same(c,cell)?{...c,walls:{...c.walls,[k]:{color,seed:freshSeed()}}}:c);
 selection={id:selection.id,label:'Change wall',plan,wallTarget:target};ghost=null;refresh();
}
function dimensions(){return {w:Math.max(1,canvas.clientWidth),h:Math.max(1,canvas.clientHeight)}}
function pan(dx,dy){const {w,h}=dimensions(),u=cameraFrame(view,w/h).verticalSpan/h;view=viewCommand(view,{type:'pan',right:-dx*u,back:-dy*u/Math.max(.35,Math.sin(view.pitch))});schedule()}
const center=()=>{const [a,b]=pointers.values();return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}};
canvas.addEventListener('pointerdown',e=>{
 if(e.button!==0)return;canvas.setPointerCapture(e.pointerId);
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false});
 if(pointers.size===1)multi=false;
 else if(pointers.size===2){multi=true;clearSelection();refresh()}
});
canvas.addEventListener('pointermove',e=>{
 const old=pointers.get(e.pointerId);if(!old)return;
 if(pointers.size===2){const a=center();pointers.set(e.pointerId,{...old,x:e.clientX,y:e.clientY,moved:true});const b=center();pan(b.x-a.x,b.y-a.y);if(a.d>2&&b.d>2){view=viewCommand(view,{type:'zoom',factor:b.d/a.d});schedule()}return}
 const moved=old.moved||Math.hypot(e.clientX-old.startX,e.clientY-old.startY)>9;
 pointers.set(e.pointerId,{...old,x:e.clientX,y:e.clientY,moved});
 if(pointers.size!==1||multi||!moved)return;
 if(mode==='look'){view=viewCommand(view,{type:'orbit',yaw:-(e.clientX-old.x)*.008,pitch:(e.clientY-old.y)*.006});schedule()}
 else{if(selection){clearSelection();refresh()}pan(e.clientX-old.x,e.clientY-old.y)}
});
function end(e,cancelled){
 const p=pointers.get(e.pointerId);if(!p)return;
 if(!cancelled&&!multi&&!p.moved&&pointers.size===1)chooseAt(e.clientX,e.clientY);
 pointers.delete(e.pointerId);if(!pointers.size)multi=false;
}
canvas.addEventListener('pointerup',e=>end(e,false));canvas.addEventListener('pointercancel',e=>end(e,true));canvas.addEventListener('lostpointercapture',e=>end(e,true));
canvas.addEventListener('wheel',e=>{e.preventDefault();view=viewCommand(view,{type:'zoom',factor:Math.exp(-e.deltaY*.0015)});schedule()},{passive:false});
for(const m of ['build','reroll','erase','look'])$(m).onclick=()=>setMode(m);
$('confirm-action').onclick=()=>{if(selection?.plan)replace(selection.plan)};
$('change-wall').onclick=changeWall;
$('cancel-choice').onclick=()=>{clearSelection();refresh()};
$('undo').onclick=async()=>{if(history.length&&!busy&&await replace(history.at(-1),{remember:false})){history.pop();refresh()}};
$('home').onclick=()=>{clearSelection();view=viewCommand(initialView(mode==='look'?'free':'restricted'),{type:'zoom',factor:initialZoom()});refresh()};
$('color').onclick=()=>{$('colors').hidden=!$('colors').hidden;$('color').setAttribute('aria-expanded',String(!$('colors').hidden))};
for(const name of Object.keys(paints)){const b=document.createElement('button');b.dataset.color=name;b.style.background=paints[name];b.setAttribute('aria-label',name+' walls');b.onclick=()=>{color=name;$('colors').hidden=true;$('color').setAttribute('aria-expanded','false');if(mode!=='build')setMode('build');else if(selection?.wallTarget){const {cell,face}=selection.wallTarget,k=face.axis+':'+face.sign;selection.plan=selection.plan.map(c=>same(c,cell)?{...c,walls:{...c.walls,[k]:{...c.walls[k],color}}}:c);refresh()}else if(selection?.plan){const ids=new Set(town.cells.map(c=>[c.x,c.y,c.z].join(',')));selection.plan=selection.plan.map(c=>ids.has([c.x,c.y,c.z].join(','))?c:{...c,color});refresh()}else refresh()};$('colors').append(b)}
$('save').onclick=()=>{if(!town.cells.length||busy)return;downloadProjectFile(buildProjectFile('My Toy Town',town.model));notice('Open the saved file in Workshop to edit the pieces.')};
new ResizeObserver(schedule).observe(canvas);
refresh();
try{const raw=localStorage.getItem(storage);if(raw)replace(JSON.parse(raw),{remember:false,persist:false})}catch{notice('Your saved toy could not be opened.')}
