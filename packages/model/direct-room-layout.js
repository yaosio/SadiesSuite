import {interiorRoomCells} from './floor-space.js?v=0.10.4';
// A drawn footprint can contain generous shared space rather than a long
// unfurnished hallway. Split only oversized connected common rooms along
// real shared module edges; all resulting rooms have a doorway, and the
// pre-existing exterior entrance and private-room doors stay intact.
const key=c=>c.x+','+c.y+','+c.z,dirs=[[1,0],[-1,0],[0,1],[0,-1]];
function connected(cells){
 if(!cells.length)return false;const map=new Map(cells.map(c=>[key(c),c])),seen=new Set([key(cells[0])]),q=[cells[0]];
 for(const c of q)for(const [dx,dz] of dirs){const k=(c.x+dx)+','+c.y+','+(c.z+dz);if(map.has(k)&&!seen.has(k)){seen.add(k);q.push(map.get(k))}}
 return seen.size===cells.length;
}
export function subdivideDirectRooms(input){
 const result=input.map(c=>({...c,dividers:{...c.dividers}}));
 for(let pass=0;pass<8;pass++){
  const visited=new Set(),rooms=[];
  for(const c of result){if(visited.has(key(c)))continue;const room=interiorRoomCells(result,c);for(const v of room)visited.add(key(v));if(c.roomUse==='common'&&room.length>4)rooms.push(room)}
  let best=null;
  for(const room of rooms)for(const axis of ['x','z']){
   const values=[...new Set(room.map(c=>c[axis]))].sort((a,b)=>a-b);
   for(const cut of values.slice(0,-1)){
    const left=room.filter(c=>c[axis]<=cut),right=room.filter(c=>c[axis]>cut);
    if(left.length<2||right.length<2||!connected(left)||!connected(right))continue;
    const other=new Set(right.map(key)),edges=left.filter(c=>c[axis]===cut&&other.has((c.x+(axis==='x'?1:0))+','+c.y+','+(c.z+(axis==='z'?1:0))));
    if(!edges.length)continue;const score=Math.max(left.length,right.length)+edges.length*.1;
    if(!best||score<best.score)best={edges,axis,score};
   }
  }
  if(!best)break;
  const edges=best.edges.sort((a,b)=>a.z-b.z||a.x-b.x),door=edges[Math.floor(edges.length/2)];
  for(const c of edges)c.dividers[best.axis]=c===door?'door':'wall';
 }
 return result;
}

// A linked house retains its actual entrance even when room expansion
// changes the best interior partition. The linked doorway must remain on
// an exterior edge; the same data drives the door mesh and path endpoint.
import {planNewHome} from './room-layout.js?v=0.10.4';
export function entryExposed(p){
 if(!p.entry)return false;const [x,z]=p.entry.cell??[],[axis,sign]=String(p.entry.face).split(':').map(Number);
 if(![0,2].includes(axis)||![-1,1].includes(sign)||!p.cells.some(c=>c[0]===x&&c[1]===z))return false;
 return !p.cells.some(c=>c[0]===x+(axis===0?sign:0)&&c[1]===z+(axis===2?sign:0));
}
export function directHomeRooms(p){
 const seed=[0,2,4,6,32,35][p.variant],make=(x,y,z)=>({x,y,z,kit:5,style:p.style,seed,color:p.color,house:'direct-house'}),raw=[...p.cells.map(([x,z])=>make(x,0,z)),...(p.upper??[]).map(([x,z,y])=>make(x,y,z))];
 const unvisited=new Set(raw.map(key)),by=new Map(raw.map(c=>[key(c),c])),cells=[];
 // Disconnected upper footprints remain separate usable room groups on
 // their supported storey; they are never treated as one fictitious floor.
 for(const initial of raw){if(!unvisited.has(key(initial)))continue;const group=[initial];unvisited.delete(key(initial));for(const c of group)for(const [dx,dz] of dirs){const k=(c.x+dx)+','+c.y+','+(c.z+dz);if(unvisited.has(k)){unvisited.delete(k);group.push(by.get(k))}}cells.push(...planNewHome(group))}
 if(!p.entry)return cells;
 if(!entryExposed(p))throw Error('Linked house entrance must remain exterior.');
 const target=cells.find(c=>c.y===0&&c.x===p.entry.cell[0]&&c.z===p.entry.cell[1]);
 const common=new Set(interiorRoomCells(cells,target).map(key));
 // If the old plan put the pinned door in a private room, swap its use
 // with the old entry-room instead of converting every room to common.
 const oldEntry=cells.find(c=>typeof c.entry==='string'),swap=target.roomUse!=='common'&&oldEntry&&!common.has(key(oldEntry))?new Set(interiorRoomCells(cells,oldEntry).map(key)):new Set();
 return cells.map(c=>c.y?c:({...c,entry:c===target?p.entry.face:null,...(common.has(key(c))?{roomUse:'common'}:swap.has(key(c))?{roomUse:target.roomUse}: {})}));
}
export function directEntry(p){
 if(p.entry)return p.entry;
 const c=directHomeRooms(p).find(c=>typeof c.entry==='string');
 return c?{cell:[c.x,c.z],face:c.entry}:null;
}
