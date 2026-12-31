// Continuous storybook growth plan. The index is only a broad-phase lookup;
// object placement, frontage, and street geometry use real coordinates.
const EPS=1e-6,BOUND=58,STEP=3.6,ROAD_HALF=.58,HOUSE_HALF=[1.50,1.72],CLEAR=.09;
export const GROWTH_STYLES=Object.freeze(['cottage','townhouse','villa']);
export const GROWTH_COLORS=Object.freeze(['cream','sage','coral','azure','plum','ochre']);
export const GROWTH_ASSETS=Object.freeze(['oak-tree','pine-tree','garden-bench','garden-fountain','flower-pot']);
export const GROWTH_GARDEN_HALF=Object.freeze(Object.fromEntries(Object.entries({'oak-tree':[.56,.56],'pine-tree':[.37,.37],'garden-bench':[.59,.28],'garden-fountain':[.57,.57],'flower-pot':[.18,.18]}).map(([k,v])=>[k,Object.freeze(v)])));
export const GROWTH_SITE_ASSETS=Object.freeze(['village-square','pocket-park','orchard']);
export const GROWTH_LAYOUTS=Object.freeze(['deep','wing','family']);
const SITE_HALF=Object.freeze({'village-square':[4.0,3.8],'pocket-park':[1.75,1.65],'orchard':[2.2,2.25]});
const LAYOUTS=Object.freeze({
 deep:Object.freeze({half:Object.freeze([1.50,2.97]),center:Object.freeze([0,-1.25]),door:0,cells:Object.freeze([[0,0],[0,-1]].map(Object.freeze))}),
 wing:Object.freeze({half:Object.freeze([2.75,2.97]),center:Object.freeze([1.25,-1.25]),door:-1.25,cells:Object.freeze([[0,0],[0,-1],[1,-1]].map(Object.freeze))}),
 family:Object.freeze({half:Object.freeze([2.75,2.97]),center:Object.freeze([1.25,-1.25]),door:1.25,cells:Object.freeze([[0,0],[0,-1],[1,0],[1,-1]].map(Object.freeze))})
});
export function growthLayout(p){return LAYOUTS[p.layout]??{half:HOUSE_HALF,center:[0,0],door:0,cells:[[0,0]]}}
export function growthHalf(p){return p.kind==='house'?growthLayout(p).half:(GROWTH_GARDEN_HALF[p.asset]??SITE_HALF[p.asset])}
export const GROWTH_LIMITS=Object.freeze({bound:BOUND,roadHalf:ROAD_HALF,houseHalf:Object.freeze(HOUSE_HALF),strokeStep:STEP,maxRecords:1200});
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],mul=(a,s)=>[a[0]*s,a[1]*s],dot=(a,b)=>a[0]*b[0]+a[1]*b[1],cross=(a,b)=>a[0]*b[1]-a[1]*b[0],norm=a=>Math.hypot(...a),dist=(a,b)=>norm(sub(a,b)),unit=a=>mul(a,1/norm(a)),near=(a,b)=>dist(a,b)<EPS;
const round=n=>Math.round(n*1e6)/1e6,q=p=>p.map(round),validPoint=p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&Math.abs(x)<=BOUND),freezePoint=p=>Object.freeze([...p]);
const h32=(seed,i)=>{let x=(seed^Math.imul(i+1,0x9e3779b1))>>>0;x=Math.imul(x^(x>>>16),0x21f0aaad);x=Math.imul(x^(x>>>15),0x735a2d97);return (x^(x>>>15))>>>0};
const freezeRoad=r=>Object.freeze({id:r.id,a:freezePoint(r.a),b:freezePoint(r.b),...(r.source!==undefined?{source:r.source,role:r.role}:{})});
const freezePlace=p=>Object.freeze({...p});
export const growthAssetHeight=p=>p.kind==='house'?(p.style==='townhouse'&&p.variant>=4?4.9:3.5):GROWTH_SITE_ASSETS.includes(p.asset)?2.4:2;
export function emptyGrowthPlan(seed=1,version=1){
 if(!Number.isSafeInteger(seed)||seed<0||seed>4294967295||![1,2].includes(version))throw Error('Invalid growth seed.');
 return Object.freeze({version,seed,roads:Object.freeze([]),places:Object.freeze([])});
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
 const tangent=unit(sub(road.b,road.a)),out=[-tangent[1]*p.side,tangent[0]*p.side],front=mul(out,-1),frontage=add(road.a,mul(sub(road.b,road.a),p.t));
 const half=growthHalf(p).map(v=>v*p.scale);
 const center=add(frontage,mul(out,ROAD_HALF+half[1]+CLEAR+(p.setback??0)));
 // Local +Z is the door side. Multiroom assets retain their ordinary
 // Workshop coordinates; derive the rigid origin and actual door offset.
 const right=[front[1],-front[0]],yaw=Math.atan2(front[0],front[1]),corners=[],layout=p.kind==='house'?growthLayout(p):null;
 const origin=layout?sub(center,add(mul(right,layout.center[0]*p.scale),mul(front,layout.center[1]*p.scale))):center;
 const anchor=layout?add(frontage,mul(right,layout.door*p.scale)):frontage;
 for(const i of [-1,1])for(const j of [-1,1])corners.push(add(center,add(mul(right,i*half[0]),mul(front,j*half[1]))));
 const step=layout?add(center,add(mul(right,layout.door*p.scale),mul(front,(1.46-layout.center[1])*p.scale))):GROWTH_SITE_ASSETS.includes(p.asset)?add(center,mul(front,half[1]-.03)):null;
 const access=step?{center:mul(add(anchor,step),.5),right,front,half:[.32,dist(anchor,step)/2]}:null;
 const envelope=[...corners];
 if(access)for(const i of [-1,1])for(const j of [-1,1])envelope.push(add(access.center,add(mul(right,i*access.half[0]),mul(front,j*access.half[1]))));
 return {center,origin,right,front,yaw,half,anchor,corners,access,step,anchorOnRoad:closest(anchor,road.a,road.b).distance<EPS*3,box:[Math.min(...envelope.map(v=>v[0])),Math.max(...envelope.map(v=>v[0])),Math.min(...envelope.map(v=>v[1])),Math.max(...envelope.map(v=>v[1]))]};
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
 let blueprint=plan.blueprint??null;
 const stats={roadCandidates:0,placeCandidates:0,queries:0,allPairCandidates:0};
 const getRoads=box=>{stats.queries++;stats.allPairCandidates+=roads.length;const a=roadIndex.query(box);stats.roadCandidates+=a.length;return a};
 const getPlaces=box=>{stats.queries++;stats.allPairCandidates+=places.length;const a=placeIndex.query(box);stats.placeCandidates+=a.length;return a};
 function indexRoad(r){
  // Reserve occasional green openings while the street grows, rather than
  // filling both sides solidly and making every later junction impossible.
  // The choice depends on local accumulated street length, not world tiles.
  const mid=mul(add(r.a,r.b),.5),box=radius=>[mid[0]-radius,mid[0]+radius,mid[1]-radius,mid[1]+radius];
  if(plan.version===1&&dist(r.a,r.b)>=3&&roadIndex.query(box(19)).filter(v=>closest(mid,v.a,v.b).distance<=18).reduce((sum,v)=>sum+dist(v.a,v.b),0)>=17.9&&
    !opportunityIndex.query(box(15)).some(v=>dist(mid,v.point)<15)){
   const item={road:r.id,point:q(mid)};opportunities.set(r.id,item);opportunityIndex.add(item,[mid[0],mid[0],mid[1],mid[1]]);
  }
  byRoad.set(r.id,r);roadIndex.add(r,roadBox(r));streetPlaces.set(r.id,[])
 }
 function indexPlace(p,t){placements.set(p.id,t);placeIndex.add(p,t.box);streetPlaces.get(p.road).push(p);if(p.kind==='house')styleCount.set(p.style,(styleCount.get(p.style)??0)+1)}
 for(const r of roads)indexRoad(r);
 for(const p of places)indexPlace(p,growthPlacement(p,byRoad.get(p.road)));
 function roadOK(r){return validPoint(r.a)&&validPoint(r.b)&&dist(r.a,r.b)>=1.2&&dist(r.a,r.b)<=5.5&&getRoads(pad(roadBox(r),ROAD_HALF+CLEAR)).every(v=>roadFitsRoad(r,v)&&(plan.version===1||roadFitsRoad(v,r)))&&getPlaces(pad(roadBox(r),CLEAR)).every(p=>roadRectDistance(r,placements.get(p.id))>=ROAD_HALF+CLEAR-EPS)}
 function placeOK(p,t){
  return t.corners.every(validPoint)&&(!t.access||t.anchorOnRoad)&&getPlaces(pad(t.box,CLEAR)).every(v=>{const other=placements.get(v.id);return !rectOverlap(t,other)&&(!t.access||!rectOverlap(t.access,other))&&(!other.access||!rectOverlap(t,other.access))})&&getRoads(pad(t.box,ROAD_HALF+CLEAR)).every(r=>roadRectDistance(r,t)>=ROAD_HALF+CLEAR-EPS);
 }
 function appendRoad(r){if(roads.length+places.length>=GROWTH_LIMITS.maxRecords||!roadOK(r))return null;const item=freezeRoad(r);roads.push(item);indexRoad(item);return item}
 function appendPlace(p){if(roads.length+places.length>=GROWTH_LIMITS.maxRecords)return null;const t=growthPlacement(p,byRoad.get(p.road));if(!placeOK(p,t))return null;const item=freezePlace(p);places.push(item);indexPlace(item,t);return item}
 return {version:plan.version,roads,places,byRoad,placements,styleCount,streetPlaces,opportunities,blueprint:()=>blueprint,setBlueprint:value=>{blueprint=value},getOpportunities:box=>opportunityIndex.query(box),getRoads,getPlaces,roadOK,placeOK,appendRoad,appendPlace,stats,snapshot:()=>Object.freeze({version:plan.version,seed:plan.seed,...(blueprint?{blueprint}:{}),roads:Object.freeze([...roads]),places:Object.freeze([...places])})};
}
function validatePlace(p,i,s){
 if(!p||p.id!=='p'+i||!s.byRoad.has(p.road)||![-1,1].includes(p.side)||!Number.isFinite(p.t)||p.t<.05||p.t>.95||!Number.isFinite(p.scale)||p.scale<.75||p.scale>1.13)throw Error('Invalid place frontage.');
 if(s.version===1&&(p.layout!==undefined||p.source!==undefined||p.use!==undefined||p.setback!==undefined||p.revision!==undefined))throw Error('Unexpected growth asset data.');
 const base={id:p.id,road:p.road,t:p.t,side:p.side,scale:p.scale,kind:p.kind,...(s.version===2?{source:p.source}:{})};
 if(s.version===2&&!Number.isInteger(p.source))throw Error('Missing source lot.');
 if(p.setback!==undefined&&(p.kind!=='garden'||p.asset!=='village-square'||!Number.isFinite(p.setback)||p.setback<0||p.setback>10))throw Error('Invalid destination setback.');
 if(p.kind==='house'){
  if(!GROWTH_STYLES.includes(p.style)||!GROWTH_COLORS.includes(p.color)||!Number.isInteger(p.variant)||p.variant<0||p.variant>5)throw Error('Invalid house asset.');
  if(p.layout!==undefined&&!GROWTH_LAYOUTS.includes(p.layout)||p.use!==undefined&&!['home','cafe','school'].includes(p.use)||p.revision!==undefined&&(!Number.isInteger(p.revision)||p.revision<1||p.revision>255||p.use!=='home'))throw Error('Invalid house layout or purpose.');
  return {...base,style:p.style,color:p.color,variant:p.variant,...(p.layout?{layout:p.layout}:{}),...(p.use?{use:p.use}:{}),...(p.revision?{revision:p.revision}:{})};
 }
 if(p.kind==='garden'&&(GROWTH_ASSETS.includes(p.asset)||s.version===2&&GROWTH_SITE_ASSETS.includes(p.asset)))return {...base,asset:p.asset,...(p.setback!==undefined?{setback:p.setback}:{})};
 throw Error('Unknown growth asset.');
}
export function loadGrowthPlan(input){
 if(!input||![1,2].includes(input.version)||!Number.isSafeInteger(input.seed)||input.seed<0||input.seed>4294967295||!Array.isArray(input.roads)||!Array.isArray(input.places)||input.roads.length+input.places.length>GROWTH_LIMITS.maxRecords)throw Error('Invalid growth plan.');
 const s=stateFrom(emptyGrowthPlan(input.seed,input.version)),story=input.version===2,visible=new Set(),used=new Set();
 let master=null;
 if(story&&(input.roads.length||input.blueprint)){
  const frame=checkedFrame(input.blueprint);s.setBlueprint(frame);master=makeGrowthBlueprint(input.seed,frame);
 }
 for(let [i,r] of input.roads.entries()){
  if(!r||r.id!=='r'+i||!validPoint(r.a)||!validPoint(r.b))throw Error('Invalid or overlapping street.');
  if(story){
   const expected=master?.roads[r.source];
   if(!Number.isSafeInteger(r.source)||!expected||visible.has(r.source)||!near(r.a,expected.a)||!near(r.b,expected.b)||r.role!==expected.role)throw Error('Invalid story street source.');
   r={...expected,id:r.id};visible.add(r.source);
  }else if(r.source!==undefined)throw Error('Invalid street source.');
  if(!s.appendRoad(r))throw Error('Invalid or overlapping street.');
 }
 for(const [i,raw] of input.places.entries()){
  const p=validatePlace(raw,i,s);
  if(story){
   const expected=master?.places[p.source],road=s.byRoad.get(p.road);
   if(!expected||used.has(p.source)||master.roads[Number(expected.road.slice(1))].source!==road.source)throw Error('Invalid story lot source.');
   let semantic={...(p.layout==='deep'||p.asset==='oak-tree'?provisional(expected,master.roads[road.source]):expected),id:p.id,road:p.road};
   if(p.revision&&expected.kind==='house'&&expected.use==='home'){
    const r=master.roads[road.source],palette=storyPalette(master.blueprint,mul(add(r.a,r.b),.5));
    if(!palette.includes(p.color)||p.variant<0||p.variant>3)throw Error('Invalid neighborhood refinement.');
    semantic={...semantic,color:p.color,variant:p.variant,revision:p.revision};
   }
   if(Object.keys(semantic).some(k=>semantic[k]!==p[k])||Object.keys(p).some(k=>semantic[k]!==p[k]))throw Error('Invalid story lot data.');
   used.add(p.source);
  }
  if(!s.appendPlace(p))throw Error('Invalid or overlapping place.');
 }
 if(story&&master&&master.places.some(p=>visible.has(Number(p.road.slice(1)))&&!used.has(p.source)))throw Error('Story street missing a planned lot.');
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
// A storybook street *scaffold*, never a rendered scene. The first
// meaningful swipe establishes its continuous frame. All distant geometry
// remains uninstantiated; a brush reveals only intersecting segments/lots.
const STORY_STEP=1.8,BRUSH=6.8;
const STORY_PALETTES=[['cream','ochre','coral'],['cream','sage','azure'],['cream','plum','sage']];
function storySector(frame,p){return Math.floor(((Math.atan2(p[1]-frame.origin[1],p[0]-frame.origin[0])-frame.heading+4*Math.PI)%(2*Math.PI))/(2*Math.PI/3))}
const storyPalette=(frame,p)=>STORY_PALETTES[storySector(frame,p)%3];
function provisional(p,r){
 // A future family home reserves its entire final lot from the start.
 // Reveal a smaller two-room house at the same actual front door first.
 if(p.kind==='garden'&&['pocket-park','orchard'].includes(p.asset))return {...p,asset:'oak-tree'};
 if(p.kind!=='house'||p.use!=='home'||!['family','wing'].includes(p.layout))return p;
 const t=p.t-p.side*growthLayout(p).door*p.scale/dist(r.a,r.b);
 return t>=.05&&t<=.95?{...p,layout:'deep',t:round(t)}:p;
}

function frameFor(from,to){
 const a=sub(to,from);
 return Object.freeze({origin:freezePoint(q(from.map(v=>clamp(v,-17,17)))),heading:round(Math.atan2(a[1],a[0]))});
}
function checkedFrame(value){
 if(!value||!validPoint(value.origin)||value.origin.some(v=>Math.abs(v)>17)||!Number.isFinite(value.heading)||Math.abs(value.heading)>Math.PI+EPS)throw Error('Invalid story town frame.');
 return Object.freeze({origin:freezePoint(q(value.origin)),heading:round(value.heading)});
}
const blueprintCache=new Map();
export function makeGrowthBlueprint(seed,frame){
 frame=checkedFrame(frame);
 const key=JSON.stringify([seed,frame]);if(blueprintCache.has(key))return blueprintCache.get(key);
 const s=stateFrom(emptyGrowthPlan(seed,2));s.setBlueprint(frame);
 const noise=i=>h32(seed,i)/4294967295,polar=(a,r)=>q(add(frame.origin,[Math.cos(a)*r,Math.sin(a)*r]));
 const n=6,angles=Array.from({length:n},(_,i)=>frame.heading+i*2*Math.PI/n+(noise(i)-.5)*.19);
 const inner=angles.map((a,i)=>polar(a,7.5+noise(i+10)*1.3));
 const middle=angles.map((a,i)=>polar(a+.12*(noise(i+20)-.5),17+noise(i+30)*5));
 const outer=angles.map((a,i)=>polar(a+.18*(noise(i+40)-.5),31+noise(i+50)*6));
 function chain(a,b,role,bend=0){
  const delta=sub(b,a),l=norm(delta),count=Math.max(1,Math.ceil(l/3.7)),normal=unit([-delta[1],delta[0]]);
  const points=Array.from({length:count+1},(_,i)=>i===0?a:i===count?b:q(add(add(a,mul(delta,i/count)),mul(normal,Math.sin(Math.PI*i/count)*bend))));
  const candidates=points.slice(1).map((p,i)=>({id:'r'+(s.roads.length+i),source:s.roads.length+i,role,a:points[i],b:p}));
  if(!candidates.every((r,i)=>s.roadOK(r)&&candidates.slice(0,i).every(v=>roadFitsRoad(r,v)&&roadFitsRoad(v,r))))return false;
  for(const r of candidates)if(!s.appendRoad(r))throw Error('Internal story road validation mismatch.');
  return true;
 }
 const link=(a,b,role,bend=0)=>chain(a,b,role,bend)||chain(a,b,role,0);
 // One village green surrounded by a small street loop; six irregular
 // spokes, staggered block links and outlying lanes. No square cell grid.
 for(let i=0;i<n;i++)if(!link(inner[i],inner[(i+1)%n],'center'))throw Error('Cannot lay out village center.');
 for(let i=0;i<n;i++)if(!link(inner[i],middle[i],'main',(noise(i+60)-.5)*1.7))throw Error('Cannot lay out main street.');
 for(let i=0;i<n;i++)link(middle[i],middle[(i+1)%n],'local',(noise(i+70)-.5)*2.1);
 for(let i=0;i<n;i++)link(middle[i],outer[i],'lane',(noise(i+80)-.5)*2.7);
 for(let i=0;i<n;i++)if((i+seed%2)%2===0||noise(i+90)>.66)link(outer[i],outer[(i+1)%n],'lane',(noise(i+100)-.5)*2.0);
 // The complete semantic street scaffold is checked before reserving lots.
 // Public places and land-use rhythms are intentional, not independently
 // sampled objects. Any displayed subset has the same valid geography.
 const midpoint=r=>mul(add(r.a,r.b),.5);
 const inward=r=>{const v=unit(sub(r.b,r.a)),out=[-v[1],v[0]];return dot(out,sub(frame.origin,midpoint(r)))>0?1:-1};
 const siteCounts=new Map(),siteCenters=new Map();
 function place(road,side,kind,details,scale=1,t=.5){
  const source=s.places.length,p={id:'p'+source,source,road:road.id,side,t,scale,kind,...details},item=s.appendPlace(p);
  if(item&&kind==='garden'&&GROWTH_SITE_ASSETS.includes(item.asset)){
   siteCounts.set(item.asset,(siteCounts.get(item.asset)??0)+1);
   const list=siteCenters.get(item.asset)??[];list.push(s.placements.get(item.id).center);siteCenters.set(item.asset,list);
  }
  return item;
 }
 const site=(r,side,asset,scale=1)=>place(r,side,'garden',{asset},scale);
 const house=(r,side,style,color,variant,layout,use='home',scale=1,t=.5)=>place(r,side,'house',{style,color,variant,layout,use},scale,t);
 const central=s.roads.filter(r=>r.role==='center');
 // Exactly one shared destination in the heart, not a fountain on every
 // block. The foreground plaza has reserved space before any house.
 for(const r of [...central].sort((a,b)=>closest(frame.origin,a.a,a.b).distance-closest(frame.origin,b.a,b.b).distance)){
  const projection=closest(frame.origin,r.a,r.b),t=clamp(projection.t,.15,.85),anchor=add(r.a,mul(sub(r.b,r.a),t)),distance=dot(sub(frame.origin,anchor),mul([-unit(sub(r.b,r.a))[1],unit(sub(r.b,r.a))[0]],inward(r)));
  const setback=round(Math.max(0,distance-ROAD_HALF-SITE_HALF['village-square'][1]-CLEAR));
  if(place(r,inward(r),'garden',{asset:'village-square',setback},1,t))break;
 }
 // A recognizable cafe faces the green, but can move to the nearest
 // main street when the edge of its central block is too tight.
 let cafe=null;
 for(const scale of [1,.86,.75]){
  if(cafe)break;
  for(const r of [...central,...s.roads.filter(r=>r.role==='main'&&dist(midpoint(r),frame.origin)<13)]){
   for(const t of [.5,.3,.7]){
    cafe=house(r,-inward(r),'townhouse','ochre',1,'deep','cafe',scale,t);
    if(cafe)break;
   }
   if(cafe)break;
  }
 }
 // A public school on the inner part of a main road, before suburban lots.
 let school=null;for(const layout of ['family','deep']){if(school)break;for(const r of s.roads.filter(r=>r.role==='main').sort((a,b)=>dist(midpoint(a),frame.origin)-dist(midpoint(b),frame.origin))){
  if(dist(midpoint(r),frame.origin)<10)continue;
  school=house(r,1,'villa','azure',2,layout,'school',.85)||house(r,-1,'villa','azure',2,layout,'school',.85);if(school)break;
 }}
 
 const apart=(asset,p,spacing)=>(siteCenters.get(asset)??[]).every(q=>dist(p,q)>=spacing);
 // First reserve spacious family houses on real blocks, before small
 // cottages consume their frontage. A second pass may grow these lots
 // into wings and family homes without displacing their neighbors.
 const largeCenters=[];
 for(const r of s.roads.filter(r=>r.role!=='center'&&dist(midpoint(r),frame.origin)>12&&dist(midpoint(r),frame.origin)<28).sort((a,b)=>Number(a.role!=='local')-Number(b.role!=='local')||a.source-b.source)){
  const mid=midpoint(r),sector=storySector(frame,mid),palette=storyPalette(frame,mid),hash=h32(seed,r.source+423),style=sector===1?'villa':'cottage';
  if(largeCenters.some(q=>dist(q,mid)<6.8))continue;
  const sides=hash%2?[1,-1]:[-1,1],layout=(hash>>>8)%2?'wing':'family';
  for(const side of sides){
   const p=house(r,side,style,palette[hash%palette.length],hash%4,layout,'home',.8);
   if(p){largeCenters.push(mid);break}
  }
 }

 for(const r of s.roads){
  const mid=midpoint(r),radius=dist(mid,frame.origin),sector=storySector(frame,mid),palette=storyPalette(frame,mid),number=r.source;
  const sides=r.role==='center'?[-inward(r)]:h32(seed,number)%2?[1,-1]:[-1,1];
  for(const [sideIndex,side] of sides.entries()){
   if(s.streetPlaces.get(r.id).some(p=>p.side===side))continue;
   const hash=h32(seed,number*2+side+200),color=palette[hash%palette.length],far=radius>25;
   // Cluster orchards and park entrances at deliberate intervals rather
   // than attaching decorations to every street segment.
   if(far&&apart('orchard',mid,11)&&site(r,side,'orchard',.88))continue;
   if(!far&&r.role!=='center'&&radius>12&&apart('pocket-park',mid,12)&&site(r,side,'pocket-park',.88))continue;
   // Leave open land between outlying plots and inside the green.
   if(far&&(number+sideIndex)%3!==0)continue;
   const style=r.role==='center'?'townhouse':far?'cottage':sector===1?'villa':'cottage';
   const variant=hash%4;
   const preferred=r.role!=='center'&&radius>14&&(hash%3!==0)?((hash>>>9)%2?'family':'wing'):'deep';
   let placed=house(r,side,style,color,variant,preferred,'home',preferred!=='deep'?.83:.96);
   if(!placed&&preferred!=='deep')placed=house(r,side,style,color,variant,'deep','home',.87);
   if(!placed&&r.role!=='center'&&hash%4===0)site(r,side,(hash>>>5)%2?'oak-tree':'pine-tree');
  }
 }
 const plan=s.snapshot();blueprintCache.set(key,plan);if(blueprintCache.size>8)blueprintCache.delete(blueprintCache.keys().next().value);
 return plan;
}
function storyReader(plan){
 const roads=spatial(),lots=new Map(),adjacency=new Map();
 for(const r of plan.roads){roads.add(r,roadBox(r,0));for(const point of [r.a,r.b]){const k=point.join(','),list=adjacency.get(k)??[];list.push(r);adjacency.set(k,list)}}
 for(const p of plan.places){const list=lots.get(p.road)??[];list.push(p);lots.set(p.road,list)}
 return {near:(a,b)=>roads.query(pad(roadBox({a,b},0),BRUSH)).filter(r=>segmentDistance(a,b,r.a,r.b)<=BRUSH),lots,adjacency};
}
function revealStory(s,seed,from,to,reader,visible){
 if(!s.blueprint())s.setBlueprint(frameFor(from,to));
 const master=makeGrowthBlueprint(seed,s.blueprint());
 if(!reader.value)reader.value=storyReader(master);
 const index=reader.value,ordered=index.near(from,to).sort((a,b)=>segmentDistance(from,to,a.a,a.b)-segmentDistance(from,to,b.a,b.b)||a.source-b.source);
 // A small local closure rule: when painting reveals both ends of a
 // missing one- or two-segment connection, complete the gap. It makes
 // blocks emerge rather than leaving arbitrary disconnected road tips.
 const selected=new Set(visible),known=new Set(),frontier=[];
 for(const source of visible)for(const p of [master.roads[source].a,master.roads[source].b])known.add(p.join(','));
 const mark=r=>{
  if(selected.has(r.source))return;
  selected.add(r.source);
  for(const p of [r.a,r.b]){const k=p.join(',');if(!known.has(k)){known.add(k);frontier.push(k)}}
 };
 for(const r of ordered)mark(r);
 const other=(r,k)=>r.a.join(',')===k?r.b.join(','):r.a.join(',');
 for(let i=0;i<frontier.length;i++){
  const a=frontier[i];
  for(const r of index.adjacency.get(a)??[]){
   if(selected.has(r.source))continue;
   const b=other(r,a);
   if(known.has(b)){ordered.push(r);mark(r);continue}
   const next=(index.adjacency.get(b)??[]).find(v=>v.source!==r.source&&!selected.has(v.source)&&known.has(other(v,b)));
   if(next){ordered.push(r,next);mark(r);mark(next)}
  }
 }
 for(const r of ordered){
  if(visible.has(r.source))continue;
  const road=s.appendRoad({...r,id:'r'+s.roads.length});if(!road)throw Error('Revealed road violated story geometry.');
  visible.add(r.source);
  for(const p of index.lots.get(r.id)??[]){
   if(!s.appendPlace({...provisional(p,r),id:'p'+s.places.length,road:road.id}))throw Error('Revealed lot violated story geometry.');
  }
 }
}

function collectStoryRefinements(s,reader,stroke,from,to){
 if(!reader.value||!stroke.preexisting)return;
 for(const road of reader.value.near(from,to))if(stroke.preexisting.has(road.source))for(const p of reader.value.lots.get(road.id)??[])if(p.kind==='house'&&p.use==='home'||p.kind==='garden'&&['pocket-park','orchard'].includes(p.asset))stroke.refinements.add(p.source);
}
function refineStory(plan,sources){
 if(!sources.size)return plan;
 const master=makeGrowthBlueprint(plan.seed,plan.blueprint),roads=new Map(plan.roads.map(r=>[r.id,r])),positions=new Map(plan.places.map(p=>[p.id,growthPlacement(p,roads.get(p.road)).center])),updates=new Map();
 const structural=p=>{const intended=master.places[p.source];return p.kind==='garden'&&p.asset!==intended.asset||p.kind==='house'&&p.layout!==intended.layout};
 const candidates=plan.places.filter(p=>sources.has(p.source)).sort((a,b)=>Number(structural(b))-Number(structural(a))||(a.revision??0)-(b.revision??0)||a.source-b.source);
 for(const p of candidates){
  if(updates.size>=8)break;
  const intended=master.places[p.source],road=roads.get(p.road),center=positions.get(p.id);
  // Context is the actual already visible neighborhood, not hidden lots.
  const neighbors=plan.places.filter(v=>v.kind==='house'&&v.id!==p.id&&dist(center,positions.get(v.id))<10),nearRoads=plan.roads.filter(r=>closest(center,r.a,r.b).distance<10).length;
  if(p.kind==='garden'){
   if(p.asset!==intended.asset&&nearRoads>=2&&(intended.asset==='orchard'||neighbors.length>=1)){
    updates.set(p.id,{...intended,id:p.id,road:p.road});
   }
   continue;
  }
  if(p.use!=='home'||neighbors.length<1&&nearRoads<2)continue;
  const shouldGrow=structural(p);
  if(!shouldGrow&&(p.revision??0)>=255)continue;
  const palette=storyPalette(plan.blueprint,mul(add(road.a,road.b),.5));
  const colors=palette.filter(c=>c!==p.color).map(c=>({c,count:neighbors.filter(n=>n.color===c).length})).sort((a,b)=>a.count-b.count||(a.c<b.c?-1:a.c>b.c?1:0));
  const variant=(p.variant+1+(neighbors.filter(n=>n.style===p.style).length%3))%4;
  updates.set(p.id,{...(shouldGrow?{...intended,id:p.id,road:p.road}:p),color:colors[0]?.c??p.color,variant,revision:Math.min(255,(p.revision??0)+1)});
 }
 return updates.size?{...plan,places:plan.places.map(p=>updates.get(p.id)??p)}:plan;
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
 let plan=loadGrowthPlan(initial),s=stateFrom(plan),stroke=null,epoch={},reader={value:null},visible=new Set(plan.roads.map(r=>r.source));lineage.set(plan,epoch);
 const reset=next=>{plan=loadGrowthPlan(next);s=stateFrom(plan);epoch={};reader={value:null};visible=new Set(plan.roads.map(r=>r.source));lineage.set(plan,epoch);stroke=null;return plan};
 const sync=()=>{if(plan.roads.length!==s.roads.length||plan.places.length!==s.places.length){plan=s.snapshot();lineage.set(plan,epoch)}return plan};
 const step=(a,b)=>{if(plan.version===2){revealStory(s,plan.seed,a,b,reader,visible);collectStoryRefinements(s,reader,stroke,a,b)}else growStep(s,a,b,plan.seed)},spacing=()=>plan.version===2?STORY_STEP:STEP;
 return Object.freeze({
  snapshot:()=>plan,
  begin(point){if(stroke||!validPoint(point))return false;stroke={prior:plan,sample:[...point],last:[...point],remaining:spacing(),...(plan.version===2?{preexisting:new Set(visible),refinements:new Set()}: {})};return true},
  extend(point){if(!stroke||!validPoint(point))return plan;let a=stroke.last,delta=sub(point,a),length=norm(delta);while(length+EPS>=stroke.remaining&&length>EPS){const b=add(a,mul(delta,stroke.remaining/length));step(q(stroke.sample),q(b));stroke.sample=b;stroke.remaining=spacing();a=b;delta=sub(point,a);length=norm(delta)}
   stroke.remaining=Math.max(EPS,stroke.remaining-length);stroke.last=[...point];return sync()},
  end(){if(stroke&&dist(stroke.sample,stroke.last)>=1.5)step(stroke.sample,q(stroke.last));const refinements=stroke?.refinements;stroke=null;const next=sync();if(next.version===2&&!next.blueprint&&s.blueprint())return reset(next);if(refinements?.size){const refined=refineStory(next,refinements);if(refined!==next)return reset(refined)}return next},
  pendingChanges:()=>!!stroke?.refinements?.size,
  cancel(){if(!stroke)return plan;if(stroke.prior===plan){stroke=null;if(plan.version===2&&!plan.blueprint&&s.blueprint())return reset(plan);return plan}return reset(stroke.prior)},
  replace:reset,
  statistics:()=>({...s.stats})
 });
}
