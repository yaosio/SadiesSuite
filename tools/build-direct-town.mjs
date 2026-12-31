import {createDirectEditor,emptyDirectPlan,loadDirectPlan,directPlacement} from '../packages/model/index.js';
import {writeFile} from 'node:fs/promises';
const e=createDirectEditor(emptyDirectPlan(12345));
const stroke=(brush,points)=>{e.begin(brush,points[0]);for(const p of points.slice(1))e.extend(p);return e.end({tap:points.length===1})};
const stamp=p=>stroke('building',[p]);
function house(anchor,cells){
 const old=e.snapshot().places.length,p=stamp(anchor).places.at(-1);if(p?.kind!=='house'||Number(p.id.slice(1))!==old)return;
 const t=directPlacement(p);
 for(const [x,z] of cells){
  const world=[p.anchor[0]+t.right[0]*x*2.5+t.front[0]*z*2.5,p.anchor[1]+t.right[1]*x*2.5+t.front[1]*z*2.5];
  stamp(world);
 }
}
// A human-composed little courtyard, using the exact public brushes.
// Paths and buildings are deliberate positions, not a hidden map.
stroke('path',[[-16,0],[-7,0],[-1,0],[6,1],[14,2]]);
stroke('path',[[-2,0],[-2,5],[-1,10],[5,12],[11,10]]);
stroke('path',[[6,1],[7,-4],[10,-8]]);
house([-12,-3.1],[[1,0],[2,0],[2,-1],[2,-2]]);
house([-12,3.5],[[1,0],[2,0]]);
house([1,-3.2],[[1,0],[1,-1],[1,-2]]);
house([1,4.3],[[1,0],[1,-1]]);
house([10,5.1],[[1,0],[1,-1]]);
house([11,-5.6],[[1,0],[2,0]]);
house([-6,10],[[1,0],[1,-1]]);
stroke('garden',[[-15,-7],[-11,-9],[-8,-10]]);
stroke('garden',[[-14,7],[-10,8],[-6,7]]);
stroke('garden',[[1,9],[3,9],[6,9]]);
stroke('garden',[[11,8],[14,8],[16,7]]);
stroke('garden',[[15,-1],[16,-4],[15,-8]]);
const p=e.snapshot();loadDirectPlan(p);
await writeFile(new URL('../content/examples/direct-town-v1.json',import.meta.url),JSON.stringify(p,null,2)+'\n');
console.log('Direct showcase:',p.roads.length,p.places.length,p.places.filter(p=>p.kind==='house').map(p=>[p.cells.length,!!p.link]));
