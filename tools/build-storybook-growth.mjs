import {createGrowthEditor,emptyGrowthPlan,loadGrowthPlan} from '../packages/model/index.js';
import {writeFile} from 'node:fs/promises';
const editor=createGrowthEditor(emptyGrowthPlan(12345,2));
// The example uses normal brush strokes, not a manual prebuilt map.
const strokes=[[[0,0],[12,0]],[[0,-1],[-15,0]],[[0,0],[0,-18]],[[0,0],[0,18]],[[15,0],[23,12]],[[0,-15],[17,-18]],[[-10,0],[-20,14]],[[-15,0],[-25,-12]],[[-27,0],[-32.7,-.7],[-26.2,8.1]],[[-32.7,-.7],[-31,-3.5],[-25,-12]]];
for(const points of strokes){editor.begin(points[0]);for(const p of points.slice(1))editor.extend(p);editor.end()}
for(const points of strokes){editor.begin(points[0]);for(const point of points.slice(1))editor.extend(point);editor.end()}
const p=editor.snapshot();loadGrowthPlan(p);
await writeFile(new URL('../content/examples/storybook-growth-v2.json',import.meta.url),JSON.stringify(p,null,2)+'\n');
console.log('Storybook',p.roads.length,p.places.length,p.places.filter(x=>x.kind==='house').length);
