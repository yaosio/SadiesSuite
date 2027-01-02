// Public synthetic districts, never loaded from player storage. Up to the
// production record cap we validate the full semantic town. Beyond the cap,
// separately checked disjoint lots form a read-only renderer experiment.
import {emptyDirectPlan,loadDirectPlan,DIRECT_LIMITS,directDoor} from '../../packages/model/index.js?v=0.17.37';
const q=p=>p.map(n=>Math.round(n*1e6)/1e6);
const styles=['cottage','villa','townhouse'],colors=['cream','sage','coral','azure','plum','ochre'],assets=['oak-tree','pine-tree','garden-bench','garden-fountain','flower-pot'],SPACING=11.6,PER_LOT=9;
export const SCALE_LEVELS=Object.freeze([250,500,1000,2000,DIRECT_LIMITS.maxRecords,8000,16000]);
export const scaleCounts=plan=>{let houses=0,rooms=0,gardens=0,linked=0;for(const p of plan.places){if(p.kind==='house'){houses++;rooms+=p.cells.length+(p.upper?.length??0);if(p.link)linked++}else gardens++}return {records:rooms+gardens+plan.roads.length,houses,rooms,gardens,roads:plan.roads.length,linked}};
export function makeScaleTown(records){
 if(!Number.isSafeInteger(records)||records<1||records>16000)throw Error('Invalid scale-test size');
 const lots=Math.ceil(records/PER_LOT),side=Math.ceil(Math.sqrt(lots)),seed=8128,shards=[];let remaining=records,nextRoad=0,nextPlace=0,shard={roads:[],places:[],count:0};
 function flush(){if(shard.count){shards.push(loadDirectPlan({...emptyDirectPlan(seed),roads:shard.roads,places:shard.places,nextRoad,nextPlace}));shard={roads:[],places:[],count:0}}}
 for(let i=0;i<lots;i++){
  const count=Math.min(PER_LOT,remaining);if(shard.count+count>DIRECT_LIMITS.maxRecords)flush();const x=(i%side-(side-1)/2)*SPACING,z=(Math.floor(i/side)-(side-1)/2)*SPACING,roomCount=Math.min(4,count),roadCount=Math.max(0,count-roomCount-1),roadStart=nextRoad;
  for(let j=0;j<roadCount;j++)shard.roads.push({id:'r'+nextRoad++,a:q([x-SPACING/2+j*SPACING/4,z+2.25]),b:q([x-SPACING/2+(j+1)*SPACING/4,z+2.25]),family:roadStart});
  const house={id:'p'+nextPlace++,kind:'house',anchor:q([x,z]),yaw:0,style:styles[i%3],color:colors[i%6],variant:i%6,cells:roomCount>=2?[[0,0],[1,0]]:[[0,0]],upper:roomCount>=3?roomCount===4?[[0,0,1],[1,0,1]]:[[0,0,1]]:[]};
  if(roadCount>=3){house.entry={cell:[0,0],face:'2:1'};const d=directDoor(house);let link=null,best=Infinity;for(const r of shard.roads.slice(-roadCount)){const dx=d.approach[0]-Math.max(r.a[0],Math.min(r.b[0],d.approach[0])),distance=Math.hypot(dx,d.approach[1]-r.a[1]);if(distance<best){best=distance;link=r.id}}if(best<=.65)house.link=link;else delete house.entry}
  shard.places.push(house);if(count>roomCount)shard.places.push({id:'p'+nextPlace++,kind:'garden',anchor:q([x+5,z-3.4]),yaw:0,scale:1,asset:assets[i%assets.length]});
  shard.count+=count;remaining-=count;
 }flush();
 const plan=shards.length===1?shards[0]:Object.freeze({...emptyDirectPlan(seed),roads:Object.freeze(shards.flatMap(p=>p.roads)),places:Object.freeze(shards.flatMap(p=>p.places)),nextRoad,nextPlace});
 const counts=scaleCounts(plan);if(counts.records!==records)throw Error('Incorrect generated record count');
 return {plan,counts,legal:records<=DIRECT_LIMITS.maxRecords,verifiedShards:shards.length}
}
