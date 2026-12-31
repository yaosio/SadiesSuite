import {interiorRoomCells} from './floor-space.js?v=0.16.0';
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
 for(let pass=0;pass<Math.max(8,Math.ceil(result.length/2));pass++){
  const visited=new Set(),rooms=[];
  for(const c of result){if(visited.has(key(c)))continue;const room=interiorRoomCells(result,c);for(const v of room)visited.add(key(v));if(c.roomUse==='common'&&room.length>4)rooms.push(room)}
  let best=null;
  for(const room of rooms)for(const axis of ['x','z']){
   const values=[...new Set(room.map(c=>c[axis]))].sort((a,b)=>a-b);
   for(const cut of values.slice(0,-1)){
    const left=room.filter(c=>c[axis]<=cut),right=room.filter(c=>c[axis]>cut);
    if(left.length<2||right.length<2||!connected(left)||!connected(right))continue;
    const other=new Set(right.map(key)),edges=left.filter(c=>c[axis]===cut&&other.has((c.x+(axis==='x'?1:0))+','+c.y+','+(c.z+(axis==='z'?1:0))));
    if(!edges.length)continue;const score=-room.length*2+Math.max(left.length,right.length)+edges.length*.1;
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
import {planNewHome} from './room-layout.js?v=0.16.0';
import {jointOpenings} from './direct-joints.js?v=0.16.0';
export function entryExposed(p){
 if(!p.entry)return false;const [x,z]=p.entry.cell??[],[axis,sign]=String(p.entry.face).split(':').map(Number);
 if(![0,2].includes(axis)||![-1,1].includes(sign)||!p.cells.some(c=>c[0]===x&&c[1]===z))return false;
 return !jointOpenings(p,x,z)?.[p.entry.face]&&!p.cells.some(c=>c[0]===x+(axis===0?sign:0)&&c[1]===z+(axis===2?sign:0));
}
// Ground-floor circulation starts at the real exterior door. Peel off
// private rooms only while the common space stays connected and every
// previously assigned private room still opens directly onto it. A narrow
// chain may need a longer common hall rather than a bathroom as a corridor.
function groundProgram(group,entry){
 const n=group.length,root=group.find(c=>c.x===entry.cell[0]&&c.z===entry.cell[1]),remaining=[...group],privateRooms=[];
 const adjacency=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z)===1;
 const touches=(room,core)=>room.some(a=>core.some(b=>adjacency(a,b)));
 const distance=c=>Math.abs(c.x-root.x)+Math.abs(c.z-root.z),minCommon=Math.max(1,Math.ceil(n*.43));
 function take(use){
  if(remaining.length<=minCommon)return false;
  const options=remaining.filter(c=>c!==root&&!c.joined).map(c=>({c,core:remaining.filter(v=>v!==c)})).filter(({c,core})=>connected(core)&&touches([c],core)&&privateRooms.every(r=>touches(r.cells,core)));
  // Bedrooms prefer quiet back rooms; bathroom prefers an exterior leaf
  // near the rest of the home but cannot become the only route to a bed.
  options.sort((a,b)=>use!=='bedroom'?distance(a.c)-distance(b.c)||a.c.z-b.c.z||a.c.x-b.c.x:distance(b.c)-distance(a.c)||a.c.z-b.c.z||a.c.x-b.c.x);
  if(!options.length)return false;
  const {c,core}=options[0];remaining.splice(0,remaining.length,...core);privateRooms.push({use,cells:[c]});return true;
 }
 if(n>=2)take('bedroom');
 if(n>=4)take('kitchen');
 if(n>=5)take('bathroom');
 if(n>=6)take('bedroom');
 if(n>=10)take('bedroom');
 const groups=[{use:'common',cells:remaining},...privateRooms],membership=new Map();
 for(const [i,r] of groups.entries())for(const c of r.cells)membership.set(key(c),i);
 const by=new Map(group.map(c=>[key(c),{...c,roomUse:groups[membership.get(key(c))].use,entry:c===root?entry.face:null,dividers:{}}]));
 const edges=new Map();
 for(const c of by.values())for(const axis of ['x','z']){
  const other=by.get((c.x+(axis==='x'?1:0))+','+c.y+','+(c.z+(axis==='z'?1:0)));
  if(!other)continue;const a=membership.get(key(c)),b=membership.get(key(other));if(a===b)continue;c.dividers[axis]='wall';
  if(a===0||b===0){const id=Math.max(a,b),list=edges.get(id)??[];list.push({c,axis});edges.set(id,list)}
 }
 for(const list of edges.values()){const door=list.sort((a,b)=>a.c.z-b.c.z||a.c.x-b.c.x)[Math.floor(list.length/2)];door.c.dividers[door.axis]='door'}
 return [...by.values()];
}
export function directHomeRooms(p){
 const seed=[0,2,4,6,32,35][p.variant],make=(x,y,z)=>({x,y,z,kit:5,style:p.style,appearance:p.variant,seed,color:p.color,house:'direct-house',...(jointOpenings(p,x,z,y)?{joined:jointOpenings(p,x,z,y)}:{})}),raw=[...p.cells.map(([x,z])=>make(x,0,z)),...(p.upper??[]).map(([x,z,y])=>make(x,y,z))];
 const unvisited=new Set(raw.map(key)),by=new Map(raw.map(c=>[key(c),c])),cells=[];
 if(p.entry&&!entryExposed(p))throw Error('Linked house entrance must remain exterior.');
 for(const initial of raw){if(!unvisited.has(key(initial)))continue;const group=[initial];unvisited.delete(key(initial));for(const c of group)for(const [dx,dz] of dirs){const k=(c.x+dx)+','+c.y+','+(c.z+dz);if(unvisited.has(k)){unvisited.delete(k);group.push(by.get(k))}}
  const planned=planNewHome(group);
  if(initial.y===0){const preferred=planned.find(c=>typeof c.entry==='string'),entry=p.joints?.closed?directEntry(p):p.entry??(preferred?{cell:[preferred.x,preferred.z],face:preferred.entry}:null);cells.push(...(entry?groundProgram(group,entry):planned))}
  else cells.push(...planned)
 }
 return cells;
}
// A valid earlier footprint must never become unreadable merely because
// a new interior partition cannot pass the exact solid checks.
export function legacyDirectHomeRooms(p){
 const seed=[0,2,4,6,32,35][p.variant],make=(x,y,z)=>({x,y,z,kit:5,style:p.style,seed,color:p.color,house:'direct-house',...(jointOpenings(p,x,z,y)?{joined:jointOpenings(p,x,z,y)}:{})}),raw=[...p.cells.map(([x,z])=>make(x,0,z)),...(p.upper??[]).map(([x,z,y])=>make(x,y,z))];
 const unvisited=new Set(raw.map(key)),by=new Map(raw.map(c=>[key(c),c])),cells=[];
 // Disconnected upper footprints remain separate usable room groups on
 // their supported storey; they are never treated as one fictitious floor.
 for(const initial of raw){if(!unvisited.has(key(initial)))continue;const group=[initial];unvisited.delete(key(initial));for(const c of group)for(const [dx,dz] of dirs){const k=(c.x+dx)+','+c.y+','+(c.z+dz);if(unvisited.has(k)){unvisited.delete(k);group.push(by.get(k))}}cells.push(...planNewHome(group))}
 if(!p.entry&&!p.joints?.closed)return cells;
 if(!p.entry)p={...p,entry:directEntry(p)};
 if(!entryExposed(p))throw Error('Linked house entrance must remain exterior.');
 const target=cells.find(c=>c.y===0&&c.x===p.entry.cell[0]&&c.z===p.entry.cell[1]);
 const common=new Set(interiorRoomCells(cells,target).map(key));
 // If the old plan put the pinned door in a private room, swap its use
 // with the old entry-room instead of converting every room to common.
 const oldEntry=cells.find(c=>typeof c.entry==='string'),swap=target.roomUse!=='common'&&oldEntry&&!common.has(key(oldEntry))?new Set(interiorRoomCells(cells,oldEntry).map(key)):new Set();
 return cells.map(c=>c.y?c:({...c,entry:c===target?p.entry.face:null,...(common.has(key(c))?{roomUse:'common'}:swap.has(key(c))?{roomUse:target.roomUse}: {})}));
}
// An unpinned entry depends on the local ground-room recipe, not world
// position, curvature, path state or upper floors. Reuse its exact result
// across moved/bent copies of the same footprint; keep the cache bounded.
const entryCache=new Map();
export function directEntry(p){
 if(p.entry)return p.entry;
 const key=JSON.stringify([p.style,p.variant,p.cells,p.joints?.closed?p.joints.axis:null]);if(entryCache.has(key))return entryCache.get(key);
 const raw=p.cells.map(([x,z])=>({x,y:0,z})),by=new Map(raw.map(c=>[c.x+','+c.z,c])),group=raw.length?[raw[0]]:[],seen=new Set(group.map(c=>c.x+','+c.z));
 for(const c of group)for(const [dx,dz] of dirs){const k=(c.x+dx)+','+(c.z+dz);if(by.has(k)&&!seen.has(k)){seen.add(k);group.push(by.get(k))}}
 const c=planNewHome(group).find(c=>typeof c.entry==='string');let entry=c?{cell:[c.x,c.z],face:c.entry}:null;
 if(entry&&jointOpenings(p,...entry.cell)?.[entry.face]){const candidates=p.cells.flatMap(cell=>['2:1','0:1','0:-1','2:-1'].map(face=>({cell,face})));entry=candidates.find(entry=>entryExposed({...p,entry}))??null}
 if(entry)entry=Object.freeze({cell:Object.freeze([...entry.cell]),face:entry.face});
 entryCache.set(key,entry);if(entryCache.size>256)entryCache.delete(entryCache.keys().next().value);
 return entry
}


// Exterior shell is the checked structure a player actually sees while
// building. Room programs, dividers, furnishings and their validation
// are derived only when the player deliberately inspects the interior.
export function directExteriorRooms(p){
 const seed=[0,2,4,6,32,35][p.variant],door=directEntry(p);
 if(p.entry&&!entryExposed(p))throw Error('Linked house entrance must remain exterior.');
 const make=(x,y,z)=>({x,y,z,kit:5,style:p.style,appearance:p.variant,seed,color:p.color,house:'direct-house',roomUse:y?'bedroom':'common',...(jointOpenings(p,x,z,y)?{joined:jointOpenings(p,x,z,y)}:{}),...(y===0?{entry:door&&door.cell[0]===x&&door.cell[1]===z?door.face:null}:{})});
 return [...p.cells.map(([x,z])=>make(x,0,z)),...(p.upper??[]).map(([x,z,y])=>make(x,y,z))]
}
