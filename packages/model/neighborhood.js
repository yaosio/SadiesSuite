// One modest street composition, using the same house/path/garden recipes.
// Building is bounded, deterministic, and never replaces existing plots.
import {planNewHome} from './room-layout.js?v=0.17.30';
import {HOUSE_STYLES} from './house-styles.js?v=0.17.30';
import {MAX_TOWN_CELLS} from './toy-town.js?v=0.17.30';
const key=c=>[c.x,c.y,c.z].join(',');
const colors=['cream','coral','sage','azure','plum','ochre'];
const companion={cream:'sage',coral:'cream',sage:'cream',azure:'cream',plum:'cream',ochre:'cream'};
const dirs=[[1,0],[-1,0],[0,1],[0,-1]];
const rotate=(x,z,t)=>[x*[1,0,-1,0][t]+z*[0,1,0,-1][t],-x*[0,1,0,-1][t]+z*[1,0,-1,0][t]];
export function planToyNeighborhood(cells,anchor,seed,color){
 if(!Array.isArray(cells)||!anchor||![anchor.x,anchor.z].every(Number.isInteger)||!Number.isSafeInteger(seed)||seed<0||seed>4294967295||!colors.includes(color))throw Error('Invalid little street.');
 const occupied=new Map(cells.map(c=>[key(c),c]));
 const houseId='street'+seed+'_'+anchor.x+'_'+anchor.z;
 for(let attempt=0;attempt<4;attempt++){
  const turn=(seed+attempt)%4,at=(x,z,y=0)=>{const [dx,dz]=rotate(x,z,turn);return {x:anchor.x+dx,y,z:anchor.z+dz}};
  const additions=[];
  for(const z of [-1,0,1])additions.push({...at(0,z),color:'cream',seed,house:houseId+'_p'+(z+1),kind:'path',kit:4});
  for(const [i,side] of [-1,1].entries()){
   const style=HOUSE_STYLES[((seed>>>8)+i)%HOUSE_STYLES.length],s=(seed+Math.imul(i+1,7919))>>>0,paint=i?companion[color]:color;
   const room={...at(side,0),color:paint,seed:s,house:houseId+'_h'+i,kit:5,style};
   const plan=planNewHome(style==='townhouse'?[room,{...room,y:1}]:[room]);
   const [dx,dz]=rotate(-side,0,turn),entry=dx?'0:'+dx:'2:'+dz;
   plan.find(c=>c.y===0).entry=entry;
   additions.push(...plan);
   // A little side garden is a destination, not another random house.
   additions.push({...at(side,1),color:paint,seed:((s>>>2)*4+(i?0:1))>>>0,house:houseId+'_g'+i,kind:'garden',kit:4});
  }
  if(cells.length+additions.length>MAX_TOWN_CELLS)continue;
  if(additions.some(c=>Math.abs(c.x)>12||Math.abs(c.z)>12||occupied.has(key(c))))continue;
  if(additions.some(c=>!c.kind&&dirs.some(([dx,dz])=>{const n=occupied.get(key({...c,x:c.x+dx,z:c.z+dz}));return n&&!n.kind})))continue;
  return additions;
 }
 return null;
}
