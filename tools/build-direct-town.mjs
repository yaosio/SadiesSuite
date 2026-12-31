import {createDirectEditor,emptyDirectPlan,loadDirectPlan,directPlacement,directWorld} from '../packages/model/index.js';
import {writeFile} from 'node:fs/promises';
const e=createDirectEditor(emptyDirectPlan(12345));
const stroke=(brush,points,opts={})=>{e.begin(brush,points[0],opts);for(const p of points.slice(1))e.extend(p);return e.end({tap:points.length===1})};
const stamp=p=>stroke('building',[p]);
function house(anchor,cells,levels=0){
 const old=new Set(e.snapshot().places.map(p=>p.id)),result=stamp(anchor),p=result.places.find(p=>!old.has(p.id)&&p.kind==='house');if(!p)return;
 const t=directPlacement(p);
 for(const [x,z] of cells){
  // Deliberate drag from this house to add one straight, connected room
  // even if the nearby street bends. Other stamps follow the street.
  const target=[p.anchor[0]+t.right[0]*x*2.5+t.front[0]*z*2.5,p.anchor[1]+t.right[1]*x*2.5+t.front[1]*z*2.5];
  stroke('building',[p.anchor,target],{houseId:p.id});
 }
 for(let i=0;i<levels;i++)stroke('building',[p.anchor],{houseId:p.id,cell:[0,0],roof:true});
}
// Human-directed street and curved row, plus deliberately joined straight
// houses and a few stacked floors. Actual public gestures only.
stroke('path',[[-16,0],[-7,0],[-1,0],[6,1],[14,2]]);
stroke('path',[[-2,0],[-2,5],[-1,10],[5,12],[11,10]]);
stroke('path',[[6,1],[7,-4],[10,-8]]);
house([-12,-3.1],[[1,0],[2,0],[2,-1]],1);
house([-12,3.5],[[1,0]],0);
house([1,-3.2],[[1,0],[1,-1]],2);
house([1,4.3],[[1,0],[1,-1]],0);
house([10,5.1],[],1);
house([11,-5.6],[],0);
house([-6,10],[],0);
stroke('path',[[14,2],[17,4],[19,7],[20,11],[19,15]]);
stamp([16,6]);stamp([16.7,10]);stamp([15.8,14]);
// A connected, genuinely curved two-room house follows a bending street.
stroke('path',[[6,-15],[14,-15],[19,-13.5],[24,-10]]);
const curved=stamp([12,-12]).places.filter(p=>p.kind==='house').at(-1);
if(curved)stamp(directWorld(curved,-2.5,0));
stroke('garden',[[-15,-7],[-11,-9],[-8,-10]]);
stroke('garden',[[-14,7],[-10,8],[-6,7]]);
stroke('garden',[[1,9],[3,9],[6,9]]);
stroke('garden',[[11,8],[14,8],[16,7]]);
stroke('garden',[[15,-1],[16,-4],[15,-8]]);
const p=e.snapshot();loadDirectPlan(p);
await writeFile(new URL('../content/examples/direct-town-v1.json',import.meta.url),JSON.stringify(p,null,2)+'\n');
console.log('Direct showcase:',p.roads.length,p.places.length,p.places.filter(p=>p.kind==='house').map(p=>[p.cells.length,p.upper?.length??0,!!p.link]));
