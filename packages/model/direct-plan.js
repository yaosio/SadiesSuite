import {cageRecord,cageField,cageLocalPoint,cageInverse,cageFootprintBounds,cageBounds,cageGripAt,cageStructure,freezeCage,validProductionCage,resizeProductionCage} from './direct-cage.js?v=0.17.38';
import {beginCagePull,advanceCagePull,cagePoint} from './direct-graph-lab.js?v=0.17.38';
import {advanceRibbon} from './ribbon-path.js?v=0.17.38';
import {previewPullPath,pullHeading} from './path-pull.js?v=0.17.38';
import {scenicPathPreview,pathPersonality,closedGuideIntent} from './scenic-path.js?v=0.17.38';
import {ribbonClearance} from './ribbon-clearance.js?v=0.17.38';
import {patientGrowthProposal} from './patient-path-growth.js?v=0.17.38';
import {stepFreeString,guideFreeCoil} from './direct-string.js?v=0.17.38';
// Versioned, player-directed building, path, and garden strokes. Positions
// are continuous in the world. Room modules use only their own house's local
// frame so the ordinary checked Workshop building recipe can be shared.
import {EPS,clamp,add,sub,mul,dot,dist,norm,unit,q,round,freezePoint,closest,roadBox,pad,spatial,rect,rectOverlap,roadRectDistance,segmentDistance} from './continuous-space.js?v=0.17.38';
import {directEntry,entryExposed} from './direct-room-layout.js?v=0.17.38';
import {arcPoint,arcInverse,arcBounds,arcSafe,bendOf,maxBend} from './direct-arc.js?v=0.17.38';
import {validFlex,flexPoint,flexInverse,flexBounds,flexAffects,pullFlex} from './direct-flex.js?v=0.17.38';
import {GROWTH_STYLES,GROWTH_COLORS,GROWTH_GARDEN_HALF} from './growth-plan.js?v=0.17.38';
import {DIRECT_LIMITS} from './direct-limits.js?v=0.17.38';
import {validJoints,jointPoint,jointInverse,jointBounds,jointRadialSafe,jointClosureExact,jointExtents,straightJoints,resizedJoints,jointHeading,jointPose,posePoint,jointPoseJacobian,solveJoints,solveLooseJoints,anchoredJointPose,fitClosure,smoothJointHint,spiralJointHint,jointOpenings,axisCoords,fromAxis,jointField} from './direct-joints.js?v=0.17.38';
export {DIRECT_LIMITS} from './direct-limits.js?v=0.17.38';
const B= DIRECT_LIMITS.bound,CELL=DIRECT_LIMITS.room,W=DIRECT_LIMITS.roadHalf,MARGIN=.09,NEAR_PATH=5.5,NEAR_HOME=8.5;
export const DIRECT_BRUSHES=Object.freeze(['building','path','garden','erase','shape']);
const validPoint=p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<=B);
const key=p=>p.join(','),delta4=[[1,0],[-1,0],[0,1],[0,-1]],cellOK=c=>Array.isArray(c)&&c.length===2&&c.every(x=>Number.isInteger(x)&&Math.abs(x)<=DIRECT_LIMITS.localCell);
const hash=(seed,i)=>{let x=(seed^Math.imul(i+1,0x9e3779b1))>>>0;x=Math.imul(x^(x>>>16),0x21f0aaad);x=Math.imul(x^(x>>>15),0x735a2d97);return(x^(x>>>15))>>>0};
const validSeed=n=>Number.isSafeInteger(n)&&n>=0&&n<=4294967295;
const basis=yaw=>({right:[Math.cos(yaw),-Math.sin(yaw)],front:[Math.sin(yaw),Math.cos(yaw)]});
export function directWorld(p,x,z){const {right,front}=basis(p.yaw),[a,b]=p.cage?cageLocalPoint(p,x,z):p.joints?jointPoint(p.joints,...flexPoint(p.flexNodes,x,z)):arcPoint(bendOf(p),...flexPoint(p.flexNodes,x,z));return add(p.anchor,add(mul(right,a),mul(front,b)))}
const world=directWorld;
export function directLocal(p,point){const {right,front}=basis(p.yaw),d=sub(point,p.anchor);if(p.cage)return cageInverse(p,dot(d,right),dot(d,front));return flexInverse(p.flexNodes,...(p.joints?jointInverse(p.joints,dot(d,right),dot(d,front)):arcInverse(bendOf(p),dot(d,right),dot(d,front))))}
export const directCellYaw=(p,c)=>{if(!p.flexNodes&&!p.joints&&!p.cage)return normalizeYaw(p.yaw+bendOf(p)*c[0]*CELL);const x=c[0]*CELL,z=c[1]*CELL,a=world(p,x-.01,z),b=world(p,x+.01,z);return normalizeYaw(Math.atan2(a[1]-b[1],b[0]-a[0]))};
function warpedRect(p,xmin,xmax,zmin,zmax,theta=0){
 const bounds=flexBounds(p.flexNodes,xmin,xmax,zmin,zmax),[a,b,c,d]=p.cage?cageBounds(cageField(p),xmin,xmax,zmin,zmax,theta):p.joints?jointBounds(p.joints,...bounds,theta):arcBounds(bendOf(p),...bounds,theta),{right,front}=basis(p.yaw+theta),center=add(p.anchor,add(mul(right,(a+b)/2),mul(front,(c+d)/2)));
 return {...rect(center,right,front,[(b-a)/2,(d-c)/2]),localCenter:[(a+b)/2,(c+d)/2]}
}

const normalizeYaw=y=>clamp(round(((y+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI),-3.141592,3.141592);
const idNum=(id,prefix)=>typeof id==='string'&&new RegExp('^'+prefix+'(0|[1-9][0-9]*)$').test(id)?Number(id.slice(1)):-1;
const validId=(id,prefix)=>{const n=idNum(id,prefix);return Number.isSafeInteger(n)&&n>=0&&n<1e9};
// Only complete ordinary loader replays certify these normalized immutable
// record identities. Local structural/self-contact invariants are proven
// for these exact immutable records; world collision and path linkage still
// run on every replay. Reuse also prevents needless copies into Undo.
const checkedPlaces=new WeakSet(),checkedRoads=new WeakSet(),checkedRoomRects=new WeakMap();
const freezeRoad=r=>checkedRoads.has(r)?r:Object.freeze({id:r.id,a:freezePoint(r.a),b:freezePoint(r.b),...(r.autoFor?{autoFor:Object.freeze([...r.autoFor])}:{}),...(r.family!==undefined?{family:r.family}:{})});
const canonicalCells=new WeakSet(),canonicalUpper=new WeakSet(),roomSummaries=new WeakMap(),upperSummaries=new WeakMap();
const freezeRooms=(a,cert)=>{if(cert.has(a))return a;const v=Object.freeze(a.map(c=>freezePoint(c.map(n=>n===0?0:n))));cert.add(v);return v};
const freezePlace=p=>{const {upper,flexNodes,joints,cage,...base}=p;return Object.freeze({...base,anchor:freezePoint(p.anchor),...(p.kind==='house'?{cells:freezeRooms(p.cells,canonicalCells),...(cage?{cage:freezeCage(cage)}:{}),...(joints?{joints:Object.freeze({...joints,turns:Object.freeze(joints.turns.map(v=>Object.freeze([...v])))})}:{}),...(flexNodes?.length?{flexNodes:Object.isFrozen(flexNodes)&&flexNodes.every(Object.isFrozen)?flexNodes:Object.freeze(flexNodes.map(n=>Object.freeze([...n])))}:{}),...(p.upper?.length?{upper:freezeRooms(p.upper,canonicalUpper)}:{}),...(p.entry?{entry:Object.freeze({cell:freezePoint(p.entry.cell),face:p.entry.face})}:{})}:{})})};
function shapeSafe(p,contact=null){
 if(p.cage)return validProductionCage(p);
 if(!validFlex(p.flexNodes)||!validJoints(p)||!arcSafe(p.cells,bendOf(p))||p.joints&&bendOf(p))return false;
 if(p.joints){
  const j=p.joints,f=jointField(j),ex=jointExtents(p,j.axis);
  if(j.closed&&(!jointClosureExact(j)||p.flexNodes?.length||!p.cells.some(c=>jointOpenings(p,...c))))return false;
  // Every actual room's expanded facade must preserve positive local
  // radial scale. A separate world-space check rejects contact between
  // remote modules, except the exactly matched pair of ring endpoints.
  const index=spatial(),subboxes=new Map();
  function strips(c){const k=key(c);if(subboxes.has(k))return subboxes.get(k);const [x,z]=mul(c,CELL),axis=j.axis,low=(axis===0?x-1.5:z-1.72),high=(axis===0?x+1.5:z+1.72),n=8,boxes=[];
   for(let i=0;i<n;i++){const a=low+(high-low)*i/n,b=low+(high-low)*(i+1)/n,center=axis===0?[(a+b)/2,z]:[x,(a+b)/2],theta=normalizeYaw(directCellYaw(p,mul(center,1/CELL))-p.yaw);boxes.push(axis===0?warpedRect(p,a,b,z-1.72,z+1.72,theta):warpedRect(p,x-1.5,x+1.5,a,b,theta))}
   subboxes.set(k,boxes);return boxes
  }
  for(const c of p.cells){
   const [x,z]=mul(c,CELL);
   if(!jointRadialSafe(j,...flexBounds(p.flexNodes,x-1.5,x+1.5,z-1.72,z+1.72)))return false;
   const r=directRoomRect(p,c,true);
   for(const other of index.query(r.box)){
    const along=Math.abs(c[j.axis]-other.c[j.axis]),cross=Math.abs(c[1-j.axis]-other.c[1-j.axis]),d=(j.closed?Math.min(along,ex.n-along):along)+cross;
    if(d<=2)continue;
    if(rectOverlap(r,other.r,.001)&&strips(c).some(a=>strips(other.c).some(b=>rectOverlap(a,b,.001)))){if(contact)contact.cells=[c,other.c];return false}
   }
   index.add({c,r},r.box)
  }
  return true
 }
 if(!p.flexNodes||!bendOf(p))return true;const k=bendOf(p),xs=p.cells.map(c=>c[0]*CELL),zs=p.cells.map(c=>c[1]*CELL),[a,b,c,d]=flexBounds(p.flexNodes,Math.min(...xs)-1.5,Math.max(...xs)+1.5,Math.min(...zs)-1.72,Math.max(...zs)+1.72);
 return Math.abs(k)*(b-a)<=1.92+EPS&&Math.max(Math.abs(k*a),Math.abs(k*b))<Math.PI-.05&&Math.min(1+k*c,1+k*d)>=.36-EPS
}
const sortedCells=cells=>canonicalCells.has(cells)?cells:[...cells].sort((a,b)=>a[1]-b[1]||a[0]-b[0]);
export function emptyDirectPlan(seed=1){
 if(!validSeed(seed))throw Error('Invalid town seed.');
 return Object.freeze({type:'direct-town',version:3,seed,nextRoad:0,nextPlace:0,roads:Object.freeze([]),places:Object.freeze([])});
}
export function directRoomRect(p,c,clearance=false){
 if(p.cage){const [x,z]=mul(c,CELL),r=CELL/2,corners=[[-r,-r],[r,-r],[r,r],[-r,r]].map(([a,b])=>world(p,x+a,z+b)),center=world(p,x,z),angle=directCellYaw(p,c),{right,front}=basis(angle),padding=clearance?.26:0;return {center,right,front,half:[r,r],corners,polygon:true,padding,box:[Math.min(...corners.map(v=>v[0]))-padding,Math.max(...corners.map(v=>v[0]))+padding,Math.min(...corners.map(v=>v[1]))-padding,Math.max(...corners.map(v=>v[1]))+padding]}}
 const k=bendOf(p),[x,z]=mul(c,CELL),[hx,hz]=clearance?[1.5,1.72]:[CELL/2,CELL/2];return warpedRect(p,x-hx,x+hx,z-hz,z+hz,p.joints?normalizeYaw(directCellYaw(p,c)-p.yaw):k*x)}
function upperSummary(a){if(!a?.length)return null;if(upperSummaries.has(a))return upperSummaries.get(a);const top=new Map();let max=0;for(const [x,z,y] of a){const k=x+','+z;top.set(k,Math.max(top.get(k)??0,y));max=Math.max(max,y)}const s={top,max};if(canonicalUpper.has(a))upperSummaries.set(a,s);return s}
export const directTop=(p,c)=>{const a=p.upper;if(!a?.length)return 0;if(canonicalUpper.has(a))return upperSummary(a).top.get(key(c))??0;let top=0;for(const [x,z,y] of a)if(x===c[0]&&z===c[1])top=Math.max(top,y);return top};
export function directRoofCellAt(p,point,level){
 const cells=p.cells.filter(c=>directTop(p,c)===level),choices=cells.length?cells:p.cells;
 return choices.reduce((a,b)=>dist(mul(a,CELL),point)<=dist(mul(b,CELL),point)?a:b)
}
export const directLevels=p=>p.kind==='house'?1+(canonicalUpper.has(p.upper)?upperSummary(p.upper)?.max??0:(p.upper??[]).reduce((m,c)=>Math.max(m,c[2]),0)):0;
// The editor and renderer use the same long-strip clay rule. A middle
// grip can articulate the string, not just a tiny local patch.
export function directClayAxis(p,local=null){
 if(p.kind!=='house'||p.cage)return null;if(p.joints)return p.joints.axis;
 const x=jointExtents(p,0),z=jointExtents(p,1),axis=x.n>=z.n?0:1,ext=axis===0?x:z;
 if(ext.n<4||ext.n<Math.min(x.n,z.n)*2||bendOf(p)&&axis!==0)return null;
 return axis
}
export function directPlacement(p){
 const {right,front}=basis(p.yaw);
 if(p.kind==='garden')return {...rect(p.anchor,right,front,GROWTH_GARDEN_HALF[p.asset].map(x=>x*p.scale)),origin:p.anchor,yaw:p.yaw,height:2*p.scale,scale:p.scale};
 if(p.cage){const [a,b,c,d]=cageFootprintBounds(p),center=add(p.anchor,add(mul(right,(a+b)/2),mul(front,(c+d)/2)));return {...rect(center,right,front,[(b-a)/2,(d-c)/2]),localCenter:[(a+b)/2,(c+d)/2],origin:p.anchor,yaw:p.yaw,height:3.6+2*(directLevels(p)-1),levels:directLevels(p),scale:1}}
 let bounds=roomSummaries.get(p.cells);if(!bounds){let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;for(const [x,z] of p.cells){x0=Math.min(x0,x*CELL);x1=Math.max(x1,x*CELL);z0=Math.min(z0,z*CELL);z1=Math.max(z1,z*CELL)}bounds={lo:[x0-1.5,z0-1.72],hi:[x1+1.5,z1+1.72]};if(canonicalCells.has(p.cells))roomSummaries.set(p.cells,bounds)}const {lo,hi}=bounds;
 return {...warpedRect(p,lo[0],hi[0],lo[1],hi[1]),origin:p.anchor,yaw:p.yaw,height:3.6+2*(directLevels(p)-1),levels:directLevels(p),scale:1};
}
function authoredDoor(p){
 const entry=directEntry(p);if(!entry)return null;const [ix,iz]=entry.cell,[axis,sign]=entry.face.split(':').map(Number),local=[ix*CELL,iz*CELL],R=CELL/2;
 // The shared room recipe insets Z-facing walls at exposed X corners;
 // its actual entrance center is the midpoint of that shortened wall.
 if(axis===2){
  const joined=jointOpenings(p,ix,iz),left=!!joined?.['0:-1']||p.cells.some(c=>c[0]===ix-1&&c[1]===iz),right=!!joined?.['0:1']||p.cells.some(c=>c[0]===ix+1&&c[1]===iz);
  local[0]+=((left?0:.16)-(right?0:.16))/2;
 }
 const normalLocal=axis===0?[sign,0]:[0,sign],normal=basis(p.yaw+bendOf(p)*(local[0]+normalLocal[0]*(R+W+.035))),front=add(mul(normal.right,normalLocal[0]),mul(normal.front,normalLocal[1]));
 const edge=add(local,mul(normalLocal,R+.22)),approach=add(local,mul(normalLocal,R+W+.035));
 return {entry,edge,approach,front,normalLocal};
}
export function directDoor(p){
 const d=authoredDoor(p);if(!d)return null;const step=world(p,...d.edge),end=world(p,...d.approach);return {entry:d.entry,step,approach:end,front:p.flexNodes||p.joints||p.cage?unit(sub(end,step)):d.front,localNormal:d.normalLocal};
}
function pathNear(point,roads,radius=NEAR_PATH){let best=null;for(const road of roads){const n=closest(point,road.a,road.b);if(n.distance<=radius&&(!best||n.distance<best.distance-EPS))best={...n,road}}return best}
function alignedPath(p,roads){
 const d=directDoor(p);if(!d)return null;
 let best=null;
 for(const road of roads){const n=closest(d.approach,road.a,road.b),v=sub(n.point,d.approach);
  if(n.distance<=3.5&&(n.distance<=.65||dot(unit(v),d.front)>=.7)&&(!best||n.distance<best.distance-EPS))best={...n,road};
 }
 return best;
}
function alreadyConnected(p,roads){return !p.anchorDetached&&(!!p.link||!!alignedPath(p,roads))}
function yawToward(p,point){
 const d=directDoor(p);if(!d)return p.yaw;
 const center=directPlacement(p).center,dir=sub(point,center);
 if(norm(dir)<EPS)return p.yaw;
 return normalizeYaw(p.yaw+Math.atan2(dir[0],dir[1])-Math.atan2(d.front[0],d.front[1]));
}
function connector(a,b,start,autoFor){
 const length=dist(a,b);if(length<.32)return [];
 const n=Math.ceil(length/2.95),points=Array.from({length:n+1},(_,i)=>q(add(a,mul(sub(b,a),i/n))));
 return points.slice(1).map((point,i)=>({id:'r'+(start+i),a:points[i],b:point,autoFor}));
}
function connected(cells){
 const all=new Set(cells.map(key));if(all.size!==cells.length||!cells.length)return false;
 const seen=new Set([key(cells[0])]),queue=[cells[0]];
 for(const c of queue)for(const d of delta4){const v=add(c,d),k=key(v);if(all.has(k)&&!seen.has(k)){seen.add(k);queue.push(v)}}
 return seen.size===all.size;
}
function upperOK(p){
 const upper=p.upper??[];if(!Array.isArray(upper)||p.cells.length+upper.length>DIRECT_LIMITS.maxRooms)return false;
 const cells=new Set(p.cells.map(c=>c.join(',')+',0'));
 const sorted=[...upper].sort((a,b)=>a[2]-b[2]||a[1]-b[1]||a[0]-b[0]);
 for(const c of sorted){if(!Array.isArray(c)||c.length!==3||!cellOK(c.slice(0,2))||!Number.isInteger(c[2])||c[2]<1||c[2]>=DIRECT_LIMITS.maxFloors||cells.has(c.join(','))||!cells.has([c[0],c[1],c[2]-1].join(',')))return false;cells.add(c.join(','))}
 return true;
}
const sortedUpper=cells=>canonicalUpper.has(cells)?cells:[...cells].sort((a,b)=>a[2]-b[2]||a[1]-b[1]||a[0]-b[0]);
function stateFrom(plan,validateHouse){
 let nextRoad=0,nextPlace=0,roadSnapshot=null,placeSnapshot=null;
 const roads=[],places=[],byId=new Map(),placePositions=new Map(),roadIds=new Map(),roomIndex=spatial(),gardenIndex=spatial(),pathIndex=spatial(),houseCells=new Map(),roomHandles=new Map(),stats={queries:0,candidates:0},budget={records:0};
 function query(index,box){stats.queries++;const a=index.query(box);stats.candidates+=a.length;return a}
 function computeRoomRects(p,c){const physical=directRoomRect(p,c,false);return {physical,edge:p.cage?{...physical,padding:.26,box:pad(physical.box,.26)}:directRoomRect(p,c,true)}}
 function roomRects(p,c){if(!checkedPlaces.has(p))return computeRoomRects(p,c);let by=checkedRoomRects.get(p);if(!by){by=new Map();checkedRoomRects.set(p,by)}const k=key(c);let v=by.get(k);if(!v){v=computeRoomRects(p,c);by.set(k,v)}return v}
 function roomFits(p,c,excludedRoads=null,contact=null){
  const {edge,physical}=roomRects(p,c);
  if(!edge.corners.every(validPoint)||edge.polygon&&edge.box.some(x=>Math.abs(x)>B))return false;
  if(contact){
   const room=query(roomIndex,pad(edge.box,MARGIN)).find(v=>v.owner!==p.id&&rectOverlap(edge,v.edge,MARGIN));
   if(room){Object.assign(contact,{kind:'room',cell:c,rect:room.edge});return false}
   const garden=query(gardenIndex,pad(edge.box,MARGIN)).find(v=>rectOverlap(edge,v.rect,MARGIN));
   if(garden){Object.assign(contact,{kind:'garden',cell:c,rect:garden.rect});return false}
   const road=query(pathIndex,pad(physical.box,W+MARGIN)).find(r=>!excludedRoads?.has(r.id)&&roadRectDistance(r,physical)<W+.015-EPS);
   if(road){Object.assign(contact,{kind:'road',cell:c,road});return false}return true
  }
  return query(roomIndex,pad(edge.box,MARGIN)).every(v=>v.owner===p.id||!rectOverlap(edge,v.edge,MARGIN))&&
   query(gardenIndex,pad(edge.box,MARGIN)).every(v=>!rectOverlap(edge,v.rect,MARGIN))&&
   query(pathIndex,pad(physical.box,W+MARGIN)).every(r=>excludedRoads?.has(r.id)||roadRectDistance(r,physical)>=W+.015-EPS);
 }
 function indexRoom(p,c){const {edge,physical}=roomRects(p,c);roomHandles.get(p.id).push(roomIndex.add({owner:p.id,cell:c,edge,physical},edge.box));houseCells.get(p.id).add(key(c))}
 function gardenFits(p,t=directPlacement(p)){return t.corners.every(validPoint)&&query(roomIndex,pad(t.box,MARGIN)).every(v=>!rectOverlap(t,v.edge,MARGIN))&&
  query(gardenIndex,pad(t.box,MARGIN)).every(v=>!rectOverlap(t,v.rect,MARGIN))&&query(pathIndex,pad(t.box,W+MARGIN)).every(r=>roadRectDistance(r,t)>=W+MARGIN-EPS)}
 function roadFits(r,excludedOwner=null,replacement=[]){
  if(!validPoint(r.a)||!validPoint(r.b))return false;const length=dist(r.a,r.b);if(length<.32||length>3.2)return false;
  const box=roadBox(r,W);return query(roomIndex,pad(box,.1)).every(v=>v.owner===excludedOwner||roadRectDistance(r,v.physical)>=W+.015-EPS)&&replacement.every(v=>roadRectDistance(r,v)>=W+.015-EPS)&&query(gardenIndex,pad(box,MARGIN)).every(v=>roadRectDistance(r,v.rect)>=W+MARGIN-EPS);
 }
 const retraced=(r,v)=>closest(r.a,v.a,v.b).distance<.16&&closest(r.b,v.a,v.b).distance<.16;
 function storeRoad(r){const v=freezeRoad(r);roads.push(v);roadSnapshot=null;roadIds.set(v.id,v);nextRoad=Math.max(nextRoad,idNum(v.id,'r')+1);pathIndex.add(v,roadBox(v,W));budget.records++;return v}
 function canPreviewRoad(a,b){const r={a,b};return roadFits(r)&&!query(pathIndex,roadBox(r,W)).some(v=>retraced(r,v))}
 function inspectCuriousRoad(a,b){
  const r={a,b};if(!roadFits(r))return {ok:false,crossings:[]};
  const nearby=query(pathIndex,roadBox(r,1.55));if(nearby.some(v=>retraced(r,v)))return {ok:false,crossings:[]};
  return ribbonClearance(a,b,nearby)
 }
 function patientEdge(edge,intent){
  if(!canPreviewRoad(edge.a,edge.b)||(intent.action==='grow-garden-spur'||intent.action==='grow-explore-spur')&&!inspectCuriousRoad(edge.a,edge.b).ok)return false;
  const allowed=new Set(intent.roadIds),same=(a,b)=>dist(a,b)<1e-5;
  for(const r of query(pathIndex,roadBox(edge,2*W+.02))){
   const shared=allowed.has(r.id)&&(same(edge.a,r.a)||same(edge.a,r.b)||same(edge.b,r.a)||same(edge.b,r.b));
   if(!shared&&segmentDistance(edge.a,edge.b,r.a,r.b)<2*W+.02-EPS)return false;
  }return true
 }
 function patientInterior(ring){
  const box=[Math.min(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[0])),Math.min(...ring.map(p=>p[1])),Math.max(...ring.map(p=>p[1]))];
  // Conservative empty pocket: do not surround even a small existing
  // authored place. Exact edge tests run independently.
  return !query(roomIndex,box).length&&!query(gardenIndex,box).length&&!query(pathIndex,box).length
 }
 function appendPatient(edges){
  // All prospective edges were checked against the unchanged certified
  // index, including pairwise clearance. No callbacks or partial edits.
  if(budget.records+edges.length>DIRECT_LIMITS.maxRecords||nextRoad+edges.length>=1e9)return false;
  const family=nextRoad;for(const edge of edges)storeRoad({...edge,id:'r'+nextRoad,family});
  return true
 }
 // Additive authored pull strokes are a small suffix of this certified
 // state. Validate the entire suffix before mutating any index/counter.
 // The normal loader's ordered retrace predicate is also applied against
 // earlier prospective edges; existing certified roads and places need
 // not be rebuilt or revalidated on each newly released path.
 function appendRoadSpan(edges){
  if(!edges.length||edges.length>64||budget.records+edges.length>DIRECT_LIMITS.maxRecords||nextRoad+edges.length>=1e9)return false;
  const accepted=[];
  for(const r of edges){
   if(!r||r.id!=='r'+(nextRoad+accepted.length)||roadIds.has(r.id)||r.autoFor!==undefined||r.family!==undefined&&(!Number.isSafeInteger(r.family)||r.family<0||r.family>idNum(r.id,'r'))||!roadFits(r)||query(pathIndex,roadBox(r,W)).some(v=>retraced(r,v))||accepted.some(v=>retraced(r,v)))return false;
   accepted.push(r)
  }
  for(const r of accepted){const v=storeRoad(r);checkedRoads.add(v)}return true
 }
 function appendRoad(r){if(!validId(r.id,'r')||roadIds.has(r.id)||budget.records>=DIRECT_LIMITS.maxRecords||!roadFits(r)||r.family!==undefined&&(!Number.isSafeInteger(r.family)||r.family<0||r.family>idNum(r.id,'r')||r.autoFor!==undefined)||r.autoFor!==undefined&&(!Array.isArray(r.autoFor)||!r.autoFor.length||r.autoFor.length>2||r.autoFor.some(id=>!validId(id,'p'))||new Set(r.autoFor).size!==r.autoFor.length))return null;
  // Crossing paths are a union of paving; identical or nearly retraced
  // segments add no records. They do not require an arbitrary world grid.
  if(query(pathIndex,roadBox(r,W)).some(v=>retraced(r,v)))return null;
  return storeRoad(r)
 }
 function canHouse(p,excludedRoads=null,contact=null){return p.cells.every(c=>roomFits(p,c,excludedRoads,contact))}
 // The immutable start world already certified all its other rooms.
 // An unchanged pose, joint/arc and exact zero differential displacement
 // over a surviving room's entire reserve proves its world bounds and
 // collision predicates cannot have changed. Only additions or rooms
 // influenced by changed control nodes need a new spatial query.
 function canShape(p,original,excludedRoads=null,contact=null){
  // Roof/storey edits do not change a connected cage's horizontal pose.
  // Its already certified ground rooms cannot acquire new world contacts.
  if(p.cage&&p.cage===original.cage&&p.cells===original.cells&&p.anchor[0]===original.anchor[0]&&p.anchor[1]===original.anchor[1]&&p.yaw===original.yaw)return true;
  if(p.cage){
   // The checked cage's actual corners are exactly its authored nodes.
   // One conservative union certifies every room when no foreign geometry
   // intersects it. The ordinary narrow predicates still decide contacts.
   const {right,front}=basis(p.yaw),pts=p.cage.points,box=[Infinity,-Infinity,Infinity,-Infinity];
   for(let i=0;i<pts.length;i+=2){const x=p.anchor[0]+(right[0]*pts[i]+front[0]*pts[i+1]),z=p.anchor[1]+(right[1]*pts[i]+front[1]*pts[i+1]);if(!Number.isFinite(x)||!Number.isFinite(z))return false;box[0]=Math.min(box[0],x);box[1]=Math.max(box[1],x);box[2]=Math.min(box[2],z);box[3]=Math.max(box[3],z)}
   const edge=pad(box,.26);if(edge.some(x=>Math.abs(x)>B))return false;
   if((places.length===1||query(roomIndex,pad(edge,MARGIN)).every(v=>v.owner===p.id)&&!query(gardenIndex,pad(edge,MARGIN)).length)&&(!roads.length||query(pathIndex,pad(box,W+MARGIN)).every(r=>excludedRoads?.has(r.id))))return true
  }
  if(p.cage!==original.cage||p.anchor[0]!==original.anchor[0]||p.anchor[1]!==original.anchor[1]||p.yaw!==original.yaw||bendOf(p)!==bendOf(original)||JSON.stringify(p.joints??null)!==JSON.stringify(original.joints??null))return canHouse(p,excludedRoads,contact);
  const old=new Map((original.flexNodes??[]).map(n=>[key(n.slice(0,2)),n])),changed=[];
  for(const n of p.flexNodes??[]){const k=key(n.slice(0,2)),prev=old.get(k);if(!prev||prev[2]!==n[2]||prev[3]!==n[3])changed.push([...n.slice(0,2),1,1]);old.delete(k)}
  for(const n of old.values())changed.push([...n.slice(0,2),1,1]);
  const current=houseCells.get(original.id);
  return p.cells.every(c=>{const [x,z]=mul(c,CELL);return current?.has(key(c))&&!flexAffects(changed,x-1.5,x+1.5,z-1.72,z+1.72)||roomFits(p,c,excludedRoads,contact)})
 }
 function appendHouse(p){const count=p.cells.length+(p.upper?.length??0);if(!validId(p.id,'p')||byId.has(p.id)||budget.records+count>DIRECT_LIMITS.maxRecords||(!checkedPlaces.has(p)&&(!upperOK(p)||!connected(p.cells)||!shapeSafe(p)))||!p.cells.every(c=>roomFits(p,c)))return null;
  const v=checkedPlaces.has(p)?p:freezePlace({...p,cells:sortedCells(p.cells),...(p.upper?.length?{upper:sortedUpper(p.upper)}:{})});if(!linkedEntryOK(v)||!validateHouse(v))return null;
  placePositions.set(v.id,places.length);places.push(v);placeSnapshot=null;byId.set(v.id,v);nextPlace=Math.max(nextPlace,idNum(v.id,'p')+1);houseCells.set(v.id,new Set());roomHandles.set(v.id,[]);for(const c of v.cells)indexRoom(v,c);budget.records+=count;return v
 }
 function linkedEntryOK(p){if(p.link&&p.anchorDetached)return false;if(!p.link)return !p.entry&&!p.entryPinned||!!p.entry&&entryExposed(p);const r=roadIds.get(p.link);return !!r&&r.id===p.link&&entryExposed(p)&&closest(directDoor(p).approach,r.a,r.b).distance<=.65+EPS}
 function extendHouse(id,c){const p=byId.get(id),keys=houseCells.get(id);
  if(!p||!cellOK(c)||keys.has(key(c))||p.cells.length+(p.upper?.length??0)>=DIRECT_LIMITS.maxRooms||budget.records>=DIRECT_LIMITS.maxRecords||!delta4.some(d=>keys.has(key(add(c,d))))||!p.cage&&!roomFits(p,c))return null;
  const added=sortedCells([...p.cells,c]),cage=p.cage?resizeProductionCage(p,added):null;if(p.cage&&!cage)return null;const v=freezePlace({...p,cells:added,...(cage?{cage}:{}),...(p.joints?{joints:resizedJoints(p,added)}:{})});if(!shapeSafe(v)||p.cage&&!roomFits(v,c)||!linkedEntryOK(v)||!validateHouse(v))return null;
  places[placePositions.get(id)]=v;placeSnapshot=null;byId.set(id,v);indexRoom(v,c);budget.records++;return v
 }
 function addFloor(id,c){
  const p=byId.get(id);if(!p||p.kind!=='house'||!cellOK(c)||!houseCells.get(id).has(key(c))||p.cells.length+(p.upper?.length??0)>=DIRECT_LIMITS.maxRooms||budget.records>=DIRECT_LIMITS.maxRecords)return null;
  const y=directTop(p,c)+1;if(y>=DIRECT_LIMITS.maxFloors)return null;
  const v=freezePlace({...p,upper:sortedUpper([...(p.upper??[]),[c[0],c[1],y]])});if(!validateHouse(v))return null;
  places[placePositions.get(id)]=v;placeSnapshot=null;byId.set(id,v);budget.records++;return v
 }
 function appendGarden(p){const t=directPlacement(p);if(!validId(p.id,'p')||byId.has(p.id)||budget.records>=DIRECT_LIMITS.maxRecords||!gardenFits(p,t))return null;
  const v=checkedPlaces.has(p)?p:freezePlace(p);placePositions.set(v.id,places.length);places.push(v);placeSnapshot=null;byId.set(v.id,v);nextPlace=Math.max(nextPlace,idNum(v.id,'p')+1);gardenIndex.add({rect:t,owner:v.id},t.box);budget.records++;return v
 }
 // A street may reach dozens of existing homes. Each attachment can
 // change only that home's frame/doorway and append owned approach
 // segments. Check the exact same road/room/garden predicates on the
 // changed owner and every new segment, using the live spatial index
 // for all unchanged owners, then atomically replace that one index.
 // The caller still performs a complete ordinary replay of the whole
 // gesture once, before the resulting network is saved.
 function attachExisting(next,additions,{fresh=false}={}){
  const old=byId.get(next.id),count=fresh?next.cells.length+(next.upper?.length??0):0;
  if(fresh?old||!validId(next.id,'p')||next.kind!=='house':!old||old.kind!=='house'||old.link||next.kind!=='house'||old.style!==next.style||old.color!==next.color||old.variant!==next.variant||bendOf(old)!==bendOf(next)||JSON.stringify(old.flexNodes??[])!==JSON.stringify(next.flexNodes??[])||JSON.stringify(old.joints??null)!==JSON.stringify(next.joints??null)||JSON.stringify(old.cage??null)!==JSON.stringify(next.cage??null)||JSON.stringify(old.cells)!==JSON.stringify(next.cells)||JSON.stringify(old.upper??[])!==JSON.stringify(next.upper??[]))return false;
  const v=freezePlace({...next,anchor:q(next.anchor),yaw:normalizeYaw(next.yaw),...(fresh?{cells:sortedCells(next.cells),...(next.upper?.length?{upper:sortedUpper(next.upper)}:{})}:{})});
  if(!validPoint(v.anchor)||!shapeSafe(v)||!upperOK(v)||!connected(v.cells)||!entryExposed(v)||!canHouse(v)||!validateHouse(v))return false;
  if(budget.records+count+additions.length>DIRECT_LIMITS.maxRecords||nextRoad+additions.length>=1e9)return false;
  const physical=v.cells.map(c=>directRoomRect(v,c,false)),newRoads=[];
  for(let i=0;i<additions.length;i++){
   const r=additions[i];if(r.id!=='r'+(nextRoad+i)||roadIds.has(r.id)||r.autoFor?.length!==1||r.autoFor[0]!==v.id||!roadFits(r,v.id,physical)||query(pathIndex,roadBox(r,W)).some(a=>retraced(r,a))||newRoads.some(a=>retraced(r,a)))return false;
   newRoads.push(r)
  }
  const link=roadIds.get(v.link)??newRoads.find(r=>r.id===v.link);
  if(!link||closest(directDoor(v).approach,link.a,link.b).distance>.65+EPS)return false;
  if(fresh){placePositions.set(v.id,places.length);places.push(v);nextPlace=Math.max(nextPlace,idNum(v.id,'p')+1);budget.records+=count}
  else{for(const handle of roomHandles.get(v.id))roomIndex.remove(handle);places[placePositions.get(v.id)]=v}
  placeSnapshot=null;byId.set(v.id,v);houseCells.set(v.id,new Set());roomHandles.set(v.id,[]);
  for(const c of v.cells)indexRoom(v,c);for(const r of newRoads)storeRoad(r);
  return true
 }
 function nearestPath(point,r=5,street=false){let best=null,main=null;for(const v of query(pathIndex,[point[0]-r,point[0]+r,point[1]-r,point[1]+r])){const n=closest(point,v.a,v.b);if(n.distance<=r){if(!best||n.distance<best.distance-EPS)best={...n,road:v};if(!v.autoFor&&(!main||n.distance<main.distance-EPS))main={...n,road:v}}}return street&&main?main:best}
 function nearHouses(point,r=4){return [...new Set(query(roomIndex,[point[0]-r,point[0]+r,point[1]-r,point[1]+r]).filter(v=>dist(point,v.physical.center)<r+1.5).map(v=>v.owner))].map(id=>byId.get(id))}
 function isOpenPathEnd(point,road){return !!road&&!query(pathIndex,[point[0]-.08,point[0]+.08,point[1]-.08,point[1]+.08]).some(other=>other!==road&&closest(point,other.a,other.b).distance<.075)}
 function pathFamily(road){
  // Find the oldest nearby joined span, within a bounded neighborhood.
  // This inherits a personality without adding any fields to saved roads.
  if(!road)return nextRoad;if(road.family!==undefined)return road.family;
  let oldest=idNum(road.id,'r');const seen=new Set([road.id]),queue=[road];
  for(let i=0;i<queue.length&&i<32;i++)for(const p of [queue[i].a,queue[i].b]){
   for(const n of query(pathIndex,[p[0]-.08,p[0]+.08,p[1]-.08,p[1]+.08])){
    if(seen.has(n.id)||n.autoFor||closest(p,n.a,n.b).distance>.075)continue;
    seen.add(n.id);oldest=Math.min(oldest,idNum(n.id,'r'));if(queue.length<32)queue.push(n);
   }
  }return oldest
 }
 function routeLandscape(a,b){
  const margin=Math.min(12,Math.max(4,dist(a,b)*.28)),box=[Math.min(a[0],b[0])-margin,Math.max(a[0],b[0])+margin,Math.min(a[1],b[1])-margin,Math.max(a[1],b[1])+margin],owners=new Map(),opportunities=[];
  const addObstacle=(id,r)=>{let v=owners.get(id);if(!v){v=[...r.box];owners.set(id,v)}else {v[0]=Math.min(v[0],r.box[0]);v[1]=Math.max(v[1],r.box[1]);v[2]=Math.min(v[2],r.box[2]);v[3]=Math.max(v[3],r.box[3])}};
  for(const v of query(roomIndex,box))addObstacle(v.owner,v.physical);
  for(const v of query(gardenIndex,box))addObstacle(v.owner,v.rect);
  for(const [id,r] of owners){
   const p=byId.get(id);if(!p)continue;
   if(p.kind==='house'){const d=directDoor(p);if(d)opportunities.push({point:d.approach,weight:1.7,kind:'door'})}
   else{
    // A route can be curious about a garden without entering its solid.
    const sides=[[r[0]-1.1,(r[2]+r[3])/2],[r[1]+1.1,(r[2]+r[3])/2],[(r[0]+r[1])/2,r[2]-1.1],[(r[0]+r[1])/2,r[3]+1.1]];
    sides.sort((x,y)=>closest(x,a,b).distance-closest(y,a,b).distance);opportunities.push({point:sides[0],weight:1.45,kind:'garden'})
   }
  }
  // Road endpoints and junctions give a sociable route another reason
  // to wander. The active start and destination are never bonus targets.
  for(const road of query(pathIndex,box).slice(0,64))for(const p of [road.a,road.b])if(dist(a,p)>1.2&&dist(b,p)>1.2)opportunities.push({point:p,weight:.65,kind:'street'});
  const unique=new Map();for(const p of opportunities){const k=p.point.map(v=>Math.round(v)).join(',');if(!unique.has(k)||unique.get(k).weight<p.weight)unique.set(k,p)}
  const score=p=>closest(p,a,b).distance;
  return {obstacles:[...owners.values()].sort((x,y)=>score([(x[0]+x[1])/2,(x[2]+x[3])/2])-score([(y[0]+y[1])/2,(y[2]+y[3])/2])).slice(0,8),opportunities:[...unique.values()].filter(p=>score(p.point)<6).sort((x,y)=>score(x.point)/x.weight-score(y.point)/y.weight).slice(0,10)}
 }
 function openPathEnds(point,radius,limit=28){
  if(!(radius>0))return [];
  const nearby=query(pathIndex,[point[0]-radius,point[0]+radius,point[1]-radius,point[1]+radius]),candidates=[],ends=[];
  for(const road of nearby)for(const p of [road.a,road.b]){const d=dist(point,p);if(d<=radius)candidates.push({p,road,d})}
  candidates.sort((a,b)=>a.d-b.d);
  // A dense network should not make idle UI markers search every junction.
  for(const {p,road} of candidates.slice(0,256)){
   const joins=query(pathIndex,[p[0]-.08,p[0]+.08,p[1]-.08,p[1]+.08]).some(other=>other!==road&&closest(p,other.a,other.b).distance<.075);
   if(!joins)ends.push(p);if(ends.length>=limit)break
  }return ends
 }
 function ribbonSnap(point,r=.76){
  let end=null;for(const road of query(pathIndex,[point[0]-r,point[0]+r,point[1]-r,point[1]+r]))for(const endpoint of ['a','b']){
   const v=road[endpoint],d=dist(point,v);if(d<=Math.min(r,.55)&&(!end||d<end.distance-EPS||Math.abs(d-end.distance)<=EPS&&road.id<end.road.id))end={point:v,road,endpoint,distance:d}
  }
  return end??nearestPath(point,r)
 }
 function nearbyHouse(point,r=4){return query(roomIndex,[point[0]-r,point[0]+r,point[1]-r,point[1]+r]).some(v=>dist(point,v.physical.center)<r)}
 function housesNearRoads(list){return [...new Set(list.flatMap(r=>query(roomIndex,pad(roadBox(r,0),NEAR_PATH+1.5)).map(v=>v.owner)))].map(id=>byId.get(id))}
 function roomAt(point){return query(roomIndex,[point[0],point[0],point[1],point[1]]).find(v=>{const p=byId.get(v.owner),local=directLocal(p,point);return Math.abs(local[0]-v.cell[0]*CELL)<=CELL/2+EPS&&Math.abs(local[1]-v.cell[1]*CELL)<=CELL/2+EPS})??null}
 const houseAt=point=>roomAt(point)?.owner??null;
 function gardenAt(point){return query(gardenIndex,[point[0],point[0],point[1],point[1]]).find(v=>{const d=sub(point,v.rect.center);return Math.abs(dot(d,v.rect.right))<=v.rect.half[0]+EPS&&Math.abs(dot(d,v.rect.front))<=v.rect.half[1]+EPS})?.owner??null}
 function setCounters(road,place){if(!Number.isSafeInteger(road)||!Number.isSafeInteger(place)||road<nextRoad||place<nextPlace||road>=1e9||place>=1e9)throw Error('Invalid direct town identity counters.');nextRoad=road;nextPlace=place}
 return {roads,places,byId,houseCells,stats,budget,appendRoad,appendRoadSpan,canPreviewRoad,inspectCuriousRoad,patientEdge,patientInterior,appendPatient,appendHouse,appendGarden,extendHouse,addFloor,attachExisting,canHouse,canShape,nearestPath,ribbonSnap,isOpenPathEnd,pathFamily,routeLandscape,openPathEnds,nearbyHouse,nearHouses,housesNearRoads,houseAt,roomAt,gardenAt,roadIds,setCounters,nextRoad:()=>nextRoad,nextPlace:()=>nextPlace,
   snapshot:()=>Object.freeze({type:'direct-town',version:3,seed:plan.seed,nextRoad,nextPlace,roads:roadSnapshot??=Object.freeze([...roads]),places:placeSnapshot??=Object.freeze([...places])})};
}
function checkedDirectState(input,validateHouse){
 if(!input||input.type!=='direct-town'||![1,2,3].includes(input.version)||!validSeed(input.seed)||!Array.isArray(input.roads)||!Array.isArray(input.places)||input.roads.length+input.places.length>DIRECT_LIMITS.maxRecords)throw Error('Invalid direct town.');
 const s=stateFrom(emptyDirectPlan(input.seed),validateHouse);
 for(const [i,r] of input.roads.entries())if(!r||input.version===1&&r.id!=='r'+i||!s.appendRoad(r))throw Error('Invalid town path.');
 for(const [i,p] of input.places.entries()){
  if(!p||input.version===1&&p.id!=='p'+i||!validId(p.id,'p')||!validPoint(p.anchor)||!Number.isFinite(p.yaw)||Math.abs(p.yaw)>Math.PI+EPS)throw Error('Invalid town place.');
  const base={id:p.id,kind:p.kind,anchor:q(p.anchor),yaw:normalizeYaw(p.yaw)};
  if(p.kind==='house'){
   if(p.anchorDetached!==undefined&&(input.version!==3||p.anchorDetached!==true||p.link!==undefined)||p.entryPinned!==undefined&&(input.version!==3||p.entryPinned!==true)||p.link!==undefined&&!/^r[0-9]+$/.test(p.link)||
    (p.link!==undefined||p.entryPinned===true)&&!p.entry||p.entry!==undefined&&(!p.link&&input.version!==3||!cellOK(p.entry?.cell)||!['0:-1','0:1','2:-1','2:1'].includes(p.entry?.face)))throw Error('Invalid house path connection or pinned entrance.');
   if(p.cage!==undefined&&(input.version!==3||!Array.isArray(p.cells)||!p.cells.every(cellOK)||!validProductionCage(p)))throw Error('Invalid connected building cage.');
   if(p.joints!==undefined&&(input.version!==3||!Array.isArray(p.cells)||!p.cells.every(cellOK)||!validJoints(p)))throw Error('Invalid articulated building deformation.');
   if(p.flexNodes!==undefined&&(input.version!==3||!validFlex(p.flexNodes)))throw Error('Invalid local building deformation.');
   if(p.bend!==undefined&&(input.version!==3||!Number.isFinite(p.bend)||!arcSafe(p.cells??[],p.bend)))throw Error('Invalid building bend.');
   if(!GROWTH_STYLES.includes(p.style)||!GROWTH_COLORS.includes(p.color)||!Number.isInteger(p.variant)||p.variant<0||p.variant>5||!Array.isArray(p.cells)||!p.cells.length||p.cells.length>DIRECT_LIMITS.maxRooms||!p.cells.every(cellOK)||!s.appendHouse(input.version===3&&checkedPlaces.has(p)?p:{...base,style:p.style,color:p.color,variant:p.variant,cells:p.cells,...(p.bend?{bend:round(p.bend)}:{}),...(p.flexNodes?{flexNodes:p.flexNodes}:{}),...(p.joints?{joints:p.joints}:{}),...(p.cage?{cage:p.cage}:{}),...(p.upper!==undefined?{upper:p.upper}:{}),...(p.link?{link:p.link}:{}),...(p.entry?{entry:p.entry}:{}),...(p.entryPinned?{entryPinned:true}:{}),...(p.anchorDetached?{anchorDetached:true}:{})}))throw Error('Invalid or overlapping town house.');
  }else if(p.kind==='garden'){
   if(!Object.hasOwn(GROWTH_GARDEN_HALF,p.asset)||!Number.isFinite(p.scale)||p.scale<.75||p.scale>1.12||!s.appendGarden(input.version===3&&checkedPlaces.has(p)?p:{...base,asset:p.asset,scale:p.scale}))throw Error('Invalid or overlapping garden.');
  }else throw Error('Unknown town place.');
 }
 if(input.version>=2)s.setCounters(input.nextRoad,input.nextPlace);
 for(const r of s.roads)if(r.autoFor?.some(id=>s.byId.get(id)?.kind!=='house'))throw Error('Invalid automatic path owner.');
 for(const r of s.roads)checkedRoads.add(r);for(const p of s.places)checkedPlaces.add(p);return s;
}
export function loadDirectPlanInternal(input,validateHouse){return checkedDirectState(input,validateHouse).snapshot()}
// Stroke transactions use world-distance sampling, not device event rate.
// A local house can only grow from its actual connected footprint; another
// house never gets absorbed just because its neighbor was brushed.
export function createDirectEditorInternal(initial,validateHouse,measure=null,freeString=false,clayMesh=false,natureMode=false,ribbonPath=false,pathPull=false,pathCurious=false){
 const patientProofs=new WeakMap();
 let s=checkedDirectState(initial,validateHouse),plan=s.snapshot(),stroke=null,syncedRecords=s.budget.records,lastOutcome=null,shapeProbe=null;
 const rebuild=next=>{s=checkedDirectState(next,validateHouse);plan=s.snapshot();syncedRecords=s.budget.records;stroke=null;return plan};
 function sync(){if(s.budget.records!==syncedRecords){plan=s.snapshot();syncedRecords=s.budget.records}return plan}
 function along(point,heading){
  const n=s.nearestPath(point);if(n&&n.distance>1e-5){const d=sub(n.point,point);return normalizeYaw(Math.atan2(d[0],d[1]))}
  // Align a local room axis with this stroke's initial heading (not a
  // global world grid). A tap has a conventional friendly orientation.
  return normalizeYaw(heading?Math.atan2(-heading[1],heading[0]):0);
 }
 // Try an entire connection atomically through the same loader and
 // ordinary model geometry. A blocked approach never leaves half a path,
 // a rotated overlapping building, or a dangling entrance reference.
 function commitCandidate(candidate){
  try{const checked=checkedDirectState(candidate,validateHouse);s=checked;plan=s.snapshot();syncedRecords=s.budget.records;return true}
  catch(e){if(/Invalid town path|Invalid or overlapping town house|Invalid or overlapping garden|Linked house entrance/.test(e.message))return false;throw e}
 }
 function withPlace(base,p){const index=base.places.findIndex(v=>v.id===p.id),places=[...base.places];if(index<0)places.push(p);else places[index]=p;return {...base,places,nextPlace:Math.max(base.nextPlace,idNum(p.id,'p')+1)}}
 function attachPath(base,p,n,{fresh=false,turn=true,local=false,explicit=false}={}){
  if(!n||p.anchorDetached&&!explicit)return false;
  let candidate={...p};if(explicit)delete candidate.anchorDetached;
  if(turn&&!p.entryPinned){
   const reference=fresh?p.anchor:directPlacement(p).center,tangent=unit(sub(n.road.b,n.road.a)),normal=[-tangent[1],tangent[0]],toward=dot(normal,sub(n.point,reference))>=0?normal:mul(normal,-1);
   if(fresh&&n.distance<2.15)candidate.anchor=q(sub(n.point,mul(toward,2.15)));
   const door=directDoor(candidate),direction=norm(sub(n.point,directPlacement(candidate).center))>EPS?normalizeYaw(candidate.yaw+Math.atan2(toward[0],toward[1])-Math.atan2(door.front[0],door.front[1])):candidate.yaw;
   candidate.yaw=direction;
   if(!fresh){const shifted=directPlacement(candidate).center;candidate.anchor=q(add(candidate.anchor,sub(reference,shifted)))}
  }
  if(fresh&&!s.canHouse(candidate))return false;
  const door=directDoor(candidate),target=closest(door.approach,n.road.a,n.road.b).point,delta=sub(target,door.approach),length=norm(delta);
  if(length>NEAR_PATH||length>.4&&dot(unit(delta),door.front)<.25)return false;
  const additions=connector(door.approach,target,base.nextRoad,[p.id]),link=additions[0]?.id??n.road.id;
  const connected={...candidate,entry:door.entry,link};
  if(local){if(!s.attachExisting(connected,additions,{fresh}))return false;plan=s.snapshot();syncedRecords=s.budget.records;return true}
  return commitCandidate({...withPlace(base,connected),roads:[...base.roads,...additions],nextRoad:base.nextRoad+additions.length});
 }
 function attachHomes(base,p,other){
  if(!other||p.anchorDetached||other.anchorDetached||alreadyConnected(other,base.roads)||dist(p.anchor,other.anchor)>NEAR_HOME)return false;
  const a={...p,yaw:yawToward(p,other.anchor)},b={...other,yaw:other.entryPinned?other.yaw:yawToward(other,p.anchor)},da=directDoor(a),db=directDoor(b),length=dist(da.approach,db.approach);
  if(length<.32||length>NEAR_HOME||dot(unit(sub(db.approach,da.approach)),da.front)<.5||dot(unit(sub(da.approach,db.approach)),db.front)<.5)return false;
  const additions=connector(da.approach,db.approach,base.nextRoad,[a.id,b.id]);if(!additions.length)return false;
  let next=withPlace(base,{...b,entry:db.entry,link:additions.at(-1).id});
  next=withPlace(next,{...a,entry:da.entry,link:additions[0].id});
  return commitCandidate({...next,roads:[...base.roads,...additions],nextRoad:base.nextRoad+additions.length});
 }
 function pathYaw(point,n){const tangent=unit(sub(n.road.b,n.road.a)),normal=[-tangent[1],tangent[0]],front=dot(normal,sub(n.point,point))>=0?normal:mul(normal,-1);return normalizeYaw(Math.atan2(front[0],front[1]))}
 function newHouse(point,heading){
  const id='p'+s.nextPlace(),h=hash(plan.seed,s.nextPlace()),base=s.snapshot(),road=s.nearestPath(point,NEAR_PATH,true);
  const offsets=[[0,0]];
  if(road){const tangent=unit(sub(road.road.b,road.road.a)),normal=[-tangent[1],tangent[0]],side=dot(normal,sub(point,road.point))>=0?1:-1;
   for(const d of [.35,.7])offsets.push(mul(tangent,d),mul(tangent,-d),mul(normal,side*d));
   if(road.distance<.15)offsets.push(mul(normal,-.35));
  }else offsets.push([.35,0],[-.35,0],[0,.35],[0,-.35]);
  const candidates=offsets.map(d=>q(add(point,d))).filter(validPoint);
  for(const anchor of candidates){
   const n=s.nearestPath(anchor,NEAR_PATH,true);
   const p={id,kind:'house',anchor,yaw:n?pathYaw(anchor,n):along(anchor,heading),style:GROWTH_STYLES[h%3],color:GROWTH_COLORS[(h>>>8)%6],variant:(h>>>16)%6,cells:[[0,0]]};
   if(n&&attachPath(base,p,n,{fresh:true}))return true;
   if(!n&&s.canHouse(p)){
    const closeHomes=s.nearHouses(anchor,NEAR_HOME).sort((a,b)=>dist(a.anchor,anchor)-dist(b.anchor,anchor));
    for(const other of closeHomes)if(attachHomes(base,p,other))return true;
    if(closeHomes.some(other=>alreadyConnected(other,base.roads))){const target=s.nearestPath(anchor,NEAR_HOME);if(target&&attachPath(base,p,target,{fresh:true}))return true}
   }
  }
  // If the connection is blocked, keep a valid standalone piece.
  for(const anchor of candidates){const n=s.nearestPath(anchor,NEAR_PATH,true),p={id,kind:'house',anchor,yaw:n?pathYaw(anchor,n):along(anchor,heading),style:GROWTH_STYLES[h%3],color:GROWTH_COLORS[(h>>>8)%6],variant:(h>>>16)%6,cells:[[0,0]]};if(s.appendHouse(p))return true}
  return false;
 }
 function reshapeFrame(p,k,pivot){
  k=round(k);const fixed=world(p,pivot[0],pivot[1]),yaw=normalizeYaw(p.yaw+(bendOf(p)-k)*pivot[0]),{bend,...base}=p,v={...base,yaw,anchor:[0,0],...(Math.abs(k)>1e-6?{bend:k}:{})};
  v.anchor=q(sub(fixed,world(v,pivot[0],pivot[1])));return v;
 }
 function curveToFrontage(p,cells,c,desired,point){
  if(p.joints||p.cage)return null;const delta=normalizeYaw(desired-directCellYaw(p,c));
  if(Math.abs(delta)<.07)return {...p,cells};
  const door=p.link?directDoor(p):null,pivot=door?directLocal(p,door.approach):[0,0],lever=c[0]*CELL-pivot[0];
  if(Math.abs(lever)<1.2)return null;
  const k=bendOf(p)+delta/lever;if(!arcSafe(cells,k))return null;
  const next={...reshapeFrame(p,k,pivot),cells};
  if(door&&entryExposed(next)){const updated=directDoor(next);next.anchor=q(add(next.anchor,sub(door.approach,updated.approach)))}
  if(!shapeSafe(next)||dist(world(next,c[0]*CELL,c[1]*CELL),point)>1.9||Math.abs(normalizeYaw(directCellYaw(next,c)-desired))>.09)return null;
  return next;
 }
 function extendTowardPath(p,c,desired,point){
  const cells=sortedCells([...p.cells,c]),next=curveToFrontage(p,cells,c,desired,point);if(!next)return false;
  if(bendOf(next)===bendOf(p)&&next.yaw===p.yaw)return !!s.extendHouse(p.id,c);
  return commitCandidate(withPlace(s.snapshot(),next));
 }
 function guidedExtension(p,c){
  const point=world(p,c[0]*CELL,c[1]*CELL),n=s.nearestPath(point,NEAR_PATH,true);
  if(n&&extendTowardPath(p,c,pathYaw(point,n),point))return true;
  if(s.extendHouse(p.id,c)){if(n&&Math.abs(normalizeYaw(pathYaw(point,n)-directCellYaw(p,c)))>.12)lastOutcome='Kept straight: the curved piece would not fit.';return true}return false
 }
 function stampHouse(point){
  if(!validPoint(point))return false;
  const candidates=[],near=s.nearestPath(point,NEAR_PATH,true),desired=near?pathYaw(point,near):null,explicit=stroke.house&&dist(stroke.start,point)>.25,occupied=s.houseAt(point);
  for(const p of s.nearHouses(point,4)){
   const local=directLocal(p,point),keys=s.houseCells.get(p.id),seen=new Set();
   for(const own of p.cells)for(const delta of delta4){
    const c=add(own,delta),k=key(c);if(seen.has(k)||keys.has(k)||!cellOK(c))continue;seen.add(k);
    const d=dist(local,mul(c,CELL));
    // A touch just outside a wall may round into the existing room.
    // Search the actual neighboring cells instead of the one rounded slot.
    if(d<=1.62&&(!occupied||occupied===p.id))candidates.push({p,c,d});
   }
  }
  candidates.sort((a,b)=>Number(b.p.id===stroke.house)-Number(a.p.id===stroke.house)||a.d-b.d);
  for(const {p,c,d} of candidates){
   if(explicit&&p.id===stroke.house){if(guidedExtension(p,c))return true;continue}
   if(!explicit&&(desired===null?s.extendHouse(p.id,c):extendTowardPath(p,c,desired,point)))return true;
   if(!explicit&&desired!==null&&p.link&&d<.6&&s.extendHouse(p.id,c)){lastOutcome='Kept straight: the curved piece would not fit.';return true}
  }
  if(explicit||occupied)return false;
  if(newHouse(point,dist(stroke.start,stroke.last)>.2?sub(stroke.last,stroke.start):null))return true;
  for(const {p,c,d} of candidates)if(d<.85&&(desired===null?s.extendHouse(p.id,c):extendTowardPath(p,c,desired,point)))return true;
  return false;
 }
 function tapWall(hit){
  const p=s.byId.get(hit?.houseId),f=hit?.face;
  if(!p||p.kind!=='house'||!f||![0,2].includes(f.axis)||![-1,1].includes(f.sign))return false;
  const next=add(hit.cell,f.axis===0?[f.sign,0]:[0,f.sign]);
  return guidedExtension(p,next);
 }
 function exposedEntries(p){
  const choices=[],occupied=new Set(p.cells.map(key));
  for(const cell of p.cells)for(const [axis,sign,dx,dz] of [[0,-1,-1,0],[0,1,1,0],[2,-1,0,-1],[2,1,0,1]])
   if(!occupied.has(key([cell[0]+dx,cell[1]+dz])))choices.push({cell,face:axis+':'+sign});
  return choices
 }
 function entryKey(entry){return entry?key(entry.cell)+'|'+entry.face:''}
 // For a larger house the footprint itself, rather than its original
 // door, is the thing the player draws a road toward. Rank real external
 // faces by approach distance and facing; the same checked connection
 // transaction rejects obstructed approaches and other collisions.
 function frontageChoices(p,roads){
  const previous=entryKey(directEntry(p)),out=[];
  for(const entry of exposedEntries(p)){
   const candidate={...p,entry},door=directDoor(candidate);let best=null;
   for(const road of roads){const n=closest(door.approach,road.a,road.b),d=sub(n.point,door.approach);if(n.distance>NEAR_PATH||n.distance>.4&&dot(unit(d),door.front)<.25)continue;
    if(!best||n.distance<best.distance-EPS)best={...n,road}}
   if(best)out.push({candidate,n:best,score:best.distance+(entryKey(entry)===previous?-.12:0)})
  }
  return out.sort((a,b)=>a.score-b.score||entryKey(a.candidate.entry).localeCompare(entryKey(b.candidate.entry)))
 }
 function connectNearbyHouses(newRoads){
  if(!newRoads.length)return;
  const beforeLinks=s.snapshot(),eligible=s.housesNearRoads(newRoads).map(p=>p.id),messages=[];let attached=0;
  for(const id of eligible){const p=s.byId.get(id);if(!p||p.anchorDetached)continue;
   const centers=p.cells.map(c=>world(p,c[0]*CELL,c[1]*CELL)),nearby=centers.map(c=>pathNear(c,newRoads)).filter(Boolean).sort((a,b)=>a.distance-b.distance),n=nearby[0];if(!n)continue;
   const close=centers.some(c=>dist(stroke.last,c)<4.5);
   if(p.link){if(close&&stroke.pathHouse!==id)messages.push('That house already has a path.');continue}
   const previous=alignedPath(p,stroke.prior.roads),base=s.snapshot();
   if(previous){if(attachPath(base,p,previous,{turn:false,local:true})){attached++;if(close)messages.push('Connected at its existing entrance.');continue}}
   const atDoor=alignedPath(p,newRoads);if(atDoor&&atDoor.distance<=.65&&attachPath(base,p,atDoor,{turn:false,local:true})){attached++;continue}
   if(p.entryPinned){
    const near=pathNear(directDoor(p).approach,newRoads);
    if(near&&attachPath(base,p,near,{turn:false,local:true})){attached++;continue}
    if(close)messages.push('Entrance pinned here. Draw toward it, or drag it with Shape.');continue
   }
   if(p.cells.length>1){
    const candidates=frontageChoices(p,newRoads);let moved=false;
    for(const {candidate,n} of candidates)if(attachPath(base,candidate,n,{turn:false,local:true})){
     attached++;moved=true;if(close&&entryKey(candidate.entry)!==entryKey(directEntry(p)))messages.push('Entrance moved to the new path.');break
    }
    if(moved)continue;
    if(close)messages.push('No clear doorway to this path.');continue
   }
   if(attachPath(base,p,n,{local:true})){attached++;continue}
   if(attachPath(base,p,n,{turn:false,local:true})){attached++;if(close)messages.push('Connected at its existing angle.');continue}
   if(close)messages.push('Not enough clear space to turn and connect.');
  }
  if(attached&&!commitCandidate(s.snapshot())){
   // A failed full replay cannot publish a partial connection batch.
   if(!commitCandidate(beforeLinks))throw Error('Previously checked street could not be restored.');
   lastOutcome='Could not safely connect the nearby houses.';return
  }
  if(messages.length)lastOutcome=messages.at(-1);
 }
 function connectedComponents(cells){
  const map=new Map(cells.map(c=>[key(c),c])),seen=new Set(),parts=[];
  for(const c of cells){if(seen.has(key(c)))continue;const q=[c],part=[];seen.add(key(c));for(const v of q){part.push(v);for(const d of delta4){const k=key(add(v,d));if(map.has(k)&&!seen.has(k)){seen.add(k);q.push(map.get(k))}}}parts.push(sortedCells(part))}
  return parts;
 }
 function reanchorHouse(p,cells,id){
  const keepZero=cells.some(c=>key(c)==='0,0'),origin=bendOf(p)||p.flexNodes||p.joints||p.cage||keepZero?[0,0]:cells[0],membership=new Set(cells.map(key));
  const {entry,link,entryPinned,upper,...base}=p;
  let v={...base,id,anchor:p.flexNodes||p.cage?p.anchor:q(world(p,origin[0]*CELL,origin[1]*CELL)),cells:cells.map(c=>sub(c,origin)),upper:(upper??[]).filter(c=>membership.has(key(c.slice(0,2)))).map(c=>[c[0]-origin[0],c[1]-origin[1],c[2]])};
  if(entry&&membership.has(key(entry.cell))){v={...v,entry:{cell:sub(entry.cell,origin),face:entry.face},...(link?{link}:{}),...(entryPinned?{entryPinned:true}:{})};if(!entryExposed(v)){delete v.entry;delete v.link;delete v.entryPinned}}
  if(p.joints){const j=resizedJoints(p,v.cells),ref=fromAxis(j.axis,(j.turns[0][0]-.5)*CELL,j.center),flat=flexPoint(p.flexNodes,...ref),fixed=world(p,...ref),heading=p.yaw+jointHeading(p.joints,flat),pose=jointPose(j,flat,fixed,heading);v={...v,joints:j,anchor:q(pose.offset),yaw:normalizeYaw(pose.yaw)}}
  if(p.cage){v.cage=resizeProductionCage(p,v.cells);if(!v.cage)return null}
  if(!v.upper.length)delete v.upper;return v;
 }
 function clearEntrance(p){const {entry,link,entryPinned,...rest}=p;return rest}
 function clearLink(p){const {link,...rest}=p;return p.entry&&entryExposed(p)?rest:clearEntrance(p)}
 function cleanAuto(candidate,affected){
  const live=new Set(candidate.places.filter(p=>p.kind==='house').map(p=>p.id)),links=new Map();
  for(const p of candidate.places)if(p.kind==='house'&&p.link){const list=links.get(p.link)??[];list.push(p.id);links.set(p.link,list)}
  // Keep whole approaches if another house still uses any segment.
  // A user-drawn extension intersecting an approach at more than its
  // original street endpoint also makes that approach part of the street.
  const groups=new Map();
  for(const r of candidate.roads)if(r.autoFor){const k=[...r.autoFor].sort().join(','),list=groups.get(k)??[];list.push(r);groups.set(k,list)}
  const replacements=new Map();
  for(const rs of groups.values()){
   const owners=rs[0].autoFor;
   if(!owners.some(id=>affected.has(id)||!live.has(id)))continue;
   const remaining=[...new Set([...owners.filter(id=>live.has(id)&&!affected.has(id)),...rs.flatMap(r=>links.get(r.id)??[])])];
   const outside=candidate.roads.filter(r=>!rs.includes(r));
   const junctions=new Set();
   for(const r of rs)for(const x of [r.a,r.b])if(outside.some(v=>closest(x,v.a,v.b).distance<.2))junctions.add(key(x));
   for(const r of rs){const {autoFor,...base}=r;replacements.set(r.id,remaining.length?remaining.length<=2?{...base,autoFor:remaining}:base:junctions.size>1?base:null)}
  }
  const roads=candidate.roads.flatMap(r=>replacements.has(r.id)?replacements.get(r.id)?[replacements.get(r.id)]:[]:[r]);
  const roadIds=new Set(roads.map(r=>r.id));return {...candidate,roads,places:candidate.places.map(p=>p.link&&!roadIds.has(p.link)?clearLink(p):p)};
 }
 function removeRingColumn(p,removed,cells){
  const j=p.joints,ex=jointExtents(p,j.axis),u=removed[j.axis],still=cells.some(c=>c[j.axis]===u);
  if(still)return null;
  const order=[];for(let i=1;i<ex.n;i++)order.push(ex.lo+((u-ex.lo+i)%ex.n));
  const lo=-Math.floor(order.length/2),map=new Map(order.map((v,i)=>[v,lo+i])),oldTurns=new Map(j.turns),nextJ={axis:j.axis,center:j.center,turns:order.map((v,i)=>[lo+i,oldTurns.get(v)])};
  const remap=c=>c.map((v,i)=>i===j.axis?map.get(v):v),member=new Set(cells.map(key)),upper=(p.upper??[]).filter(c=>member.has(key(c.slice(0,2)))).map(c=>[...remap(c.slice(0,2)),c[2]]);
  const oldRef=fromAxis(j.axis,(order[0]-.5)*CELL,j.center),newRef=fromAxis(j.axis,(lo-.5)*CELL,j.center),fixed=world(p,...oldRef),pose=jointPose(nextJ,newRef,fixed,p.yaw+jointHeading(j,oldRef));
  const next={...p,joints:nextJ,anchor:q(pose.offset),yaw:normalizeYaw(pose.yaw),cells:sortedCells(cells.map(remap)),upper};
  if(p.entry){if(member.has(key(p.entry.cell)))next.entry={cell:remap(p.entry.cell),face:p.entry.face};else{delete next.entry;delete next.link;delete next.entryPinned}}
  return next
 }
 function eraseHouse(p,c){
  const base=s.snapshot(),column=key(c),top=directTop(p,c);
  if(top>0){const upper=p.upper.filter(v=>key(v.slice(0,2))!==column||v[2]!==top);return commitCandidate(withPlace(base,{...p,upper}))}
  const cells=p.cells.filter(v=>key(v)!==column);if(cells.length===p.cells.length)return false;
  const index=base.places.findIndex(v=>v.id===p.id),places=[...base.places],affected=new Set();
  if(!cells.length){places.splice(index,1);affected.add(p.id);return commitCandidate(cleanAuto({...base,places},affected))}
  if(p.joints?.closed){const opened=removeRingColumn(p,c,cells),kept=opened??{...p,cells,upper:(p.upper??[]).filter(v=>key(v.slice(0,2))!==column)};if(p.entry&&key(p.entry.cell)===column){delete kept.entry;delete kept.entryPinned;delete kept.link}if(p.link&&!kept.link)affected.add(p.id);places[index]=kept;if(commitCandidate(cleanAuto({...base,places},affected)))return true;return false}
  const parts=connectedComponents(cells),entryKey=p.entry?key(p.entry.cell):null;
  parts.sort((a,b)=>Number(b.some(c=>key(c)===entryKey))-Number(a.some(c=>key(c)===entryKey))||Number(b.some(c=>key(c)==='0,0'))-Number(a.some(c=>key(c)==='0,0'))||b.length-a.length);
  const keep=reanchorHouse(p,parts[0],p.id);if(!keep)return false;places[index]=keep;let next=base.nextPlace;
  for(const comp of parts.slice(1)){const part=reanchorHouse(p,comp,'p'+next++);if(!part)return false;places.push(part)}
  if(p.link&&!keep.link)affected.add(p.id);
  return commitCandidate(cleanAuto({...base,places,nextPlace:next},affected));
 }
 function eraseAt(point,hit=null){
  const p=hit?.houseId?s.byId.get(hit.houseId):null;
  const room=p?.kind==='house'&&hit?.cell&&p.cells.some(c=>key(c)===key(hit.cell))?{owner:p.id,cell:hit.cell}:s.roomAt(point);
  if(room){const home=s.byId.get(room.owner),id=world(home,room.cell[0]*CELL,room.cell[1]*CELL).map(v=>v.toFixed(3)).join(',');if(stroke.erased.has(id))return false;stroke.erased.add(id);return eraseHouse(home,room.cell)}
  const garden=s.gardenAt(point);if(garden){const base=s.snapshot();return commitCandidate({...base,places:base.places.filter(v=>v.id!==garden)})}
  const n=s.nearestPath(point,W+.25);if(n){const base=s.snapshot();return commitCandidate({...base,roads:base.roads.filter(r=>r.id!==n.road.id),places:base.places.map(v=>v.link===n.road.id?clearLink(v):v)})}
  return false;
 }
 // During a shape drag, the immutable start index is still authoritative.
 // Only one house moves; all other rooms/gardens and surviving street
 // segments retain their exact geometry. Check the candidate against that
 // index, then replay the complete ordinary loader ONCE on release.
 // No preview ever changes the committed spatial state.
 function acceptShape(next,dry=false){
  const sh=stroke.shape,base=stroke.prior,original=sh.house;
  const v=freezePlace({...next,cells:sortedCells(next.cells),...(next.upper?.length?{upper:sortedUpper(next.upper)}:{})}),current=plan.places[sh.index];
  if(!dry&&current&&v.anchor[0]===current.anchor[0]&&v.anchor[1]===current.anchor[1]&&v.yaw===current.yaw&&bendOf(v)===bendOf(current)&&v.cells.length===current.cells.length&&JSON.stringify(v)===JSON.stringify(current))return true;
  const count=v.cells.length+(v.upper?.length??0),oldCount=original.cells.length+(original.upper?.length??0);
  if((v.cells!==original.cells||v.upper!==original.upper)&&!upperOK(v)){sh.rejectReason='floor-support';return false}
  if(!validPoint(v.anchor)){sh.rejectReason='world-bound';return false}
  if(s.budget.records-oldCount+count>DIRECT_LIMITS.maxRecords){sh.rejectReason='record-budget';return false}
  const contact=v.joints&&sh.jointControl?{}:null;
  if(!s.canShape(v,original,null,contact)){if(contact?.kind)sh.worldContact=contact;sh.rejectReason=contact?.kind?'contact-'+contact.kind:'world-contact';return false}
  const detail={};if(!validateHouse(v,detail)){sh.rejectReason=detail.reason??'geometry-invalid';if(shapeProbe&&detail.cached)shapeProbe.cachedRejects++;return false}
  if(v.link){const r=s.roadIds.get(v.link);if(!r||!entryExposed(v)||closest(directDoor(v).approach,r.a,r.b).distance>.65+EPS)return false}else if(v.entry&&!entryExposed(v)||v.entryPinned&&!v.entry)return false;
  const places=[...base.places];places[sh.index]=v;
  // Shape never rewrites another owner or a path. Replaying the ordinary
  // validator at release is still mandatory, including explicit linkage.
  if(!dry)plan=Object.freeze({...base,places:Object.freeze(places)});return true
 }
 function shapePreviewCore(next,dry=false){
  const sh=stroke.shape,original=sh.house;
  // The path connection is an actual physical pin, in every Shape
  // gesture. Never repair a rejected proposal by silently removing it.
  // Only the explicit anchor control (or erasing the path) detaches it.
  if(original.link){
   const r=s.roadIds.get(original.link),d=next.link===original.link&&entryExposed(next)?directDoor(next):null;
   if(!d||!r||dist(d.approach,directDoor(original).approach)>.025||closest(d.approach,r.a,r.b).distance>.65+EPS){
    if(!dry)sh.anchorBlocked=true;sh.rejectReason='path-pin';return false
   }
  }
  const contact=next.joints&&stroke.shape.jointControl?{}:null,start=shapeProbe?measure():0,safe=shapeSafe(next,contact);
  if(!safe&&contact?.cells)sh.contact=contact.cells;
  if(shapeProbe){shapeProbe.selfChecks++;shapeProbe.selfMs+=measure()-start;if(!safe)shapeProbe.selfRejects++}
  if(!safe){sh.rejectReason='self-contact';return false}
  if(next.cells.length+(next.upper?.length??0)>DIRECT_LIMITS.maxRooms){sh.rejectReason='record-budget';return false}
  if(next.cells!==original.cells&&(!connected(next.cells)||!next.cells.every(cellOK))){sh.rejectReason='local-layout';return false}
  if(!validPoint(next.anchor)){sh.rejectReason='world-bound';return false}
  return acceptShape(next,dry)
 }
 function shapePreview(next,dry=false){
  const sh=stroke.shape;sh.rejectReason=null;
  if(!shapeProbe){const ok=shapePreviewCore(next,dry);if(!ok)sh.lastRejectReason=sh.rejectReason;return ok}
  const start=measure();shapeProbe.attempts++;if(dry)shapeProbe.dryChecks++;
  const ok=shapePreviewCore(next,dry);shapeProbe.validationMs+=measure()-start;
  if(!ok){shapeProbe.rejected++;const reason=sh.rejectReason??'other';sh.lastRejectReason=reason;shapeProbe.rejectionReasons[reason]=(shapeProbe.rejectionReasons[reason]??0)+1}return ok
 }
 function pullStrip(p,edge){
  const a=edge.axis,b=1-a,sign=edge.sign,keys=new Set(p.cells.map(key)),boundary=edge.cell?.[a]??sign*Math.max(...p.cells.map(c=>c[a]*sign));
  const exposed=p.cells.filter(c=>c[a]===boundary&&!keys.has(key(c.map((v,i)=>i===a?v+sign:v)))&&!jointOpenings(p,...c)?.[a*2+':'+sign]);
  if(!edge.cell)return {boundary,strip:exposed};
  if(!exposed.some(c=>key(c)===key(edge.cell)))return null;
  return {boundary,strip:[edge.cell]};
 }
 // A side wing of a curved strip must not inherit an ever-growing
 // radial scale. Preserve the actual seam's arc width by compensating
 // only the new rows' longitudinal controls. The existing smoothstep
 // field, its injectivity certificate, and ordinary geometry checks
 // remain authoritative; no separate render-only wing transform.
 function parallelSideWing(p,v,edge,run,count){
  const axis=p.joints?.axis??0;if(count<=0||edge.axis===axis||!p.joints&&!bendOf(p))return v;
  const turn=new Map(p.joints?.turns??[]),center=p.joints?.center??0,side=edge.axis,sign=edge.sign,baseBoundary=run.boundary+sign*.5;
  const original=new Map((p.flexNodes??[]).map(n=>[key(n.slice(0,2)),[...n]])),proposals=new Map(),widths=[];
  const at=(u,c)=>{const a=[0,0];a[axis]=u;a[side]=c;return a};
  for(const c of run.strip){
   const col=c[axis],k=p.joints?(turn.get(col)??0)/CELL:bendOf(p);if(Math.abs(k)<1e-7)continue;
   const xs=[(col-.5)*CELL,(col+.5)*CELL],seam=xs.map(x=>at(x,baseBoundary*CELL)),seamPre=seam.map(a=>axisCoords(axis,...flexPoint(p.flexNodes,...a))),u0=(seamPre[0][0]+seamPre[1][0])/2,baseWidth=dist(world(p,...seam[0]),world(p,...seam[1]));
   for(let row=1;row<=count;row++){
    const cross=(baseBoundary+sign*row)*CELL,ends=xs.map(x=>at(x,cross));
    widths.push({ends,baseWidth});
    for(let i=0;i<2;i++){const point=ends[i],raw=axisCoords(axis,...flexPoint(p.flexNodes,...point)),base=seamPre[i],ratio=(1+k*(base[1]-center))/(1+k*(raw[1]-center));
     if(!(ratio>0)||ratio>=.999)continue;
     const desired=fromAxis(axis,u0+(base[0]-u0)*ratio,raw[1]),grid=point.map(x=>Math.round(x/CELL+.5)),id=key(grid),d=sub(desired,point),old=proposals.get(id);
     if(old){old.sum=add(old.sum,d);old.n++}else proposals.set(id,{grid,sum:d,n:1})
    }
   }
  }
  if(!proposals.size)return v;
  const acceptable=h=>widths.every(({ends,baseWidth})=>dist(world(h,...ends[0]),world(h,...ends[1]))<=baseWidth*1.1+.03);
  // Closed loops retain exact endpoint closure. Do not silently add a
  // non-injective flex field to a closed ring.
  if(p.joints?.closed)return acceptable(v)?v:null;
  const make=f=>{const by=new Map(original);for(const [id,a] of proposals){const old=original.get(id)??[...a.grid,0,0],want=mul(a.sum,1/a.n),d=add(old.slice(2),mul(sub(want,old.slice(2)),f));const n=[...a.grid,Math.round(d[0]*10000)/10000,Math.round(d[1]*10000)/10000];if(Math.hypot(n[2],n[3])<.0001)by.delete(id);else by.set(id,n)}const nodes=[...by.values()].sort((a,b)=>a[1]-b[1]||a[0]-b[0]);return nodes.length?nodes:undefined};
  let nodes=make(1);
  if(!validFlex(nodes)){let lo=0,hi=1;for(let i=0;i<12;i++){const mid=(lo+hi)/2;if(validFlex(make(mid)))lo=mid;else hi=mid}nodes=make(lo)}
  const next={...v,flexNodes:nodes};return acceptable(next)?next:null
 }
 function stretchHouse(p,edge,count){
  const axis=edge.axis,sign=edge.sign,cells=p.cells.map(c=>[...c]),run=pullStrip(p,edge);let upper=[...(p.upper??[])];
  if(!run||!run.strip.length)return null;
  const {boundary,strip}=run;

  if(count>0)for(let i=1;i<=count;i++){
   const keys=new Set(cells.map(key));for(const c of strip){const v=[...c];v[axis]+=sign*i;if(!cellOK(v)||keys.has(key(v)))return null;cells.push(v)}
   if(cells.length+upper.length>DIRECT_LIMITS.maxRooms)return null;
  }else for(let i=0;i< -count;i++){
   if(cells.length<=1)return null;const kill=new Set(strip.map(c=>key(c.map((v,j)=>j===axis?v-sign*i:v)))),keep=cells.filter(c=>!kill.has(key(c)));if(!keep.length||keep.length===cells.length||!connected(keep))return null;cells.splice(0,cells.length,...keep);
   const keys=new Set(cells.map(key));upper=upper.filter(c=>keys.has(key(c.slice(0,2))));
  }
  let v={...p,cells:sortedCells(cells),upper};
  if(p.joints){const j=resizedJoints(p,v.cells),ref=fromAxis(j.axis,(j.turns[0][0]-.5)*CELL,j.center),flat=flexPoint(p.flexNodes,...ref),fixed=world(p,...ref),pose=jointPose(j,flat,fixed,p.yaw+jointHeading(p.joints,flat));v={...v,joints:j,anchor:q(pose.offset),yaw:normalizeYaw(pose.yaw)}}
  if(p.cage){v.cage=resizeProductionCage(p,v.cells);if(!v.cage)return null}else{v=parallelSideWing(p,v,edge,run,count);if(!v)return null}
  if(p.entry&&!entryExposed(v)){
   // Pulling a doorway's actual wall moves that doorway along with the
   // newly exposed end, rather than swallowing it inside a new room.
   const cell=p.entry.cell.map((x,i)=>i===axis?x+sign*count:x),entry={cell,face:p.entry.face},shifted={...v,entry,...(p.entryPinned?{entryPinned:true}:{})};
   v=p.entry.face===(axis===0?0:2)+':'+sign&&run.strip.some(c=>key(c)===key(p.entry.cell))&&entryExposed(shifted)?shifted:clearEntrance(v)
  }return v
 }
 function scoreGripBend(p,pivot,grip,target,lo,hi){
  const fixed=world(p,...pivot),oldK=bendOf(p);let best={k:clamp(oldK,lo,hi),d:Infinity},start=lo,end=hi;
  // Evaluate the real endpoint while anchoring the opposite end. Bounds
  // are computed once per checked footprint; only the final proposals
  // go through world collision and the shared ordinary asset validator.
  for(let pass=0;pass<3;pass++){
   const step=(end-start)/32;if(step<1e-7)break;
   for(let i=0;i<=32;i++){
    const k=start+i*step,rk=round(k);if(rk<lo-EPS||rk>hi+EPS)continue;
    const angle=normalizeYaw(p.yaw+(oldK-rk)*pivot[0]),c=Math.cos(angle),s=Math.sin(angle),[a,b]=arcPoint(rk,...grip),[x,z]=arcPoint(rk,...pivot),anchor=q([fixed[0]-x*c-z*s,fixed[1]+x*s-z*c]),d=Math.hypot(anchor[0]+a*c+b*s-target[0],anchor[1]-a*s+b*c-target[1]);if(d<best.d)best={k,d}
   }
   start=Math.max(lo,best.k-step);end=Math.min(hi,best.k+step)
  }
  return clamp(Math.round(best.k*500)/500,lo,hi)
 }
 function bendFromGrip(p,edge,point){
  const sh=stroke.shape,oldK=bendOf(p);
  if(!sh.bendControl){
   const xs=p.cells.map(c=>c[0]*CELL),zs=p.cells.map(c=>c[1]*CELL),z=(Math.min(...zs)+Math.max(...zs))/2,pivot=[edge.sign>0?Math.min(...xs)-CELL/2:Math.max(...xs)+CELL/2,z],grip=[edge.sign>0?Math.max(...xs)+CELL/2:Math.min(...xs)-CELL/2,z];
   sh.bendControl={pivot,grip,old:world(p,...grip),lo:-maxBend(p.cells,-1),hi:maxBend(p.cells,1)};
  }
  const {pivot,grip,old,lo,hi}=sh.bendControl,k=scoreGripBend(p,pivot,grip,add(old,sub(point,stroke.start)),lo,hi);
  for(const t of [1,.75,.5,.25,0])if(shapePreview(reshapeFrame(p,oldK+(k-oldK)*t,pivot)))return true;
  return false
 }
 function guidedStretch(p,edge,n,dry=false){
  const next=stretchHouse(p,edge,n);if(!next)return false;let blockedCurve=false;
  if(n>0&&edge.axis===0&&!p.joints&&!p.cage){
   const strip=pullStrip(p,edge)?.strip??[],pointCell=strip[Math.floor(strip.length/2)]?.map((v,i)=>i===0?v+edge.sign*n:v);
   if(pointCell){const point=world(p,pointCell[0]*CELL,pointCell[1]*CELL),road=s.nearestPath(point,NEAR_PATH,true);
    if(road){const desired=pathYaw(point,road),curved=curveToFrontage(p,next.cells,pointCell,desired,point);if(curved&&shapePreview({...curved,upper:next.upper},dry)){if(!dry)lastOutcome=null;return true}blockedCurve=Math.abs(normalizeYaw(desired-directCellYaw(p,pointCell)))>.12}}
  }
  const ok=shapePreview(next,dry);if(ok&&!dry)lastOutcome=blockedCurve?'Kept straight: the curved piece would not fit.':null;return ok
 }
 // A terminal X edge can grow/shrink AND bend in the same gesture.
 // Read length from motion along the original curved local strip. The
 // transverse component seeks the actual held endpoint by changing the
 // curvature, with the opposite end remaining fixed. No direction lock.
 function elasticStretch(p,edge,n,requested,delta){

  const sh=stroke.shape;sh.flexNormal=0;
  if(!sh.elasticControl){
   const xs=p.cells.map(c=>c[0]*CELL),run=pullStrip(p,edge),zs=run?.strip.map(c=>c[1]*CELL)??[];
   const terminal=edge.axis===0&&!p.flexNodes&&run&&run.boundary===(edge.sign>0?Math.max(...xs)/CELL:Math.min(...xs)/CELL);
   const local=directLocal(p,stroke.start),z=zs.length?clamp(local[1],Math.min(...zs)-CELL/2,Math.max(...zs)+CELL/2):0;
   const pivot=[edge.sign>0?Math.min(...xs)-CELL/2:Math.max(...xs)+CELL/2,z],grip=[(run?.boundary??0)*CELL+edge.sign*CELL/2,z];
   sh.elasticControl={terminal,pivot,grip,old:world(p,...grip),byCount:new Map()}
  }
  const {terminal,pivot,grip,old,byCount}=sh.elasticControl;
  const local=directLocal(p,add(stroke.start,delta)),from=directLocal(p,stroke.start),cross=1-edge.axis,lateral=local[cross]-from[cross];
  // Roads still guide a direct longitudinal extension. Sideways motion
  // deliberately overrides that automatic preference, not collision.
  if(Math.abs(lateral)<.14&&(terminal||n!==0||Math.abs(requested)<.3||p.cells.length===1))return guidedStretch(p,edge,n);
  if(!terminal){
   const next=stretchHouse(p,edge,n);if(!next)return false;
   const grip=[...from],d=[0,0];grip[edge.axis]+=edge.sign*n*CELL;d[cross]=lateral;
   // A diagonal pull can settle a modest portion of the normal motion as
   // real clay curvature too; discrete normal room growth still wins.
   const remainder=clamp(requested-n*CELL,-CELL*.68,CELL*.68);d[edge.axis]=edge.sign*remainder*(n===0?1:.35);
   const radius=p.cells.length>8?6.8:5.5;
   for(const fraction of [1,.8,.64,.5,.38,.27,.18,.1,0]){
    const flexNodes=pullFlex(p.flexNodes,grip,d,radius,fraction);
    if(!validFlex(flexNodes))continue;
    if(shapePreview({...next,flexNodes})){sh.flexNormal=edge.sign*(flexPoint(flexNodes,...grip)[edge.axis]-flexPoint(p.flexNodes,...grip)[edge.axis]);lastOutcome=null;return true}
   }return false
  }
  let candidate=byCount.get(n);
  if(candidate===undefined){
   const next=stretchHouse(p,edge,n);
   candidate=next?{next,lo:-maxBend(next.cells,-1),hi:maxBend(next.cells,1)}:null;byCount.set(n,candidate)
  }
  if(!candidate)return false;
  const {next,lo,hi}=candidate,span=grip[0]+edge.sign*(n*CELL+clamp(requested-n*CELL,-CELL*.68,CELL*.68)),held=[span,grip[1]];
  const k=scoreGripBend(p,pivot,held,add(old,delta),lo,hi),oldK=clamp(bendOf(p),lo,hi);
  for(const fraction of [1,.75,.5,.25,0]){
   const curved=reshapeFrame(next,oldK+(k-oldK)*fraction,pivot);
   if(shapePreview(curved)){lastOutcome=null;return true}
  }return false
 }
 function moveDoor(point,pinOnly=false){
  const sh=stroke.shape,p=sh.house,original=directEntry(p),choices=exposedEntries(p);
  let entry=original;
  if(!pinOnly){
   let best=Infinity;
   for(const candidate of choices){const d=directDoor({...p,entry:candidate}),distance=dist(point,d.step)+(entryKey(candidate)===entryKey(original)?-.12:0);
    if(distance<best){best=distance;entry=candidate}}
  }
  if(!entry)return false;sh.visual=null;
  if(pinOnly&&p.entryPinned){
   const {entryPinned,...next}=p,ok=shapePreview(next);
   if(ok){sh.unpinned=true;lastOutcome=p.link?'Door unpinned. Its current path keeps it here.':'Door unpinned. It can find a nearby path again.'}
   return ok
  }
  if(p.link&&entryKey(entry)!==entryKey(original)){lastOutcome='Unlink the doorway from the path before moving it.';return false}
  const ok=shapePreview({...p,entry,entryPinned:true});
  if(ok)lastOutcome='Door pinned here. Tap again to unpin.';
  return ok
 }
 // Roof motion changes only the column actually held. Floors remain
 // supported, and the temporary rubber-band follows the finger between
 // checked storey heights without changing the saved record.
 // A gesture cannot mutate other owners or its immutable start world.
 // For cage extrusion/storey edits the integer extent therefore has one
 // deterministic candidate. Retain both positive and negative validation
 // certificates until release; pushing against a hard limit is O(1).
 function cageExtent(n,make,dry=false){
  const sh=stroke.shape,cache=sh.extentChecks??(sh.extentChecks=new Map());let result=cache.get(n);
  if(!result){
   const next=n===0?sh.house:make(n);let record=null,reason=null;
   if(next&&(n===0||shapePreview(next,true)))record=n===0?sh.house:freezePlace({...next,cells:sortedCells(next.cells),...(next.upper?.length?{upper:sortedUpper(next.upper)}:{})});
   else reason=sh.lastRejectReason??'extent-unavailable';
   result={record,reason};cache.set(n,result)
  }else if(shapeProbe)shapeProbe.extentCacheHits=(shapeProbe.extentCacheHits??0)+1;
  if(!result.record){sh.lastRejectReason=result.reason;return false}
  if(!dry&&plan.places[sh.index]!==result.record){const places=[...stroke.prior.places];places[sh.index]=result.record;plan=n===0?stroke.prior:Object.freeze({...stroke.prior,places:Object.freeze(places)})}
  return true
 }
 function heightShape(requested){
  const sh=stroke.shape,p=sh.house,cell=sh.cell,top=directTop(p,cell),story=2,threshold=story*.68;
  if(!Number.isFinite(requested))return false;
  const make=n=>{
   const level=top+n;if(level<0||level>=DIRECT_LIMITS.maxFloors)return null;
   const upper=(p.upper??[]).filter(c=>c[0]!==cell[0]||c[1]!==cell[1]||c[2]<=level);
   for(let y=top+1;y<=level;y++)upper.push([...cell,y]);
   if(p.cells.length+upper.length>DIRECT_LIMITS.maxRooms)return null;
   return {...p,upper}
  };
  let n=sh.acceptedHeight??0;
  while(n<DIRECT_LIMITS.maxFloors-1-top&&requested>=n*story+threshold-EPS)n++;
  while(n> -top&&requested<=n*story-threshold+EPS)n--;
  const sign=Math.sign(n);let accepted=null;
  for(let v=n;;v-=sign){const ok=p.cage?cageExtent(v,make):(()=>{const next=make(v);return next&&shapePreview(next)})();if(ok){accepted=v;break}if(v===0)break}
  if(accepted===null){sh.visual=null;return false}sh.acceptedHeight=accepted;
  if(accepted!==n&&sh.lastRejectReason?.startsWith('geometry-'))lastOutcome='That floor exceeds the checked geometry envelope.';
  const level=top+accepted,current=plan.places[sh.index];
  let residual=clamp(requested-accepted*story,-threshold,threshold);
  if(residual>0){const ok=p.cage?cageExtent(accepted+1,make,true):(()=>{const next=make(accepted+1);return next&&shapePreview(next,true)})();if(!ok){residual=0;sh.feedback={status:'blocked',distance:Math.abs(requested-accepted*story),progress:0}}}
  if(residual<0&&level===0)residual=0;
  const exposed=(axis,side)=>!current.cells.some(c=>c[axis]===cell[axis]+side&&c[1-axis]===cell[1-axis]&&directTop(current,c)>=level);
  if(p.cage&&!residual){sh.visual=null;return true}
  sh.visual=Object.freeze({id:p.id,axis:2,sign:1,end:(level+1)*story,residual:Math.round(residual*20)/20,xmin:cell[0]*CELL-CELL/2,xmax:cell[0]*CELL+CELL/2,zmin:cell[1]*CELL-CELL/2,zmax:cell[1]*CELL+CELL/2,xlo:exposed(0,-1),xhi:exposed(0,1),zlo:exposed(1,-1),zhi:exposed(1,1)});
  return true
 }
 function jointLimits(p,j){
  const spans=new Map();for(const c of p.cells){const col=c[j.axis],v=(j.axis===0?c[1]:-c[0])*CELL-j.center,old=spans.get(col);if(old){old[0]=Math.min(old[0],v);old[1]=Math.max(old[1],v)}else spans.set(col,[v,v])}
  return j.turns.map(([col])=>{const v=spans.get(col),lo=v[0]-1.72,hi=v[1]+1.72;return [Math.max(-.55,hi>0?-.64*CELL/hi:-.55),Math.min(.55,lo<0?-.64*CELL/lo:.55)]})
 }
 function anchoredJointLimits(p,j,anchorColumn,movingSide,fixedColumn,freeAnchor){
  const limits=jointLimits(p,j);if(anchorColumn!==null&&!freeAnchor)for(let i=0;i<j.turns.length;i++){const [col,t]=j.turns[i];if(movingSide>0?col<=Math.max(anchorColumn,fixedColumn):col>=Math.min(anchorColumn,fixedColumn))limits[i]=[t,t]}return limits
 }
 function clayFeedback(sh,grip,target,before,guided=false){
  const actual=world(plan.places[sh.index],...grip),distance=dist(actual,target),progress=dist(before,target)-distance;
  sh.feedback={status:guided?'guided':distance>.35?'partial':'tracking',distance,progress}
 }
 // Project a blocked incremental displacement onto nearby possible
 // directions. No alternative can move farther from the finger or be
 // committed without the same full shape/collision certificate.
 function guideSteps(delta){
  const [x,z]=delta,n=norm(delta);if(n<.045)return [];
  const bounded=mul(delta,Math.min(1,CELL/n)),turn=(angle)=>[bounded[0]*Math.cos(angle)-bounded[1]*Math.sin(angle),bounded[0]*Math.sin(angle)+bounded[1]*Math.cos(angle)];
  return [[x,0],[0,z],mul(bounded,.5),mul(turn(Math.PI/4),.72),mul(turn(-Math.PI/4),.72),mul(turn(Math.PI/3),.45),mul(turn(-Math.PI/3),.45)].filter(v=>norm(v)>.045&&dot(v,delta)>0)
 }
 function moveBody(p,delta){
  if(p.link){if(norm(delta)>.08)lastOutcome='Unlink the path to move the whole house.';return false}
  const sh=stroke.shape,current=plan.places[sh.index],target=q(add(p.anchor,delta));
  if(shapePreview({...p,anchor:target}))return true;
  const left=sub(target,current.anchor),start=norm(left);let best=null,distance=start;
  let lo=0,hi=1;for(let i=0;i<7;i++){const t=(lo+hi)/2,anchor=q(add(current.anchor,mul(left,t))),n={...p,anchor};
   if(shapePreview(n,true)){lo=t;const error=dist(anchor,target);if(error<distance-.015){best=n;distance=error}}else hi=t
  }
  for(const v of guideSteps(left)){
   const anchor=q(add(current.anchor,v)),error=dist(anchor,target);if(error>=distance-.06)continue;
   const n={...p,anchor};if(shapePreview(n,true)){best=n;distance=error}
  }
  if(best&&shapePreview(best)){sh.feedback={status:'guided',distance,progress:start-distance};return true}
  return false
 }
 // Experimental incremental free-string motion. The held point is the
 // only temporary constraint. At contact, try a fixed small number of
 // local steps and remember a blocked direction until the finger steers
 // elsewhere; never run a global inverse search against an impossible
 // target on every input sample.
 function moveFreeString(c,sh,target,before){
  const remainder=sub(target,before),distance=norm(remainder),last=c.lastStringTarget??before,input=sub(target,last);c.lastStringTarget=target;
  if(distance<.045){sh.feedback={status:'tracking',distance,progress:0};return true}
  // Recognize a sustained winding path, not a rapid left/right wave.
  // The angle is measured from native incremental motion, never around
  // an invented fixed world point. A reversal drops the assistance.
  if(c.terminal&&c.ext.n>=20&&norm(input)>.08){
   const heading=Math.atan2(-input[1],input[0]);if(c.stringHeading!==undefined){const turn=normalizeYaw(heading-c.stringHeading);
    if(Math.abs(turn)>1.2){c.stringWind=0;c.stringWindSamples=0}
    else if(Math.abs(turn)>.015){if(Math.sign(turn)===Math.sign(c.stringWind??0)||Math.abs(c.stringWind??0)<.2){c.stringWind=(c.stringWind??0)+turn;c.stringWindSamples=(c.stringWindSamples??0)+1}else{c.stringWind=(c.stringWind??0)*.55+turn;c.stringWindSamples=0}}
   }c.stringHeading=heading
  }
  const pressed=c.stringBlocked;
  if(pressed&&dist(before,pressed.at)<.015&&distance>=pressed.distance-.025&&(norm(input)<.035||dot(unit(input),pressed.direction)>.98)){
   sh.feedback={status:'blocked',distance,progress:0};return false
  }
  const {bend,...base}=c.base;
  function propose(aim,assist=false){
   let motion=stepFreeString(c.current,c.pose,c.grip,aim,c.limits);if(assist)motion=guideFreeCoil(motion,c.grip,c.stringWind*c.sign,c.sign,c.limits);const j=motion.j,pose=motion.pose;
   const next={...base,anchor:q(pose.offset),yaw:normalizeYaw(pose.yaw),...(j.closed||j.turns.some(v=>Math.abs(v[1])>1e-5)?{joints:j}:{})};
   return {next,j,pose,point:motion.point}
  }
  // Four bounded local checks at most. The first keeps the exact
  // direction, then smaller steps approach the obstacle; the last may
  // slide along a nearby clear direction.
  const step=mul(remainder,Math.min(1,CELL*.9/distance)),candidates=[add(before,step),add(before,mul(step,.5)),add(before,mul(step,.25))];
  const slide=guideSteps(step).sort((a,b)=>dist(add(before,a),target)-dist(add(before,b),target))[0];if(slide)candidates.push(add(before,slide));
  const assist=c.terminal&&Math.abs(c.stringWind??0)>2.8&&(c.stringWindSamples??0)>=6;
  const choices=assist?[{aim:candidates[0],assist:true},{aim:candidates[0]},...candidates.slice(1,3).map(aim=>({aim}))]:candidates.map(aim=>({aim}));
  for(let i=0;i<choices.length;i++){
   if(choices.slice(0,i).some(v=>!!v.assist===!!choices[i].assist&&dist(v.aim,choices[i].aim)<.02))continue;
   if(shapeProbe&&i===3)shapeProbe.guidePasses++;
   const trial=propose(choices[i].aim,choices[i].assist),at=trial.point;
   if(dist(at,target)>=distance-.015)continue;
   if(!shapePreview(trial.next))continue;
   c.current=trial.j;c.pose={offset:trial.next.anchor,yaw:trial.next.yaw};c.stringBlocked=null;lastOutcome=null;
   clayFeedback(sh,c.gripLocal,target,before,i>0);return true
  }
  c.stringBlocked={at:before,distance,direction:unit(remainder)};
  sh.feedback={status:'blocked',distance,progress:0};return false
 }
 function moveArticulated(point){
  const sh=stroke.shape,p=sh.house;sh.visual=null;
  if(!sh.jointControl){
   const gx=jointExtents(p,0),gz=jointExtents(p,1),axis=p.joints?.axis??(gx.n>=gz.n?0:1),ext=axis===0?gx:gz;
   const a=sh.localGrip??directLocal(p,stroke.start),[u,v]=axisCoords(axis,...a),low=(ext.lo-.5)*CELL,high=(ext.hi+.5)*CELL;
   if(ext.n<3)return false;
   const gripLocal=fromAxis(axis,clamp(u,low,high),clamp(v,ext.center-CELL/2,ext.center+CELL/2)),sign=u>(low+high)/2?1:-1,pivotLocal=p.link?directLocal(p,directDoor(p).approach):fromAxis(axis,sign>0?low:high,ext.center),grip=flexPoint(p.flexNodes,...gripLocal),pivot=flexPoint(p.flexNodes,...pivotLocal);
   const initial=p.joints??straightJoints(p,axis,bendOf(p)?0:ext.center,axis===0?bendOf(p)*CELL:0),fixed=world(p,...pivotLocal),origin=world(p,...gripLocal),heading=p.yaw+(p.joints?jointHeading(p.joints,pivot):axis===0?bendOf(p)*pivot[0]:-Math.PI/2);
   const terminal=Math.min(Math.abs(u-low),Math.abs(u-high))<CELL*.91;
   const anchorColumn=p.link?directDoor(p).entry.cell[axis]:null,movingSide=anchorColumn===null?0:u>=anchorColumn*CELL?1:-1,freeAnchor=anchorColumn!==null&&(anchorColumn===ext.lo&&movingSide>0||anchorColumn===ext.hi&&movingSide<0),anchor=freeAnchor?{ref:pivot,point:fixed}:null;
   const anchorU=axisCoords(axis,...pivot)[0],fixedColumn=clamp(Math.floor(anchorU/CELL+.5),ext.lo,ext.hi),limits=anchoredJointLimits(p,initial,anchorColumn,movingSide,fixedColumn,freeAnchor);
   const loose=(!terminal&&!p.link||freeAnchor)&&!p.joints?.closed,ends=[fromAxis(axis,low,ext.center),fromAxis(axis,high,ext.center)],follow=anchor?[movingSide>0?0:.45,movingSide>0?.45:0]:[.30+.18*(high-u)/(high-low),.30+.18*(u-low)/(high-low)];
   sh.jointControl={axis,ext,grip,pivot,fixed,origin,heading,initial,current:initial,sign,gripLocal,pivotLocal,limits,base:p,terminal,loose,anchor,anchorColumn,movingSide,fixedColumn,freeAnchor,pose:jointPose(initial,pivot,fixed,heading),endRefs:ends.map(v=>flexPoint(p.flexNodes,...v)),restEnds:ends.map(v=>world(p,...v)),follow,along:0,alongSamples:0,lastTarget:origin}

  }
  const c=sh.jointControl,target=add(c.origin,sub(point,stroke.start)),before=world(plan.places[sh.index],...c.gripLocal);
  if(freeString&&!p.link)return moveFreeString(c,sh,target,before);
  // Returning to the initial screen position is not an undo gesture.
  // The same grip can have many valid curved configurations. Keep the
  // current backbone and solve from it instead of snapping to the start.
  if(!c.grown&&plan.places[sh.index]===p&&norm(sub(point,stroke.start))<.045)return shapePreview(p);
  const pull=sub(target,c.origin),t=Math.min(1,norm(pull)/(c.ext.n*CELL*.32)),boost=.40*t*t*(3-2*t);let rests=c.restEnds.map((v,i)=>add(v,mul(pull,c.follow[i]===0?0:Math.min(.92,c.follow[i]+boost))));
  // Valid endpoints alone do not make a continuous physical bend.
  // The solver can find a mathematically equivalent grip solution with
  // an enormous change elsewhere on a long spine. Bound each accepted
  // step by the actual fingertip's travel, with a small catch-up budget.
  const currentRecord=plan.places[sh.index],inputTravel=dist(target,c.lastTarget),travelBudget=1.4+Math.min(5,inputTravel*2.6+Math.min(1.2,dist(target,before)*.12));
  let previousPoints=null;
  const movement=h=>{
   previousPoints??=currentRecord.cells.map(cell=>[cell,world(currentRecord,...mul(cell,CELL))]);let ratio=dist(world(h,...c.gripLocal),before)/travelBudget;
   for(const [cell,at] of previousPoints){const delta=sub(world(h,...mul(cell,CELL)),at),n=norm(delta),velocity=c.velocities?.get(key(cell));
    // A lever can carry a distant section faster than the finger.
    // Permit an already-established direction of movement to continue,
    // but do not turn a stationary section into an instantaneous jump.
    const carry=velocity&&n>.001?Math.min(3,Math.max(0,dot(delta,velocity)/n)*.8):0;
    ratio=Math.max(ratio,n/(travelBudget+carry))}
   return ratio
  };
  const make=(j,chosen=null)=>{const {bend,...rest}=c.base,pose=c.anchor?anchoredJointPose(j,(chosen??c.pose).yaw,c.anchor):c.loose?(chosen??c.pose):jointPose(j,c.pivot,c.fixed,c.heading);return {...rest,joints:j,anchor:q(pose.offset),yaw:normalizeYaw(pose.yaw)}};
  function bounded(j,chosen=null){
   let next=make(j,chosen),d=movement(next);if(d<=1.005)return {j,next};
   if(j.closed||c.current.closed||j.turns.length!==c.current.turns.length)return null;
   let fraction=.97/d;
   for(let pass=0;pass<3;pass++){
    const local={axis:c.axis,center:c.initial.center,turns:c.current.turns.map(([i,t],k)=>[i,t+(j.turns[k][1]-t)*fraction])},pose=c.loose&&chosen?{offset:add(c.pose.offset,mul(sub(chosen.offset,c.pose.offset),fraction)),yaw:c.pose.yaw+normalizeYaw(chosen.yaw-c.pose.yaw)*fraction}:null;
    next=make(local,pose);d=movement(next);if(d<=1.005)return {j:local,next};
    fraction*=.97/d
   }return null
  }
  if(c.anchor){
   // A terminal pin fixes one physical point, not orientation. A
   // tangential pull may swing the whole connected strip around it;
   // radial pulls then use the flexible joint solver.
   const now=posePoint(c.current,c.pose,c.grip),a=sub(now,c.fixed),b=sub(target,c.fixed),start=sub(c.origin,c.fixed),angle=v=>Math.atan2(-v[1],v[0]),turn=normalizeYaw(angle(b)-angle(a)),baseTurn=normalizeYaw(angle(b)-angle(start)),rotate=(v,y)=>[v[0]*Math.cos(y)+v[1]*Math.sin(y),-v[0]*Math.sin(y)+v[1]*Math.cos(y)];
   rests=c.restEnds.map(v=>add(c.fixed,rotate(sub(v,c.fixed),baseTurn)));
   const pose=anchoredJointPose(c.current,c.pose.yaw+turn,c.anchor),at=posePoint(c.current,pose,c.grip),{bend,...rest}=c.base;
   if(dist(at,target)<.22){const v=bounded(c.current,pose);if(v&&dist(world(v.next,...c.gripLocal),target)<dist(before,target)+.005&&shapePreview(v.next)){c.current=v.j;c.pose={offset:v.next.anchor,yaw:v.next.yaw};c.lastTarget=target;lastOutcome=null;clayFeedback(sh,c.gripLocal,target,before);return true}}
  }
  // Unwrap the visible finger's angular path around the fixed base.
  // Beyond an initial arc this is evidence of deliberate coiling.
  let windingGoal=null,currentTurn=jointField(c.current).totalTurn;
  if(c.terminal&&!c.loose&&!p.link&&!c.current.closed&&c.ext.n>=30){
   const oldAngle=Math.atan2(c.origin[1]-c.fixed[1],c.origin[0]-c.fixed[0]),angle=Math.atan2(target[1]-c.fixed[1],target[0]-c.fixed[0]),d=normalizeYaw(angle-(c.lastAngle??oldAngle));
   if(dist(target,c.fixed)>CELL){c.wind=(c.wind??0)-d*c.sign;c.lastAngle=angle}
   if(Math.abs(c.wind??0)>3.5&&Math.abs(currentTurn)>3.5&&Math.sign(c.wind)===Math.sign(currentTurn)&&dist(target,c.fixed)>CELL*2)windingGoal=c.wind+Math.sign(c.wind)*.8;
  }
  let result=c.loose?solveLooseJoints(c.current,c.pose,c.grip,target,c.endRefs,rests,c.limits,c.anchor):solveJoints(c.current,c.grip,target,c.pivot,c.fixed,c.heading,c.limits);
  if(windingGoal!==null){
   if(shapeProbe)shapeProbe.spiralHints++;const hint=spiralJointHint(c.initial,c.grip,target,c.pivot,c.fixed,c.heading,c.limits,c.current,c.wind);
   if(hint&&hint.distance<3.5&&Math.abs(hint.taper)>1.2){const alt=solveJoints(hint.j,c.grip,target,c.pivot,c.fixed,c.heading,c.limits);
    if(alt.distance<Math.max(.35,result.distance+.25)&&Math.abs(jointField(alt.j).totalTurn-currentTurn)<1.2){const pose=alt.pose,{bend,...base}=c.base,next={...base,joints:alt.j,anchor:q(pose.offset),yaw:normalizeYaw(pose.yaw)};
     if(shapePreview(next,true))result=alt;
    }
   }
  }
  if(windingGoal===null&&!c.loose&&!p.link&&!p.joints&&!p.flexNodes?.length&&!c.grown&&Math.abs(jointField(c.current).totalTurn)<Math.PI*1.8){
   if(shapeProbe)shapeProbe.smoothHints++;const hint=smoothJointHint(c.initial,c.grip,target,c.pivot,c.fixed,c.heading,c.limits,c.current);
   // Favor a modest, distributed bend when it is nearly under the
   // held finger. It avoids an over-folded S-shape when a long strip
   // is drawn around a broad continuous arc.
   if(hint.distance<Math.max(.42,result.distance+.22))result=hint;
   else if(hint.distance<result.distance+.6){const alternative=solveJoints(hint.j,c.grip,target,c.pivot,c.fixed,c.heading,c.limits);if(alternative.distance<result.distance+.12)result=alternative}
  }
  const {bend,...rest}=c.base;
  const candidate=(j,chosen=c.loose?result.pose:null)=>{const pose=c.anchor?anchoredJointPose(j,chosen.yaw,c.anchor):chosen??jointPose(j,c.pivot,c.fixed,c.heading);return {...rest,joints:j,anchor:q(pose.offset),yaw:normalizeYaw(pose.yaw)}};
  // Snap a near-returning strip to an exact shared end face; do not seal
  // two buildings that merely overlap. A pinned end door is respected.
  const jf=jointField(result.j),a=jointPoint(result.j,...fromAxis(c.axis,jf.lo,jf.center)),b=jointPoint(result.j,...fromAxis(c.axis,jf.hi,jf.center));
  if(!c.base.flexNodes?.length&&(!p.link||c.anchor)&&Math.abs(Math.abs(jf.totalTurn)-2*Math.PI)<.7&&dist(a,b)<1.25){
   if(shapeProbe)shapeProbe.closureFits++;const j=fitClosure(result.j,Math.sign(jf.totalTurn));
   if(j&&j.turns.every((v,i)=>Math.abs(v[1]-result.j.turns[i][1])<.32)){
    const next=candidate(j);
    if(next.entry&&!entryExposed(next)){if(next.entryPinned)lastOutcome='Move the pinned door before joining this end.';else {delete next.entry;delete next.entryPinned;delete next.link}}
    if((!next.entry||entryExposed(next))&&shapePreview(next)){c.current=j;if(c.loose)c.pose={offset:next.anchor,yaw:next.yaw};c.along=c.alongSamples=0;c.lastTarget=target;lastOutcome=null;clayFeedback(sh,c.gripLocal,target,before);return true}
   }
  }
  // A held tip can still deliberately lengthen the strip. Require
  // sustained movement along its actual tangent AND an unmet outward
  // reach after the bend solve. Free lateral bending never grows a room.
  const previousPose=c.loose?c.pose:jointPose(c.current,c.pivot,c.fixed,c.heading),oldPoint=posePoint(c.current,previousPose,c.grip),heading=previousPose.yaw+jointHeading(c.current,c.grip),outward=mul([Math.cos(heading),-Math.sin(heading)],c.sign),step=sub(target,c.lastTarget),advance=dot(step,outward),stepLength=norm(step);
  c.lastTarget=target;
  if(c.terminal&&!c.current.closed&&stepLength>.045&&advance>stepLength*.82){c.along+=advance;c.alongSamples++}else if(stepLength>.045){c.along=0;c.alongSamples=0}
  const residual=dot(sub(target,result.point),outward);
  if(c.terminal&&!c.current.closed&&c.alongSamples>=2&&c.along>=CELL*.68&&residual>CELL*.48){
   const accepted=plan.places[sh.index],end=c.sign>0?Math.max(...accepted.cells.map(v=>v[c.axis])):Math.min(...accepted.cells.map(v=>v[c.axis])),cell=accepted.cells.filter(v=>v[c.axis]===end).sort((a,b)=>Math.abs(a[1-c.axis]*CELL-c.gripLocal[1-c.axis])-Math.abs(b[1-c.axis]*CELL-c.gripLocal[1-c.axis]))[0];
   const current=accepted.joints?accepted:candidate(c.current),edge={axis:c.axis,sign:c.sign,cell},next=stretchHouse(current,edge,1);
   if(next&&shapePreview(next)){
    c.base=next;c.current=next.joints;if(c.loose)c.pose={offset:next.anchor,yaw:next.yaw};c.gripLocal=[...c.gripLocal];c.gripLocal[c.axis]+=c.sign*CELL;c.grip=flexPoint(next.flexNodes,...c.gripLocal);c.ext=jointExtents(next,c.axis);c.limits=anchoredJointLimits(next,c.current,c.anchorColumn,c.movingSide,c.fixedColumn,c.freeAnchor);c.grown=true;c.along=0;c.alongSamples=0;lastOutcome=null;clayFeedback(sh,c.gripLocal,target,before);return true
   }
  }
  for(const fraction of [1,.75,.5,.25,.1]){
   const j=fraction===1?result.j:{axis:c.axis,center:c.initial.center,turns:c.current.turns.map(([k,t],i)=>[k,t+(result.j.turns[i][1]-t)*fraction])};
   const pose=c.loose?{offset:add(c.pose.offset,mul(sub(result.pose.offset,c.pose.offset),fraction)),yaw:c.pose.yaw+normalizeYaw(result.pose.yaw-c.pose.yaw)*fraction}:null;
   const turnChange=Math.abs(jointField(j).totalTurn-jointField(c.current).totalTurn);if(turnChange>1.2||j.turns.some((v,i)=>Math.abs(v[1]-c.current.turns[i][1])>.32))continue;
   const v=bounded(j,pose);if(!v)continue;const next=v.next,remaining=dist(world(next,...c.gripLocal),target);if(dist(before,target)>.12&&remaining>=dist(before,target)-.015&&!(windingGoal!==null&&remaining<.35&&Math.abs(jointField(j).totalTurn-windingGoal)<Math.abs(currentTurn-windingGoal)))continue;
   if(shapePreview(next)){c.current=v.j;if(c.loose)c.pose={offset:next.anchor,yaw:next.yaw};lastOutcome=null;clayFeedback(sh,c.gripLocal,target,before);return true}
  }
  // The requested bend collided. Try a small tangential motion toward
  // the latest finger position rather than dropping the entire sample.
  const directContact=sh.contact,directWorldContact=sh.worldContact;if(shapeProbe)shapeProbe.guidePasses++;let guided=null,bestDistance=dist(before,target);
  const directions=guideSteps(sub(target,before));directions.sort((a,b)=>dist(add(before,a),target)-dist(add(before,b),target));
  // A middle path pin divides the real strip at its last fixed column.
  // When the fingertip asks for more reach than the moving branch has,
  // favor its angular motion around that hinge instead of repeatedly
  // fighting the inaccessible radial component.
  let around=null;if(c.anchorColumn!==null&&!c.freeAnchor){const column=c.movingSide>0?Math.max(c.anchorColumn,c.fixedColumn):Math.min(c.anchorColumn,c.fixedColumn),hingeRef=fromAxis(c.axis,(column+c.movingSide*.5)*CELL,c.initial.center),hinge=posePoint(c.current,previousPose,hingeRef),desired=sub(target,hinge),reach=dist(before,hinge),d=norm(desired);
   if(d>reach+.06&&reach>.1){const projected=add(hinge,mul(desired,reach/d)),step=sub(projected,before),n=norm(step);if(n>.04)around=mul(step,Math.min(1,CELL/n))}
  }
  const offset=c.guideCursor??0,choices=[...(around?[around]:[]),...directions.slice(offset),...directions.slice(0,offset)];for(const step of choices.slice(0,2)){
   const at=add(before,step),alt=c.loose?solveLooseJoints(c.current,c.pose,c.grip,at,c.endRefs,rests,c.limits,c.anchor):solveJoints(c.current,c.grip,at,c.pivot,c.fixed,c.heading,c.limits),v=bounded(alt.j,c.loose?alt.pose:null);if(!v)continue;const next=v.next,remaining=dist(world(next,...c.gripLocal),target);
   if(remaining<bestDistance-.035&&shapePreview(next,true)){bestDistance=remaining;guided={next,j:v.j}}
  }
  if(guided&&shapePreview(guided.next)){c.guideCursor=0;c.current=guided.j;if(c.loose)c.pose={offset:guided.next.anchor,yaw:guided.next.yaw};lastOutcome=null;clayFeedback(sh,c.gripLocal,target,before,true);return true}
  // After the familiar old inverse and tangential proposals have failed,
  // treat each observed collision as a unilateral constraint on the
  // flexible backbone. Its Jacobian distributes curvature toward other
  // joints; a contact is not a new fixed anchor. The same algorithm uses
  // a second moving room, a fixed house/garden, or a fixed path segment.
  const contact=directContact??sh.contact,obstacle=directWorldContact??sh.worldContact;
  if((contact||obstacle)&&(p.link||!c.loose)&&!c.current.closed){
   const current=plan.places[sh.index],head=c.loose?c.pose.yaw+jointHeading(c.current,c.pivot):c.heading,
    jac=cell=>jointPoseJacobian(c.current,flexPoint(current.flexNodes,...mul(cell,CELL)),c.pivot,c.fixed,head),
    jg=jointPoseJacobian(c.current,c.grip,c.pivot,c.fixed,head),wish=sub(target,before),constraints=[];
   function contactNormal(a,b){
    const d=sub(a.center,b.center);let normal=norm(d)>.001?unit(d):[1,0],gap=-Infinity;
    for(const dir of [a.right,a.front,b.right,b.front]){
     const distance=dot(d,dir),extent=[a,b].reduce((n,r)=>n+Math.abs(dot(dir,r.right))*r.half[0]+Math.abs(dot(dir,r.front))*r.half[1],0),clear=Math.abs(distance)-extent;
     if(clear>gap){gap=clear;normal=mul(dir,distance>=0?1:-1)}
    }return normal
   }
   function addConstraint(cell,normal,other=null){
    const ja=jac(cell),jb=other?jac(other):null,g=ja.map((v,i)=>c.limits[i][1]-c.limits[i][0]<EPS?0:dot(jb?sub(v,jb[i]):v,normal)),gg=g.reduce((n,v)=>n+v*v,0);
    if(gg>.001)constraints.push({g,gg});
   }
   if(contact)addConstraint(contact[0],contactNormal(directRoomRect(current,contact[0],true),directRoomRect(current,contact[1],true)),contact[1]);
   if(obstacle&&current.cells.some(c=>key(c)===key(obstacle.cell))){
    const r=directRoomRect(current,obstacle.cell,obstacle.kind!=='road');let normal;
    if(obstacle.kind==='road'){const d=sub(r.center,closest(r.center,obstacle.road.a,obstacle.road.b).point);if(norm(d)>.001)normal=unit(d)}
    else normal=contactNormal(r,obstacle.rect);
    if(normal)addConstraint(obstacle.cell,normal)
   }
   if(constraints.length){
    const project=steps=>{for(let pass=0;pass<2;pass++)for(const {g,gg} of constraints){const closing=steps.reduce((n,v,i)=>n+v*g[i],0),correction=Math.max(0,.02-closing)/gg;steps=steps.map((v,i)=>v+g[i]*correction)}return steps},
     raw=project(c.current.turns.map((v,i)=>c.limits[i][1]-c.limits[i][0]<EPS?0:clamp(result.j.turns[i][1]-v[1],-.09,.09))),
     guide=project(jg.map((v,i)=>c.limits[i][1]-c.limits[i][0]<EPS?0:dot(v,wish))),max=Math.max(.0001,...guide.map(Math.abs));
    const gradient=guide.map(v=>v*.07/max),choices=[raw,gradient];
    // The same temporary contact constraints can guide either absolute
    // grip reach or the user's latest incremental motion along a surface.
    function tangentStep(direction){
     const tangent=vector=>{for(let pass=0;pass<2;pass++)for(const {g,gg} of constraints){const q=vector.reduce((n,v,i)=>n+v*g[i],0)/gg;vector=vector.map((v,i)=>v-q*g[i])}return vector},
      x=tangent(jg.map((v,i)=>c.limits[i][1]-c.limits[i][0]<EPS?0:v[0])),z=tangent(jg.map((v,i)=>c.limits[i][1]-c.limits[i][0]<EPS?0:v[1])),
      xx=x.reduce((a,v)=>a+v*v,.04),xz=x.reduce((a,v,i)=>a+v*z[i],0),zz=z.reduce((a,v)=>a+v*v,.04),det=xx*zz-xz*xz;
     if(det<.00001)return null;
     const a=(zz*direction[0]-xz*direction[1])/det,b=(xx*direction[1]-xz*direction[0])/det,t=x.map((v,i)=>v*a+z[i]*b),m=Math.max(.0001,...t.map(Math.abs));return project(t.map(v=>v*Math.min(1,.08/m)))
    }
    if(obstacle){const t=tangentStep(wish);if(t)choices.push(t)}
    const candidates=choices.map(steps=>{const j={axis:c.axis,center:c.initial.center,turns:c.current.turns.map(([i,t],k)=>[i,clamp(t+clamp(steps[k],-.09,.09),...c.limits[k])])},v=bounded(j,c.loose?c.pose:null);if(!v)return null;const remaining=dist(world(v.next,...c.gripLocal),target);return {...v,remaining}}).filter(Boolean);
    // Keep the old self-contact choice order; for a world obstacle
    // score the cheap tangent hypotheses and validate at most two.
    if(obstacle)candidates.sort((a,b)=>a.remaining-b.remaining);
    for(const {j,next,remaining} of candidates.slice(0,2)){
     if(remaining>=dist(before,target)-.025)continue;
     if(shapeProbe)shapeProbe.guidePasses++;
     if(shapePreview(next)){if(shapeProbe){shapeProbe.contactGuides++;if(obstacle)shapeProbe.obstacleGuides++}c.current=j;if(c.loose)c.pose={offset:next.anchor,yaw:next.yaw};c.guideCursor=0;lastOutcome=null;clayFeedback(sh,c.gripLocal,target,before,true);return true}
    }
    // When the pointer explicitly steers around a contact, a small
    // tangential move can be useful even if it does not immediately
    // reduce the distance to the blocked absolute grip target.
    if(stepLength>.045&&norm(wish)>.1&&dot(unit(step),unit(wish))<.75){
     const direction=mul(step,Math.min(1,.85/stepLength)),turns=tangentStep(direction);
     if(turns){const j={axis:c.axis,center:c.initial.center,turns:c.current.turns.map(([i,t],k)=>[i,clamp(t+clamp(turns[k],-.09,.09),...c.limits[k])])},v=bounded(j,c.loose?c.pose:null);
      if(v){const at=world(v.next,...c.gripLocal),forward=dot(sub(at,before),unit(step)),remaining=dist(at,target);
       if(forward>.025&&remaining<=dist(before,target)+Math.min(.18,stepLength*.35)&&shapePreview(v.next)){
        if(shapeProbe){shapeProbe.contactGuides++;shapeProbe.contactSlides++;if(obstacle)shapeProbe.obstacleGuides++}
        c.current=v.j;if(c.loose)c.pose={offset:v.next.anchor,yaw:v.next.yaw};c.guideCursor=0;lastOutcome=null;clayFeedback(sh,c.gripLocal,target,before,true);return true
       }
      }
     }
    }
   }
  }
  c.guideCursor=directions.length?(offset+1)%directions.length:0;sh.feedback={status:'blocked',distance:dist(before,target),progress:0};return false
 }
 function cageObstacles(p){
  const {right,front}=basis(p.yaw),local=q=>{const d=sub(q,p.anchor);return [dot(d,right),dot(d,front)]},out=[];
  const polygon=(r,padding)=>out.push({points:(r.polygon?r.corners:[r.corners[0],r.corners[2],r.corners[3],r.corners[1]]).map(local),padding:padding+(r.padding??0)});
  for(const other of s.snapshot().places){if(other.id===p.id)continue;if(other.kind==='house')for(const cell of other.cells)polygon(directRoomRect(other,cell,true),MARGIN+.26);else polygon(directPlacement(other),MARGIN+.26)}
  for(const r of s.snapshot().roads){
   const a=local(r.a),b=local(r.b),angle=Math.atan2(b[1]-a[1],b[0]-a[0]),radius=W+.015,points=[];
   for(const [center,start] of [[b,angle-Math.PI/2],[a,angle+Math.PI/2]])for(let i=0;i<=8;i++){const t=start+i*Math.PI/8;points.push([center[0]+radius*Math.cos(t),center[1]+radius*Math.sin(t)])}
   out.push({points,padding:0})
  }return out
 }
 // Removing the doorway's cell from the adjacency graph identifies
 // branches on the far side of a genuine anchor. The connected side
 // containing the grip is free; unrelated branches have no transmitted
 // motion. A loop has no artificial separating point.
 function cageFixedBranch(cage,door,a){
  if(!door)return [];const index=new Map(cage.cells.map((c,i)=>[key(c),i])),blocked=index.get(key(door.entry.cell)),start=index.get(key(a.map(v=>Math.round(v/CELL))));if(start===undefined||start===blocked)return [];
  const visited=new Set([start]),queue=[start];for(let i=0;i<queue.length;i++)for(const d of delta4){const n=index.get(key(add(cage.cells[queue[i]],d)));if(n!==undefined&&n!==blocked&&!visited.has(n)){visited.add(n);queue.push(n)}}
  const fixed=new Set();for(let i=0;i<cage.quads.length;i++)if(i!==blocked&&!visited.has(i))for(const n of cage.quads[i])fixed.add(n);return [...fixed]
 }
 function moveCage(point){
  const sh=stroke.shape,original=sh.house;let ctrl=sh.cageControl;
  if(!ctrl){
   let p=cageRecord(original);if(!p)return null;
   const a=sh.localGrip??directLocal(original,stroke.start);
   if(original.link){
    // Conversion samples the legacy field only when a player actually
    // sculpts. Retain the real doorstep precisely during that migration.
    const before=directDoor(original),after=directDoor(p);if(!before||!after)return null;
    p={...p,anchor:q(add(p.anchor,sub(before.approach,after.approach)))};
   }
   const grip=cageGripAt(p,a),cage=cageStructure(p),door=p.link?directDoor(p):null,pin=door?cageGripAt(p,authoredDoor(p).approach,door.entry.cell):null,state=beginCagePull(cage,Float64Array.from(p.cage.points),grip,pin,cageObstacles(p),cageFixedBranch(cage,door,a)),at=cagePoint(state.positions,grip);
   ctrl=sh.cageControl={p,a,at,state};if(!validProductionCage(p))return null;
  }
  const {p,a,at,state}=ctrl,{right,front}=basis(p.yaw),delta=sub(point,stroke.start),target=add(at,[dot(delta,right),dot(delta,front)]),before=state.positions,actualBefore=cagePoint(before,state.grip);
  if(dist(target,actualBefore)<.007){sh.feedback={status:'tracking',distance:dist(target,actualBefore),progress:0};return true}
  const solveStart=shapeProbe?measure():0,r=advanceCagePull(state,target);if(shapeProbe){shapeProbe.cageSolverMs=measure()-solveStart;shapeProbe.cageContacts=r.contacts;shapeProbe.cageBlocked=Number(r.blocked);if(r.blocked)shapeProbe.rejectionReasons["cage-contact-or-strain"]=1}if(r.blocked){sh.feedback={status:'blocked',distance:dist(target,actualBefore),progress:0};return false}
  // World/doorway/asset validation is still the ordinary authority.
  // Back off an inadmissible world contact without losing the last pose.
  for(const fraction of [1,.5,.25,.125]){
   const nodes=Array.from(r.positions,(v,i)=>round(before[i]+(v-before[i])*fraction)),record={...p,cage:freezeCage({...p.cage,points:nodes})};
   if(shapePreview(record)){state.positions=Float64Array.from(nodes);const d=dist(cagePoint(state.positions,state.grip),target);sh.feedback={status:r.contacts?'guided':d>.35?'partial':'tracking',distance:d,progress:dist(actualBefore,target)-d};lastOutcome=null;return true}
  }
  state.positions=before;sh.feedback={status:'blocked',distance:dist(target,actualBefore),progress:0};return false
 }
 function moveClay(point){
  const sh=stroke.shape,p=sh.house,a=sh.clayLocal??(sh.clayLocal=sh.localGrip??directLocal(p,stroke.start));
  sh.visual=null;
  if(clayMesh||p.cage){const result=moveCage(point);if(result!==null)return result;if(p.cage)return false}
  if(!sh.clayKind)sh.clayKind=directClayAxis(p,a)!==null?'joints':'local';
  if(sh.clayKind==='joints')return moveArticulated(point);
  const before=world(plan.places[sh.index],...a),b=directLocal(p,point),d=sub(b,a),length=norm(d),baseRadius=p.cells.length>8?6.8:p.cells.length>1?5.5:4.5;
  // Larger pulls recruit nearby clay gradually. Leave the far side
  // outside the support whenever the footprint allows it, rather than
  // translating the entire house when a tiny fixed patch reaches strain.
  const reach=Math.max(baseRadius,...p.cells.map(c=>dist(mul(c,CELL),a))),maxRadius=Math.max(baseRadius,Math.min(20,reach*.88));
  const radius=Math.min(maxRadius,Math.max(baseRadius,length*4+2));
  if(length<.045)return shapePreview(p);
  const delta=length>radius*.7?mul(d,radius*.7/length):d;
  // The certificate is a convex bound along the selected displacement
  // direction. Find the safe limit continuously rather than dropping to
  // zero when the player pulls farther than the clay can stretch.
  let fraction=1;
  const door=p.link?directDoor(p):null,fixed=door?[directLocal(p,door.step),directLocal(p,door.approach)]:[];
  const divider=door?{point:fixed[1],direction:unit(sub(a,fixed[1]))}:null;const candidate=(d,t)=>pullFlex(p.flexNodes,a,d,radius,t,fixed,divider);
  if(!validFlex(candidate(delta,1))){let lo=0,hi=1;for(let i=0;i<10;i++){const mid=(lo+hi)/2;if(validFlex(candidate(delta,mid)))lo=mid;else hi=mid}fraction=lo}
  const originalError=dist(before,point);
  for(const t of [1,.85,.7,.55,.4,.25,.1,0]){
   const flexNodes=candidate(delta,t*fraction),next={...p,flexNodes};
   if(!validFlex(flexNodes))continue;
   const residual=sub(point,world(next,...a)),error=norm(residual);
   // A held Sculpt grip changes the mesh, not the whole-house pose.
   // A quick body drag is still the deliberate move gesture.
   if(error<originalError-.015&&shapePreview(next)){lastOutcome=null;clayFeedback(sh,a,point,before);return true}
  }
  // A constrained local grip retains its last good shape and looks for
  // a nearby direction that moves toward the finger. It must not snap
  // back to the zero-deformation candidate when the next pull is blocked.
  const prior=plan.places[sh.index],at=flexPoint(prior.flexNodes,...a),base=flexPoint(p.flexNodes,...a),accepted=sub(at,base);
  let best=null,error=originalError;
  for(const step of guideSteps(sub(delta,accepted))){
   const d=add(accepted,step),nodes=candidate(d,1),next={...p,flexNodes:nodes};
   if(!validFlex(nodes))continue;const remaining=dist(world(next,...a),point);
   if(remaining<error-.035&&shapePreview(next,true)){error=remaining;best=next}
  }
  if(best&&shapePreview(best)){lastOutcome=null;clayFeedback(sh,a,point,before,true);return true}
  if(originalError<.08){sh.feedback={status:'tracking',distance:originalError,progress:0};return true}sh.feedback={status:'blocked',distance:originalError,progress:0};return false
 }
 function updateShape(point,heightDelta,clay=false){
  const sh=stroke.shape;if(!sh)return false;const p=sh.house,delta=sub(point,stroke.start);
  if(clay&&sh.mode!=='door'&&!sh.motionStarted)sh.mode='clay';sh.motionStarted=true;
  if(sh.mode==='clay')return moveClay(point);
  if(sh.mode==='roof')sh.mode=Number.isFinite(heightDelta)?'height':sh.edge?'edge':'move';
  if(sh.mode==='height')return heightShape(heightDelta);
  if(sh.mode==='door')return moveDoor(point);
  if(sh.mode==='move'){sh.visual=null;return moveBody(p,delta)}
  const edge=sh.edge,a=sh.localGrip??directLocal(p,stroke.start);
  let d;
  if(p.joints||p.cage){
   const o=world(p,...a),x=mul(sub(world(p,a[0]+.001,a[1]),o),1000),z=mul(sub(world(p,a[0],a[1]+.001),o),1000),det=x[0]*z[1]-x[1]*z[0];
   d=Math.abs(det)>EPS?[(delta[0]*z[1]-delta[1]*z[0])/det,(x[0]*delta[1]-x[1]*delta[0])/det]:[0,0]
  }else d=sub(directLocal(p,point),a);
  if(!sh.intent&&norm(delta)>.15)sh.intent=edge.axis===0&&Math.abs(d[1])>Math.abs(d[0])*1.05?'bend':'stretch';
  if(sh.intent==='bend'){sh.visual=null;if(clayMesh||p.cage){const r=moveCage(point);if(r!==null)return r}return p.joints?moveArticulated(point):bendFromGrip(p,edge,point)}
  const requested=d[edge.axis]*edge.sign;let n=clamp(Math.round(requested/CELL),-12,12);
  if(sh.intent==='elastic'||sh.intent==='grow'){n=sh.acceptedCount??0;const threshold=CELL*.68;while(n<12&&requested>=n*CELL+threshold-EPS)n++;while(n> -12&&requested<=n*CELL-threshold+EPS)n--}
  const sg=Math.sign(n),run=pullStrip(p,edge);
  if(!run)return false;
  let accepted=null;
  for(let amount=n;;amount-=sg){if(p.cage?cageExtent(amount,n=>stretchHouse(p,edge,n)):sh.intent==='elastic'&&!p.joints?elasticStretch(p,edge,amount,requested,delta):guidedStretch(p,edge,amount)){accepted=amount;break}if(amount===0)break}
  if(accepted===null){sh.visual=null;return false}
  if(accepted!==n&&sh.lastRejectReason?.startsWith('geometry-'))lastOutcome='That room cannot fit in the checked geometry.'; 
  if(sh.intent==='elastic'||sh.intent==='grow')sh.acceptedCount=accepted;
  const limit=CELL*(['elastic','grow'].includes(sh.intent)?.68:.49);let residual=clamp(requested-accepted*CELL-(sh.flexNormal??0),-limit,limit);
  // Positive elastic growth must lie within the next checked strip. Cache
  // this yes/no test for the current discrete extent; no unchecked saved
  // geometry, no stretching through another house or road.
  if(residual>0){
   const current=plan.places[sh.index],certificate=p.cage?current:JSON.stringify([accepted,bendOf(current),current.flexNodes??null,current.anchor,current.yaw,current.link??null]);
   if(!sh.visualCheck||sh.visualCheck.key!==certificate){
    // Test the next strip in the *current* curved frame, not an eventual
    // different road-guided bend. That encloses the elastic preview.
    const shifted={...edge,...(edge.cell?{cell:edge.cell.map((v,i)=>i===edge.axis?v+edge.sign*accepted:v)}:{})},known=sh.extentChecks?.get(accepted+1),next=known?.reason?.includes("budget")?null:stretchHouse(current,shifted,1);
    sh.visualCheck={key:certificate,ok:!!next&&shapePreview(next,true),next:next?freezePlace(next):null}
   }if(!sh.visualCheck.ok){residual=0;sh.feedback={status:'blocked',distance:Math.abs(requested-accepted*CELL),progress:0}}
  }
  if(p.cage&&!residual){sh.visual=null;return true}
  const cross=1-edge.axis,coords=run.strip.map(c=>c[cross]*CELL),all=p.cells.map(c=>c[cross]*CELL);
  const checkedFlex=residual>0&&sh.visualCheck?.ok&&edge.axis!==(p.joints?.axis??0)?sh.visualCheck.next?.flexNodes:null;
  sh.visual=Object.freeze({id:p.id,axis:edge.axis,sign:edge.sign,end:(run.boundary+edge.sign*accepted+edge.sign*.5)*CELL,residual:Math.round(residual*20)/20,crossMin:Math.min(...coords)-CELL/2,crossMax:Math.max(...coords)+CELL/2,openMin:Math.min(...coords)===Math.min(...all),openMax:Math.max(...coords)===Math.max(...all),...(checkedFlex?{previewFlexNodes:checkedFlex}:{}),...(p.cage&&residual>0&&sh.visualCheck?.ok?{previewCageHouse:sh.visualCheck.next}:{})});
  return true
 }
 function toggleAnchor(id){
  lastOutcome=null;const p=s.byId.get(id);if(stroke||p?.kind!=='house')return false;
  const base=s.snapshot();
  if(p.link){
   const {link,...rest}=p,detached={...rest,anchorDetached:true},roads=base.roads.map(r=>{
    if(!r.autoFor?.includes(id))return r;const {autoFor,...body}=r,remaining=autoFor.filter(v=>v!==id);
    // The attachment is a logical constraint. Leave both the player's
    // paving and the old approach itself physically in the world.
    return remaining.length?{...body,autoFor:remaining}:body
   });
   if(commitCandidate({...withPlace(base,detached),roads})){lastOutcome='Anchor released · Path kept.';return true}
  }else{
   const d=directDoor(p),n=s.nearestPath(d.approach,NEAR_PATH,true);
   if(n&&attachPath(base,p,n,{turn:false,explicit:true})){lastOutcome='Attached to the path.';return true}
   lastOutcome='Move the doorway near a clear path to attach.'
  }return false
 }
 function brushGarden(point){
  if(natureMode){
   const h=hash(plan.seed,s.nextPlace()),p={id:'p'+s.nextPlace(),kind:'garden',anchor:q(point),yaw:along(point,null),asset:'nature-patch',scale:.88+(h%3)*.08};
   return !!s.appendGarden(p)
  }
  const h=hash(plan.seed,s.nextPlace()),n=s.nearestPath(point,2.3),nearHome=s.nearbyHouse(point,3.8);
  // Front gardens, roadside ornaments and woodland plantings use
  // the same reusable catalog with context-weighted choices.
  const choices=nearHome?['flower-pot','flower-barrel','blossom-tree','flower-pot','birdbath','pine-tree']:n?['garden-bench','garden-lantern','flower-barrel','birdbath','wishing-well','flower-pot']:['oak-tree','pine-tree','blossom-tree','mushroom-patch','oak-tree','pine-tree'];
  const asset=choices[h%choices.length];
  const p={id:'p'+s.nextPlace(),kind:'garden',anchor:q(point),yaw:along(point,null),asset,scale:.88+(h%3)*.08};
  if(!s.appendGarden(p)&&asset!=='flower-pot')s.appendGarden({...p,asset:'flower-pot',scale:1});
 }
 function nearestDoor(point,r=.95){
  let best=null;for(const p of s.nearHouses(point,r+2)){
   const door=directDoor(p),d=door?dist(point,door.approach):Infinity;
   if(d<=r&&(!best||d<best.distance))best={p,door,distance:d}
  }return best
 }
 // A path's appetite yields a bounded number of independent lot gifts,
 // proportional to the real committed length. Nothing recursively
 // follows their approach roads. Wider/deeper forms have a normal
 // front entry, ordinary room recipes, and exact existing certificates.
 const giftForms=[
  {cells:[[0,0],[0,-1],[1,-1],[1,0]],minLength:28,weight:.90},
  {cells:[[0,0],[0,-1],[1,-1]],minLength:20,weight:.72},
  {cells:[[0,0],[0,-1]],minLength:16,weight:.48},
  {cells:[[0,0]],minLength:8,weight:0}
 ];
 function growPathGifts(roads,personality){
  if(!pathCurious||!personality||!roads.length)return;
  const lengths=roads.map(r=>dist(r.a,r.b)),total=lengths.reduce((a,b)=>a+b,0);
  if(total<4||s.budget.records>=DIRECT_LIMITS.maxRecords-2)return;
  // A loop or a possible network closure is intentional open space, not
  // an invitation to fill its inside before contextual discovery runs.
  const pull=stroke?.pull;
  if(dist(roads[0].a,roads.at(-1).b)<.25||pull?.snappedStart&&pull.snapped||pull?.lastTarget&&closedGuideIntent(pull.anchor,pull.guide??[],pull.lastTarget))return;
  function alongSpan(t){let left=total*t;for(let i=0;i<roads.length;i++){if(left<=lengths[i]||i===roads.length-1){const r=roads[i],v=unit(sub(r.b,r.a));return {point:add(r.a,mul(v,Math.min(lengths[i],left))),v,road:r}}left-=lengths[i]}}
  const wants=[
   {kind:'house',lots:total>=8&&personality.desires.includes('homes')?Math.min(4,Math.max(1,Math.floor(total/12))):0,distance:3.2,short:[.64,.39,.82]},
   {kind:'garden',lots:personality.desires.includes('garden')?Math.min(3,Math.max(1,Math.floor(total/18))):0,distance:2.15,short:[.32,.73,.51]}
  ];
  const recordStart=s.budget.records,recordBudget=Math.min(24,Math.max(4,Math.ceil(total*.46))),remaining=()=>Math.min(recordBudget-(s.budget.records-recordStart),DIRECT_LIMITS.maxRecords-s.budget.records),placedSites=[];
  for(const {kind,lots,distance,short} of wants)for(let lot=0;lot<lots&&remaining()>0;lot++){
   const center=(lot+.5)/lots,attempts=lots===1?short:[center,center+.10/lots,center-.10/lots],firstSide=lot%2?-personality.side:personality.side;let placed=false;
   for(const t of attempts){
    const {point,v,road}=alongSpan(t),normal=[-v[1],v[0]];
    for(const side of [firstSide,-firstSide]){
     const at=q(add(point,mul(normal,side*distance)));if(!validPoint(at)||placedSites.some(site=>dist(site,at)<2.8)||s.houseAt(at)||s.gardenAt(at))continue;
     const before=s.budget.records;
     if(kind==='house'){
      const n={...closest(at,road.a,road.b),road},base=s.snapshot(),h=hash(base.seed,s.nextPlace()),style=personality.social>.85?'townhouse':personality.wander>.55?'cottage':'villa';
      const richness=(personality.social+personality.decoration)/2,forms=giftForms.filter(form=>form.cells.length+1<=remaining()&&total>=form.minLength&&richness>=form.weight);
      for(const form of forms){
       // The front room's center stays close to the path; deeper and
       // wider units grow away/tangentially. No editing existing homes.
       const p={id:'p'+s.nextPlace(),kind:'house',anchor:at,yaw:pathYaw(at,n),style,color:GROWTH_COLORS[(h>>>8)%6],variant:(h>>>16)%6,cells:form.cells,entry:{cell:[0,0],face:'2:1'}};
       // One local checked certificate for house and approach, no full
       // world re-index for each failed lot or each additional gift.
       if(attachPath(base,p,n,{fresh:true,local:true}))break;
      }
     }else brushGarden(at);
     if(s.budget.records>before){placed=true;placedSites.push(at);break}
    }if(placed)break
   }
  }
 }
 function updateRouteGuide(pull,point){
  const guide=pull.guide??(pull.guide=[pull.anchor]);if(closedGuideIntent(pull.anchor,guide,point)||dist(guide.at(-1),point)<.55)return;
  // Only actual backtracking along the recent guide retracts it.
  // Merely approaching an old point (especially the origin) may be a
  // loop or U-turn and must not erase the intervening player intent.
  if(guide.length>=2){
   const last=guide.at(-1),previous=guide.at(-2),back=sub(previous,last),motion=sub(point,last);
   if(dot(back,motion)>.65*norm(back)*norm(motion)&&closest(point,previous,last).distance<.45){
    guide.pop();if(dist(guide.at(-1),point)>.55)guide.push([...point]);return
   }
  }
  if(guide.length>=2&&closest(guide.at(-1),guide.at(-2),point).distance<.20){guide[guide.length-1]=[...point]}
  else guide.push([...point]);
  if(guide.length>24)pull.guide=guide.filter((_,i)=>i===0||i===guide.length-1||i%2===0)
 }
 function updatePathPull(point,resolve=false){
  const pull=stroke.pull;
  if(pathCurious&&!resolve&&pull.lastTarget&&dist(pull.lastTarget,point)<.0005)return plan;
  pull.lastTarget=[...point];stroke.last=[...point];
  if(pathCurious){
   const d=dist(pull.anchor,point),target=d>64?add(pull.anchor,mul(sub(point,pull.anchor),64/d)):point;
   updateRouteGuide(pull,target);pull.tip=q(target);
   // The player supplies intent; the path starts its journey only when
   // released. No room/road search or speculative geometry while held.
   if(!resolve)return stroke.prior;
  }
  if(!pathCurious&&pull.heading===null&&dist(pull.anchor,point)>=.35)pull.heading=pullHeading(pull.anchor,point);
  const options={nearest:(p,r)=>s.nearestPath(p,r),snap:(p,r)=>s.ribbonSnap(p,r),canRoad:(a,b)=>s.canPreviewRoad(a,b),maxRecords:Math.min(64,DIRECT_LIMITS.maxRecords-s.budget.records)};
  if(pathCurious){
   const d=dist(pull.anchor,point),target=d>64?add(pull.anchor,mul(sub(point,pull.anchor),64/d)):point;
   options.inspect=(a,b)=>s.inspectCuriousRoad(a,b);options.snap=(p,r)=>s.ribbonSnap(p,Math.max(r,1.14));options.profile=pull.personality;options.landscape=s.routeLandscape(pull.anchor,target);options.memory=pull.memory;options.guide=pull.guide??[];
  }
  const result=pathCurious?scenicPathPreview(pull.anchor,point,pull.heading,options):previewPullPath(pull.anchor,point,pull.heading,options);
  pull.routeProbes=result.probes??0;
  const preview=result.roads.map((r,i)=>freezeRoad({...r,id:'r'+(stroke.prior.nextRoad+i),...(pathCurious?{family:pull.family}:{})}));pull.tip=result.tip;pull.blocked=result.blocked;pull.snapped=result.snapped;pull.preview=preview;
  plan=preview.length?Object.freeze({...stroke.prior,roads:Object.freeze([...stroke.prior.roads,...preview]),nextRoad:stroke.prior.nextRoad+preview.length}):stroke.prior;
  return plan
 }
 function brushPath(from,to){
  if(ribbonPath)return advanceRibbon(stroke,from,to,{nearest:(p,r)=>s.nearestPath(p,r),snap:(p,r)=>s.ribbonSnap(p,r),append:(a,b)=>!!s.appendRoad({id:'r'+s.nextRoad(),a:q(a),b:q(b)})});
  if(natureMode){
   // Snap the cursor to existing centerlines and move along them without
   // stamping parallel strips. Once a path starts, blocked input cannot
   // teleport the next accepted segment to the far side of an obstacle.
   const nearStart=s.nearestPath(from,.98),a=stroke.pathCursor??(nearStart?q(nearStart.point):q(from));
   const delta=sub(to,a),length=norm(delta);if(length<.16)return false;
   const target=length>1.95?add(a,mul(delta,1.95/length)):to,n=s.nearestPath(target,.98),b=q(n?n.point:target);
   if(dist(a,b)<.32){if(n){stroke.pathCursor=b;return true}return false}
   const at=s.nearestPath(a,.16);
   if(at&&n&&[.2,.4,.6,.8].every(t=>s.nearestPath(add(a,mul(sub(b,a),t)),.18))){
    stroke.pathCursor=b;return true
   }
   const accept=p=>{if(dist(a,p)<.32)return false;const r={id:'r'+s.nextRoad(),a,b:q(p)};if(!s.appendRoad(r))return false;stroke.pathCursor=r.b;return true};
   if(accept(b))return true;
   // Preserve a checked connected partial path near an obstacle.
   if(!n)for(const fraction of [.72,.46])if(accept(add(a,mul(sub(b,a),fraction))))return true;
   stroke.pathCursor=a;return false
  }
  if(dist(from,to)<.32)return false;
  const n=s.nearestPath(from,.35),a=n?q(n.point):q(from),r={id:'r'+s.nextRoad(),a,b:q(to)};
  return !!s.appendRoad(r);
 }
 function step(a,b){if(stroke.brush==='building')return;else if(stroke.brush==='erase'){if(!stroke.started){eraseAt(stroke.start,stroke.hit);stroke.started=true}eraseAt(b)}else if(stroke.brush==='garden'){if(!stroke.started){brushGarden(stroke.start);stroke.started=true}brushGarden(b)}else brushPath(a,b)}
 const spacing=()=>stroke?.brush==='garden'?(natureMode?1.49:1.35):stroke?.brush==='path'?1.55:stroke?.brush==='erase'?.72:.85;
 return Object.freeze({
  snapshot:()=>plan,
  committedSnapshot:()=>stroke?.pull?stroke.prior:plan,
  pathPullPreview:()=>stroke?.pull??null,
  proposePatient(intent,expected=plan){
   if(stroke||plan!==expected||!intent||!Array.isArray(intent.roadIds)||!intent.roadIds.length||intent.roadIds.length>64||!intent.roadIds.every(id=>s.roadIds.has(id))||!Array.isArray(intent.points)||intent.points.length<3||intent.points.length>128||!intent.points.every(validPoint))return null;
   const source=intent.roadIds.map(id=>s.roadIds.get(id));if(!intent.points.every(p=>source.some(r=>closest(p,r.a,r.b).distance<1e-5)))return null;
   if(intent.action==='grow-explore-spur'&&(!Array.isArray(intent.spurAnchors)||intent.spurAnchors.length>6||!intent.spurAnchors.every(v=>validPoint(v.point)&&source.some(r=>dist(v.point,r.a)<1e-5||dist(v.point,r.b)<1e-5)&&Array.isArray(v.tangent)&&v.tangent.length===2&&v.tangent.every(Number.isFinite))))return null;
   if(intent.action==='grow-garden-spur'){const garden=s.byId.get(intent.gardenId);if(!garden||garden.kind!=='garden'||!Array.isArray(intent.gardenPoint)||dist(garden.anchor,intent.gardenPoint)>1e-5)return null}
   const proposal=patientGrowthProposal(intent,{canEdge:(edge,source)=>s.patientEdge(edge,source),clearInterior:s.patientInterior,maxRecords:DIRECT_LIMITS.maxRecords-s.budget.records});
   if(!proposal)return null;
   patientProofs.set(proposal,plan);return proposal
  },
  commitPatient(proposal,expected=plan){
   if(stroke||plan!==expected||patientProofs.get(proposal)!==plan)return null;
   patientProofs.delete(proposal);if(!s.appendPatient(proposal.edges))return null;
   return {plan:sync(),proposal}
  },
  growPatient(intent,expected=plan){
   const proposal=this.proposePatient(intent,expected);return proposal?this.commitPatient(proposal,expected):null
  },
  pathEndPoints:(point,radius)=>s.openPathEnds(point,radius),
  pathNear:(point,radius=.65)=>s.nearestPath(point,radius),
  toggleAnchor(id){toggleAnchor(id);return sync()},
  visualPreview:()=>stroke?.shape?.visual??null,
  shapeFeedback:()=>stroke?.shape?.feedback??null,
  shapeProfile:()=>shapeProbe,
  nextShapePreview:()=>{const sh=stroke?.shape,v=sh?.visual,c=sh?.visualCheck;if(!v||v.axis===2||v.residual<=0||!c?.ok||!c.next)return null;return {house:c.next,visual:{...v,end:v.end+v.sign*CELL,residual:-.1}}},
  outcome:()=>lastOutcome,
  begin(brush,point,{houseId=null,cell=null,face=null,roof=false,shapeMode='move',edge=null,shapeIntent=null,localGrip=null}={}){if(stroke||!DIRECT_BRUSHES.includes(brush)||!validPoint(point))return false;
   const requested=s.byId.get(houseId),pathStart=brush==='path'&&requested?.kind==='house'?directDoor(requested):null;if(pathStart&&validPoint(pathStart.approach))point=pathStart.approach;const requestedLocal=requested?.kind==='house'?directLocal(requested,point):null,atRequested=requestedLocal&&requested.cells.some(c=>Math.abs(requestedLocal[0]-c[0]*CELL)<=1.501&&Math.abs(requestedLocal[1]-c[1]*CELL)<=1.721);
   const selected=brush==='building'?(atRequested?houseId:s.houseAt(point)):brush==='shape'&&requested?.kind==='house'?houseId:null,p=s.byId.get(selected),local=p?directLocal(p,point):null;
   if(brush==='shape'&&(!p||!['move','edge','door','roof'].includes(shapeMode)||shapeMode==='roof'&&(!cellOK(cell)||!p.cells.some(c=>key(c)===key(cell)))||shapeMode==='edge'&&(!edge||![0,1].includes(edge.axis)||![-1,1].includes(edge.sign)||edge.cell!==undefined&&(!cellOK(edge.cell)||!p.cells.some(c=>key(c)===key(edge.cell))))))return false;
   lastOutcome=null;stroke={brush,...(pathStart?{pathHouse:houseId}:{}),...(brush==='shape'?{shape:{house:p,index:plan.places.findIndex(v=>v.id===p.id),mode:shapeMode,edge,cell,localGrip:validPoint(localGrip)?localGrip:null,intent:['bend','stretch','elastic','grow'].includes(shapeIntent)?shapeIntent:null}}:{}),hit:houseId&&cellOK(cell)?{houseId,cell,face,roof}:null,erased:new Set(),prior:plan,start:[...point],sample:[...point],last:[...point],remaining:0,house:selected,started:!!selected,lastCell:p?p.cells.reduce((a,b)=>dist(mul(a,CELL),local)<=dist(mul(b,CELL),local)?a:b):null};
   if(pathPull&&brush==='path'){
    const near=pathStart?null:s.ribbonSnap(point,pathCurious?1.02:.76),anchor=q(pathStart?.approach??near?.point??point);
    const outward=near?.endpoint&&(!pathCurious||s.isOpenPathEnd(anchor,near.road))?pullHeading(near.road[near.endpoint==='a'?'b':'a'],anchor):pathStart?Math.atan2(pathStart.front[1],pathStart.front[0]):null;
    const family=pathCurious&&near?.endpoint&&s.isOpenPathEnd(anchor,near.road)?s.pathFamily(near.road):s.nextRoad(),personality=pathCurious?pathPersonality(plan.seed,family):null;
    stroke.pull={anchor,tip:anchor,heading:outward,snappedStart:!!near||!!pathStart,preview:[],blocked:false,snapped:false,...(personality?{family,personality,memory:{probes:new Map(),choice:null}}:{})}
   }else if(ribbonPath&&pathStart)stroke.pathCursor=q(pathStart.approach);stroke.remaining=spacing();return true
  },
  extend(point,{heightDelta,clay}={}){if(!stroke||!validPoint(point)){shapeProbe=null;if(stroke?.shape)stroke.shape.feedback={status:'blocked',distance:0,progress:0};return plan;}if(stroke.pull)return updatePathPull(point);if(stroke.brush==='building'){stroke.last=[...point];return plan}if(stroke.brush==='shape'){const inputStep=dist(stroke.last,point);stroke.last=[...point];const sh=stroke.shape,beforeHouse=plan.places[sh.index];sh.feedback=null;sh.anchorBlocked=false;sh.contact=null;sh.worldContact=null;sh.lastRejectReason=null;const stats=s.stats,queries=stats.queries,candidates=stats.candidates;shapeProbe=measure?{attempts:0,rejected:0,dryChecks:0,selfChecks:0,selfRejects:0,selfMs:0,validationMs:0,spiralHints:0,smoothHints:0,closureFits:0,guidePasses:0,contactGuides:0,obstacleGuides:0,contactSlides:0,cachedRejects:0,rejectionReasons:{},worldQueries:0,worldCandidates:0}:null;const ok=updateShape(point,heightDelta,clay),afterHouse=plan.places[sh.index];
  let sectionTravel=0,curveChange=0;
  if(afterHouse!==beforeHouse&&(sh.jointControl||shapeProbe)){
   const velocities=new Map(),nextCells=new Set(afterHouse.cells.map(key));
   for(const c of beforeHouse.cells)if(nextCells.has(key(c))){const delta=sub(world(afterHouse,...mul(c,CELL)),world(beforeHouse,...mul(c,CELL)));sectionTravel=Math.max(sectionTravel,norm(delta));if(sh.jointControl)velocities.set(key(c),delta)}
   if(sh.jointControl)sh.jointControl.velocities=velocities;
   if(shapeProbe){const turns=new Map(beforeHouse.joints?.turns??[]);for(const [i,t] of afterHouse.joints?.turns??[])curveChange+=Math.abs(t-(turns.get(i)??0))}
  }else if(sh.jointControl)sh.jointControl.velocities=null;
  if(sh.anchorBlocked&&sh.mode!=='clay'&&sh.mode!=='door'&&(!ok||sh.feedback?.status==='blocked'))lastOutcome='Path anchor holds this doorway. Unlink to move it.';if(shapeProbe){shapeProbe.worldQueries=s.stats.queries-queries;shapeProbe.worldCandidates=s.stats.candidates-candidates;
   shapeProbe.pointerTravel=inputStep;shapeProbe.sectionTravel=sectionTravel;shapeProbe.curveChange=curveChange;shapeProbe.poseYawChange=Math.abs(normalizeYaw(afterHouse.yaw-beforeHouse.yaw));}sh.feedback??={status:ok?'tracking':'blocked',distance:0,progress:0};return sync()}let a=stroke.last,delta=sub(point,a),length=norm(delta);
   while(length+EPS>=stroke.remaining&&length>EPS){const b=add(a,mul(delta,stroke.remaining/length));step(q(stroke.sample),q(b));stroke.sample=b;stroke.remaining=spacing();a=b;delta=sub(point,a);length=norm(delta)}
   stroke.remaining=Math.max(EPS,stroke.remaining-length);stroke.last=[...point];return sync()
  },
  end({tap=false}={}){if(stroke){
   if(stroke.pull){
    if(pathCurious){
     let target=stroke.pull.lastTarget,doorTarget=null;
     if(tap&&!stroke.pull.snappedStart)target=add(stroke.pull.anchor,[.58,0]);
     else if(tap&&stroke.pathHouse){const p=s.byId.get(stroke.pathHouse),d=p&&directDoor(p);if(d&&!p.link)target=add(d.approach,mul(d.front,.9))}
     else if(!tap&&target&&!closedGuideIntent(stroke.pull.anchor,stroke.pull.guide??[],target)){const d=nearestDoor(stroke.last);if(d&&dist(stroke.pull.tip,d.door.approach)<.95)doorTarget=d.door.approach}
     if(target){if(doorTarget){updatePathPull(doorTarget,true);if(!stroke.pull.preview.length)updatePathPull(target,true)}else updatePathPull(target,true)}
    }else if(tap&&!stroke.pull.snappedStart){const a=stroke.pull.anchor;updatePathPull(add(a,[.58,0]))}
    else if(tap&&stroke.pathHouse){const p=s.byId.get(stroke.pathHouse),d=p&&directDoor(p);if(d&&!p.link)updatePathPull(add(d.approach,mul(d.front,.9)))}
    else if(!tap){const d=nearestDoor(stroke.last);if(d&&dist(stroke.pull.tip,d.door.approach)<.95){const prior=plan,previous=stroke.pull.preview,tip=stroke.pull.tip;updatePathPull(d.door.approach);if(!stroke.pull.preview.length){plan=prior;stroke.pull.preview=previous;stroke.pull.tip=tip}}}
    if(stroke.pull.preview.length&&s.appendRoadSpan(stroke.pull.preview)){plan=s.snapshot();syncedRecords=s.budget.records;const span=s.roads.slice(stroke.prior.roads.length);connectNearbyHouses(span);growPathGifts(span,stroke.pull.personality)}
    else plan=stroke.prior;
   }else if(stroke.brush==='shape'){
    if(tap&&stroke.shape.mode==='door')moveDoor(stroke.start,true);
    const original=stroke.shape.house,preview=plan.places[stroke.shape.index];
    if(preview&&JSON.stringify(preview)===JSON.stringify(original)){plan=stroke.prior}
    else if(!commitCandidate(plan)){plan=stroke.prior}
    else{const p=s.byId.get(original.id);if(p&&!p.link&&!p.anchorDetached&&!stroke.shape.unpinned){const manual=stroke.shape.mode==='door',n=s.nearestPath(p.entryPinned?directDoor(p).approach:directPlacement(p).center,manual?2:NEAR_PATH,true);if(n)attachPath(s.snapshot(),p,n,{turn:false})}}
   }else if(stroke.brush==='building'){if(tap&&stroke.hit?.roof&&s.byId.get(stroke.hit.houseId)?.kind==='house')s.addFloor(stroke.hit.houseId,stroke.hit.cell);else if(!(tap&&stroke.hit?.face&&tapWall(stroke.hit)))stampHouse(stroke.last)}
   else{
    const moved=dist(stroke.sample,stroke.last);
    if(stroke.brush==='path'){
     if(tap&&stroke.pathHouse){const p=s.byId.get(stroke.pathHouse),door=p&&directDoor(p);if(door&&!p.link)brushPath(door.approach,add(door.approach,mul(door.front,.9)))}
     else if(tap&&!stroke.started)brushPath(add(stroke.start,[-.18,0]),add(stroke.start,[.18,0]));
     else{const target=nearestDoor(stroke.last);if(!target||!brushPath(stroke.sample,target.door.approach)){if(moved>=.36||ribbonPath&&stroke.pathCursor&&dist(stroke.pathCursor,stroke.last)>=.32)brushPath(q(stroke.sample),q(stroke.last))}}
     connectNearbyHouses(s.roads.slice(stroke.prior.roads.length));
    }else if(moved>=.36)step(q(stroke.sample),q(stroke.last));
    else if(tap&&!stroke.started){if(stroke.brush==='erase')eraseAt(stroke.start,stroke.hit);else if(stroke.brush==='garden')brushGarden(stroke.start)}
   }
   stroke=null}return sync()},
  cancel(){if(!stroke)return plan;const prior=stroke.prior,shape=stroke.brush==='shape'||!!stroke.pull;stroke=null;if(shape){plan=prior;return plan}return prior===plan?plan:rebuild(prior)},
  replace:rebuild,
  statistics:()=>({...s.stats,records:stroke?.brush==='shape'?s.budget.records+plan.roads.length-stroke.prior.roads.length+plan.places[stroke.shape.index].cells.length+(plan.places[stroke.shape.index].upper?.length??0)-stroke.shape.house.cells.length-(stroke.shape.house.upper?.length??0):s.budget.records})
 });
}
