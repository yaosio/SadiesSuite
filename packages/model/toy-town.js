import {ROOM_USES,exteriorEntrances} from './room-layout.js?v=0.12.4';
import {createFloorSpaceReader} from './floor-space.js?v=0.10.4';
// A small deterministic building recipe, authored entirely as ordinary
// Workshop commands. One cell is a room; exterior detail is derived from
// occupancy so neighbors and stories automatically change the building.
import {HOUSE_STYLES} from './house-styles.js?v=0.10.4';
import {isDecorTheme,decorThemeMap,themedFinish} from './toy-themes.js?v=0.10.4';
import {validatedZones,zoneRecipe} from './toy-zones.js?v=0.12.4';
import {validatedAccents} from './toy-interior.js?v=0.10.4';
import {furnitureRecipe,floorAccentsRecipe} from './toy-furniture.js?v=0.10.4';
import {gardenRecipe,fenceRecipe,pathRecipe} from './toy-decor.js?v=0.10.4';
export const TOWN_CELL=2.5,TOWN_STORY=2,MAX_TOWN_CELLS=25*25*5;
const keyOf=(x,y,z)=>x+','+y+','+z;
const adjacent=[[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0],[0,-1,0]];
// Same connected-room definition as export grouping. Outdoor objects stay
// independent toys, even when their paths or fence rails touch neighbors.
export function toyAssembly(cells,target){
 if(!Array.isArray(cells)||!target||![target.x,target.y,target.z].every(Number.isInteger))throw Error('Choose a valid toy.');
 const by=new Map(cells.map(c=>[keyOf(c.x,c.y,c.z),c]));return assemblyFromIndex(by,target);
}
function assemblyFromIndex(by,target){
 const first=by.get(keyOf(target.x,target.y,target.z));
 if(!first)return [];
 if(first.kind)return [first];
 const result=[],stack=[first],visited=new Set([keyOf(first.x,first.y,first.z)]);
 while(stack.length){
  const c=stack.pop();result.push(c);
  for(const [dx,dy,dz] of adjacent){const k=keyOf(c.x+dx,c.y+dy,c.z+dz),next=by.get(k);if(next&&!next.kind&&!visited.has(k)){visited.add(k);stack.push(next)}}
 }
 return result;
}
// Drop roughly where pointed: exact nearest lattice position first, then
// at most one adjacent grid step to a free footprint. The final recipe still
// goes through all ordinary shape, budget and collision checks.
export function toyDrop(cells,target,dx,dz){
 if(!Number.isFinite(dx)||!Number.isFinite(dz))throw Error('Invalid toy move.');
 if(Math.abs(dx)>26||Math.abs(dz)>26)return null;
 const members=toyAssembly(cells,target);if(!members.length)return null;
 const moving=new Set(members.map(c=>keyOf(c.x,c.y,c.z))),outside=new Set(cells.filter(c=>!moving.has(keyOf(c.x,c.y,c.z))).map(c=>keyOf(c.x,c.y,c.z)));
 const cx=Math.round(dx),cz=Math.round(dz),options=[];
 for(let x=cx-1;x<=cx+1;x++)for(let z=cz-1;z<=cz+1;z++)options.push([x,z]);
 options.sort((a,b)=>((a[0]-dx)**2+(a[1]-dz)**2)-((b[0]-dx)**2+(b[1]-dz)**2)||Math.abs(a[0]-cx)+Math.abs(a[1]-cz)-Math.abs(b[0]-cx)-Math.abs(b[1]-cz)||a[0]-b[0]||a[1]-b[1]);
 for(const [x,z] of options){
  if(members.some(c=>Math.abs(c.x+x)>12||Math.abs(c.z+z)>12||outside.has(keyOf(c.x+x,c.y,c.z+z))))continue;
  return {offset:[x,z],cells:cells.map(c=>moving.has(keyOf(c.x,c.y,c.z))?{...c,x:c.x+x,z:c.z+z}:c)};
 }
 return null;
}
const T=.16,COLORS=['cream','coral','sage','azure','plum','ochre'];
export function townRecipe(input){
 if(!Array.isArray(input)||input.length>MAX_TOWN_CELLS)throw Error('Toy Town is full for this first prototype.');
 const cells=input.map(c=>{
  if(!c||![c.x,c.z,c.y].every(Number.isInteger)||Math.abs(c.x)>12||Math.abs(c.z)>12||c.y<0||c.y>4||!COLORS.includes(c.color))throw Error('Invalid town room.');
  const kind=c.kind??'room',kit=c.kit??1;
  if(c.furnishSeed!==undefined&&(kind!=='room'||!Number.isSafeInteger(c.furnishSeed)||c.furnishSeed<0||c.furnishSeed>4294967295))throw Error('Invalid room furnishings.');
  if(!['room','garden','fence','path'].includes(kind)||(kind!=='room'&&c.y!==0)||(![1,2].includes(kit)&&!(['path','garden'].includes(kind)&&[3,4].includes(kit))&&!(kind==='room'&&[4,5].includes(kit))))throw Error('Invalid town category or style.');
  const seed=c.seed??0,house=c.house??('r'+c.x+'_'+c.z+'_'+c.y);if(!Number.isSafeInteger(seed)||seed<0||seed>4294967295||typeof house!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(house))throw Error('Invalid house variation.');const walls={};
  if(c.walls!==undefined){
   if(kind!=='room')throw Error('Only houses have walls.');
   if(!c.walls||typeof c.walls!=='object'||Array.isArray(c.walls))throw Error('Invalid wall choices.');
   for(const [k,v] of Object.entries(c.walls)){
    if(!['0:-1','0:1','2:-1','2:1'].includes(k)||!v||!COLORS.includes(v.color)||!Number.isSafeInteger(v.seed)||v.seed<0||v.seed>4294967295)throw Error('Invalid wall choice.');
    if(v.kit!==undefined&&![1,2].includes(v.kit))throw Error('Invalid wall style.');
    walls[k]={color:v.color,seed:v.seed,...(v.kit===2?{kit:2}:{})};
   }
  }
  if(c.roomUse!==undefined&&(kind!=='room'||!ROOM_USES.includes(c.roomUse)))throw Error('Invalid room purpose.');
  if(c.entry!==undefined&&(kind!=='room'||c.y!==0||c.entry!==null&&!['0:-1','0:1','2:-1','2:1'].includes(c.entry)))throw Error('Invalid exterior entrance.');
  const dividers={};
  if(c.dividers!==undefined){if(kind!=='room'||!c.dividers||Array.isArray(c.dividers)||typeof c.dividers!=='object')throw Error('Invalid interior partition.');
   for(const [axis,type] of Object.entries(c.dividers)){if(!['x','z'].includes(axis)||!['wall','door'].includes(type))throw Error('Invalid interior partition.');dividers[axis]=type}
  }
  if(c.style!==undefined&&(kind!=='room'||!HOUSE_STYLES.includes(c.style)))throw Error('Invalid house style.');
  if(c.decorTheme!==undefined&&(kind!=='room'||!isDecorTheme(c.decorTheme)))throw Error('Invalid interior theme.');
  const accents=validatedAccents(c),zones=validatedZones(c);
  return {x:c.x,z:c.z,y:c.y,color:c.color,seed,house,...(c.style!==undefined?{style:c.style}:{}),...(c.roomUse!==undefined?{roomUse:c.roomUse}:{}),...(c.entry!==undefined?{entry:c.entry}:{}),...(Object.keys(dividers).length?{dividers}:{}),...(c.decorTheme!==undefined?{decorTheme:c.decorTheme}:{}),...(accents.length?{accents}:{}),...(zones.length?{zones}:{}),...(kind!=='room'?{kind}:{}),...(kit!==1?{kit}:{}),...(c.furnishSeed!==undefined?{furnishSeed:c.furnishSeed}:{}),...(Object.keys(walls).length?{walls}: {})};
 }).sort((a,b)=>a.y-b.y||a.z-b.z||a.x-b.x);
 const key=(x,y,z)=>x+','+y+','+z,by=new Map(cells.map(c=>[key(c.x,c.y,c.z),c]));
 if(by.size!==cells.length)throw Error('Something already exists there.');
 const roomCells=cells.filter(c=>!c.kind),has=(x,y,z)=>!!by.get(key(x,y,z))&&!by.get(key(x,y,z)).kind;
 for(const c of roomCells)if(c.y>0&&!has(c.x,c.y-1,c.z))throw Error('A room needs another room below it.');
 for(const c of roomCells)for(const axis of Object.keys(c.dividers??{}))if(!has(c.x+(axis==='x'?1:0),c.y,c.z+(axis==='z'?1:0)))throw Error('An interior partition needs rooms on both sides.');
 const entries=exteriorEntrances(cells);
 const commands=[],owners={},readFloor=createFloorSpaceReader(cells,entries),themes=decorThemeMap(cells,readFloor);let next=1;
 const tint={cream:'#f5dcae',coral:'#e8aa91',sage:'#b9d5a5',azure:'#b2d8e1',plum:'#d8bedf',ochre:'#edce88'};
 const add=(c,part,shape,size,position,finish,face=null,rotation=0)=>{
  const id='p'+next++;commands.push({type:'add',shape,size,position,rotation,tilt:0,...themedFinish(part,finish,themes.get(key(c.x,c.y,c.z)))});
  owners[id]={x:c.x,y:c.y,z:c.z,house:c.house,part,face,...(c.kind?{kind:c.kind}:{})};return id;
 };
 const paint=(id,face,points,color,width)=>commands.push({type:'draw-stroke',segments:[{id,face,points,color,width}]});
 const roofs=[{color:'azure',material:'paint',tint:'#3f878c'},{color:'coral',material:'paint',tint:'#b75f50'},{color:'plum',material:'paint',tint:'#8973a3'},{color:'sage',material:'paint',tint:'#62936d'}];
 const roomFloor=(c,legacy)=>c.kit!==5?legacy:
   c.roomUse==='bathroom'?{color:'azure',material:'mosaic',tint:'#c3dce0'}:
   c.roomUse==='kitchen'?{color:'cream',material:'tile',tint:'#e9dbc0'}:
   c.roomUse==='bedroom'?{color:'cream',material:'timber',tint:'#d8c5b1'}:
   {color:'wood',material:'timber',tint:'#d6ad83'};
 const trim={color:'wood',material:'timber',tint:'#b88d60'},glass={color:'azure',material:'paint',tint:'#82c6db'},door={color:'azure',material:'paint',tint:'#427982'};
 for(const c of cells){
  if(c.kind==='garden'){gardenRecipe(c,add,TOWN_CELL,paint,(dx,dz)=>by.get(key(c.x+dx,0,c.z+dz)));continue}
  if(c.kind==='fence'){fenceRecipe(c,add,(x,z)=>by.get(key(x,0,z))?.kind==='fence',TOWN_CELL);continue}
  if(c.kind==='path'){
   const reachesDoor=(dx,dz)=>{
    if(![3,4].includes(c.kit))return false;
    const face=entries.get(key(c.x+dx,0,c.z+dz));
    return !!face&&(dx?face.axis===0&&face.sign===-dx:face.axis===2&&face.sign===-dz);
   };
   pathRecipe(c,add,(x,z)=>by.get(key(x,0,z))?.kind==='path',TOWN_CELL,reachesDoor);continue;
  }
  const X=c.x*TOWN_CELL,Z=c.z*TOWN_CELL,Y=c.y*TOWN_STORY,R=TOWN_CELL/2;
  const wall={color:c.color,material:'plaster',tint:tint[c.color]};
  const neighbors=[{axis:0,sign:-1,dx:-1,dz:0},{axis:0,sign:1,dx:1,dz:0},{axis:2,sign:-1,dx:0,dz:-1},{axis:2,sign:1,dx:0,dz:1}];
  const exposed=neighbors.filter(f=>!has(c.x+f.dx,c.y,c.z+f.dz));
  const chosen=entries.get(key(c.x,c.y,c.z)),entrance=chosen?exposed.find(f=>f.axis===chosen.axis&&f.sign===chosen.sign):null;
  add(c,'floor','slab',[TOWN_CELL,T,TOWN_CELL],[X,Y+T/2,Z],roomFloor(c,c.y===0?trim:wall));
  for(const face of exposed){
   const {axis:n,sign}=face,u=2-n,base=[X,Y,Z],h=TOWN_STORY-T;
   const choice=c.walls?.[n+':'+sign],wallColor=choice?.color??c.color,wallSeed=choice?.seed??c.seed;
   const finishWall={color:wallColor,material:'plaster',tint:tint[wallColor]};
   // X walls span the cell; Z walls leave precisely the room's exposed
   // perpendicular walls. Shared faces are omitted rather than buried.
   let lo=-R,hi=R;
   if(n===2){if(!has(c.x-1,c.y,c.z))lo+=T;if(!has(c.x+1,c.y,c.z))hi-=T}
   const center=(lo+hi)/2,length=hi-lo;
   const part=(part,ww,hh,dd,px,py,pz,finish,shape='block')=>{
    const sz=[0,hh,0],pos=[...base];sz[u]=ww;sz[n]=dd;
    pos[u]+=px;pos[1]+=py;pos[n]+=pz;
    return add(c,part,shape,sz,pos,finish,{axis:n,sign});
   };
   const wallN=sign*(R-T/2),isDoor=face===entrance;
   if(isDoor){
    const dw=.82,dh=1.28,j=(length-dw)/2;
    for(const side of [-1,1])part('wall',j,h,T,center+side*(dw/2+j/2),T+h/2,wallN,finishWall);
    part('lintel',dw,h-dh,T,center,T+dh+(h-dh)/2,wallN,finishWall);
    // An open leaf on the inside edge: it is actual editable solid geometry.
    part('door',.125,dh,dw,center-dw/2+.0625,T+dh/2,sign*(R-T-dw/2),door);
    part('step',1.04,.125,.22,center,.0625,sign*(R+.11),trim,'slab');
    const stripes=3+(wallSeed%2),awning=roofs[(wallSeed>>>3)%roofs.length];
    if(c.style==='townhouse')part('awning',1.06,.20,.24,center,T+dh+.12,sign*(R+.12),trim,'slab');
    else if(c.style==='villa')part('awning',1.22,.16,.40,center,T+dh+.14,sign*(R+.20),{color:'cream',material:'paint',tint:'#fff1d4'},'slab');
    else for(let i=0;i<stripes;i++)part('awning',.28,.15,.43,center+(i-(stripes-1)/2)*.28,T+dh+.14,sign*(R+.215),i%2?{color:'cream',material:'paint',tint:'#fff1d4'}:awning,'slab');
    part('planter',.30,.25,.30,center+Math.min(.85,length/2-.2),.125,sign*(R+.18),{color:'coral',material:'paint',tint:'#bd7157'},'cylinder');
    part('plant',.28,.32,.28,center+Math.min(.85,length/2-.2),.41,sign*(R+.18),{color:'sage',material:'paint',tint:'#78a965'},'sphere');

   }else{
    part('wall',length,h,T,center,T+h/2,wallN,finishWall);
    // A neighboring lower roof can rise through the normal window/sill
    // zone. Keep that wall plain rather than embed a decorative object.
    if(c.y>0&&has(c.x+face.dx,c.y-1,c.z+face.dz))continue;
    const newer=[2,4,5].includes(choice?.kit??c.kit),style=c.style,count=c.style==='cottage'?1:c.style==='townhouse'?2:c.style==='villa'?3:newer?1+((wallSeed>>>13)%3):1;
    const ww=style==='cottage'?.82:style==='townhouse'?.54:count===1?.8+.1*((wallSeed>>>7)%4):count===2?.64:.42,wh=style==='townhouse'?1.06:style==='villa'?.88:.70+.04*((wallSeed>>>10)%4),spacing=count===2?.88:.60;
    for(let i=0;i<count;i++){
     const cx=center+(i-(count-1)/2)*spacing,windowId=part('window',ww,wh,.125,cx,T+1.02,sign*(R+.0625),glass);
     const f=n*2+(sign===1?1:0),ink='#eaf4e6',xy=pts=>n===0?pts.map(p=>[p[1],p[0]]):pts;
     paint(windowId,f,xy([[110,110],[910,110],[910,910],[110,910],[110,110]]),ink,44);
     if(!newer||(wallSeed>>>17)%3!==1)paint(windowId,f,xy([[512,110],[512,910]]),ink,39);
     if(!newer||(wallSeed>>>17)%3!==2)paint(windowId,f,xy([[110,512],[910,512]]),ink,39);
     part('sill',ww+.14,.125,.24,cx,T+1.02-wh/2-.0625,sign*(R+.12),trim,'slab');
     if(style==='cottage'){
      const shutter={color:'sage',material:'timber',tint:'#739b83'};
      for(const side of [-1,1])part('shutter',.22,wh,.125,cx+side*(ww/2+.11),T+1.02,sign*(R+.0625),shutter,'slab');
     }else if(style==='townhouse'){
      part('window-cap',ww+.18,.125,.18,cx,T+1.02+wh/2+.0625,sign*(R+.09),{color:'cream',material:'paint',tint:'#f7e9cf'},'slab');
     }
    }
   }
  }
  // Canonical positive-edge interior walls. Lower and upper portions
  // are real solids; the cutaway hides upper pieces only while viewing inside.
  for(const [axis,type] of Object.entries(c.dividers??{})){
   const n=axis==='x'?0:2,u=2-n,dx=n===0?1:0,dz=n===2?1:0;
   const edge=[X,Y,Z];edge[n]+=R;
   const endInset=sign=>{
    const tx=u===0?sign:0,tz=u===2?sign:0;
    if(!has(c.x+tx,c.y,c.z+tz)||!has(c.x+dx+tx,c.y,c.z+dz+tz))return T;
    // X partitions are continuous at T-junctions; Z walls stop at the
    // actual X wall face. This partitions the joint without overlapping.
    if(n===2){
     const left=c.x+(sign<0?-1:0);
     if(by.get(key(left,c.y,c.z))?.dividers?.x||by.get(key(left,c.y,c.z+1))?.dividers?.x)return T/2;
    }
    return 0;
   };
   const lo=-R+endInset(-1),hi=R-endInset(1),h=TOWN_STORY-T;
   const wallPart=(part,a,b,bottom,height)=>{
    if(b-a<.125||height<.125)return;
    const position=[...edge],size=[0,height,0];size[n]=T;size[u]=b-a;position[u]+=(a+b)/2;position[1]+=T+bottom+height/2;
    add(c,part,'block',size,position,{color:'cream',material:'plaster',tint:'#f0e5d1'});
   };
   const dh=1.28,low=.55;
   for(const [a,b] of type==='door'?[[lo,-.41],[.41,hi]]:[[lo,hi]]){
    wallPart('divider-low',a,b,0,low);wallPart('divider-upper',a,b,low,h-low);
   }
   if(type==='door')wallPart('divider-upper',-.41,.41,dh,h-dh);
  }
  if(c.furnishSeed!==undefined)furnitureRecipe(c,entrance,add,paint,TOWN_CELL,TOWN_STORY,T);
  if(c.accents?.some(a=>a.anchor==='floor-space'))floorAccentsRecipe(c,cells,add,paint,TOWN_CELL,TOWN_STORY,T,readFloor(c));
  if(c.zones?.length)zoneRecipe(c,cells,add,paint,readFloor(c));
 }
 // Make a roof per connected straight run of exposed tops, which adapts
 // when a neighbor is added. Raised rooms naturally lose the roof below.
 const tops=roomCells.filter(c=>!has(c.x,c.y+1,c.z)),remaining=new Set(tops.map(c=>key(c.x,c.y,c.z)));
 for(const a of tops){
  const k=key(a.x,a.y,a.z);if(!remaining.has(k))continue;
  let last=a.x;
  while(last-a.x<6&&remaining.has(key(last+1,a.y,a.z))&&by.get(key(last+1,a.y,a.z)).style===a.style)last++;
  for(let x=a.x;x<=last;x++)remaining.delete(key(x,a.y,a.z));
  const X=(a.x+last)*TOWN_CELL/2,Z=a.z*TOWN_CELL,Y=(a.y+1)*TOWN_STORY,w=(last-a.x+1)*TOWN_CELL;
  add(a,'roof','slab',[w,.18,TOWN_CELL],[X,Y+.09,Z],trim);
  const roofBase=roofs[(a.seed>>>1)%roofs.length],roof=[4,5].includes(a.kit)?{...roofBase,material:'tile'}:roofBase,rh=.55+.13*((a.seed>>>5)%5);
  const roofVariant=[2,4,5].includes(a.kit)?(a.seed>>>12)%4:-1;
  if(a.style==='cottage'){
   // Taller pitched roof and painted wooden shutters give a distinct silhouette.
   const height=.92+.10*((a.seed>>>5)%3);
   if([4,5].includes(a.kit)&&w===TOWN_CELL&&(a.seed>>>5)%2===0)
    add(a,'roof','pyramid',[w,height,TOWN_CELL],[X,Y+.18+height/2,Z],roof);
   else add(a,'roof','wedge',[TOWN_CELL,height,w],[X,Y+.18+height/2,Z],roof,null,1);
  }else if(a.style==='townhouse'){
   const cap={color:'cream',material:'paint',tint:'#f4e3c7'},parapet=.28,d=.16;
   add(a,'roof','slab',[w,.20,TOWN_CELL],[X,Y+.28,Z],roofBase);
   for(const sign of [-1,1]){
    add(a,'roof','block',[w,parapet,d],[X,Y+.38+parapet/2,Z+sign*(TOWN_CELL-d)/2],cap);
    add(a,'roof','block',[d,parapet,TOWN_CELL-2*d],[X+sign*(w-d)/2,Y+.38+parapet/2,Z],cap);
   }
  }else if(a.style==='villa'){
   // Mediterranean-style stacked terracotta roof with a little ceramic cupola.
   const terracotta={color:'coral',material:[4,5].includes(a.kit)?'tile':'paint',tint:'#bd7762'};
   add(a,'roof','slab',[w,.21,TOWN_CELL],[X,Y+.285,Z],terracotta);
   add(a,'roof','slab',[w-.32,.22,TOWN_CELL-.32],[X,Y+.50,Z],terracotta);
   add(a,'roof','cylinder',[.55,.33,.55],[X,Y+.775,Z],{color:'cream',material:'plaster',tint:'#f5debe'});
   add(a,'roof','sphere',[.64,.39,.64],[X,Y+1.135,Z],roofBase);
  }else if((a.seed>>>12)%4===3){
   add(a,'roof','slab',[w,.28,TOWN_CELL],[X,Y+.18+.14,Z],roof);
   add(a,'roof','slab',[w-.32,.18,TOWN_CELL-.32],[X,Y+.46+.09,Z],roof);
   if([2,4,5].includes(a.kit)&&(a.seed>>>16)%2===0)add(a,'roof','block',[.3,.52,.35],[X+w/2-.50,Y+.64+.26,Z-.58],{color:'coral',material:'plaster',tint:'#b67862'});
  }else if(roofVariant===0||roofVariant===2){
   add(a,'roof','wedge',[TOWN_CELL,rh,w],[X,Y+.18+rh/2,Z],roof,null,1);
  }else add(a,'roof','wedge',[w,rh,TOWN_CELL],[X,Y+.18+rh/2,Z],roof);
 }
 // A connected toy building exports as a reusable assembly; the user
 // can still edit individual pieces inside Workshop.
 const visited=new Set(),ownerByCell=new Map();
 for(const [id,c] of Object.entries(owners)){const k=key(c.x,c.y,c.z),ids=ownerByCell.get(k)??[];ids.push(id);ownerByCell.set(k,ids)}
 for(const first of cells){const k=key(first.x,first.y,first.z);if(visited.has(k))continue;
  const ids=[];
  for(const c of assemblyFromIndex(by,first)){const ck=key(c.x,c.y,c.z);visited.add(ck);ids.push(...(ownerByCell.get(ck)??[]))}
  if(ids.length>1)commands.push({type:'create-group',ids});
 }
 return {cells,commands,owners};
}
