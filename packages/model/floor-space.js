import {dividerBetween,exteriorEntrances} from './room-layout.js?v=0.17.17';
// Logical rooms share one continuous floor whenever their horizontal faces
// connect. This is independent of vertical house assembly and visual camera.
const key=(x,y,z)=>[x,y,z].join(','),dirs=[[1,0],[-1,0],[0,1],[0,-1]];
const roomIndex=(cells,y=null)=>new Map(cells.filter(c=>!c.kind&&(y===null||c.y===y)).map(c=>[key(c.x,c.y,c.z),c]));
function roomCellsFromIndex(map,target,logical){
 if(!target)return [];
 const first=map.get(key(target.x,target.y,target.z));if(!first)return [];
 const visited=new Set([key(first.x,first.y,first.z)]),queue=[first];
 for(let i=0;i<queue.length;i++){const c=queue[i];for(const [dx,dz] of dirs){const k=key(c.x+dx,c.y,c.z+dz),next=map.get(k);if(next&&!visited.has(k)&&(!logical||!dividerBetween(c,next))){visited.add(k);queue.push(next)}}}
 return queue;
}
export const floorRoomCells=(cells,target,{logical=false}={})=>target?roomCellsFromIndex(roomIndex(cells,target.y),target,logical):[];
export const interiorRoomCells=(cells,target)=>target?roomCellsFromIndex(roomIndex(cells,target.y),target,true):[];
const floorContext=(cells,entrances=null)=>({all:roomIndex(cells),entrances:entrances??exteriorEntrances(cells)});
export function floorSpace(cells,target,options={}){return indexedFloorSpace(floorContext(cells),target,options)}
function indexedFloorSpace({all,entrances},target,{size=2.5,wall=.16}={}){
 const rooms=roomCellsFromIndex(all,target,true),r=size/2,rects=[],doors=[];
 for(const c of rooms){
  const x=c.x*size,z=c.z*size;
  const neighbor=(dx,dz)=>all.get(key(c.x+dx,c.y,c.z+dz));
  const joined=(dx,dz)=>!!c.joined?.[(dx?0:2)+':'+(dx||dz)];const inset=(dx,dz)=>{const n=neighbor(dx,dz);return !n?joined(dx,dz)?0:wall:dividerBetween(c,n)?wall/2:0};
  rects.push([x-r+inset(-1,0),x+r-inset(1,0),z-r+inset(0,-1),z+r-inset(0,1)]);
  const e=entrances.get(key(c.x,c.y,c.z));
  for(const [dx,dz] of dirs){
   const interior=dividerBetween(c,neighbor(dx,dz))==='door',exterior=e&&(e.axis===0?dx===e.sign&&dz===0:dz===e.sign&&dx===0);
   const seam=joined(dx,dz);if(!interior&&!exterior&&!seam)continue;
   if(dx)doors.push([x+Math.min(dx*r,dx*.40),x+Math.max(dx*r,dx*.40),z-(seam?r:.53),z+(seam?r:.53)]);
   else doors.push([x-(seam?r:.53),x+(seam?r:.53),z+Math.min(dz*r,dz*.40),z+Math.max(dz*r,dz*.40)]);
  }
 }
 return {rooms,rects,doors};
}
// A continuous-room floor may contain hundreds of disjoint rectangles.
// A tiny navigation sample intersects only a few. Index immutable floor
// rectangles once per recipe; maintain the original rectangle summation
// order so the exact arithmetic and boundary acceptance stay unchanged.
const rectGridCache=new WeakMap(),RECT_BUCKET=2.5;
function rectBuckets(rects){
 if(rects.length<8||!Object.isFrozen(rects))return null;
 if(rectGridCache.has(rects))return rectGridCache.get(rects);
 const buckets=new Map();let links=0;
 for(let i=0;i<rects.length;i++){
  const q=rects[i];if(!Object.isFrozen(q)||!q.every(Number.isFinite)){rectGridCache.set(rects,null);return null}
  const [l,r,n,f]=q,x0=Math.floor(l/RECT_BUCKET),x1=Math.floor(r/RECT_BUCKET),z0=Math.floor(n/RECT_BUCKET),z1=Math.floor(f/RECT_BUCKET);
  if(![x0,x1,z0,z1].every(Number.isSafeInteger)||(x1-x0+1)*(z1-z0+1)>32||(links+=(x1-x0+1)*(z1-z0+1))>rects.length*12){rectGridCache.set(rects,null);return null}
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){const k=x+','+z;if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(i)}
 }
 rectGridCache.set(rects,buckets);return buckets;
}
export function footprintOnFloor(rects,x,z,hx,hz){
 const a=x-hx,b=x+hx,c=z-hz,d=z+hz,area=(b-a)*(d-c);
 const buckets=rectBuckets(rects),x0=Math.floor(a/RECT_BUCKET),x1=Math.floor(b/RECT_BUCKET),z0=Math.floor(c/RECT_BUCKET),z1=Math.floor(d/RECT_BUCKET);
 let covered=0;
 // Only use the index when the footprint is small enough to be cheaper.
 // Mutable or non-finite caller data follows the original linear path.
 if(buckets&&[x0,x1,z0,z1].every(Number.isSafeInteger)&&Number.isFinite(area)&&hx>=0&&hz>=0&&(x1-x0+1)*(z1-z0+1)<rects.length){
  const ids=new Set();for(let i=x0;i<=x1;i++)for(let j=z0;j<=z1;j++)for(const id of buckets.get(i+','+j)??[])ids.add(id);
  for(const id of [...ids].sort((a,b)=>a-b)){const [l,r,n,f]=rects[id];covered+=Math.max(0,Math.min(b,r)-Math.max(a,l))*Math.max(0,Math.min(d,f)-Math.max(c,n))}
 }else for(const [l,r,n,f] of rects)covered+=Math.max(0,Math.min(b,r)-Math.max(a,l))*Math.max(0,Math.min(d,f)-Math.max(c,n));
 return Math.abs(covered-area)<=1e-7;
}
export function footprintBlocksDoor(doors,x,z,hx,hz){
 return doors.some(([a,b,c,d])=>x+hx>a+1e-7&&x-hx<b-1e-7&&z+hz>c+1e-7&&z-hz<d-1e-7);
}

// Reader lifetime is one immutable recipe build or prune operation. The
// caller never carries geometry across edits; each connected floor shares
// one result instead of recomputing it for every furnishing group.
export function createFloorSpaceReader(cells,entrances=null){
 const cached=new Map();let context=null;
 return target=>{
  const k=key(target.x,target.y,target.z);if(cached.has(k))return cached.get(k);
  const space=indexedFloorSpace(context??=floorContext(cells,entrances),target);
  const frozen=Object.freeze({rooms:Object.freeze(space.rooms),rects:Object.freeze(space.rects.map(Object.freeze)),doors:Object.freeze(space.doors.map(Object.freeze))});
  for(const c of space.rooms)cached.set(key(c.x,c.y,c.z),frozen);
  if(!cached.has(k))cached.set(k,frozen);
  return frozen;
 };
}
