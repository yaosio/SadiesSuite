// A room program, a real wall, and clear access are more important than
// maximizing the number of individual items. Used only by direct town.
import {floorSpace,footprintOnFloor} from './floor-space.js?v=0.10.4';
import {zoneBlueprint,zoneSupported,CURRENT_ZONE_VERSION} from './toy-zones.js?v=0.12.4';
const CELL=2.5,STEP=.18,R=.17,GAP=.06,key=c=>[c.x,c.y,c.z].join(',');
const turns=[[1,0],[0,1],[-1,0],[0,-1]],round=v=>Math.round(v*1000)/1000;
const half=(b,t)=>t%2?[b.half[2],b.half[0]]:[b.half[0],b.half[2]];
function rectangle(c,z){const b=zoneBlueprint(z.kind,z.seed,z.version),[hx,hz]=half(b,z.turn),x=c.x*CELL+z.x,y=c.z*CELL+z.z;return {x,z:y,hx,hz,zone:z,cell:c}}
function blockers(c,z){
 const b=zoneBlueprint(z.kind,z.seed,z.version),[cos,sin]=turns[z.turn],x=c.x*CELL+z.x,zz=c.z*CELL+z.z;
 return b.pieces.filter(p=>p.position[1]+p.size[1]/2>.2&&p.position[1]-p.size[1]/2<1.6).map(p=>{
  const [a,,d]=p.position,rot=(p.rotation+z.turn)%4,hx=p.size[rot%2?2:0]/2,hz=p.size[rot%2?0:2]/2;
  return {x:x+a*cos+d*sin,z:zz-a*sin+d*cos,hx,hz};
 })
}
const overlaps=(a,b,gap=.04)=>Math.abs(a.x-b.x)<a.hx+b.hx+gap&&Math.abs(a.z-b.z)<a.hz+b.hz+gap;
// Fixed global lattice, but only samples inside the actual floor rectangles.
// A conservative clearance square is bigger than a STEP/2 interpolation.
function navigationGrid(space){
 const nodes=new Map();
 for(const [a,b,c,d] of space.rects)for(let i=Math.ceil(a/STEP);i<=Math.floor(b/STEP);i++)for(let j=Math.ceil(c/STEP);j<=Math.floor(d/STEP);j++){
  const x=i*STEP,z=j*STEP,k=i+','+j;
  if(!nodes.has(k)&&footprintOnFloor(space.rects,x,z,R,R))nodes.set(k,{i,j,x,z,k})
 }
 return nodes;
}
function navigable(space,grid,groups){
 const obstacles=groups.flatMap(g=>blockers(g.cell,g.zone)),free=new Map();
 for(const [k,n] of grid)if(!obstacles.some(o=>Math.abs(n.x-o.x)<=o.hx+R+.028&&Math.abs(n.z-o.z)<=o.hz+R+.028))free.set(k,n);
 if(free.size<4)return false;
 const components=[],labels=new Map();
 for(const n of free.values())if(!labels.has(n.k)){
  const id=components.length,q=[n];labels.set(n.k,id);
  for(const v of q)for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const k=(v.i+di)+','+(v.j+dj);if(free.has(k)&&!labels.has(k)){labels.set(k,id);q.push(free.get(k))}}
  components.push(q);
 }
 const doors=space.doors.map(([a,b,c,d])=>[...free.values()].filter(n=>n.x>=a-.18&&n.x<=b+.18&&n.z>=c-.18&&n.z<=d+.18));
 if(doors.some(a=>!a.length))return false;
 const access=g=>{
  const [cos,sin]=turns[g.zone.turn],fx=sin,fz=cos,sx=cos,sz=-sin,front=g.zone.turn%2?g.hx:g.hz,side=g.zone.turn%2?g.hz:g.hx;
  const bed=g.zone.kind.startsWith('bedroom'),dine=g.zone.kind==='dining';
  return [...free.values()].filter(n=>{
   const dx=n.x-g.x,dz=n.z-g.z,f=dx*fx+dz*fz,s=dx*sx+dz*sz;
   if(bed)return Math.abs(s)>=side-.07&&Math.abs(s)<=side+.57&&Math.abs(f)<front+.05;
   if(dine)return (Math.abs(f)>=front-.07&&Math.abs(f)<=front+.57&&Math.abs(s)<side+.08)||(Math.abs(s)>=side-.07&&Math.abs(s)<=side+.57&&Math.abs(f)<front+.08);
   return f>=front-.08&&f<=front+.57&&Math.abs(s)<side+.08;
  })
 };
 const accessSets=groups.map(access);if(accessSets.some(a=>!a.length))return false;
 // All entry areas and each group must be accessible through the SAME
 // connected free-space component. A stranded rug-filled niche is fine.
 return components.some((nodes,id)=>nodes.length>=4&&[...doors,...accessSets].every(set=>set.some(n=>labels.get(n.k)===id)));
}
function isWall(space,turn,wall,center,h){
 // Sample the back of a group: require it to face an actual boundary,
 // not an internal open-cell seam. Insets in floorSpace include real walls.
 const side=turn%2?1:0,normal=turn===0||turn===1?-1:1;
 for(const along of [center-h*.8,center,center+h*.8]){
  const [x,z]=side?[wall+normal*.035,along]:[along,wall+normal*.035];
  if(footprintOnFloor(space.rects,x,z,.008,.008))return false;
 }return true;
}
function candidates(space,kind,seed,existing){
 const b=zoneBlueprint(kind,seed,CURRENT_ZONE_VERSION),c=space.rooms[0],out=[],seen=new Set(),dining=kind==='dining';
 const push=(x,z,turn)=>{
  const v={kind,seed,version:CURRENT_ZONE_VERSION,turn,x:round(x-c.x*CELL),z:round(z-c.z*CELL)},g=rectangle(c,v),k=[v.x,v.z,turn].join(',');
  if(seen.has(k)||existing.some(o=>overlaps(o,g))||blockers(g.cell,g.zone).some(o=>space.doors.some(([a,b,c,d])=>o.x+o.hx>a-.10&&o.x-o.hx<b+.10&&o.z+o.hz>c-.10&&o.z-o.hz<d+.10))||!zoneSupported(space.rooms,c,v,space))return;seen.add(k);
  if(kind==='bathroom-wall'){
   const sideTurn=(turn+1)%4,sideWall=turn===0?g.x-g.hx-GAP:turn===1?g.z+g.hz+GAP:turn===2?g.x+g.hx+GAP:g.z-g.hz-GAP,center=sideTurn%2?g.z:g.x,span=sideTurn%2?g.hz:g.hx;
   if(!isWall(space,sideTurn,sideWall,center,span))return;
  }
  const doorDistance=space.doors.length?Math.min(...space.doors.map(([a,b,d,e])=>Math.hypot(x-(a+b)/2,z-(d+e)/2))):2;
  const sep=existing.length?Math.min(...existing.map(o=>Math.hypot(o.x-x,o.z-z))):0;
  const score=doorDistance*.55+Math.min(sep,3)*.35+(dining?-.5*Math.hypot(x-c.x*CELL,z-c.z*CELL):0);
  out.push({...g,score})
 };
 for(const [a,bx,c0,d] of space.rects)for(let turn=0;turn<4;turn++){
  const [hx,hz]=half(b,turn);
  if(dining){for(const dx of [-.35,0,.35])for(const dz of [-.35,0,.35])push((a+bx)/2+dx,(c0+d)/2+dz,turn);continue}
  const horizontal=turn%2===0,wall=turn===0?c0:turn===1?a:turn===2?d:bx,horizontalHalf=horizontal?hx:hz;
  const lo=horizontal?a:c0,hi=horizontal?bx:d;
  const alongs=[(lo+hi)/2,lo+horizontalHalf+GAP,hi-horizontalHalf-GAP,(lo+hi)/2-.35,(lo+hi)/2+.35];
  for(const along of alongs){if(!isWall(space,turn,wall,along,horizontalHalf))continue;const diff=(horizontal?hz:hx)+GAP;
   if(horizontal)push(along,wall+(turn===0?diff:-diff),turn);else push(wall+(turn===1?diff:-diff),along,turn);
  }
 }
 return out.sort((a,b)=>b.score-a.score||a.zone.turn-b.zone.turn||a.zone.x-b.zone.x||a.zone.z-b.zone.z);
}
// The caller validates the complete proposal through the ordinary checked
// room builder. If that rejects it, a second pass supplies the checked
// builder per candidate. Distinct upper-floor groups are all visited.
export function furnishDirectRooms(cells,seed,theme,build){
 const roomKeys=new Set(),rooms=[];
 for(const c of cells){if(roomKeys.has(key(c)))continue;const space=floorSpace(cells,c);for(const v of space.rooms)roomKeys.add(key(v));rooms.push({initial:c,space})}
 rooms.sort((a,b)=>a.initial.y-b.initial.y||Number(!a.space.rooms.some(c=>typeof c.entry==='string'))-Number(!b.space.rooms.some(c=>typeof c.entry==='string'))||a.initial.z-b.initial.z||a.initial.x-b.initial.x);
 let local=cells.map(c=>({...c,decorTheme:theme})),common=0;const commonCount=rooms.filter(r=>r.initial.y===0&&r.initial.roomUse==='common').length,used=new Set();
 for(const {initial,space} of rooms){
  if(!space.rooms.length)continue;
  const grid=navigationGrid(space),area=space.rects.reduce((n,[a,b,c,d])=>n+(b-a)*(d-c),0),privateRoom=initial.roomUse==='bedroom',bath=initial.roomUse==='bathroom',kitchen=initial.roomUse==='kitchen';
  let programs;
  if(bath)programs=[['bathroom-wall','washroom-wall']];
  else if(kitchen)programs=[['kitchen','kitchenette'],...(area>7?[['dining']]:[])];
  else if(privateRoom)programs=[['bedroom','bedroom-compact','bedroom-simple'],...(area>8?[['study','reading-nook']]:[])];
  else {
   const index=common++;
   if(initial.y>0)programs=[['study','reading-nook','play-nook'],...(area>8?[['living','living-compact']]:[])];
   else if(index===0)programs=[area<7?['living-compact','living','reading-nook']:['living','living-compact','reading-nook'],...(area>11?[['dining']]:[])];
   else programs=[...(!used.has('dining')?[['dining']]:[]),['study','reading-nook','play-nook']];
  }
  const groups=[];
  for(const options of programs){
   let accepted=false;
   for(const kind of options){
    for(const g of candidates(space,kind,seed,groups).slice(0,14)){
     if(!navigable(space,grid,[...groups,g]))continue;
     const proposed=local.map(c=>key(c)===key(g.cell)?{...c,zones:[...(c.zones??[]),g.zone]}:c);
     try{if(build)build(proposed);local=proposed;groups.push(g);if(!privateRoom&&!bath&&initial.y===0)used.add(kind==='kitchenette'?'kitchen':kind==='living-compact'?'living':kind);accepted=true;break}catch(e){if(!/overlap|enclose|supported floor|detailed|budget|bounds/i.test(e.message))throw e}
    }
    if(accepted)break;
   }
  }
 }
 return local;
}
