import {createDirectEditor,emptyDirectPlan,loadDirectPlan} from '../packages/model/index.js';
import {writeFile} from 'node:fs/promises';
const e=createDirectEditor(emptyDirectPlan(12345));
const stroke=(brush,points,houseId)=>{e.begin(brush,points[0],{houseId});for(const p of points.slice(1))e.extend(p);e.end();};
// A human-composed courtyard and streets, using the exact public brush.
// Paths define where the player wants travel, not a hidden town scaffold.
stroke('path',[[-16,0],[-7,0],[-1,0],[6,1],[14,2]]);
stroke('path',[[-2,0],[-2,5],[-1,10],[5,12],[11,10]]);
stroke('path',[[6,1],[7,-4],[10,-8]]);
stroke('building',[[-12,-3],[-7,-3]]);
stroke('building',[[-7,-3],[-7,-8]],'p0');
stroke('building',[[-12,3.5],[-8,3.5]]);
stroke('building',[[1,-3],[3,-4],[3,-8]]);
stroke('building',[[1,4.3],[5,5.5]]);
stroke('building',[[5,5.5],[5,8]],'p3');
stroke('building',[[10,5],[14,6]]);
stroke('building',[[11,-5],[14,-6]]);
stroke('building',[[-6,10],[-10,12]]);
stroke('garden',[[-15,-7],[-11,-9],[-8,-10]]);
stroke('garden',[[-14,7],[-10,8],[-6,7]]);
stroke('garden',[[1,9],[3,9],[6,9]]);
stroke('garden',[[11,8],[14,8],[16,7]]);
stroke('garden',[[15,-1],[16,-4],[15,-8]]);
const p=e.snapshot();loadDirectPlan(p);
await writeFile(new URL('../content/examples/direct-town-v1.json',import.meta.url),JSON.stringify(p,null,2)+'\n');
console.log('Direct showcase:',p.roads.length,p.places.length,p.places.filter(p=>p.kind==='house').map(p=>p.cells.length));
