import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoadGeometry,buildPathEntries} from '../packages/view3d/direct-render-parts.js';
test('connected straight segments omit hidden end caps while keeping exact width',()=>{
 const context={...createRoadGeometry(),edge:{},paving:{}};
 const count=r=>buildPathEntries(r,[(r.a[0]+r.b[0])/2,0],context).reduce((n,e)=>n+e.geometry.index.count/3,0);
 let ordinary=0,joined=0;for(let i=0;i<100;i++){const r={a:[1.55*i,0],b:[1.55*(i+1),0]};ordinary+=count(r);joined+=count({...r,joinA:i?0:1,joinB:i===99?1:0})}
 assert.equal(ordinary,15600);assert.equal(joined,1344);assert.ok(joined<ordinary*.1);
});

test('ordinary renderer culls only buried straight road caps and reuses untouched records',async()=>{
 const {createStraightRoadJoinProjector,deriveStraightRoadJoins}=await import('../packages/view3d/direct-render-parts.js');
 const r=(id,a,b)=>({id,a,b}),a=r('r0',[0,0],[2,0]),b=r('r1',[2,0],[4,0]),c=r('r2',[4,0],[6,0]),far=r('r3',[20,20],[22,20]);
 const projector=createStraightRoadJoinProjector(),raw=[a,b,c,far],joined=projector.project(raw);
 assert.equal(joined[0].joinB,0);assert.equal(joined[1].joinA,0);assert.equal(joined[1].joinB,0);assert.equal(joined[2].joinA,0);assert.equal(joined[3],far);
 assert.equal(a.joinB,undefined);assert.equal(projector.project(raw),joined);
 const turn=r('r4',[6,0],[6,2]),extended=projector.project([...raw,turn]);assert.equal(extended[0],joined[0]);assert.equal(extended[1],joined[1]);assert.equal(extended[2].joinB,undefined);
 const branch=r('r5',[2,0],[2,2]),withBranch=projector.project([...raw,turn,branch]);assert.equal(withBranch[0].joinB,undefined);assert.equal(withBranch[1].joinA,undefined);assert.equal(withBranch[1].joinB,0);
 assert.deepEqual(withBranch,deriveStraightRoadJoins([...raw,turn,branch]));
 const restored=projector.project(raw);assert.deepEqual(restored,joined);assert.equal(restored[3],far);
 const short=r('r6',[6,0],[6.32,0]);assert.equal(projector.project([...raw,short])[2].joinB,undefined);
});
