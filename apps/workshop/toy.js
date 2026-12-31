import {buildToyTown,TOWN_CELL,TOWN_STORY,MAX_TOWN_CELLS} from '../../packages/model/index.js?v=0.9.0';
import {initialView,viewCommand,cameraFrame} from '../../packages/camera/index.js';
import {createWorkbench} from '../../packages/view3d/index.js?v=0.9.0';
import {buildProjectFile,downloadProjectFile} from './project-files.js?v=0.9.0';
const $=id=>document.getElementById(id),canvas=$('town'),storage='sadies-toy-town-v1';
const initialZoom=()=>innerWidth/innerHeight>1.1?1.35:1.65;
const paints={cream:'#f5dcae',coral:'#e8aa91',sage:'#b9d5a5',azure:'#b2d8e1',plum:'#d8bedf',ochre:'#edce88'};
let town=buildToyTown([]),view=viewCommand(initialView(),{type:'zoom',factor:initialZoom()}),mode='build',color='cream',history=[],pointers=new Map(),gesture=null,multi=false,lastDrawn=null,paintTimer=null;
try{const raw=localStorage.getItem(storage);if(raw)town=buildToyTown(JSON.parse(raw))}catch{notice('Your saved toy could not be opened.')}
const adapter=createWorkbench(canvas,{invalidate:()=>schedule()});
let queued=false;
function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;draw()})}
function draw(){adapter.draw(view,town.model);lastDrawn=town.model}
function refresh(){
 for(const m of ['build','reroll','erase','look'])$(m).setAttribute('aria-pressed',String(mode===m));
 $('undo').disabled=!history.length;
 $('room-count').textContent=town.cells.length?town.cells.length+(town.cells.length===1?' room':' rooms'):'';
 $('welcome').hidden=town.cells.length>0;
 $('color-dot').style.background=paints[color];
 for(const b of $('colors').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.color===color));
 canvas.setAttribute('aria-label','Toy town, '+town.cells.length+' rooms');
 schedule();
}
function notice(message){$('notice').textContent=message;$('notice').hidden=false;clearTimeout(paintTimer);paintTimer=setTimeout(()=>$('notice').hidden=true,2200)}
function setMode(m){if(m==='look'){view=viewCommand(view,{type:'mode',mode:'free'})}mode=m;refresh()}
function saveLocal(){try{localStorage.setItem(storage,JSON.stringify(town.cells))}catch{notice('Save a copy to keep your toy.')}}
function replace(cells){try{town=buildToyTown(cells);refresh();return true}catch(error){notice(error.message);return false}}
const by=(x,y,z)=>town.cells.find(c=>c.x===x&&c.y===y&&c.z===z);
function target(hit,dragging){
 const owner=hit.id?town.owners[hit.id]:null;
 if(!owner)return {x:Math.round(hit.point[0]/TOWN_CELL),y:0,z:Math.round(hit.point[2]/TOWN_CELL)};
 const cell={x:owner.x,y:owner.y,z:owner.z};
 // A shared roof can span several rooms. Use its real hit coordinate.
 if(owner.part==='roof'){const x=Math.round(hit.point[0]/TOWN_CELL),z=Math.round(hit.point[2]/TOWN_CELL);if(by(x,cell.y,z)){cell.x=x;cell.z=z}}
 if(mode==='erase'||mode==='reroll')return cell;
 const [nx,ny,nz]=hit.normal;
 // Decorations inherit the wall they belong to. A door leaf, flower pot
 // or window ledge must not choose the wrong neighboring room.
 if(owner.face){const {axis,sign}=owner.face;return axis===0?{...cell,x:cell.x+sign}:{...cell,z:cell.z+sign}}
 if(owner.part==='roof'||ny>.6){if(dragging)return null;return {...cell,y:cell.y+1}}
 if(Math.abs(nx)>Math.abs(nz))return {...cell,x:cell.x+Math.sign(nx)};
 if(Math.abs(nz)>.4)return {...cell,z:cell.z+Math.sign(nz)};
 return null;
}
const freshSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
function housePlan(anchor,seed,house,paint,available){
 const shapes=[[[0,0,0]],[[0,0,0],[1,0,0]],[[0,0,0],[1,0,0],[0,0,1]],[[0,0,0],[0,1,0]]];
 const proposed=shapes[seed%shapes.length].map(([x,y,z])=>({x:anchor.x+x,y:anchor.y+y,z:anchor.z+z,color:paint,seed,house}));
 if(proposed.every(c=>Math.abs(c.x)<=12&&Math.abs(c.z)<=12&&available(c))&&town.cells.length+proposed.length<=MAX_TOWN_CELLS)return proposed;
 return [{...anchor,color:paint,seed,house}]
}
function rerollHouse(t){
 const selected=by(t.x,t.y,t.z);if(!selected)return false;
 const members=town.cells.filter(c=>c.house===selected.house),rest=town.cells.filter(c=>c.house!==selected.house);
 const seed=freshSeed(),anchor=members.slice().sort((a,b)=>a.y-b.y||a.z-b.z||a.x-b.x)[0];
 const plan=housePlan({x:anchor.x,y:anchor.y,z:anchor.z},seed,selected.house,selected.color,c=>!rest.some(p=>p.x===c.x&&p.y===c.y&&p.z===c.z));
 // Only regenerate the starter footprint when it can be safely supported;
 // otherwise keep authored rooms and vary their exterior in place.
 if(anchor.y===0&&plan.length+rest.length<=MAX_TOWN_CELLS){
  try{const next=buildToyTown([...rest,...plan]);town=next;refresh();return true}catch{}
 }
 return replace([...rest,...members.map(c=>({...c,seed}))])
}
function action(x,y,dragging=false){
 if(mode==='look'||!gesture)return;
 if(lastDrawn!==town.model)draw();
 const hit=adapter.hitTest(x,y);if(!hit)return;const t=target(hit,dragging);if(!t)return;
 const k=t.x+','+t.y+','+t.z;if(gesture.touched.has(k))return;gesture.touched.add(k);
 const prev=town.cells;
 if(mode==='reroll'){if(!dragging&&rerollHouse(t))gesture.changed=true;return}
 if(mode==='erase'){
  if(!by(t.x,t.y,t.z))return;
  // Removing a lower room also removes unsupported rooms above it.
  if(replace(prev.filter(c=>!(c.x===t.x&&c.z===t.z&&c.y>=t.y))))gesture.changed=true;
 }else{
  if(by(t.x,t.y,t.z))return;
  if(prev.length>=MAX_TOWN_CELLS){notice('This toy town is full. Save it or remove a room.');return}
  if(t.y>4||t.y>0&&!by(t.x,t.y-1,t.z)){notice('Build on the ground or on another room.');return}
  const seed=freshSeed(),house='h'+seed+'_'+t.x+'_'+t.z+'_'+t.y;
  const isolated=t.y===0&&[[1,0],[-1,0],[0,1],[0,-1]].every(([x,z])=>!by(t.x+x,t.y,t.z+z));
  const plan=isolated&&!dragging?housePlan(t,seed,house,color,c=>!by(c.x,c.y,c.z)):[{...t,color,seed,house}];
  if(replace([...prev,...plan]))gesture.changed=true;
 }
}
function dimensions(){return {w:Math.max(1,canvas.clientWidth),h:Math.max(1,canvas.clientHeight)}}
function pan(dx,dy){const {w,h}=dimensions(),u=cameraFrame(view,w/h).verticalSpan/h;view=viewCommand(view,{type:'pan',right:-dx*u,back:-dy*u/Math.max(.35,Math.sin(view.pitch))});schedule()}
const center=()=>{const [a,b]=pointers.values();return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}};
canvas.addEventListener('pointerdown',e=>{
 if(e.button!==0)return;canvas.setPointerCapture(e.pointerId);
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY});
 if(pointers.size===1){multi=false;gesture={before:town.cells,changed:false,touched:new Set()};if(mode!=='look')action(e.clientX,e.clientY)}
 else if(pointers.size===2){multi=true;if(gesture?.changed)replace(gesture.before);gesture=null}
});
canvas.addEventListener('pointermove',e=>{
 const old=pointers.get(e.pointerId);if(!old)return;
 if(pointers.size===2){const a=center();pointers.set(e.pointerId,{...old,x:e.clientX,y:e.clientY});const b=center();pan(b.x-a.x,b.y-a.y);if(a.d>2&&b.d>2){view=viewCommand(view,{type:'zoom',factor:b.d/a.d});schedule()}return}
 pointers.set(e.pointerId,{...old,x:e.clientX,y:e.clientY});
 if(pointers.size!==1||multi)return;
 if(mode==='look'){view=viewCommand(view,{type:'orbit',yaw:-(e.clientX-old.x)*.008,pitch:(e.clientY-old.y)*.006});schedule();return}
 if(Math.hypot(e.clientX-old.lastX,e.clientY-old.lastY)<24)return;
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY});
 action(e.clientX,e.clientY,true);
});
function end(e,cancelled){if(!pointers.has(e.pointerId))return;
 if(pointers.size===1&&!multi&&gesture?.changed){
  if(cancelled)replace(gesture.before);
  else{history.push(gesture.before);if(history.length>40)history.shift();saveLocal()}
 }
 pointers.delete(e.pointerId);if(!pointers.size){gesture=null;multi=false}refresh()
}
canvas.addEventListener('pointerup',e=>end(e,false));
canvas.addEventListener('pointercancel',e=>end(e,true));canvas.addEventListener('lostpointercapture',e=>end(e,true));
canvas.addEventListener('wheel',e=>{e.preventDefault();view=viewCommand(view,{type:'zoom',factor:Math.exp(-e.deltaY*.0015)});schedule()},{passive:false});
for(const m of ['build','reroll','erase','look'])$(m).onclick=()=>setMode(m);
$('undo').onclick=()=>{if(history.length&&replace(history.pop()))saveLocal()};
$('home').onclick=()=>{view=viewCommand(initialView(mode==='look'?'free':'restricted'),{type:'zoom',factor:initialZoom()});schedule()};
$('color').onclick=()=>{$('colors').hidden=!$('colors').hidden;$('color').setAttribute('aria-expanded',String(!$('colors').hidden))};
for(const name of Object.keys(paints)){const b=document.createElement('button');b.dataset.color=name;b.style.background=paints[name];b.setAttribute('aria-label',name+' walls');b.onclick=()=>{color=name;$('colors').hidden=true;$('color').setAttribute('aria-expanded','false');setMode('build')};$('colors').append(b)}
$('save').onclick=()=>{if(!town.cells.length){notice('Build a little house first!');return}downloadProjectFile(buildProjectFile('My Toy Town',town.model));notice('Open the saved file in Workshop to edit the pieces.')};
new ResizeObserver(schedule).observe(canvas);
refresh();
