// Versioned, player-directed building, path, and garden strokes. Positions
// are continuous in the world. Room modules use only their own house's local
// frame so the ordinary checked Workshop building recipe can be shared.
import {EPS,clamp,add,sub,mul,dot,dist,norm,unit,q,round,freezePoint,closest,roadBox,pad,spatial,rect,rectOverlap,roadRectDistance} from './continuous-space.js?v=0.12.0';
import {GROWTH_STYLES,GROWTH_COLORS,GROWTH_GARDEN_HALF} from './growth-plan.js?v=0.12.0';
export const DIRECT_LIMITS=Object.freeze({bound:256,room:2.5,roadHalf:.52,maxRooms:24,maxRecords:4000});
const B= DIRECT_LIMITS.bound,CELL=DIRECT_LIMITS.room,W=DIRECT_LIMITS.roadHalf,MARGIN=.09;
export const DIRECT_BRUSHES=Object.freeze(['building','path','garden']);
const validPoint=p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<=B);
const key=p=>p.join(','),delta4=[[1,0],[-1,0],[0,1],[0,-1]],cellOK=c=>Array.isArray(c)&&c.length===2&&c.every(x=>Number.isInteger(x)&&Math.abs(x)<=12);
const hash=(seed,i)=>{let x=(seed^Math.imul(i+1,0x9e3779b1))>>>0;x=Math.imul(x^(x>>>16),0x21f0aaad);x=Math.imul(x^(x>>>15),0x735a2d97);return(x^(x>>>15))>>>0};
const validSeed=n=>Number.isSafeInteger(n)&&n>=0&&n<=4294967295;
const basis=yaw=>({right:[Math.cos(yaw),-Math.sin(yaw)],front:[Math.sin(yaw),Math.cos(yaw)]});
const world=(p,x,z)=>{const {right,front}=basis(p.yaw);return add(p.anchor,add(mul(right,x),mul(front,z)))};
export function directLocal(p,point){const {right,front}=basis(p.yaw),d=sub(point,p.anchor);return [dot(d,right),dot(d,front)]}
const normalizeYaw=y=>clamp(round(((y+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI),-3.141592,3.141592);
const freezeRoad=r=>Object.freeze({id:r.id,a:freezePoint(r.a),b:freezePoint(r.b)});
const freezePlace=p=>Object.freeze({...p,anchor:freezePoint(p.anchor),...(p.kind==='house'?{cells:Object.freeze(p.cells.map(freezePoint))}:{})});
const sortedCells=cells=>[...cells].sort((a,b)=>a[1]-b[1]||a[0]-b[0]);
export function emptyDirectPlan(seed=1){
 if(!validSeed(seed))throw Error('Invalid town seed.');
 return Object.freeze({type:'direct-town',version:1,seed,roads:Object.freeze([]),places:Object.freeze([])});
}
export function directRoomRect(p,c,clearance=false){const {right,front}=basis(p.yaw);return rect(world(p,c[0]*CELL,c[1]*CELL),right,front,clearance?[1.5,1.72]:[CELL/2,CELL/2])}
export function directPlacement(p){
 const {right,front}=basis(p.yaw);
 if(p.kind==='garden')return {...rect(p.anchor,right,front,GROWTH_GARDEN_HALF[p.asset].map(x=>x*p.scale)),origin:p.anchor,yaw:p.yaw,height:2*p.scale,scale:p.scale};
 const xs=p.cells.map(c=>c[0]*CELL),zs=p.cells.map(c=>c[1]*CELL),lo=[Math.min(...xs)-1.5,Math.min(...zs)-1.72],hi=[Math.max(...xs)+1.5,Math.max(...zs)+1.72],localCenter=lo.map((v,i)=>(v+hi[i])/2),half=lo.map((v,i)=>(hi[i]-v)/2);
 return {...rect(world(p,...localCenter),right,front,half),origin:p.anchor,yaw:p.yaw,height:3.6,scale:1,localCenter};
}
function connected(cells){
 const all=new Set(cells.map(key));if(all.size!==cells.length||!all.has('0,0'))return false;
 const seen=new Set(['0,0']),queue=[[0,0]];
 for(const c of queue)for(const d of delta4){const v=add(c,d),k=key(v);if(all.has(k)&&!seen.has(k)){seen.add(k);queue.push(v)}}
 return seen.size===all.size;
}
function stateFrom(plan,validateHouse){
 const roads=[],places=[],byId=new Map(),roomIndex=spatial(),gardenIndex=spatial(),pathIndex=spatial(),houseCells=new Map(),stats={queries:0,candidates:0},budget={records:0};
 function query(index,box){stats.queries++;const a=index.query(box);stats.candidates+=a.length;return a}
 function roomFits(p,c){
  const edge=directRoomRect(p,c,true),physical=directRoomRect(p,c,false);
  if(!edge.corners.every(validPoint))return false;
  return query(roomIndex,pad(edge.box,MARGIN)).every(v=>v.owner===p.id||!rectOverlap(edge,v.edge,MARGIN))&&
   query(gardenIndex,pad(edge.box,MARGIN)).every(v=>!rectOverlap(edge,v.rect,MARGIN))&&
   query(pathIndex,pad(physical.box,W+MARGIN)).every(r=>roadRectDistance(r,physical)>=W+.015-EPS);
 }
 function indexRoom(p,c){const edge=directRoomRect(p,c,true),physical=directRoomRect(p,c,false);roomIndex.add({owner:p.id,cell:c,edge,physical},edge.box);houseCells.get(p.id).add(key(c))}
 function gardenFits(p){const t=directPlacement(p);return t.corners.every(validPoint)&&query(roomIndex,pad(t.box,MARGIN)).every(v=>!rectOverlap(t,v.edge,MARGIN))&&
  query(gardenIndex,pad(t.box,MARGIN)).every(v=>!rectOverlap(t,v.rect,MARGIN))&&query(pathIndex,pad(t.box,W+MARGIN)).every(r=>roadRectDistance(r,t)>=W+MARGIN-EPS)}
 function roadFits(r){
  if(!validPoint(r.a)||!validPoint(r.b))return false;const length=dist(r.a,r.b);if(length<.32||length>3.2)return false;
  const box=roadBox(r,W);return query(roomIndex,pad(box,.1)).every(v=>roadRectDistance(r,v.physical)>=W+.015-EPS)&&query(gardenIndex,pad(box,MARGIN)).every(v=>roadRectDistance(r,v.rect)>=W+MARGIN-EPS);
 }
 function appendRoad(r){if(budget.records>=DIRECT_LIMITS.maxRecords||!roadFits(r))return null;
  // Crossing paths are a union of paving; identical or nearly retraced
  // segments add no records. They do not require an arbitrary world grid.
  if(query(pathIndex,roadBox(r,W)).some(v=>closest(r.a,v.a,v.b).distance<.16&&closest(r.b,v.a,v.b).distance<.16))return null;
  const v=freezeRoad(r);roads.push(v);pathIndex.add(v,roadBox(v,W));budget.records++;return v
 }
 function appendHouse(p){if(budget.records+p.cells.length>DIRECT_LIMITS.maxRecords||p.cells.length>DIRECT_LIMITS.maxRooms||!connected(p.cells)||!p.cells.every(c=>roomFits(p,c)))return null;
  const v=freezePlace({...p,cells:sortedCells(p.cells)});if(!validateHouse(v))return null;
  places.push(v);byId.set(v.id,v);houseCells.set(v.id,new Set());for(const c of v.cells)indexRoom(v,c);budget.records+=v.cells.length;return v
 }
 function extendHouse(id,c){const p=byId.get(id),keys=houseCells.get(id);
  if(!p||!cellOK(c)||keys.has(key(c))||p.cells.length>=DIRECT_LIMITS.maxRooms||budget.records>=DIRECT_LIMITS.maxRecords||!delta4.some(d=>keys.has(key(add(c,d))))||!roomFits(p,c))return null;
  const v=freezePlace({...p,cells:sortedCells([...p.cells,c])});if(!validateHouse(v))return null;
  places[Number(id.slice(1))]=v;byId.set(id,v);indexRoom(v,c);budget.records++;return v
 }
 function appendGarden(p){if(budget.records>=DIRECT_LIMITS.maxRecords||!gardenFits(p))return null;
  const v=freezePlace(p);places.push(v);byId.set(v.id,v);gardenIndex.add({rect:directPlacement(v),owner:v.id},directPlacement(v).box);budget.records++;return v
 }
 function nearestPath(point,r=5){let best=null;for(const v of query(pathIndex,[point[0]-r,point[0]+r,point[1]-r,point[1]+r])){const n=closest(point,v.a,v.b);if(n.distance<=r&&(!best||n.distance<best.distance-EPS))best={...n,road:v}}return best}
 function nearbyHouse(point,r=4){return query(roomIndex,[point[0]-r,point[0]+r,point[1]-r,point[1]+r]).some(v=>dist(point,v.physical.center)<r)}
 function houseAt(point){return query(roomIndex,[point[0],point[0],point[1],point[1]]).find(v=>{const d=sub(point,v.physical.center);return Math.abs(dot(d,v.physical.right))<=v.physical.half[0]+EPS&&Math.abs(dot(d,v.physical.front))<=v.physical.half[1]+EPS})?.owner??null}
 return {roads,places,byId,houseCells,stats,budget,appendRoad,appendHouse,appendGarden,extendHouse,nearestPath,nearbyHouse,houseAt,
   snapshot:()=>Object.freeze({type:'direct-town',version:1,seed:plan.seed,roads:Object.freeze([...roads]),places:Object.freeze([...places])})};
}
function checkedDirectState(input,validateHouse){
 if(!input||input.type!=='direct-town'||input.version!==1||!validSeed(input.seed)||!Array.isArray(input.roads)||!Array.isArray(input.places)||input.roads.length+input.places.length>DIRECT_LIMITS.maxRecords)throw Error('Invalid direct town.');
 const s=stateFrom(emptyDirectPlan(input.seed),validateHouse);
 for(const [i,r] of input.roads.entries())if(r?.id!=='r'+i||!s.appendRoad(r))throw Error('Invalid town path.');
 for(const [i,p] of input.places.entries()){
  if(!p||p.id!=='p'+i||!validPoint(p.anchor)||!Number.isFinite(p.yaw)||Math.abs(p.yaw)>Math.PI+EPS)throw Error('Invalid town place.');
  const base={id:p.id,kind:p.kind,anchor:q(p.anchor),yaw:normalizeYaw(p.yaw)};
  if(p.kind==='house'){
   if(!GROWTH_STYLES.includes(p.style)||!GROWTH_COLORS.includes(p.color)||!Number.isInteger(p.variant)||p.variant<0||p.variant>5||!Array.isArray(p.cells)||!p.cells.length||p.cells.length>DIRECT_LIMITS.maxRooms||!p.cells.every(cellOK)||!s.appendHouse({...base,style:p.style,color:p.color,variant:p.variant,cells:p.cells}))throw Error('Invalid or overlapping town house.');
  }else if(p.kind==='garden'){
   if(!Object.hasOwn(GROWTH_GARDEN_HALF,p.asset)||!Number.isFinite(p.scale)||p.scale<.75||p.scale>1.12||!s.appendGarden({...base,asset:p.asset,scale:p.scale}))throw Error('Invalid or overlapping garden.');
  }else throw Error('Unknown town place.');
 }
 return s;
}
export function loadDirectPlanInternal(input,validateHouse){return checkedDirectState(input,validateHouse).snapshot()}
// Stroke transactions use world-distance sampling, not device event rate.
// A local house can only grow from its actual connected footprint; another
// house never gets absorbed just because its neighbor was brushed.
export function createDirectEditorInternal(initial,validateHouse){
 let s=checkedDirectState(initial,validateHouse),plan=s.snapshot(),stroke=null,syncedRecords=s.budget.records;
 const rebuild=next=>{s=checkedDirectState(next,validateHouse);plan=s.snapshot();syncedRecords=s.budget.records;stroke=null;return plan};
 function sync(){if(s.budget.records!==syncedRecords){plan=s.snapshot();syncedRecords=s.budget.records}return plan}
 function along(point,heading){
  const n=s.nearestPath(point);if(n&&n.distance>1e-5){const d=sub(n.point,point);return normalizeYaw(Math.atan2(d[0],d[1]))}
  // Align a local room axis with this stroke's initial heading (not a
  // global world grid). A tap has a conventional friendly orientation.
  return normalizeYaw(heading?Math.atan2(-heading[1],heading[0]):0);
 }
 function newHouse(point,heading){
  const id='p'+s.places.length,h=hash(plan.seed,s.places.length),p={id,kind:'house',anchor:q(point),yaw:along(point,heading),style:GROWTH_STYLES[h%3],color:GROWTH_COLORS[(h>>>8)%6],variant:(h>>>16)%6,cells:[[0,0]]};
  const v=s.appendHouse(p);if(v){stroke.house=v.id;stroke.lastCell=[0,0]}return v
 }
 function brushHouse(point,heading){
  if(!stroke.house){if(stroke.started)return;stroke.started=true;newHouse(stroke.start,heading)}
  const p=s.byId.get(stroke.house);if(!p||p.cells.length>=DIRECT_LIMITS.maxRooms||s.budget.records>=DIRECT_LIMITS.maxRecords)return;
  const local=directLocal(p,point),target=local.map(x=>Math.round(x/CELL));
  // Follow the actual continuous gesture, selecting just the room centers
  // it reaches. At a diagonal corner choose an adjacent step toward it.
  let cell=stroke.lastCell??p.cells.reduce((a,b)=>dist(mul(a,CELL),local)<=dist(mul(b,CELL),local)?a:b);
  const cells=s.houseCells.get(p.id);
  for(let k=0;k<8&&!nearCells(cell,target);k++){
   const d=sub(target,cell),axes=Math.abs(d[0])>=Math.abs(d[1])?[0,1]:[1,0];let success=false;
   for(const axis of axes){if(!d[axis])continue;const candidate=[...cell];candidate[axis]+=Math.sign(d[axis]);
    if(cells.has(key(candidate))||s.extendHouse(p.id,candidate)){cell=candidate;success=true;break}}
   if(!success)break;
  }
  stroke.lastCell=cell;
 }
 function brushGarden(point){
  const h=hash(plan.seed,s.places.length),n=s.nearestPath(point,2.3),nearHome=s.nearbyHouse(point,3.8);
  const asset=nearHome?['flower-pot','pine-tree','flower-pot'][h%3]:n?['garden-bench','pine-tree','flower-pot'][h%3]:['oak-tree','pine-tree','oak-tree'][h%3];
  const p={id:'p'+s.places.length,kind:'garden',anchor:q(point),yaw:along(point,null),asset,scale:.88+(h%3)*.08};
  if(!s.appendGarden(p)&&asset!=='flower-pot')s.appendGarden({...p,asset:'flower-pot',scale:1});
 }
 function brushPath(from,to){
  if(dist(from,to)<.32)return;
  const n=s.nearestPath(from,.35),a=n?q(n.point):q(from),r={id:'r'+s.roads.length,a,b:q(to)};
  s.appendRoad(r);
 }
 function step(a,b){if(stroke.brush==='building')brushHouse(b,sub(b,a));else if(stroke.brush==='garden'){if(!stroke.started){brushGarden(stroke.start);stroke.started=true}brushGarden(b)}else brushPath(a,b)}
 const spacing=()=>stroke?.brush==='garden'?1.35:stroke?.brush==='path'?1.55:.85;
 return Object.freeze({
  snapshot:()=>plan,
  begin(brush,point,{houseId=null}={}){if(stroke||!DIRECT_BRUSHES.includes(brush)||!validPoint(point))return false;
   const requested=s.byId.get(houseId),requestedLocal=requested?.kind==='house'?directLocal(requested,point):null,atRequested=requestedLocal&&requested.cells.some(c=>Math.abs(requestedLocal[0]-c[0]*CELL)<=1.501&&Math.abs(requestedLocal[1]-c[1]*CELL)<=1.721);
   const selected=brush==='building'?(atRequested?houseId:s.houseAt(point)):null,p=s.byId.get(selected),local=p?directLocal(p,point):null;
   stroke={brush,prior:plan,start:[...point],sample:[...point],last:[...point],remaining:0,house:selected,started:!!selected,lastCell:p?p.cells.reduce((a,b)=>dist(mul(a,CELL),local)<=dist(mul(b,CELL),local)?a:b):null};
   stroke.remaining=spacing();return true
  },
  extend(point){if(!stroke||!validPoint(point))return plan;let a=stroke.last,delta=sub(point,a),length=norm(delta);
   while(length+EPS>=stroke.remaining&&length>EPS){const b=add(a,mul(delta,stroke.remaining/length));step(q(stroke.sample),q(b));stroke.sample=b;stroke.remaining=spacing();a=b;delta=sub(point,a);length=norm(delta)}
   stroke.remaining=Math.max(EPS,stroke.remaining-length);stroke.last=[...point];return sync()
  },
  end({tap=false}={}){if(stroke){const moved=dist(stroke.sample,stroke.last);
   if(moved>=.36)step(q(stroke.sample),q(stroke.last));
   else if(tap&&!stroke.started){if(stroke.brush==='building')newHouse(stroke.start,null);else if(stroke.brush==='garden')brushGarden(stroke.start);else brushPath(add(stroke.start,[-.18,0]),add(stroke.start,[.18,0]))}
   stroke=null}return sync()},
  cancel(){if(!stroke)return plan;const prior=stroke.prior;stroke=null;return prior===plan?plan:rebuild(prior)},
  replace:rebuild,
  statistics:()=>({...s.stats,records:s.budget.records})
 });
}
const nearCells=(a,b)=>a[0]===b[0]&&a[1]===b[1];
