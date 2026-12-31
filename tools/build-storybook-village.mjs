// Compose a whole sample village from exactly the same public model APIs
// the child's toy uses. No additional mesh or content-specific renderer.
import {planToyNeighborhood,planNewHome,furnishPlannedFloor,buildToyTown,encodeProjectFile} from '../packages/model/index.js';
import {writeFileSync} from 'node:fs';
let cells=[];
const road=(x,z)=>({x,y:0,z,color:'cream',seed:0,house:'road_'+x+'_'+z,kind:'path',kit:4});
const addRoad=(x,z)=>{if(!cells.some(c=>c.x===x&&c.z===z&&c.y===0))cells.push(road(x,z))};
const addStreet=(x,z,seed,color)=>{
 const plan=planToyNeighborhood(cells,{x,z},seed,color);if(!plan)throw Error('No room for planned street');
 cells.push(...plan.map(c=>c.kind==='path'?{...c,seed:0}:c));
};
for(const [i,z] of [-6,-3,0,3,6].entries())addStreet(0,z,0x12340000+i*256,['sage','cream','azure','coral','ochre'][i]);
addStreet(5,-4,0x12340501,'azure');addStreet(-5,-4,0x12340701,'coral');
for(const sign of [-1,1])for(let x=1;x<=3;x++)addRoad(sign*x,-4);
// A larger villa opens onto a side lane and contains a real furnished
// common room, bedroom and bathroom.
const villa=planNewHome(Array.from({length:4},(_,i)=>({x:3+i%2,y:0,z:i>>1,color:'plum',style:'villa',kit:2,seed:0x7101122,house:'villa_square'})));
cells.push(...villa);
for(let x=1;x<=4;x++)addRoad(x,2);
for(const [x,z,seed] of [[2,-1,3],[-2,0,2],[2,4,0],[-2,4,1]])if(!cells.some(c=>c.x===x&&c.z===z&&c.y===0))cells.push({x,y:0,z,color:'sage',seed,house:'park_'+x+'_'+z,kind:'garden',kit:4});
// Furnish all planned storeys through the same reusable local planner.
const targets=cells.filter(c=>!c.kind&&c.roomUse),seen=new Set();
for(const c of targets){
 const k=c.house+':'+c.y;if(seen.has(k))continue;seen.add(k);
 cells=furnishPlannedFloor(cells,c,(c.seed+12345)>>>0);
}
const built=buildToyTown(cells);
writeFileSync(new URL('../content/examples/storybook-village-plan.json',import.meta.url),JSON.stringify({version:1,cells:built.cells},null,2)+'\n');
writeFileSync(new URL('../content/examples/sadies-storybook-village.sadie.txt',import.meta.url),encodeProjectFile("Sadie's Storybook Village",built.model));
console.log(built.cells.length+' plots, '+built.model.pieces.length+' editable primitives, '+built.cells.flatMap(c=>c.zones??[]).length+' furnished groups.');
