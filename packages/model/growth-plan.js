// Continuous storybook growth plan. The index is only a broad-phase lookup;
// object placement, frontage, and street geometry use real coordinates.
const EPS=1e-6,BOUND=58,STEP=3.6,ROAD_HALF=.58,HOUSE_HALF=[1.50,1.72],CLEAR=.09;
export const GROWTH_STYLES=Object.freeze(['cottage','townhouse','villa']);
export const GROWTH_COLORS=Object.freeze(['cream','sage','coral','azure','plum','ochre']);
export const GROWTH_ASSETS=Object.freeze(['oak-tree','pine-tree','garden-bench','garden-fountain','flower-pot']);
export const GROWTH_GARDEN_HALF=Object.freeze(Object.fromEntries(Object.entries({'oak-tree':[.56,.56],'pine-tree':[.37,.37],'garden-bench':[.59,.28],'garden-fountain':[.57,.57],'flower-pot':[.18,.18]}).map(([k,v])=>[k,Object.freeze(v)])));
export const GROWTH_LIMITS=Object.freeze({bound:BOUND,roadHalf:ROAD_HALF,houseHalf:Object.freeze(HOUSE_HALF),strokeStep:STEP,maxRecords:1200});
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],mul=(a,s)=>[a[0]*s,a[1]*s],dot=(a,b)=>a[0]*b[0]+a[1]*b[1],cross=(a,b)=>a[0]*b[1]-a[1]*b[0],norm=a=>Math.hypot(...a),dist=(a,b)=>norm(sub(a,b)),unit=a=>mul(a,1/norm(a)),near=(a,b)=>dist(a,b)<EPS;
const round=n=>Math.round(n*1e6)/1e6,q=p=>p.map(round),validPoint=p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<=BOUND),freezePoint=p=>Object.freeze([...p]);
const h32=(seed,i)=>{let x=(seed^Math.imul(i+1,0x9e3779b1))>>>0;x=Math.imul(x^(x>>>16),0x21f0aaad);x=Math.imul(x^(x>>>15),0x735a2d97);return (x^(x>>>15))>>>0};
const freezeRoad=r=>Object.freeze({id:r.id,a:freezePoint(r.a),b:freezePoint(r.b)});
const freezePlace=p=>Object.freeze({...p});
export const growthAssetHeight=p=>p.kind==='house'?(p.style==='townhouse'&&p.variant>=4?4.9:3.5):2;
export function emptyGrowthPlan(seed=1){
 if(!Number.isSafeInteger(seed)||seed<0||seed>4294967295)throw Error('Invalid growth seed.');
 return Object.freeze({version:1,seed,roads:Object.freeze([]),places:Object.freeze([])});
}
function closest(p,a,b){const d=sub(b,a),t=clamp(dot(sub(p,a),d)/dot(d,d),0,1),point=add(a,mul(d,t));return {t,point,distance:dist(p,point)}}
function segmentDistance(a,b,c,d){
 const ab=sub(b,a),cd=sub(d,c),den=cross(ab,cd);
 if(Math.abs(den)>EPS){const t=cross(sub(c,a),cd)/den,u=cross(sub(c,a),ab)/den;if(t>=0&&t<=1&&u>=0&&u<=1)return 0}
 return Math.min(closest(a,c,d).distance,closest(b,c,d).distance,closest(c,a,b).distance,closest(d,a,b).distance);
}
function roadBox(r,pad=ROAD_HALF){return [Math.min(r.a[0],r.b[0])-pad,Math.max(r.a[0],r.b[0])+pad,Math.min(r.a[1],r.b[1])-pad,Math.max(r.a[1],r.b[1])+pad]}
const boxesMeet=(a,b)=>a[0]<=b[1]&&a[1]>=b[0]&&a[2]<=b[3]&&a[3]>=b[2];
function spatial(){
 const bins=new Map(),STEP=5,key=(x,z)=>x+':'+z;
 function visit(box,fn){for(let x=Math.floor(box[0]/STEP);x<=Math.floor(box[1]/STEP);x++)for(let z=Math.floor(box[2]/STEP);z<=Math.floor(box[3]/STEP);z++)fn(key(x,z))}
 return {add(value,box){const item={value,box};visit(box,k=>{if(!bins.has(k))bins.set(k,[]);bins.get(k).push(item)})},query(box){const visited=new Set(),out=[];visit(box,k=>{for(const a of bins.get(k)??[])if(!visited.has(a)){visited.add(a);if(boxesMeet(a.box,box))out.push(a.value)}});return out}};
}
// Every placement owns its road reference and frontage coordinate. The
// model, not the renderer, derives the continuous transform and envelope.
export function growthPlacement(p,road){
 if(!road||p.road!==road.id)throw Error('Unknown place frontage.');
 const tangent=unit(sub(road.b,road.a)),out=[-tangent[1]*p.side,tangent[0]*p.side],front=mul(out,-1),anchor=add(road.a,mul(sub(road.b,road.a),p.t));
 const half=p.kind==='house'?HOUSE_HALF.map(v=>v*p.scale):GROWTH_GARDEN_HALF[p.asset].map(v=>v*p.scale);
 const center=add(anchor,mul(out,ROAD_HALF+half[1]+CLEAR));
 // Local +Z is the door side. The right axis follows the chosen heading.
 const right=[front[1],-front[0]],yaw=Math.atan2(front[0],front[1]),corners=[];
 for(const i of [-1,1])for(const j of [-1,1])corners.push(add(center,add(mul(right,i*half[0]),mul(front,j*half[1]))));
 const step=p.kind==='house'?add(center,mul(front,1.46*p.scale)):null;
 const access=step?{center:mul(add(anchor,step),.5),right,front,half:[.32,dist(anchor,step)/2]}:null;
 const envelope=[...corners];
 if(access)for(const i of [-1,1])for(const j of [-1,1])envelope.push(add(access.center,add(mul(right,i*access.half[0]),mul(front,j*access.half[1]))));
 return {center,right,front,yaw,half,anchor,corners,access,step,box:[Math.min(...envelope.map(v=>v[0])),Math.max(...envelope.map(v=>v[0])),Math.min(...envelope.map(v=>v[1])),Math.max(...envelope.map(v=>v[1]))]};
}
function rectOverlap(a,b,margin=CLEAR){
 const d=sub(b.center,a.center);
 for(const axis of [a.right,a.front,b.right,b.front]){
  const extent=t=>Math.abs(dot(axis,t.right))*t.half[0]+Math.abs(dot(axis,t.front))*t.half[1];
  if(Math.abs(dot(axis,d))>=extent(a)+extent(b)+margin-EPS)return false;
 }
 return true;
}
function roadRectDistance(r,t){
 const local=p=>{const u=sub(p,t.center);return [dot(u,t.right),dot(u,t.front)]};
 const a=local(r.a),b=local(r.b),[x,z]=t.half,corners=[[-x,-z],[x,-z],[x,z],[-x,z]];
 if([a,b].some(p=>Math.abs(p[0])<=x&&Math.abs(p[1])<=z))return 0;
 return Math.min(...corners.map((p,i)=>segmentDistance(a,b,p,corners[(i+1)%4])));
}
function roadFitsRoad(a,b){
 if(segmentDistance(a.a,a.b,b.a,b.b)>=2*ROAD_HALF+CLEAR-EPS)return true;
 // Junctions must be real centreline connections, not parallel overlaps
 // or a random road crossing. The midpoint must leave the other street.
 const connected=[a.a,a.b].some(p=>closest(p,b.a,b.b).distance<EPS*3)||[b.a,b.b].some(p=>closest(p,a.a,a.b).distance<EPS*3);
 return connected&&closest(mul(add(a.a,a.b),.5),b.a,b.b).distance>=ROAD_HALF*.95;
}
const pad=(b,v)=>[b[0]-v,b[1]+v,b[2]-v,b[3]+v];
function stateFrom(plan){
 const roads=[...plan.roads],places=[...plan.places],byRoad=new Map(),roadIndex=spatial(),placeIndex=spatial(),placements=new Map(),styleCount=new Map(),streetPlaces=new Map(),opportunities=new Map(),opportunityIndex=spatial();
 const stats={roadCandidates:0,placeCandidates:0,queries:0,allPairCandidates:0};
 const getRoads=box=>{stats.queries++;stats.allPairCandidates+=roads.length;const a=roadIndex.query(box);stats.roadCandidates+=a.length;return a};
 const getPlaces=box=>{stats.queries++;stats.allPairCandidates+=places.length;const a=placeIndex.query(box);stats.placeCandidates+=a.length;return a};
 function indexRoad(r){
  // Reserve occasional green openings while the street grows, rather than
  // filling both sides solidly and making every later junction impossible.
  // The choice depends on local accumulated street length, not world tiles.
  const mid=mul(add(r.a,r.b),.5),box=radius=>[mid[0]-radius,mid[0]+radius,mid[1]-radius,mid[1]+radius];
  if(dist(r.a,r.b)>=3&&roadIndex.query(box(19)).filter(v=>closest(mid,v.a,v.b).distance<=18).reduce((sum,v)=>sum+dist(v.a,v.b),0)>=17.9&&
    !opportunityIndex.query(box(15)).some(v=>dist(mid,v.point)<15)){
   const item={road:r.id,point:q(mid)};opportunities.set(r.id,item);opportunityIndex.add(item,[mid[0],mid[0],mid[1],mid[1]]);
  }
  byRoad.set(r.id,r);roadIndex.add(r,roadBox(r));streetPlaces.set(r.id,[])
 }
 function indexPlace(p,t){placements.set(p.id,t);placeIndex.add(p,t.box);streetPlaces.get(p.road).push(p);if(p.kind==='house')styleCount.set(p.style,(styleCount.get(p.style)??0)+1)}
 for(const r of roads)indexRoad(r);
 for(const p of places)indexPlace(p,growthPlacement(p,byRoad.get(p.road)));
 function roadOK(r){return validPoint(r.a)&&validPoint(r.b)&&dist(r.a,r.b)>=1.2&&dist(r.a,r.b)<=5.5&&getRoads(pad(roadBox(r),ROAD_HALF+CLEAR)).every(v=>roadFitsRoad(r,v))&&getPlaces(pad(roadBox(r),CLEAR)).every(p=>roadRectDistance(r,placements.get(p.id))>=ROAD_HALF+CLEAR-EPS)}
 function placeOK(p,t){
  return t.corners.every(validPoint)&&getPlaces(pad(t.box,CLEAR)).every(v=>{const other=placements.get(v.id);return !rectOverlap(t,other)&&(!t.access||!rectOverlap(t.access,other))&&(!other.access||!rectOverlap(t,other.access))})&&getRoads(pad(t.box,ROAD_HALF+CLEAR)).every(r=>roadRectDistance(r,t)>=ROAD_HALF+CLEAR-EPS);
 }
 function appendRoad(r){if(roads.length+places.length>=GROWTH_LIMITS.maxRecords||!roadOK(r))return null;const item=freezeRoad(r);roads.push(item);indexRoad(item);return item}
 function appendPlace(p){if(roads.length+places.length>=GROWTH_LIMITS.maxRecords)return null;const t=growthPlacement(p,byRoad.get(p.road));if(!placeOK(p,t))return null;const item=freezePlace(p);places.push(item);indexPlace(item,t);return item}
 return {roads,places,byRoad,placements,styleCount,streetPlaces,opportunities,getOpportunities:box=>opportunityIndex.query(box),getRoads,getPlaces,roadOK,placeOK,appendRoad,appendPlace,stats,snapshot:()=>Object.freeze({version:1,seed:plan.seed,roads:Object.freeze([...roads]),places:Object.freeze([...places])})};
}
function validatePlace(p,i,s){
 if(!p||p.id!=='p'+i||!s.byRoad.has(p.road)||![-1,1].includes(p.side)||!Number.isFinite(p.t)||p.t<.05||p.t>.95||!Number.isFinite(p.scale)||p.scale<.75||p.scale>1.13)throw Error('Invalid place frontage.');
 const base={id:p.id,road:p.road,t:p.t,side:p.side,scale:p.scale,kind:p.kind};
 if(p.kind==='house'){
  if(!GROWTH_STYLES.includes(p.style)||!GROWTH_COLORS.includes(p.color)||!Number.isInteger(p.variant)||p.variant<0||p.variant>5)throw Error('Invalid house asset.');
  return {...base,style:p.style,color:p.color,variant:p.variant};
 }
 if(p.kind==='garden'&&GROWTH_ASSETS.includes(p.asset))return {...base,asset:p.asset};
 throw Error('Unknown growth asset.');
}
export function loadGrowthPlan(input){
 if(!input||input.version!==1||!Number.isSafeInteger(input.seed)||input.seed<0||input.seed>4294967295||!Array.isArray(input.roads)||!Array.isArray(input.places)||input.roads.length+input.places.length>GROWTH_LIMITS.maxRecords)throw Error('Invalid growth plan.');
 const s=stateFrom(emptyGrowthPlan(input.seed));
 for(const [i,r] of input.roads.entries()){
  if(!r||r.id!=='r'+i||!validPoint(r.a)||!validPoint(r.b)||!s.appendRoad(r))throw Error('Invalid or overlapping street.');
 }
 for(const [i,p] of input.places.entries())if(!s.appendPlace(validatePlace(p,i,s)))throw Error('Invalid or overlapping place.');
 return s.snapshot();
}
function nearest(s,p,radius=18){
 let best=null;
 for(const road of s.getRoads([p[0]-radius,p[0]+radius,p[1]-radius,p[1]+radius])){
  const n=closest(p,road.a,road.b);if(n.distance<=radius&&(!best||n.distance<best.distance-EPS))best={...n,road};
 }
 return best;
}
function fillFrontage(s,road,seed){
 const id=Number(road.id.slice(1)),length=dist(road.a,road.b),base=h32(seed,id),sides=base%2?[1,-1]:[-1,1],added=[];
 if(s.opportunities.has(road.id))return added;
 // A short spur is useful for connectivity, but too short for two house
 // frontages. Only try real available space and avoid repetitive path spam.
 for(const side of sides){
  if(s.streetPlaces.get(road.id).some(p=>p.side===side))continue;
  const t=.5,anchor=add(road.a,mul(sub(road.b,road.a),t)),hash=h32(base,side+1),close=s.getPlaces([anchor[0]-8,anchor[0]+8,anchor[1]-8,anchor[1]+8]);
  const houses=close.filter(p=>p.kind==='house'),greens=close.length-houses.length;
  const chooseGarden=length<2.65||(houses.length>=3&&greens*3<houses.length&&hash%4===0)||(id%5===3&&side===sides[0]);
  const place={id:'p'+s.places.length,road:road.id,t,side,scale:.84+(hash%5)*.06};
  // Neighborhood affinity with a mild citywide scarcity bonus. Avoid
  // immediate identical styles/colors; seed resolves equally valid options.
  const cityHouses=[...s.styleCount.values()].reduce((a,b)=>a+b,0);
  const styles=GROWTH_STYLES.map((style,i)=>{const count=houses.filter(p=>p.style===style).length,localShare=count/Math.max(1,houses.length),cityShare=(s.styleCount.get(style)??0)/Math.max(1,cityHouses);
   return {style,score:(count?.34:0)-(houses.length>=2&&localShare>.60?1.05:0)-.64*cityShare+(hash>>>(i*3)&7)*.075};
  }).sort((a,b)=>b.score-a.score);
  const used=new Set(houses.map(p=>p.color)),colors=GROWTH_COLORS.filter(c=>!used.has(c)),palette=colors.length?colors:GROWTH_COLORS;
  const house={...place,kind:'house',style:styles[0].style,color:palette[(hash>>>8)%palette.length],variant:(hash>>>16)%6};
  const garden={...place,scale:1,kind:'garden',asset:GROWTH_ASSETS[(hash>>>10)%4]};
  let placed=null;
  if(!chooseGarden)for(const scale of [house.scale,.81,.75]){placed=s.appendPlace({...house,scale});if(placed)break}
  if(!placed)placed=s.appendPlace(garden);
  if(placed)added.push(placed);
 }
 return added;
}
function fillStreetGaps(s,road,seed,target){
 // Only decorate an already developed frontage; reserve tiny real space
 // and choose at most one accent per road. Repeated swiping cannot fill
 // the same spot indefinitely. This is greenery, not a new road tile.
 const owned=s.streetPlaces.get(road.id);
 if(owned.length<2||owned.some(p=>p.asset==='flower-pot')||h32(seed,Number(road.id.slice(1)))%3===0)return;
 const options=[];
 for(const side of [-1,1])for(const t of [.12,.88]){
  const p={id:'p'+s.places.length,road:road.id,t,side,scale:1,kind:'garden',asset:'flower-pot'},v=growthPlacement(p,road);
  if(s.placeOK(p,v))options.push({p,distance:dist(v.center,target)});
 }
 options.sort((a,b)=>a.distance-b.distance);
 if(options.length)s.appendPlace(options[0].p);
}
function growStep(s,from,target,seed){
 if(!validPoint(target))return;
 const n=nearest(s,target);
 if(n&&n.distance<2.05){const added=fillFrontage(s,n.road,seed);if(!added.length)fillStreetGaps(s,n.road,seed,target);return}
 const localBox=[target[0]-16,target[0]+16,target[1]-16,target[1]+16];
 const openings=s.getOpportunities(localBox).map(v=>v.point).sort((a,b)=>dist(a,target)-dist(b,target)).slice(0,2);
 const starts=n?[q(n.point),...openings,...s.getRoads(localBox).flatMap(r=>[r.a,r.b]).sort((a,b)=>dist(a,target)-dist(b,target)).filter((p,i,a)=>i===0||!near(p,a[i-1])).slice(0,5)]:[q(from)];
 let best=null,valid=0;
 for(const start of starts){
  if(!validPoint(start)||dist(start,target)<1.2)continue;
  const aim=unit(sub(target,start)),len=clamp(dist(start,target),2.05,4.15),turns=[0,.36,-.36,.72,-.72];
  for(const angle of turns){
   const c=Math.cos(angle),v=Math.sin(angle),dir=[aim[0]*c-aim[1]*v,aim[0]*v+aim[1]*c];
   let end=q(add(start,mul(dir,len))),connected=false;
   const link=nearest(s,end,1.05);
   if(link&&dist(start,link.point)>1.25&&(!n||link.road.id!==n.road.id)){end=q(link.point);connected=true}
   const r={id:'r'+s.roads.length,a:start,b:end};
   if(!s.roadOK(r))continue;
   let capacity=0,green=0;
   for(const side of [-1,1]){
    const probe={road:r.id,t:.5,side,scale:.84,kind:'house'};
    if(dist(start,end)>=2.65&&s.placeOK(probe,growthPlacement(probe,r)))capacity++;
    else {const garden={...probe,kind:'garden',scale:1,asset:'oak-tree'};if(s.placeOK(garden,growthPlacement(garden,r)))green++}
   }
   // A dead end that cannot serve any place is not useful. A genuine
   // connection may be worth building even with no additional frontage.
   if(!capacity&&!green&&!connected)continue;
   const score=capacity*2+green*.55+(connected?2:0)-dist(end,target)*.28-Math.abs(angle)*.35-dist(start,n?.point??from)*.10;
   if(!best||score>best.score+EPS)best={r,score};valid++;
   if(capacity===2&&Math.abs(angle)<EPS&&near(start,starts[0])&&!connected)break;
   if(valid>=4)break;
  }
  if(valid>=4||best?.score>=3.98)break;
 }
 if(best){const r=s.appendRoad(best.r);if(r){fillFrontage(s,r,seed);return}}
 if(n)fillFrontage(s,n.road,seed);
}
// One stroke is a transaction. Equal geometric polylines are sampled at
// equal distances regardless of event frequency; camera and rendering do
// not participate. Only the bounded local index is queried per sample.
const lineage=new WeakMap();
// A private token identifies exclusively append-only snapshots. This lets
// the viewer skip a whole-town prefix comparison, without trusting input
// or keeping chains of old documents alive.
export function growthCanAppend(previous,next){
 return !!previous&&lineage.has(previous)&&lineage.get(previous)===lineage.get(next)&&previous.roads.length<=next.roads.length&&previous.places.length<=next.places.length;
}
export function createGrowthEditor(initial=emptyGrowthPlan()){
 let plan=loadGrowthPlan(initial),s=stateFrom(plan),stroke=null,epoch={};lineage.set(plan,epoch);
 const reset=next=>{plan=loadGrowthPlan(next);s=stateFrom(plan);epoch={};lineage.set(plan,epoch);stroke=null;return plan};
 const sync=()=>{if(plan.roads.length!==s.roads.length||plan.places.length!==s.places.length){plan=s.snapshot();lineage.set(plan,epoch)}return plan};
 const step=(a,b)=>growStep(s,a,b,plan.seed);
 return Object.freeze({
  snapshot:()=>plan,
  begin(point){if(stroke||!validPoint(point))return false;stroke={prior:plan,sample:[...point],last:[...point],remaining:STEP};return true},
  extend(point){if(!stroke||!validPoint(point))return plan;let a=stroke.last,delta=sub(point,a),length=norm(delta);while(length+EPS>=stroke.remaining&&length>EPS){const b=add(a,mul(delta,stroke.remaining/length));step(q(stroke.sample),q(b));stroke.sample=b;stroke.remaining=STEP;a=b;delta=sub(point,a);length=norm(delta)}
   stroke.remaining=Math.max(EPS,stroke.remaining-length);stroke.last=[...point];return sync()},
  end(){if(stroke&&dist(stroke.sample,stroke.last)>=1.5)step(stroke.sample,q(stroke.last));stroke=null;return sync()},
  cancel(){if(!stroke)return plan;if(stroke.prior===plan){stroke=null;return plan}return reset(stroke.prior)},
  replace:reset,
  statistics:()=>({...s.stats})
 });
}
