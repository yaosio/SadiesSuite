import {emitHousehold,assetOnSurface,householdSurface} from './household-objects.js?v=0.17.38';
// A functional interior is a collection of coherent, reusable groups, not
// an arbitrary sequence of little objects. Existing detailed room recipes
// are also valid freestanding blueprints inside a continuous floor.
import {furnitureRecipe} from './toy-furniture.js?v=0.17.38';
import {floorSpace,footprintOnFloor,footprintBlocksDoor,createFloorSpaceReader} from './floor-space.js?v=0.17.38';
import {nearestClearPoint} from './toy-interior.js?v=0.17.38';
export const ZONE_KINDS=Object.freeze(['bedroom','living','kitchen','dining','study','reading-nook','bathroom','washroom','play-nook']);
export const DIRECT_ZONE_KINDS=Object.freeze(['living-compact','kitchenette','bedroom-compact','washroom-wall','bathroom-wall','bedroom-simple']);
const householdPlacements=new WeakMap();
export const zoneHouseholds=b=>householdPlacements.get(b)??Object.freeze([]);
const cache=new Map(),round=n=>Math.round(n*1000)/1000;
const colors=['sage','azure','coral','plum','ochre'];
// An omitted version is the original saved recipe. New placements carry
// their explicit version, so opening an old creation cannot change its solids.
export const CURRENT_ZONE_VERSION=3;
const validVersion=v=>v===1||v===2||v===3;
export function zoneBlueprint(kind,seed,version=1){
 if(!validVersion(version))throw Error('Unknown furniture recipe version.');
 const key=kind+':'+seed+':'+version;if(cache.has(key))return cache.get(key);
 const pieces=[],art=new Map(),households=[];
 const observe=(kind,ids)=>households.push({kind,ids});
 const emit=(kind,at,p,paint,finishes,prefix='')=>emitHousehold(kind,at,p,paint,finishes,prefix,observe);
 const add=(_room,part,shape,size,position,finish,face,rotation=0)=>{const id='z'+pieces.length;pieces.push({id,part,shape,size,position,finish,rotation});art.set(id,[]);return id};
 const paint=(id,face,points,color,width)=>art.get(id).push({face,points,color,width});
 const room={x:0,y:0,z:0,furnishSeed:(seed>>>2)*3+ZONE_KINDS.indexOf(kind),color:'cream'};
 if(!ZONE_KINDS.includes(kind)&&!(version===3&&DIRECT_ZONE_KINDS.includes(kind)))throw Error('Unknown furniture group.');
 if(DIRECT_ZONE_KINDS.includes(kind)){
  // Smaller coherent sets for a genuinely small room. They are not
  // scattered substitutes: each has a back wall and usable front.
  const wood={color:'wood',material:'timber',tint:'#b79067'},light={color:'cream',material:'paint',tint:'#f5e6ce'},hue={color:colors[seed%5],material:'fabric'},metal={color:'ochre',material:'paint',tint:'#e6c17b'},glaze={color:'cream',material:'ceramic',tint:'#f5e6ce'},finishes={wood,light,hue,metal,glaze};
  const p=(name,shape,size,x,y,z,finish)=>add(room,name,shape,size,[x,y,z],finish,null,0);
  if(kind==='washroom-wall'||kind==='bathroom-wall'){
   // The tank and sink backs align to the same wall. The larger bath
   // adds a perpendicular tub and must occupy a genuine room corner.
   const bathroom=kind==='bathroom-wall';
   if(bathroom){
    const emitTurned=(kind,x,z,turn)=>{const cos=[1,0,-1,0][turn],sin=[0,1,0,-1][turn];
     emit(kind,[0,0,0],(part,shape,size,a,y,b,finish)=>add(room,part,shape,size,[x+a*cos+b*sin,y,z-a*sin+b*cos],finish,null,turn),paint,finishes)};
    emitTurned('bathtub',.41,.75,1);emit('toilet',[1.15,0,.5],p,paint,finishes);
    emit('compact-sink',[1.75,0,.16],p,paint,finishes);emit('bath-mat',[1.3,0,1.35],p,paint,{...finishes,textile:hue});
   }else{
    emit('toilet',[-.4,0,.5],p,paint,finishes);emit('compact-sink',[.4,0,.16],p,paint,finishes);
    emit('bath-mat',[.4,0,.65],p,paint,{...finishes,textile:hue});
   }
  }else if(kind==='bedroom-simple'){emit('bed',[0,0,0],p,paint,finishes);
  }else if(kind==='living-compact'){
   emit('sofa',[-.20,0,0],p,paint,finishes);
   const table=emit('nightstand',[.72,0,-.10],p,paint,finishes);emit('cup',assetOnSurface('cup',table.top),p,paint,{...finishes,hue:{...hue,material:'ceramic'}});
  }else if(kind==='bedroom-compact'){
   emit('bed',[-.22,0,0],p,paint,finishes);
   const table=emit('nightstand',[.46,0,-.49],p,paint,finishes);emit('lamp',assetOnSurface('lamp',table.top),p,paint,finishes);
  }else{
   const cabinet=emit('kitchen-cabinet',[-.23,0,0],p,paint,finishes);
   for(const [id,offset] of [['counter-basin',[-.15,0]],['counter-faucet',[.07,0]],['cooktop',[-.535,0]]]){
    const origin=assetOnSurface(id,cabinet.top,offset);if(!origin)throw Error('Appliance does not fit compact counter.');emit(id,origin,p,paint,finishes);
   }
   emit('fridge',[.73,0,0],p,paint,finishes);
  }
 }else if(!['dining','study','reading-nook','bathroom','washroom','play-nook'].includes(kind)){
  const anchors=furnitureRecipe(room,null,add,paint,2.5,2,0,version,observe);
  if(kind==='living'||kind==='kitchen'){
   // An intentional place setting on the existing coffee table. The
   // cup is part of the whole group, not a precise interaction target.
   const parent=anchors.get(kind==='living'?'table-top':'counter');
   const top=householdSurface([parent.x,parent.y+parent.size[1]/2,parent.z],[parent.size[0],parent.size[2]],['cup','book','toaster','cooktop']);
   const origin=assetOnSurface('cup',top,kind==='living'?[.225,.23]:[.52,0]);
   const p=(name,shape,size,x,y,z,finish)=>add(room,name,shape,size,[x,y,z],finish,null,0);
   emit('cup',origin,p,paint,{hue:{color:colors[seed%5],material:'paint'}});
   if(version>=2&&kind==='kitchen'){
    const appliance=version>=3&&seed%2===0?'cooktop':'toaster';
    const origin=assetOnSurface(appliance,top,[-.535,0]);
    if(!origin)throw Error('Appliance does not fit its counter.');
    emit(appliance,origin,p,paint,{glaze:{color:'cream',material:'ceramic'}});
   }
  }
 }
 else if(kind==='bathroom'||kind==='washroom'){
  const glaze={color:'cream',material:'ceramic',tint:'#f5e6ce'},metal={color:'ochre',material:'paint',tint:'#e6c17b'},textile={color:colors[seed%5],material:'fabric'},finishes={glaze,metal,textile};
  const p=(name,shape,size,x,y,z,finish)=>add(room,name,shape,size,[x,y,z],finish,null,0);
  if(kind==='bathroom'){
   emit('bathtub',[0,0,-.55],p,paint,finishes);
   emit('toilet',[-.79,0,.39],p,paint,finishes);
   emit('compact-sink',[.76,0,.37],p,paint,finishes);
   emit('bath-mat',[0,0,.11],p,paint,finishes);
  }else{
   emit('toilet',[-.40,0,-.20],p,paint,finishes);
   emit('compact-sink',[.44,0,-.22],p,paint,finishes);
   emit('bath-mat',[.23,0,.43],p,paint,finishes);
  }
 }
 else if(kind==='play-nook'){
  const finishes={wood:{color:'wood',material:'timber',tint:'#b79067'},light:{color:'cream',material:'paint',tint:'#f5e6ce'},hue:{color:colors[seed%5],material:'paint'},metal:{color:'ochre',material:'paint',tint:'#e6c17b'},blue:{color:'azure',material:'paint',tint:'#8abfca'},sage:{color:'sage',material:'paint',tint:'#a7bd92'},coral:{color:'coral',material:'paint',tint:'#d99b8e'},textile:{color:colors[seed%5],material:'fabric'}};
  const p=(name,shape,size,x,y,z,finish)=>add(room,name,shape,size,[x,y,z],finish,null,0);
  const chest=emit('toy-chest',[0,0,-.50],p,paint,finishes);
  const mat=emit('play-mat',[0,0,.16],p,paint,finishes);
  for(const [id,surface,offset] of [['book',chest.top,[0,0]],['toy-rocket',mat.top,[-.23,-.13]],['stacking-toy',mat.top,[.21,.14]]]){
   const origin=assetOnSurface(id,surface,offset);if(!origin)throw Error('Toy does not fit its support.');
   emit(id,origin,p,paint,finishes);
  }
 }
 else if(kind==='reading-nook'){
  const wood={color:'wood',material:'timber',tint:'#b79067'},light={color:'cream',material:'paint',tint:'#f5e6ce'},hue={color:colors[seed%5],material:'paint'},finishes={wood,light,hue};
  const p=(name,shape,size,x,y,z,finish)=>add(room,name,shape,size,[x,y,z],finish,null,0);
  // Compact furniture when the larger living set cannot fit in a little
  // room with two doorways. All components use the existing catalog.
  emit('chair',[-.24,0,0],p,paint,{...finishes,hue:{...hue,material:'fabric'}});
  const table=emit('nightstand',[.28,0,0],p,paint,finishes);
  emit('cup',assetOnSurface('cup',table.top),p,paint,finishes,'side-');
 }
 else if(kind==='study'){
  const wood={color:'wood',material:'timber',tint:'#b79067'},light={color:'cream',material:'paint',tint:'#f5e6ce'},hue={color:colors[seed%5],material:'paint'},metal={color:'ochre',material:'paint',tint:'#e6c17b'},finishes={wood,light,hue,metal,glaze:{color:'cream',material:'ceramic',tint:'#f5e6ce'}};
  const p=(name,shape,size,x,y,z,finish)=>add(room,name,shape,size,[x,y,z],finish,null,0);
  const desk=emit('desk',[-.20,0,-.49],p,paint,finishes);
  emit('chair',[-.2,0,.13],p,paint,{...finishes,hue:{...hue,material:'fabric'}});
  const shelf=emit('bookcase',[.78,0,-.58],p,paint,finishes);
  for(const [kind,surface,offset,prefix] of [['cup',desk.top,[-.42,0],'desk-'],['book',desk.top,[0,0],'desk-'],[seed%2?'mushroom-lamp':'lamp',desk.top,[.39,0],'desk-'],['book',shelf.shelf0,[0,0],'shelf-lower-'],['book',shelf.shelf1,[0,0],'shelf-middle-'],[version>=2?'preserve-jar':'cup',shelf.shelf2,[0,0],'shelf-top-']]){
   const origin=assetOnSurface(kind,surface,offset);if(!origin)throw Error('Object does not fit its surface.');
   emit(kind,origin,p,paint,finishes,prefix);
  }
 }
 else{
  const wood={color:'wood',material:'timber',tint:'#b79067'},light={color:'cream',material:'paint',tint:'#f5e6ce'},hue={color:colors[seed%5],material:'paint'},finishes={wood,light,hue};
  const p=(name,shape,size,x,y,z,finish)=>add(room,name,shape,size,[x,y,z],finish,null,0);
  emit('dining-rug',[0,0,0],p,paint,finishes);
  const table=emit('dining-table',[0,.125,0],p,paint,finishes);
  for(const side of [-1,1]){
   emit('dining-stool',[0,.125,side*.51],p,paint,finishes);
   emit('dish',assetOnSurface('dish',table.top,[side*.30,0]),p,paint,finishes);
  }
  if(version===1)emit('bowl',assetOnSurface('bowl',table.top),p,paint,finishes);
  else{
   const plate=emit('serving-plate',assetOnSurface('serving-plate',table.top),p,paint,{glaze:{color:'cream',material:'ceramic'}});
   for(const [x,z,color,tint] of [[-.09,-.07,'coral','#d47759'],[.09,-.07,'sage','#93b666'],[0,.09,'ochre','#e5bb5b']]){
    const origin=assetOnSurface('fruit',plate.top,[x,z]);if(!origin)throw Error('Fruit does not fit its plate.');
    emit('fruit',origin,p,paint,{hue:{color,material:'paint',tint}});
   }
  }

 }
 const halves=p=>p.rotation%2?[p.size[2]/2,p.size[1]/2,p.size[0]/2]:p.size.map(s=>s/2);
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(const p of pieces){const h=halves(p);for(let i=0;i<3;i++){min[i]=Math.min(min[i],p.position[i]-h[i]);max[i]=Math.max(max[i],p.position[i]+h[i])}}
 const center=[(min[0]+max[0])/2,0,(min[2]+max[2])/2];
 const result=Object.freeze({pieces:Object.freeze(pieces.map(p=>Object.freeze({...p,size:Object.freeze([...p.size]),position:Object.freeze(p.position.map((n,i)=>n-center[i])),finish:Object.freeze({...p.finish}),art:Object.freeze(art.get(p.id).map(a=>Object.freeze({...a,points:Object.freeze(a.points.map(pt=>Object.freeze([...pt])))})))}))),half:Object.freeze([(max[0]-min[0])/2,(max[1]-min[1])/2,(max[2]-min[2])/2]),height:max[1]});
 householdPlacements.set(result,Object.freeze(households.map(h=>Object.freeze({kind:h.kind,ids:Object.freeze(h.ids)}))));
 cache.set(key,result);if(cache.size>128)cache.delete(cache.keys().next().value);return result;
}
export function validatedZones(room){
 if(room.zones===undefined)return [];
 if(room.kind&&room.kind!=='room'||!Array.isArray(room.zones)||room.zones.length>3000)throw Error('Invalid interior groups.');
 return room.zones.map(v=>{if(!v||!(ZONE_KINDS.includes(v.kind)||v.version===3&&DIRECT_ZONE_KINDS.includes(v.kind))||![v.x,v.z].every(n=>Number.isFinite(n)&&Math.abs(n)<=64)||!Number.isInteger(v.turn)||v.turn<0||v.turn>3||!Number.isSafeInteger(v.seed)||v.seed<0||v.seed>4294967295||(v.version!==undefined&&!validVersion(v.version)))throw Error('Invalid interior group.');return {kind:v.kind,x:v.x,z:v.z,turn:v.turn,seed:v.seed,...v.version===undefined?{}:{version:v.version}}});
}
const halfZone=(b,turn)=>turn%2?[b.half[2],b.half[0]]:[b.half[0],b.half[2]];
// Blueprints and positions are immutable. Their four rotated envelopes do
// not depend on the room or candidate position. Reuse local bounds with
// the blueprint's own bounded lifetime rather than allocating them per tap.
const partOrientations=new WeakMap();
function placedParts(blueprint,turn){
 let cached=partOrientations.get(blueprint);if(!cached){cached=[];partOrientations.set(blueprint,cached)}if(cached[turn])return cached[turn];
 const cos=[1,0,-1,0][turn],sin=[0,1,0,-1][turn];
 return cached[turn]=blueprint.pieces.map(p=>{const [x,y,z]=p.position,rot=(p.rotation+turn)%4,h=p.size.map(n=>n/2);
  return {x:x*cos+z*sin,y,z:-x*sin+z*cos,hx:rot%2?h[2]:h[0],hy:h[1],hz:rot%2?h[0]:h[2]}
 });
}
function zoneDoorClear(doors,blueprint,turn,x,z){
 if(!doors.length)return true;
 for(const p of placedParts(blueprint,turn))if(p.y+p.hy>.20&&p.y-p.hy<1.28&&footprintBlocksDoor(doors,x+p.x,z+p.z,p.hx,p.hz))return false;
 return true;
}
export function zoneSupported(cells,cell,v,space=floorSpace(cells,cell)){
 const b=zoneBlueprint(v.kind,v.seed,v.version),[hx,hz]=halfZone(b,v.turn),x=cell.x*2.5+v.x,z=cell.z*2.5+v.z;
 return footprintOnFloor(space.rects,x,z,hx,hz)&&zoneDoorClear(space.doors,b,v.turn,x,z);
}
export function pruneUnsupportedZones(cells){
 const read=createFloorSpaceReader(cells);return cells.map(c=>c.zones?{...c,zones:c.zones.filter(v=>zoneSupported(cells,c,v,read(c)))}:c);
}
export function zoneRecipe(cell,cells,add,paint,space=floorSpace(cells,cell)){
 for(const [index,v] of (cell.zones??[]).entries()){
  if(!zoneSupported(cells,cell,v,space))throw Error('This furniture group needs a clear supported floor.');
  const b=zoneBlueprint(v.kind,v.seed,v.version),cos=[1,0,-1,0][v.turn],sin=[0,1,0,-1][v.turn];
  for(const p of b.pieces){const [x,y,z]=p.position,id=add(cell,'furniture-zone-'+index+'-'+p.part,p.shape,p.size,[cell.x*2.5+v.x+x*cos+z*sin,cell.y*2+.16+y,cell.z*2.5+v.z-x*sin+z*cos],p.finish,null,(p.rotation+v.turn)%4);
   for(const a of p.art)paint(id,a.face,a.points,a.color,a.width)
  }
 }
}
export function planZone(town,cell,hit,seed,halfExtents,{kinds=null}={}){
 if(!cell||cell.kind||!hit?.point)return null;
 const space=floorSpace(town.cells,cell);if(!space.rects.length)return null;
 const existing=space.rooms.flatMap(c=>[...(c.zones??[]).map(z=>z.kind),...(c.furnishSeed===undefined?[]:[ZONE_KINDS[c.furnishSeed%3]])]);
 const order=existing.includes('kitchen')&&!existing.includes('dining')?['dining','living','bedroom','kitchen']:existing.includes('dining')&&!existing.includes('kitchen')?['kitchen','living','bedroom','dining']:existing.includes('living')?['dining','kitchen','bedroom','living']:existing.includes('bedroom')?['living','dining','kitchen','bedroom']:cell.y>0?['bedroom','living','dining','kitchen']:['living','kitchen','dining','bedroom'];
 if(!existing.length&&seed%3){const first=cell.y>0?['bedroom','living','dining'][seed%3]:['living','kitchen','bedroom'][seed%3];const i=order.indexOf(first);if(i>=0)order.unshift(...order.splice(i,1))}
 if(cell.roomUse==='bathroom'){if(existing.includes('bathroom')||existing.includes('washroom'))return null;order.splice(0,order.length,'bathroom','washroom')}
 else if(cell.roomUse==='bedroom'){order.splice(0,order.length,'bedroom','study',...(existing.includes('bedroom')?['play-nook']:[]))}
 else if(cell.roomUse==='common'){const i=order.indexOf('bedroom');if(i>=0)order.splice(i,1);order.push('study','reading-nook',...(existing.includes('living')?['play-nook']:[]))}
 else if(['living','bedroom','kitchen','dining'].every(k=>existing.includes(k)))order.unshift('study');
 order.sort((a,b)=>Number(existing.includes(a))-Number(existing.includes(b)));
 if(kinds!==null){if(!Array.isArray(kinds)||kinds.some(k=>!ZONE_KINDS.includes(k)))throw Error('Unknown furniture group.');const allowed=order.filter(k=>kinds.includes(k));order.splice(0,order.length,...allowed)}
 const touch=[hit.point[0],hit.point[2]],base=cell.y*2+.16,margin=.08,rects=space.rects;
 const xmin=Math.min(...rects.map(r=>r[0])),xmax=Math.max(...rects.map(r=>r[1])),zmin=Math.min(...rects.map(r=>r[2])),zmax=Math.max(...rects.map(r=>r[3]));
 const pieces=town.model.pieces.map(p=>({p,q:p.position,h:halfExtents(p)}));
 const preferred=[[touch[1]-zmin,0],[touch[0]-xmin,1],[zmax-touch[1],2],[xmax-touch[0],3]].sort((a,b)=>a[0]-b[0])[0][1],candidates=[];
 for(const kind of order){
  const blueprint=zoneBlueprint(kind,seed,CURRENT_ZONE_VERSION);
  for(let turn=0;turn<4;turn++){
   const [hx0,hz0]=halfZone(blueprint,turn),hx=hx0+margin,hz=hz0+margin,edgesX=[],edgesZ=[],obstacles=[],parts=placedParts(blueprint,turn);
   for(const [a,b,c,d] of rects){edgesX.push(a-hx,a+hx,b-hx,b+hx);edgesZ.push(c-hz,c+hz,d-hz,d+hz)}
   for(const {p,q,h} of pieces){
    if(q[1]+h[1]<=base+1e-6||q[1]-h[1]>=base+blueprint.height-1e-6||Math.abs(q[0]-touch[0])>h[0]+hx+2.1||Math.abs(q[2]-touch[1])>h[2]+hz+2.1)continue;
    if(town.owners[p.id]?.part==='door'){
     for(const part of parts)if(base+part.y+part.hy>q[1]-h[1]+1e-6&&base+part.y-part.hy<q[1]+h[1]-1e-6)obstacles.push([q[0]-h[0]-part.hx-.02-part.x,q[0]+h[0]+part.hx+.02-part.x,q[2]-h[2]-part.hz-.02-part.z,q[2]+h[2]+part.hz+.02-part.z]);
    }else obstacles.push([q[0]-h[0]-hx,q[0]+h[0]+hx,q[2]-h[2]-hz,q[2]+h[2]+hz]);
   }
   for(const [a,b,c,d] of space.doors)for(const part of parts)if(part.y+part.hy>.20&&part.y-part.hy<1.28)obstacles.push([a-part.hx-.015-part.x,b+part.hx+.015-part.x,c-part.hz-.015-part.z,d+part.hz+.015-part.z]);
   const near=nearestClearPoint(touch,[xmin+hx,xmax-hx,zmin+hz,zmax-hz],obstacles,1.75,{edgesX,edgesZ,support:(x,z)=>footprintOnFloor(rects,x,z,hx-.002,hz-.002)&&zoneDoorClear(space.doors,blueprint,turn,x,z)});
   if(near)candidates.push({kind,x:round(near[0]-cell.x*2.5),z:round(near[1]-cell.z*2.5),turn,seed,version:CURRENT_ZONE_VERSION,score:(near[0]-touch[0])**2+(near[1]-touch[1])**2+order.indexOf(kind)*.5+(turn===preferred?0:.10)});
  }
 }
 const best=candidates.sort((a,b)=>Number(existing.includes(a.kind))-Number(existing.includes(b.kind))||a.score-b.score)[0];if(!best)return null;const {score,...zone}=best;return zone;
}
export function zoneAtPoint(cells,cell,point){
 const {rooms}=floorSpace(cells,cell),matches=[];
 for(const c of rooms)for(const [index,v] of (c.zones??[]).entries()){
  const [hx,hz]=halfZone(zoneBlueprint(v.kind,v.seed,v.version),v.turn),x=c.x*2.5+v.x,z=c.z*2.5+v.z;
  if(Math.abs(point[0]-x)<=hx+.10&&Math.abs(point[2]-z)<=hz+.10)matches.push({cell:c,index,zone:v,d:(point[0]-x)**2+(point[2]-z)**2});
 }
 return matches.sort((a,b)=>a.d-b.d)[0]??null;
}
