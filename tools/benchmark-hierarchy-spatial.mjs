import {createOwnerBVH} from '../packages/view3d/hierarchy-spatial.js';
import {translatedBoundsClass} from '../packages/view3d/geometry-hierarchy-cut.js';
import assert from 'node:assert/strict';
const seed=123456;let s=seed;const r=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/2**32);
const percentile=(x,p)=>[...x].sort((a,b)=>a-b)[Math.min(x.length-1,Math.floor(x.length*p))];
for(const n of [81,1000,10000,50000]){
 const a=[];for(let i=0;i<n;i++){let x=r()*1400-700,y=r()*5,z=r()*1400-700;a.push({index:i,bounds:[x,y,z,x+2+r()*35,y+3+r()*45,z+2+r()*35]})}
 const start=performance.now(),tree=createOwnerBVH(a),build=performance.now()-start;
 for(const span of [70,350,1500]){const direct=[],bvh=[],counts=[],updates=[];for(let k=0;k<100;k++){
  const x=Math.sin(k*.05)*120,z=Math.cos(k*.04)*120;
  const planes=[[1,0,0,span/2-x],[-1,0,0,span/2+x],[0,1,0,1],[0,-1,0,70],[0,0,1,span/2-z],[0,0,-1,span/2+z]];
  const row=a[k%n],b=row.bounds.map((v,i)=>v+(i%3===0?5:0));row.bounds=b;let at=performance.now();tree.update(row.index,b);updates.push(performance.now()-at);
  at=performance.now();const flat=[];for(const q of a){const cls=translatedBoundsClass(q.bounds,0,0,0,planes);if(cls)flat.push({...q,cls})}direct.push(performance.now()-at);
  at=performance.now();const out=tree.query(planes);bvh.push(performance.now()-at);assert.deepEqual(out.visible,flat);counts.push([out.nodes,out.planes,out.visible.length])
 }
 console.log(JSON.stringify({owners:n,span,build: +build.toFixed(3),medianFlat:+percentile(direct,.5).toFixed(4),medianBVH:+percentile(bvh,.5).toFixed(4),p95Flat:+percentile(direct,.95).toFixed(4),p95BVH:+percentile(bvh,.95).toFixed(4),medianRefit:+percentile(updates,.5).toFixed(4),medianNodes:percentile(counts.map(x=>x[0]),.5),medianPlanes:percentile(counts.map(x=>x[1]),.5),medianVisible:percentile(counts.map(x=>x[2]),.5)}))}
}
