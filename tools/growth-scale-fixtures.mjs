import assert from 'node:assert/strict';
import {createGrowthEditor,emptyGrowthPlan,loadGrowthPlan} from '../packages/model/index.js';
export function growthScaleFixture(large) {
 const e=createGrowthEditor(emptyGrowthPlan(42));const strokes=[];
 if(large){for(let j=0;j<17;j++){let z=-48+j*6;strokes.push(Array.from({length:121},(_,i)=>[-49+i*98/120,z+2*Math.sin(.09*i)]))}for(let j=0;j<18;j++){let x=-51+j*6;strokes.push(Array.from({length:121},(_,i)=>[x+2*Math.sin(.08*i),-49+i*98/120]))}}
 else for(let j=0;j<12;j++)strokes.push(Array.from({length:61},(_,i)=>[-25+i*.8,-32+j*6+3*Math.sin(i*.12)]));
 for(const pts of strokes){e.begin(pts[0]);for(const p of pts.slice(1))e.extend(p);e.end()}
 const p=e.snapshot();assert.deepEqual(loadGrowthPlan(p),p);return p
}
