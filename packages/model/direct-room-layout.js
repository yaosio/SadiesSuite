import {interiorRoomCells} from './floor-space.js?v=0.17.11';
// A drawn footprint can contain generous shared space rather than a long
// unfurnished hallway. Split only oversized connected common rooms along
// real shared module edges; all resulting rooms have a doorway, and the
// pre-existing exterior entrance and private-room doors stay intact.
const key=c=>c.x+','+c.y+','+c.z,dirs=[[1,0],[-1,0],[0,1],[0,-1]];
// Exact logical components with a single indexed graph per affected
// collection. The traversal begins in original record order, preserving
// the deterministic tie order of the ordinary room planner.
function logicalComponents(cells){
 const by=new Map(cells.map(c=>[key(c),c])),seen=new Set(),rooms=[];
 for(const c of cells){if(seen.has(key(c)))continue;const q=[c];seen.add(key(c));
  for(const v of q)for(const [dx,dz] of dirs){const k=(v.x+dx)+','+v.y+','+(v.z+dz),n=by.get(k);if(n&&!seen.has(k)&&!dividerBetween(v,n)){seen.add(k);q.push(n)}}
  rooms.push(q)
 }return rooms
}
// All candidate cuts along one axis share the same connectivity graph.
// Activate coordinate bands in each direction with disjoint-set union,
// obtaining the exact component count and size for EVERY prefix/suffix.
function axisCutOptions(room,axis,minSide=1){
 const by=new Map(room.map((c,i)=>[key(c),i])),groups=new Map();for(let i=0;i<room.length;i++){const v=room[i][axis],a=groups.get(v)??[];a.push(i);groups.set(v,a)}
 const values=[...groups.keys()].sort((a,b)=>a-b),neighbors=room.map(c=>dirs.map(([dx,dz])=>by.get((c.x+dx)+','+c.y+','+(c.z+dz))).filter(i=>i!==undefined));
 function accumulate(order){
  const parent=new Int32Array(room.length).fill(-1),sizes=new Int32Array(room.length),stats=new Map();let parts=0,total=0;
  const root=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i};
  function join(a,b){a=root(a);b=root(b);if(a===b)return;if(sizes[a]<sizes[b])[a,b]=[b,a];parent[b]=a;sizes[a]+=sizes[b];parts--}
  for(const v of order){for(const i of groups.get(v)){parent[i]=i;sizes[i]=1;parts++;total++}for(const i of groups.get(v))for(const n of neighbors[i])if(parent[n]>=0)join(i,n);stats.set(v,{parts,total})}return stats
 }
 const left=accumulate(values),right=accumulate([...values].reverse()),out=[];
 for(let i=0;i<values.length-1;i++){const cut=values[i],a=left.get(cut),b=right.get(values[i+1]);if(a.total<minSide||b.total<minSide||a.parts!==1||b.parts!==1)continue;
  const edges=groups.get(cut).map(i=>room[i]).filter(c=>by.has((c.x+(axis==='x'?1:0))+','+c.y+','+(c.z+(axis==='z'?1:0))));
  if(edges.length)out.push({edges,axis,cut,leftCount:a.total,rightCount:b.total})
 }return out
}
function bestCut(room){if(room[0].roomUse!=='common'||room.length<=4)return null;let best=null;for(const axis of ['x','z'])for(const c of axisCutOptions(room,axis,2)){const score=-room.length*2+Math.max(c.leftCount,c.rightCount)+c.edges.length*.1;if(!best||score<best.score)best={...c,score}}return best}
export function subdivideDirectRooms(input){
 const result=input.map(c=>({...c,dividers:{...c.dividers}})),rank=new Map(result.map((c,i)=>[key(c),i]));
 const record=room=>({room,rank:Math.min(...room.map(c=>rank.get(key(c)))),cut:bestCut(room)}),work=logicalComponents(result).map(record);
 for(let pass=0;pass<Math.max(8,Math.ceil(result.length/2));pass++){
  work.sort((a,b)=>a.rank-b.rank);let selected=null;
  for(const item of work)if(item.cut&&(!selected||item.cut.score<selected.cut.score))selected=item;
  if(!selected)break;
  const {edges,axis}=selected.cut;edges.sort((a,b)=>a.z-b.z||a.x-b.x);const door=edges[Math.floor(edges.length/2)];
  for(const c of edges)c.dividers[axis]=c===door?'door':'wall';
  // A cut cannot change connectivity of a different logical room. Keep
  // its scored proposal intact instead of rescanning the entire house.
  work.splice(work.indexOf(selected),1,...logicalComponents([...selected.room].sort((a,b)=>rank.get(key(a))-rank.get(key(b)))).map(record))
 }return result
}
// A linked house retains its actual entrance even when room expansion
// changes the best interior partition. The linked doorway must remain on
// an exterior edge; the same data drives the door mesh and path endpoint.
import {planNewHome,dividerBetween,exposedFaces} from './room-layout.js?v=0.17.11';
import {jointOpenings} from './direct-joints.js?v=0.17.11';
export function entryExposed(p){
 if(!p.entry)return false;const [x,z]=p.entry.cell??[],[axis,sign]=String(p.entry.face).split(':').map(Number);
 if(![0,2].includes(axis)||![-1,1].includes(sign)||!p.cells.some(c=>c[0]===x&&c[1]===z))return false;
 return !jointOpenings(p,x,z)?.[p.entry.face]&&!p.cells.some(c=>c[0]===x+(axis===0?sign:0)&&c[1]===z+(axis===2?sign:0));
}
// Ground-floor circulation starts at the real exterior door. Peel off
// private rooms only while the common space stays connected and every
// previously assigned private room still opens directly onto it. A narrow
// chain may need a longer common hall rather than a bathroom as a corridor.
function articulationKeys(cells){
 const by=new Map(cells.map((c,i)=>[key(c),i])),neighbors=cells.map(c=>dirs.map(([dx,dz])=>by.get((c.x+dx)+','+c.y+','+(c.z+dz))).filter(i=>i!==undefined)),n=cells.length;
 const disc=new Int32Array(n).fill(-1),low=new Int32Array(n),parent=new Int32Array(n).fill(-1),children=new Int32Array(n),cut=new Uint8Array(n);let next=0;
 for(let i=0;i<n;i++){if(disc[i]>=0)continue;disc[i]=low[i]=next++;const stack=[{v:i,edge:0}];
  while(stack.length){const s=stack.at(-1),v=s.v;if(s.edge<neighbors[v].length){const u=neighbors[v][s.edge++];if(disc[u]===-1){parent[u]=v;children[v]++;disc[u]=low[u]=next++;stack.push({v:u,edge:0})}else if(u!==parent[v])low[v]=Math.min(low[v],disc[u]);continue}
   stack.pop();const p=parent[v];if(p<0){if(children[v]>1)cut[v]=1}else{low[p]=Math.min(low[p],low[v]);if(parent[p]>=0&&low[v]>=disc[p])cut[p]=1}
  }
 }return new Set(cells.filter((_,i)=>cut[i]).map(key))
}
function groundProgram(group,entry){
 const n=group.length,root=group.find(c=>c.x===entry.cell[0]&&c.z===entry.cell[1]),remaining=[...group],privateRooms=[];
 const adjacency=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z)===1;
 const distance=c=>Math.abs(c.x-root.x)+Math.abs(c.z-root.z),minCommon=Math.max(1,Math.ceil(n*.43));
 function take(use){
  if(remaining.length<=minCommon)return false;
  const cuts=articulationKeys(remaining),protectedAccess=new Set();
  for(const r of privateRooms){const access=remaining.filter(c=>r.cells.some(v=>adjacency(c,v)));if(access.length===1)protectedAccess.add(key(access[0]))}
  const options=remaining.filter(c=>c!==root&&!c.joined&&!cuts.has(key(c))&&!protectedAccess.has(key(c))).map(c=>({c}));
  // Bedrooms prefer quiet back rooms; bathroom prefers an exterior leaf
  // near the rest of the home but cannot become the only route to a bed.
  options.sort((a,b)=>use!=='bedroom'?distance(a.c)-distance(b.c)||a.c.z-b.c.z||a.c.x-b.c.x:distance(b.c)-distance(a.c)||a.c.z-b.c.z||a.c.x-b.c.x);
  if(!options.length)return false;
  const {c}=options[0];remaining.splice(remaining.indexOf(c),1);privateRooms.push({use,cells:[c]});return true;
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
  if(initial.y===0){const entry=directEntry(p);cells.push(...(entry?groundProgram(group,entry):planNewHome(group)))}
  else cells.push(...planNewHome(group))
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
 let split=null;for(const axis of ['x','z'])for(const c of axisCutOptions(group,axis)){const smaller=Math.min(c.leftCount,c.rightCount),cost=Math.abs(smaller-Math.min(2,Math.floor(group.length/2)))+.1*c.edges.length;if(!split||cost<split.cost)split={...c,cost}}
 const isCommon=c=>!split||(split.leftCount<=split.rightCount?c[split.axis]>split.cut:c[split.axis]<=split.cut),has=(x,y,z)=>by.has(x+','+z),options=[];
 for(const c of group){if(!isCommon(c))continue;const faces=exposedFaces(c,has),face=faces.find(f=>f.axis===2&&f.sign===1)??faces[0];if(face)options.push({c,face})}
 options.sort((a,b)=>Number(b.face.axis===2&&b.face.sign===1)-Number(a.face.axis===2&&a.face.sign===1)||b.c.z-a.c.z||a.c.x-b.c.x);
 const chosen=options[0];let entry=chosen?{cell:[chosen.c.x,chosen.c.z],face:chosen.face.axis+':'+chosen.face.sign}:null;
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
