import {loadStorybookPlan} from './storybook-plan.js?v=0.17.26';
import {buildToyTown,deriveJoinState,loadDocument,toyAssembly,toyDrop,TOWN_CELL,TOWN_STORY,MAX_TOWN_CELLS,halfExtents,planInteriorZone,zoneAtPoint,pruneUnsupportedZones,floorRoomCells,removeUnsupportedFloorAccents,DECOR_THEMES,floorDecorTheme,decorThemeFromSeed,HOUSE_STYLES,houseStyleFromSeed,houseFootprint,planNewHome,pruneInteriorDividers,interiorRoomCells,furnishPlannedFloor,planToyNeighborhood} from '../../packages/model/index.js?v=0.17.26';
import {initialView,viewCommand,cameraFrame,centralRoom,foregroundOccluders,floorFrame} from '../../packages/camera/index.js?v=0.17.26';
import {createWorkbench} from '../../packages/view3d/index.js?v=0.17.26';
import {benchmarkPhase} from './toy-profiler.js?v=0.17.26';
import {loadStressPlan} from './stress-plan.js?v=0.17.26';
import {buildProjectFile,downloadProjectFile} from './project-files.js?v=0.17.26';
const $=id=>document.getElementById(id),canvas=$('town'),parameters=new URLSearchParams(location.search),stressMode=parameters.get('test')==='1',exampleMode=!stressMode&&parameters.get('example')==='storybook',storage=stressMode?'sadies-toy-town-test-v1':exampleMode?'sadies-toy-town-storybook-v1':'sadies-toy-town-v1',backupKey=stressMode?'sadies-toy-town-test-previous-v1':exampleMode?'sadies-toy-town-storybook-previous-v1':'sadies-toy-town-previous-v1';
const APP_VERSION='0.10.4';if($('app-version'))$('app-version').textContent='v'+APP_VERSION;
const initialZoom=()=>innerWidth/innerHeight>1.1?1.35:1.65;
const exampleZoom=()=>innerWidth/innerHeight>1.1?.40:.30;
const paints={cream:'#f5dcae',coral:'#e8aa91',sage:'#b9d5a5',azure:'#b2d8e1',plum:'#d8bedf',ochre:'#edce88'};
const hints={build:'Tap ground for a house, walls to grow, roofs to stack.',reroll:'Surprise clear ground with a little street, a wall or roof with a new look.',erase:'Tap a room to remove it. Undo fixes mistakes.',move:'Grab a whole toy and drop it nearby. Drag empty ground to pan.'};
let town=buildToyTown([]),view=viewCommand(initialView(),{type:'zoom',factor:exampleMode?exampleZoom():initialZoom(),range:'toy'}),mode='build',category='room',color='cream',history=[],pointers=new Map(),multi=false,paintTimer=null,busy=false,queued=false,lastDrawn=null,workAnchor=null,adapter=null,dragPreview=null,focusRoom=null,autoFocus=null,cutawayCache=null,outsideView=null,profiling=false,floorPinned=false,focusExitZoom=2.2;
const mobile=matchMedia('(pointer:coarse)').matches;
function getAdapter(){return adapter??=createWorkbench(canvas,{invalidate:()=>schedule(),pixelRatioCap:mobile?1:1.5,shadowSize:mobile?512:1024,stableInputs:true,toyGround:true,streamView:true,cacheOverview:!(stressMode&&new URLSearchParams(location.search).get('live3d')==='1'),partialOverview:!(stressMode&&new URLSearchParams(location.search).get('fullcache')==='1')})}
function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;draw()})}
function activeRoom(){
 if(mode==='move'||mode==='erase'||(category!=='room'&&category!=='inside')){autoFocus=null;return null}
 if(focusRoom&&view.zoom<focusExitZoom){focusRoom=null;outsideView=null;floorPinned=false}
 if(focusRoom&&by(focusRoom.x,focusRoom.y,focusRoom.z)&&!by(focusRoom.x,focusRoom.y,focusRoom.z).kind)return focusRoom;
 const fit=autoFocus?floorFrame(floorRoomCells(town.cells,autoFocus),view,canvas.clientWidth/Math.max(1,canvas.clientHeight)):null;
 autoFocus=centralRoom(town.cells,view,autoFocus,{cellSize:TOWN_CELL,story:TOWN_STORY,exit:fit&&fit.zoom<initialZoom()?Math.min(2.6,fit.zoom*.78):2.6});return autoFocus;
}
function cutaway(focus){
 if(!focus)return null;
 if(cutawayCache?.model===town.model&&cutawayCache.focus===focus&&cutawayCache.yaw===view.yaw)return cutawayCache.ids;
 const keys=new Set(toyAssembly(town.cells,focus).map(c=>[c.x,c.y,c.z].join(','))),sx=Math.sign(Math.sin(view.yaw)),sz=Math.sign(Math.cos(view.yaw));
 const ids=new Set(Object.entries(town.owners).filter(([,o])=>keys.has([o.x,o.y,o.z].join(','))&&(o.y>focus.y||o.y===focus.y&&(o.part==='roof'||o.part==='divider-upper'||o.face&&(o.face.axis===0?o.face.sign===sx:o.face.sign===sz)))).map(([id])=>id));
 const protectedCells=new Set(floorRoomCells(town.cells,focus).map(c=>[c.x,c.y,c.z].join(',')));
 for(const id of foregroundOccluders(town.model.pieces,town.owners,focus,view,halfExtents,{cellSize:TOWN_CELL,story:TOWN_STORY,protectedCells}))ids.add(id);
 const list=[...ids];cutawayCache={model:town.model,focus,yaw:view.yaw,ids:list};return list;
}
function floorChoices(focus){
 if(!focus)return [];
 const levels=new Map();for(const c of toyAssembly(town.cells,focus)){const d=(c.x-focus.x)**2+(c.z-focus.z)**2,old=levels.get(c.y);if(!old||d<old.d)levels.set(c.y,{c,d})}
 return [...levels.values()].map(e=>e.c).sort((a,b)=>a.y-b.y);
}
function draw(){
  const focus=activeRoom(),a=getAdapter(),hidden=cutaway(focus);a.draw(view,town.model,null,null,null,town.joins,hidden,dragPreview);
  if(focus){const floors=floorRoomCells(town.cells,focus),keys=new Set(floors.map(c=>[c.x,c.y,c.z].join(','))),omitted=new Set(hidden??[]);
   canvas.dataset.focusFloorCells=String(floors.length);canvas.dataset.hiddenFocusFloorPieces=String(Object.entries(town.owners).filter(([id,o])=>o.part==='floor'&&keys.has([o.x,o.y,o.z].join(','))&&omitted.has(id)).length);
  }else{canvas.dataset.focusFloorCells='0';canvas.dataset.hiddenFocusFloorPieces='0';}
  canvas.dataset.focusRoom=focus?[focus.x,focus.y,focus.z].join(','):'';
  $('brand-name').textContent=stressMode?'Test Town':focus?'Inside':exampleMode?'Storybook':'Toy Town';
  $('build').querySelector('span').textContent=focus?'Furnish':'Build';
  const floors=floorChoices(focus);$('floor-nav').hidden=floors.length<2;
  if(focus&&floors.length>1){$('floor-label').textContent='Floor '+(focus.y+1);$('floor-down').disabled=!floors.some(c=>c.y<focus.y);$('floor-up').disabled=!floors.some(c=>c.y>focus.y)}
  // The close view is a contextual toy room, not another tool panel.
  for(const id of ['move','erase','color'])$(id).hidden=!!focus;
  $('category-row').hidden=mode!=='build'||!!(focus&&(!focusRoom||floorPinned));
  if(focus){$('colors').hidden=true;if(floorPinned)$('mode-hint').hidden=true;}lastDrawn=town.model;
  const counts=a.viewportStats();canvas.dataset.totalPieces=String(counts.total);canvas.dataset.realizedPieces=String(counts.realized);canvas.dataset.cachedOverview=String(counts.cachedOverview);canvas.dataset.drawCalls=String(counts.calls);canvas.dataset.lastBakeTiles=String(counts.lastBakeTiles);canvas.dataset.lastBakeCalls=String(counts.lastBakeCalls);canvas.dataset.meshRemapped=String(counts.meshReconcile?.remapped??0);canvas.dataset.meshCreated=String(counts.meshReconcile?.created??0);
  if(busy&&workAnchor){const point=adapter.projectPoint(workAnchor);if(point){$('building').style.left=point.x+'px';$('building').style.top=point.y+'px';$('building').style.setProperty('--dust-scale',String(Math.max(.6,Math.min(1.5,view.zoom/initialZoom()))))}}
}
function refresh(){
 $('profile-test').hidden=!stressMode;$('profile-test').disabled=busy||profiling;
 document.querySelector('main').dataset.profiling=String(profiling);
 for(const m of ['build','reroll','erase','move'])$(m).setAttribute('aria-pressed',String(mode===m));
 $('undo').disabled=busy||!history.length;$('save').disabled=busy||!town.cells.length;$('new-town').disabled=busy||!town.cells.length;$('fill-test').hidden=!stressMode;$('fill-test').disabled=busy||profiling;
 const rooms=town.cells.filter(c=>!c.kind).length,decor=town.cells.length-rooms;
 $('room-count').textContent=town.cells.length?town.cells.length+' plots':'';$('room-count').title=rooms+' rooms, '+decor+' outside, '+town.model.pieces.length+' pieces';
 $('welcome-text').textContent=category==='garden'?'Tap the ground to grow a surprise garden.':category==='fence'?'Tap the ground to place a fence.':category==='path'?'Tap the ground to make a path.':category==='inside'?'Make a house first, then open it up.':'Tap the ground to make your first surprise house.';
 $('category-row').hidden=mode!=='build';
 for(const button of document.querySelectorAll('[data-category]'))button.setAttribute('aria-pressed',String(button.dataset.category===category));
 $('welcome').hidden=town.cells.length>0||busy||mode!=='build';
 $('color-dot').style.background=paints[color];
 for(const b of $('colors').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.color===color));
 canvas.setAttribute('aria-label','Toy town, '+rooms+' rooms'+(decor?', '+decor+' outside':''));
 $('mode-hint').textContent=category==='inside'&&mode==='build'?(focusRoom?'Inside the house · Surprise changes the room’s look.':'Tap a house to open and furnish a room.'):hints[mode];$('mode-hint').hidden=busy||!town.cells.length||(mode==='build'&&category!=='inside');
 $('building').hidden=!busy;$('town').setAttribute('aria-busy',String(busy));
 schedule();
}
function notice(message){$('notice').textContent=message;$('notice').hidden=false;clearTimeout(paintTimer);paintTimer=setTimeout(()=>$('notice').hidden=true,2600)}
function closeRoom(){focusRoom=null;autoFocus=null;floorPinned=false;focusExitZoom=2.2;if(outsideView){view=outsideView;outsideView=null}}
function openRoom(cell,{keepZoom=false,pinFloor=false}={}){
 if(!focusRoom)outsideView=view;
 const floor=floorRoomCells(town.cells,cell);focusRoom={...cell};floorPinned=pinFloor||floor.length>1;
 const fit=floorFrame(floor,view,canvas.clientWidth/Math.max(1,canvas.clientHeight));
 const zoom=keepZoom?Math.max(fit.zoom,view.zoom):fit.zoom;focusExitZoom=Math.min(2.2,fit.zoom*.78);
 view=viewCommand(view,{type:'focus',x:keepZoom?cell.x*TOWN_CELL:fit.x,z:keepZoom?cell.z*TOWN_CELL:fit.z,height:fit.height,zoom,range:'toy'});
}
function setMode(m){dragPreview=null;if(m==='erase'||m==='move')closeRoom();mode=m;refresh()}
function saveLocal(){try{localStorage.setItem(storage,JSON.stringify(town.cells))}catch{notice('Save a copy to keep your toy.')}}
let worker=null,requestId=0,pending=null;
function workerUnavailable(){
 worker?.terminate();worker=null;
 if(pending){const p=pending;pending=null;afterPaint(async()=>{try{const built=buildToyTown(p.stress?await loadStressPlan():p.interior?furnishPlannedFloor(p.cells,p.interior.target,p.interior.seed):p.cells);p.resolve({...built,joins:deriveJoinState(built.model)})}catch(error){p.reject(error)}})}
}
try{
 worker=new Worker(new URL('./toy-worker.js?v=0.17.26',import.meta.url),{type:'module'});
 worker.onmessage=({data})=>{if(!pending||data.id!==pending.id)return;const p=pending;pending=null;if(data.error)p.reject(Error(data.error));else p.resolve(data.town)};
 worker.onerror=workerUnavailable;worker.onmessageerror=workerUnavailable;
}catch{worker=null}
function afterPaint(fn){requestAnimationFrame(()=>requestAnimationFrame(fn))}
function backgroundBuild(cells,stress=false,cold=false,measure=false,interior=null){
 return new Promise((resolve,reject)=>{
  const id=++requestId;pending={id,cells,stress,cold,measure,interior,resolve,reject};
  if(worker){try{worker.postMessage({id,cells,stress,cold,measure,interior})}catch{workerUnavailable()}}else workerUnavailable();
 });
}
async function replace(cells,{remember=true,persist=true,anchor=null,label='Sadie is building!',moving=false,stress=false,profile=null,coldProfile=true,interior=null}={}){
 if(busy)return false;
 const before=town.cells;busy=true;if(!moving)dragPreview=null;workAnchor=anchor??(cells.length?[cells.reduce((s,c)=>s+c.x*TOWN_CELL,0)/cells.length,.2,cells.reduce((s,c)=>s+c.z*TOWN_CELL,0)/cells.length]:[0,.2,0]);
 $('building-status').textContent=label;$('building').style.left='50%';$('building').style.top='50%';refresh();
 try{
  const countBefore=profile?getAdapter().viewportStats():null;
  const start=performance.now(),result=await backgroundBuild(cells,stress,!!profile&&coldProfile,!!profile,interior),received=performance.now();
  town={...result,model:loadDocument(result.model)};if(profile)Object.assign(profile,{requestMs:received-start,mainValidationMs:performance.now()-received,workerBreakdown:result.profile??{worker:false}});dragPreview=null;
  if(remember){history.push(before);if(history.length>40)history.shift()}
  if(persist)saveLocal();
  // Keep the animated dust visible until the new model has rendered.
  refresh();await new Promise(resolve=>afterPaint(resolve));if(profile){profile.firstRenderedMs=performance.now()-start;const after=getAdapter().viewportStats();profile.overviewBakes=after.overviewBakes-countBefore.overviewBakes;profile.lastBakeDispatchMs=profile.overviewBakes?after.lastBakeDispatchMs:0;profile.lastBakeTiles=profile.overviewBakes?after.lastBakeTiles:0;profile.lastBakeCalls=profile.overviewBakes?after.lastBakeCalls:0;profile.meshReconcile=after.meshReconcile}return true;
 }catch(error){notice(error.message||'Could not build here.');return false}
 finally{busy=false;workAnchor=null;dragPreview=null;refresh()}
}
const by=(x,y,z)=>town.cells.find(c=>c.x===x&&c.y===y&&c.z===z);
const same=(a,b)=>a.x===b.x&&a.y===b.y&&a.z===b.z;
const nearby=(t,cells=town.cells)=>[[1,0],[-1,0],[0,1],[0,-1]].some(([x,z])=>cells.some(c=>c.x===t.x+x&&c.y===t.y&&c.z===t.z+z));
const freshSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
function housePlan(anchor,seed,house,paint,rest,style=houseStyleFromSeed(seed)){
 const proposed=houseFootprint(style,seed).map(([x,y,z])=>({x:anchor.x+x,y:anchor.y+y,z:anchor.z+z,color:paint,seed,house,kit:5,style}));
 if(proposed.every(c=>Math.abs(c.x)<=12&&Math.abs(c.z)<=12&&!rest.some(p=>same(p,c))&&!nearby(c,rest))&&rest.length+proposed.length<=MAX_TOWN_CELLS)return planNewHome(proposed);
 return planNewHome([{x:anchor.x,y:anchor.y,z:anchor.z,color:paint,seed,house,kit:5,style}]);
}
function ownerCell(hit){
 const owner=hit.id?town.owners[hit.id]:null;if(!owner)return null;
 const t={x:owner.x,y:owner.y,z:owner.z};
 if(owner.part==='roof'){const x=Math.round(hit.point[0]/TOWN_CELL),z=Math.round(hit.point[2]/TOWN_CELL);if(by(x,t.y,z)){t.x=x;t.z=z}}
 return {owner,t};
}
const site=c=>[c.x*TOWN_CELL,c.y*TOWN_STORY+.25,c.z*TOWN_CELL];
function actAt(x,y){
 if(busy||mode==='move')return;
 $('notice').hidden=true;
 if(!adapter||lastDrawn!==town.model)draw();
 const hit=adapter.hitTest(x,y);if(!hit)return;
 const located=ownerCell(hit),cell=located?.t,owner=located?.owner,inside=activeRoom();
 if(mode==='erase'){
  if(!cell)return;
  replace(pruneUnsupportedZones(removeUnsupportedFloorAccents(pruneInteriorDividers(town.cells.filter(c=>!(c.x===cell.x&&c.z===cell.z&&c.y>=cell.y))))),{anchor:site(cell),label:'Sadie is removing a room'});return;
 }
 if(mode==='reroll'){
  if(!cell){
   if(inside||category!=='room')return;
   const anchor={x:Math.round(hit.point[0]/TOWN_CELL),z:Math.round(hit.point[2]/TOWN_CELL)},plan=planToyNeighborhood(town.cells,anchor,freshSeed(),color);
   if(!plan){notice('Choose a clear patch for a little street.');return}
   replace([...town.cells,...plan],{anchor:hit.point,label:'Sadie is making a little street'});return;
  }
  if(inside&&!owner.kind){if(!floorRoomCells(town.cells,inside).some(c=>same(c,cell)))openRoom(cell);furnishRoom(cell,true,hit);return}

  if(owner.kind){replace(town.cells.map(c=>same(c,cell)?{...c,color,seed:freshSeed(),...(['path','garden'].includes(owner.kind)?{kit:4}:{})}:c),{anchor:site(cell),label:'Sadie is making a surprise '+owner.kind});return;}
  if(owner.face){
   const k=owner.face.axis+':'+owner.face.sign;
   const plan=town.cells.map(c=>same(c,cell)?{...c,walls:{...c.walls,[k]:{color,seed:freshSeed(),kit:2}}}:c);
   replace(plan,{anchor:hit.point,label:'Sadie is changing this wall'});return;
  }
  const selected=by(cell.x,cell.y,cell.z),seed=freshSeed(),members=town.cells.filter(c=>c.house===selected.house),rest=town.cells.filter(c=>c.house!==selected.house);
  const styleOptions=HOUSE_STYLES.filter(s=>s!==selected.style),style=styleOptions[seed%styleOptions.length];
  const anchor=members.slice().sort((a,b)=>a.y-b.y||a.z-b.z||a.x-b.x)[0];
  const plan=anchor.y===0&&!members.some(c=>c.furnishSeed!==undefined||c.zones?.length||c.accents?.length)?[...rest,...housePlan(anchor,seed,selected.house,selected.color,rest,style)]:null;
  const supported=plan&&plan.every(c=>c.y===0||plan.some(p=>p.x===c.x&&p.z===c.z&&p.y===c.y-1));
  replace(supported?plan:[...rest,...members.map(c=>({...c,seed,kit:c.kit===5?5:4,style}))],{anchor:site(cell),label:'Sadie is making a surprise house'});return;
 }
 if(inside&&category==='room'){
  if(!cell||owner.kind)return;
  const current=floorRoomCells(town.cells,inside).some(c=>same(c,cell));if(!current)openRoom(cell);
  furnishRoom(cell,false,current?hit:null);return;
 }
 if(category==='inside'){
  if(!cell||owner.kind){notice('Tap a house to open a room.');return}
  const current=inside&&floorRoomCells(town.cells,inside).some(c=>same(c,cell));if(!current)openRoom(cell);furnishRoom(cell,false,current?hit:null);return;
 }
 if(category!=='room'){
  let t;
  if(!cell)t={x:Math.round(hit.point[0]/TOWN_CELL),y:0,z:Math.round(hit.point[2]/TOWN_CELL)};
  else if(owner.kind===category&&category==='garden'){replace(town.cells.map(c=>same(c,cell)?{...c,color,seed:freshSeed(),kit:4}:c),{anchor:site(cell),label:'Sadie is making a garden'});return}
  else if(owner.kind===category&&(category==='fence'||category==='path')){
   const directions=[[1,0],[-1,0],[0,1],[0,-1]],dx=hit.point[0]-cell.x*TOWN_CELL,dz=hit.point[2]-cell.z*TOWN_CELL;
   // Prefer the end you touched; continue a straight line if it was
   // ambiguous, otherwise any unoccupied neighboring ground cell.
   directions.sort((a,b)=>(b[0]*dx+b[1]*dz)-(a[0]*dx+a[1]*dz));
   const d=directions.find(([x,z])=>!by(cell.x+x,0,cell.z+z));if(d)t={x:cell.x+d[0],y:0,z:cell.z+d[1]};
  }else if(!owner.kind&&owner.face&&cell.y===0){
   const {axis,sign}=owner.face;t=axis===0?{x:cell.x+sign,y:0,z:cell.z}:{x:cell.x,y:0,z:cell.z+sign};
  }
  if(!t||by(t.x,t.y,t.z)||Math.abs(t.x)>12||Math.abs(t.z)>12||town.cells.length>=MAX_TOWN_CELLS){notice('Choose a clear patch of ground.');return}
  const adjacentPath=category==='path'?[[1,0],[-1,0],[0,1],[0,-1]].map(([x,z])=>by(t.x+x,0,t.z+z)).find(c=>c?.kind==='path'):null;
  const seed=adjacentPath?(freshSeed()>>>2)*3+adjacentPath.seed%3:freshSeed(),house=category+'_'+seed+'_'+t.x+'_'+t.z;
  replace([...town.cells,{...t,seed,house,color,kind:category,...(['path','garden'].includes(category)?{kit:4}:{})}],{anchor:site(t),label:'Sadie is making a '+category});return;
 }
 if(owner?.kind){notice('Build beside this '+owner.kind+'.');return}
 let t,label;
 if(!owner){t={x:Math.round(hit.point[0]/TOWN_CELL),y:0,z:Math.round(hit.point[2]/TOWN_CELL)};label=nearby(t,town.cells.filter(c=>!c.kind))?'Add room':'Make house'}
 else if(owner.face){const {axis,sign}=owner.face;t=axis===0?{...cell,x:cell.x+sign}:{...cell,z:cell.z+sign};label='Add room'}
 else if(owner.part==='roof'||hit.normal[1]>.6){t={...cell,y:cell.y+1};label='Add floor'}
 else{const [nx,,nz]=hit.normal;t=Math.abs(nx)>Math.abs(nz)?{...cell,x:cell.x+Math.sign(nx)}:{...cell,z:cell.z+Math.sign(nz)};label='Add room'}
 if(by(t.x,t.y,t.z)||Math.abs(t.x)>12||Math.abs(t.z)>12||t.y>4||town.cells.length>=MAX_TOWN_CELLS||(t.y>0&&(!by(t.x,t.y-1,t.z)||by(t.x,t.y-1,t.z).kind))){notice('Choose a clear spot with room to build.');return}
 const seed=freshSeed(),house='h'+seed+'_'+t.x+'_'+t.z+'_'+t.y;
 const neighbor=cell?by(cell.x,cell.y,cell.z):[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dz])=>by(t.x+dx,t.y,t.z+dz)).find(c=>c&&!c.kind);
 const additions=label==='Make house'?housePlan(t,seed,house,color,town.cells):[{...t,seed,house,color,kit:[4,5].includes(neighbor?.kit)?neighbor.kit:2,...(neighbor?.style?{style:neighbor.style}:{}),...(neighbor?.roomUse?{roomUse:label==='Add floor'?'bedroom':neighbor.roomUse,...(t.y===0?{entry:null}:{})}:{})}];
 replace([...town.cells,...additions],{anchor:site(t),label:label==='Make house'?'Sadie is making a house':label==='Add floor'?'Sadie is adding a floor':'Sadie is adding a room'});
}
function furnishRoom(cell,again,hit=null){
 const selected=by(cell.x,cell.y,cell.z),floor=interiorRoomCells(town.cells,selected),theme=floor.filter(c=>c.furnishSeed!==undefined).sort((a,b)=>((a.x-cell.x)**2+(a.z-cell.z)**2)-((b.x-cell.x)**2+(b.z-cell.z)**2))[0];
 const hasZones=floor.some(c=>c.zones?.length),decor=floorDecorTheme(floor),point=hit?.point??site(selected),occupied=zoneAtPoint(town.cells,selected,point);
 const storey=floorRoomCells(town.cells,selected);
 if(selected.roomUse&&storey.every(c=>c.roomUse&&c.furnishSeed===undefined&&!c.zones?.length&&!c.accents?.length)){
  replace(town.cells,{anchor:point,label:'Sadie is furnishing the whole floor',interior:{target:{x:selected.x,y:selected.y,z:selected.z},seed:freshSeed()}});return;
 }
 if(again&&occupied){
  const next=(decor+1+freshSeed()%(DECOR_THEMES.length-1))%DECOR_THEMES.length;
  const members=new Set(floor.map(c=>[c.x,c.y,c.z].join(',')));
  replace(town.cells.map(c=>members.has([c.x,c.y,c.z].join(','))?{...c,decorTheme:next,...(same(c,occupied.cell)?{zones:c.zones.map((v,i)=>i===occupied.index?{...v,seed:freshSeed()}:v)}:{})}:c),{anchor:point,label:'Sadie is redecorating the room'});return;
 }
 if(again&&selected.furnishSeed!==undefined){
  replace(town.cells.map(c=>{if(!same(c,selected))return c;const {accents,...room}=c;const seed=freshSeed();return {...room,furnishSeed:seed,...(decor===undefined?{}:{decorTheme:hasZones?decor:(decor+1+seed%(DECOR_THEMES.length-1))%DECOR_THEMES.length})}}),{anchor:site(selected),label:'Sadie is restyling this room'});return;
 }
 if(!hit&&(theme||hasZones)){refresh();return}
 // A tap in an occupied seating/sleeping/kitchen zone does not scatter
 // another object. Surprise is the deliberate way to change that group.
 if(occupied||selected.furnishSeed!==undefined||town.owners[hit?.id]?.part?.startsWith('furniture-')){if(hit)notice('Already furnished. Surprise redecorates the room.');refresh();return}
 // Both Furnish and Surprise on clear floor choose a complementary
 // functional group near the tap. Never redirect to the first cell.
 const zone=planInteriorZone(town,selected,{point},freshSeed());
 if(zone){replace(town.cells.map(c=>same(c,cell)?{...c,decorTheme:decor??decorThemeFromSeed(zone.seed),zones:[...(c.zones??[]),zone]}:c),{anchor:point,label:'Sadie is making a '+zone.kind+' area'});return}
 if(theme||hasZones){if(hit)notice('That area is furnished. Try a larger clear spot.');refresh();return}
 // Some unusual compact shapes have no free group footprint. The
 // established door-relative preset remains a safe fallback.
 const seed=freshSeed();replace(town.cells.map(c=>same(c,selected)?{...c,furnishSeed:seed,decorTheme:decor??decorThemeFromSeed(seed)}:c),{anchor:site(selected),label:'Sadie is furnishing this room'});
}
function dimensions(){return {w:Math.max(1,canvas.clientWidth),h:Math.max(1,canvas.clientHeight)}}
function pan(dx,dy){const {w,h}=dimensions(),u=cameraFrame(view,w/h).verticalSpan/h;view=viewCommand(view,{type:'pan',right:-dx*u,back:-dy*u/Math.max(.35,Math.sin(view.pitch))});schedule()}
const center=()=>{const [a,b]=pointers.values();return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}};
function grabAt(x,y){
 if(!adapter||lastDrawn!==town.model)draw();
 const hit=adapter.hitTest(x,y),located=hit&&ownerCell(hit);if(!located)return null;
 const target=located.t,point=adapter.planePoint(x,y,0);if(!point)return null;
 const members=toyAssembly(town.cells,target),keys=new Set(members.map(c=>[c.x,c.y,c.z].join(',')));
 const ids=Object.entries(town.owners).filter(([,o])=>keys.has([o.x,o.y,o.z].join(','))).map(([id])=>id);
 if(!ids.length)return null;return {target,point,ids,plan:null};
}
canvas.addEventListener('pointerdown',e=>{
 if(e.button!==0||profiling)return;canvas.setPointerCapture(e.pointerId);
 const grab=mode==='move'&&!busy&&!pointers.size?grabAt(e.clientX,e.clientY):null;
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false,grab});
 if(pointers.size===1)multi=false;
 else if(pointers.size===2){multi=true;dragPreview=null;refresh()}
});
canvas.addEventListener('pointermove',e=>{
 const old=pointers.get(e.pointerId);if(!old)return;
 if(pointers.size===2){const a=center();pointers.set(e.pointerId,{...old,x:e.clientX,y:e.clientY,moved:true});const b=center();pan(b.x-a.x,b.y-a.y);if(a.d>2&&b.d>2){view=viewCommand(view,{type:'zoom',factor:b.d/a.d,range:'toy'});schedule()}return}
 const moved=old.moved||Math.hypot(e.clientX-old.startX,e.clientY-old.startY)>9;
 pointers.set(e.pointerId,{...old,x:e.clientX,y:e.clientY,moved});
 if(pointers.size!==1||multi||!moved)return;
 if(mode==='move'&&old.grab&&!busy){
  const point=adapter.planePoint(e.clientX,e.clientY,0);if(!point)return;
  const plan=toyDrop(town.cells,old.grab.target,(point[0]-old.grab.point[0])/TOWN_CELL,(point[2]-old.grab.point[2])/TOWN_CELL);
  if(plan){old.grab.plan=plan;dragPreview={ids:old.grab.ids,delta:[plan.offset[0]*TOWN_CELL,.10,plan.offset[1]*TOWN_CELL]};schedule()}
  return;
 }
 pan(e.clientX-old.x,e.clientY-old.y);
});
function end(e,cancelled){
 const p=pointers.get(e.pointerId);if(!p)return;
 let committed=false;
 if(!cancelled&&!multi&&pointers.size===1){
  if(mode==='move'&&p.grab?.plan&&p.moved&&!busy&&p.grab.plan.offset.some(Boolean)){
   const {target,plan}=p.grab;
   committed=true;replace(plan.cells,{moving:true,anchor:site({...target,x:target.x+plan.offset[0],z:target.z+plan.offset[1]}),label:'Sadie is moving a toy'});
  }else if(!p.moved)actAt(e.clientX,e.clientY);
 }
 if(!committed&&dragPreview){dragPreview=null;schedule()}
 pointers.delete(e.pointerId);if(!pointers.size)multi=false;
}
canvas.addEventListener('pointerup',e=>end(e,false));canvas.addEventListener('pointercancel',e=>end(e,true));canvas.addEventListener('lostpointercapture',e=>end(e,true));
canvas.addEventListener('wheel',e=>{e.preventDefault();if(profiling)return;view=viewCommand(view,{type:'zoom',factor:Math.exp(-e.deltaY*.0015),range:'toy'});schedule()},{passive:false});
for(const m of ['build','reroll','erase','move'])$(m).onclick=()=>setMode(m);
for(const b of document.querySelectorAll('[data-category]'))b.onclick=()=>{
 category=b.dataset.category;if(category!=='inside')closeRoom();setMode('build');
 const list=$('category-carousel');list.scrollTo({left:b.offsetLeft-list.clientWidth/2+b.offsetWidth/2,behavior:'smooth'});
};
$('fill-test').onclick=async()=>{
 if(!stressMode||busy||profiling)return;
 if(await replace([],{stress:true,label:'Sadie is building a test town'})){
  view=viewCommand(initialView(),{type:'zoom',factor:.45,range:'toy'});refresh();
  notice('Test town: '+town.model.pieces.length+' pieces, '+town.cells.length+' plots.');
 }
};
$('profile-test').onclick=async()=>{
 if(!stressMode||busy||profiling)return;
 profiling=true;closeRoom();category='room';mode='build';dragPreview=null;
 const panel=$('profile-panel'),status=$('profile-status'),output=$('profile-report'),actions=$('profile-actions'),generation={};
 panel.hidden=false;output.hidden=true;actions.hidden=true;status.textContent='Testing generation…';refresh();
 try{
  view=viewCommand(initialView(),{type:'zoom',factor:initialZoom(),range:'toy'});
  if(!await replace([],{stress:true,profile:generation,label:'Sadie is preparing the benchmark'}))throw Error('Could not build the benchmark town.');
  if(town.model.pieces.length!==3000)throw Error('Unexpected benchmark fixture size.');
  const phases={},nextFrame=()=>new Promise((resolve,reject)=>requestAnimationFrame(t=>document.visibilityState==='hidden'?reject(Error('Keep this tab visible during the test.')):resolve(t)));
  const focus=(x,z,zoom)=>view=viewCommand(initialView(),{type:'focus',x,z,height:0,zoom,range:'toy'});
  const phase=async(name,frames,step)=>{
   status.textContent='Testing '+name.replace(/-/g,' ')+'…';
   phases[name]=await benchmarkPhase({frames,nextFrame,now:()=>performance.now(),step,render:draw,stats:()=>getAdapter().viewportStats()});
  };
  await phase('overview-static',14,()=>focus(0,0,.24));
  await phase('overview-pan',24,t=>focus(-5+10*t,-3+6*t,.24));
  await phase('close-pan',24,t=>focus(-5+10*t,-3+6*t,4));
  await phase('wide-to-close',24,t=>focus(0,0,.24*Math.pow(4/.24,t)));
  // Warm ordinary edits of the fixed synthetic town, not changes to
  // any saved normal creation. Remove and restore an early and a late
  // independent outdoor plot to reveal command-prefix replay costs.
  const original=town.cells,outer=original.filter(c=>c.kind),edits={};
  focus(0,0,.24);draw();await nextFrame();
  for(const [name,target] of [['early',outer[0]],['late',outer.at(-1)]]){
   const reduced=original.filter(c=>!same(c,target)),remove={},restore={};
   status.textContent='Testing '+name+' plot removal…';
   if(!await replace(reduced,{profile:remove,coldProfile:false,persist:false,remember:false,label:'Sadie is testing a removal'}))throw Error('Benchmark removal failed.');
   status.textContent='Testing '+name+' plot restore…';
   if(!await replace(original,{profile:restore,coldProfile:false,persist:false,remember:false,label:'Sadie is testing an addition'}))throw Error('Benchmark restore failed; reload to return to the saved fixture.');
   edits[name]={plot:target.kind,remove,restore};
  }
  const report={version:APP_VERSION,overviewCache:new URLSearchParams(location.search).get('live3d')!=='1',fixture:'188 plots / 3000 pieces',viewport:{cssWidth:canvas.clientWidth,cssHeight:canvas.clientHeight,canvasWidth:canvas.width,canvasHeight:canvas.height},generation,phases,edits};
  output.value=JSON.stringify(report,null,2);output.hidden=false;actions.hidden=false;status.textContent='Performance test complete. Copy or download the report.';
 }catch(error){status.textContent=error.message;actions.hidden=false;$('copy-profile').hidden=true;$('download-profile').hidden=true}
 finally{profiling=false;view=viewCommand(initialView(),{type:'zoom',factor:.45,range:'toy'});refresh()}
};
$('copy-profile').onclick=async()=>{try{await navigator.clipboard.writeText($('profile-report').value);$('profile-status').textContent='Report copied! Paste it into chat.'}catch{$('profile-report').focus();$('profile-report').select();$('profile-status').textContent='Select and copy the report.'}};
$('download-profile').onclick=()=>{const url=URL.createObjectURL(new Blob([$('profile-report').value],{type:'text/plain'})),a=document.createElement('a');a.href=url;a.download='sadies-phone-performance.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
$('close-profile').onclick=()=>{$('profile-panel').hidden=true;$('copy-profile').hidden=false;$('download-profile').hidden=false};
$('new-town').onclick=async()=>{
 if(busy||!town.cells.length)return;
 try{localStorage.setItem(backupKey,JSON.stringify(town.cells))}catch{}
 if(await replace([],{label:'Sadie is clearing the town'})){category='room';closeRoom();view=viewCommand(initialView(),{type:'zoom',factor:initialZoom(),range:'toy'});setMode('build');notice('New town! Undo brings the old town back.')}
};
$('undo').onclick=async()=>{if(history.length&&!busy&&await replace(history.at(-1),{remember:false})){history.pop();refresh()}};
function changeFloor(direction){
 if(profiling||busy)return;const focus=activeRoom(),floors=floorChoices(focus);if(!focus)return;
 const next=direction>0?floors.find(c=>c.y>focus.y):floors.findLast(c=>c.y<focus.y);
 if(next){openRoom(next,{keepZoom:true,pinFloor:true});refresh()}
}
$('floor-up').onclick=()=>changeFloor(1);$('floor-down').onclick=()=>changeFloor(-1);
$('turn').onclick=()=>{view=viewCommand(view,{type:'turn',steps:1});refresh()};
$('home').onclick=()=>{closeRoom();category='room';view=viewCommand(initialView(),{type:'zoom',factor:exampleMode&&town.cells.length>=30?exampleZoom():initialZoom(),range:'toy'});setMode('build')};
$('color').onclick=()=>{$('colors').hidden=!$('colors').hidden;$('color').setAttribute('aria-expanded',String(!$('colors').hidden))};
for(const name of Object.keys(paints)){const b=document.createElement('button');b.dataset.color=name;b.style.background=paints[name];b.setAttribute('aria-label',name+' walls');b.onclick=()=>{color=name;$('colors').hidden=true;$('color').setAttribute('aria-expanded','false');refresh()};$('colors').append(b)}
$('save').onclick=()=>{if(!town.cells.length||busy)return;try{downloadProjectFile(buildProjectFile('My Toy Town',town.model));notice('Saved editable Workshop file.')}catch(error){notice(error.message+' Your town remains saved in this browser.')}};
new ResizeObserver(schedule).observe(canvas);
refresh();
try{const raw=localStorage.getItem(storage);if(raw){const cells=JSON.parse(raw);if(cells.length)replace(cells,{remember:false,persist:false,label:'Sadie is opening your town'});else{const backup=localStorage.getItem(backupKey);if(backup){history.push(JSON.parse(backup));refresh()}}}else if(exampleMode){busy=true;refresh();loadStorybookPlan().then(cells=>{busy=false;return replace(cells,{remember:false,anchor:[0,0,0],label:'Sadie is opening the storybook village'})}).catch(error=>{busy=false;refresh();notice(error.message)})}}catch{notice('Your saved toy could not be opened.')}
