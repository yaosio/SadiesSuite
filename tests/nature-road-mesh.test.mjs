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

test('Nature join coverage keeps shallow turns, nonidentical endpoints and T junctions',async()=>{
 const {createNatureContext}=await import('../packages/model/nature-context.js');
 const THREE=await import('../vendor/three.module.min.js');
 const context={...createRoadGeometry(),edge:{},paving:{}},seed=1;
 const fixture=roads=>createNatureContext().project({type:'direct-town',version:3,seed,nextRoad:roads.length,nextPlace:0,roads,places:[]},0).plan.roads;
 const roads=(...pairs)=>pairs.map(([a,b],i)=>({id:'r'+i,a,b}));
 const cases=[
  {roads:roads([[0,0],[2,0]],[[2,0],[4,.15]]),joins:[1,2,0,1]},
  {roads:roads([[0,0],[2,0]],[[2.04,.025],[4,.025]]),joins:[1,1,1,1]},
  {roads:roads([[0,0],[2,0]],[[2,0],[4,0]],[[2,0],[2,2]]),joins:[1,2,0,1,0,1]},
  {roads:roads([[0,0],[2,0]],[[2,0],[2.25,0]]),joins:[1,2,0,1]},
 ];
 // Top-face triangles in world coordinates, ignoring side walls/height.
 const triangles=(r)=>{
  const mid=r.a.map((a,i)=>(a+r.b[i])*.5),out=[];
  for(const e of buildPathEntries(r,mid,context)){if(e.material!==context.paving)continue;const a=e.geometry.attributes.position,idx=e.geometry.index.array;
   for(let i=0;i<idx.length;i+=3){const pts=[idx[i],idx[i+1],idx[i+2]].map(j=>{const v=new THREE.Vector3().fromBufferAttribute(a,j).applyMatrix4(e.matrix);return [v.x+mid[0],v.z+mid[1]]});
    if(Math.abs(cross(pts[0],pts[1],pts[2]))>1e-9)out.push(pts)
   }
  }return out
 };
 function cross(a,b,p){return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])}
 const covers=(tri,p)=>tri.some(([a,b,c])=>{const s=[cross(a,b,p),cross(b,c,p),cross(c,a,p)];return s.every(v=>v>=-1e-8)||s.every(v=>v<=1e-8)});
 for(const c of cases){const projected=fixture(c.roads);assert.deepEqual(projected.flatMap(r=>[r.joinA,r.joinB]),c.joins);
  const mesh=projected.flatMap(triangles);
  // sample the inner continuous capsule invariant; conservative radius
  // excludes tiny polygon-vs-circle discrepancies at the outer rim.
  for(let x=1.5;x<2.5;x+=.015)for(let y=-.49;y<.49;y+=.015){
   const inCapsule=c.roads.some(({a,b})=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.min(1,Math.max(0,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)<.495});
   if(inCapsule)assert.ok(covers(mesh,[x,y]),'uncovered path interior '+JSON.stringify([c.joins,x,y]))
  }
 }
});
