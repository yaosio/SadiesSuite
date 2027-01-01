import {pathToFileURL,fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
const root=resolve(process.env.SUITE_ROOT??fileURLToPath(new URL('../',import.meta.url)));
const {buildHouseholdObject,loadDirectPlan,cageRecord}=await import(pathToFileURL(resolve(root,'packages/model/index.js')).href);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),median=x=>[...x].sort((a,b)=>a-b)[Math.floor(x.length/2)];
const assets=['oak-tree','garden-fountain','garden-bench','market-stall','storybook-racer','mushroom-patch','kitchen-cabinet','bed','blossom-tree','garden-lantern'];
let start=performance.now(),objects=[];
for(let round=0;round<25;round++)for(const a of assets)objects.push(buildHouseholdObject(a).model);
console.log(JSON.stringify({operation:'catalog',objects:objects.length,ms:performance.now()-start,hash:hash(objects)}));objects=null;
const places=[],roads=[],styles=['cottage','villa','townhouse'],colors=['cream','sage','coral','azure','plum','ochre'];
for(let z=0;z<5;z++)for(let x=0;x<6;x++){
 const i=z*6+x,n=process.env.LARGE?49+i:16+(i%6)*2,w=process.env.LARGE?7:5,cells=Array.from({length:n},(_,j)=>[j%w,Math.floor(j/w)]);
 const upper=Array.from({length:process.env.LARGE?20+i%15:3+i%10},(_,j)=>[i%5,0,j+1]);
 places.push({id:'p'+i,kind:'house',anchor:[-100+x*37,-96+z*45],yaw:0,style:styles[i%3],color:colors[i%6],variant:i%6,cells,upper});
}
start=performance.now();const one=loadDirectPlan({type:'direct-town',version:3,seed:23,nextRoad:0,nextPlace:places.length,roads,places}),caged=loadDirectPlan({...one,places:one.places.map(cageRecord)});console.log(JSON.stringify({operation:'cold',houses:places.length,rooms:places.reduce((n,p)=>n+p.cells.length+p.upper.length,0),ms:performance.now()-start,hash:hash(caged)}));
let p=caged,times=[];for(let i=0;i<8;i++){start=performance.now();p=loadDirectPlan({...p,places:[...p.places]});times.push(performance.now()-start)}
console.log(JSON.stringify({operation:'replay',ms:median(times),times,hash:hash(p)}));
