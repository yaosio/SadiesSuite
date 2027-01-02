import {loadDirectPlan,cageRecord} from '../../packages/model/index.js?v=0.17.36';
// Deterministic public workload; no player data or storage is read.
export function makeBenchmarkTown(){
 const places=[],roads=[],styles=['cottage','villa','townhouse'],colors=['cream','sage','coral','azure','plum','ochre'],garden=['oak-tree','pine-tree','garden-bench','garden-fountain','flower-pot'];
 const add=obj=>places.push({id:'p'+places.length,...obj}),road=(a,b)=>roads.push({id:'r'+roads.length,a,b});
 add({kind:'house',anchor:[-40,-108],yaw:0,style:'villa',color:'cream',variant:1,cells:Array.from({length:33},(_,i)=>[i,0]),upper:[3,10,17,24,30].flatMap((x,i)=>Array.from({length:20+i*3},(_,j)=>[x,0,j+1]))});
 for(let row=0;row<6;row++)for(let col=0;col<7;col++){
  const i=row*7+col,x=-84+col*28,z=-60+row*25,n=4+i%4,cells=Array.from({length:n},(_,j)=>[j%4,Math.floor(j/4)]);
  add({kind:'house',anchor:[x,z],yaw:0,style:styles[i%3],color:colors[i%6],variant:i%6,cells,upper:i%3===0?Array.from({length:4+i%7},(_,j)=>[0,0,j+1]):[]});
  for(let k=0;k<2;k++)add({kind:'garden',anchor:[x+13+k*3,z+1],yaw:0,scale:1,asset:garden[(i+k)%garden.length]})
 }
 for(let row=0;row<6;row++){const z=-52+row*25;for(let x=-90;x<96;x+=3)road([x,z],[x+3,z])}
 for(let z=-52;z<73;z+=2.5)road([-90,z],[-90,z+2.5]);
 const p=loadDirectPlan({type:'direct-town',version:3,seed:12345,nextRoad:roads.length,nextPlace:places.length,roads,places});return loadDirectPlan({...p,places:[cageRecord(p.places[0]),...p.places.slice(1)]})
}
export function benchmarkCounts(p){return {houses:p.places.filter(x=>x.kind==='house').length,rooms:p.places.reduce((n,h)=>n+(h.kind==='house'?h.cells.length+(h.upper?.length??0):0),0),gardens:p.places.filter(x=>x.kind==='garden').length,roads:p.roads.length}}
