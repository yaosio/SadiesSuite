import {createGrowthEditor,emptyGrowthPlan,loadGrowthPlan} from '../packages/model/index.js';
import {writeFileSync} from 'node:fs';
const editor=createGrowthEditor(emptyGrowthPlan(0x5ad1e));
function line(fn,n=60){const points=Array.from({length:n+1},(_,i)=>fn(i/n));editor.begin(points[0]);for(const p of points.slice(1))editor.extend(p);editor.end()}
// The example is a recording of a few continuous growth gestures, not
// hand-positioned objects or a separate example-only mesh pipeline.
line(t=>[-18+36*t,-2+4*Math.sin(t*Math.PI)]);
line(t=>[18-34*t,8+3*Math.sin(t*Math.PI*1.4)]);
line(t=>[-14+30*t,-12+2.8*Math.sin(t*Math.PI*1.8)]);
line(t=>[-16+2*Math.sin(t*Math.PI),-12+24*t]);
line(t=>[15+2.3*Math.sin(t*Math.PI),12-25*t]);
line(t=>[-18+36*t,-2+4*Math.sin(t*Math.PI)]);
const p=loadGrowthPlan(editor.snapshot());
writeFileSync(new URL('../content/examples/little-town-growth.json',import.meta.url),JSON.stringify(p,null,2)+'\n');
console.log(p.roads.length,'street segments,',p.places.length,'places,',p.places.filter(v=>v.kind==='house').length,'homes',editor.statistics());
