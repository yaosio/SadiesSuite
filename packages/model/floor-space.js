import {dividerBetween,exteriorEntrances} from './room-layout.js?v=0.16.10';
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
export function footprintOnFloor(rects,x,z,hx,hz){
 const a=x-hx,b=x+hx,c=z-hz,d=z+hz,area=(b-a)*(d-c);
 // The component rectangles have disjoint interiors, so intersection
 // areas can be summed exactly; holes and outer-wall strips remain absent.
 const covered=rects.reduce((sum,[l,r,n,f])=>sum+Math.max(0,Math.min(b,r)-Math.max(a,l))*Math.max(0,Math.min(d,f)-Math.max(c,n)),0);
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
