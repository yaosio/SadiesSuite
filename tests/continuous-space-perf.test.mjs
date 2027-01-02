import test from 'node:test';import assert from 'node:assert/strict';
import {spatial,segmentDistance,roadRectDistance,rect,closest,sub,dot,cross,EPS} from '../packages/model/continuous-space.js';
const random=()=>{let s=0xa5d13627;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/2**32}};
const oldSegment=(a,b,c,d)=>{const ab=sub(b,a),cd=sub(d,c),den=cross(ab,cd);if(Math.abs(den)>EPS){const t=cross(sub(c,a),cd)/den,u=cross(sub(c,a),ab)/den;if(t>=0&&t<=1&&u>=0&&u<=1)return 0}return Math.min(closest(a,c,d).distance,closest(b,c,d).distance,closest(c,a,b).distance,closest(d,a,b).distance)};
const oldRect=(r,t)=>{const local=p=>{const u=sub(p,t.center);return [dot(u,t.right),dot(u,t.front)]},a=local(r.a),b=local(r.b),[x,z]=t.half,corners=[[-x,-z],[x,-z],[x,z],[-x,z]];if([a,b].some(p=>Math.abs(p[0])<=x&&Math.abs(p[1])<=z))return 0;return Math.min(...corners.map((p,i)=>oldSegment(a,b,p,corners[(i+1)%4])))};
test('allocation-free distance-only kernels retain exact previous doubles, including shared vertices, tiny segments and degenerate segments',()=>{
 const rand=random(),point=()=>[(rand()-.5)*512,(rand()-.5)*512];
 for(let i=0;i<12000;i++){
  const a=point(),b=i%7===0?a:point(),c=i%11===0?b:point(),d=i%13===0?[c[0]+1e-7,c[1]-1e-7]:point();
  assert.equal(segmentDistance(a,b,c,d),oldSegment(a,b,c,d));
  const theta=rand()*Math.PI*2,box=rect(c,[Math.cos(theta),Math.sin(theta)],[-Math.sin(theta),Math.cos(theta)],[rand()*10,rand()*10]);
  assert.equal(roadRectDistance({a,b},box),oldRect({a,b},box));
 }
});
function baselineSpatial(step){const bins=new Map(),key=(x,z)=>x+':'+z,visit=(b,f)=>{for(let x=Math.floor(b[0]/step);x<=Math.floor(b[1]/step);x++)for(let z=Math.floor(b[2]/step);z<=Math.floor(b[3]/step);z++)f(key(x,z))};return {add(value,box){const a={value,box};visit(box,k=>{if(!bins.has(k))bins.set(k,[]);bins.get(k).push(a)});return a},remove(a){visit(a.box,k=>{const b=bins.get(k);if(!b)return;const i=b.indexOf(a);if(i>=0)b.splice(i,1);if(!b.length)bins.delete(k)})},query(box){const seen=new Set(),out=[];visit(box,k=>{for(const a of bins.get(k)??[])if(!seen.has(a)){seen.add(a);const b=a.box;if(b[0]<=box[1]&&b[1]>=box[0]&&b[2]<=box[3]&&b[3]>=box[2])out.push(a.value)}});return out}}}
test('numeric spatial bins preserve exact legacy order and duplicate semantics through repeated mixed edits and queries',()=>{
 const rnd=random(),box=step=>{const x=(rnd()-.5)*500,z=(rnd()-.5)*500,span=Math.min(15,step*3.5);return [x,x+rnd()*span,z,z+rnd()*span]};
 for(const step of [.25,3,6,16]){
  const a=baselineSpatial(step),b=spatial(step),handles=[];
  for(let i=0;i<350;i++){const q=box(step),value=i%19;handles.push([a.add(value,q),b.add(value,q)]);if(i>10&&i%3===0){const [x,y]=handles[Math.floor(rnd()*handles.length)];a.remove(x);b.remove(y)}const r=box(step);assert.deepEqual(b.query(r),a.query(r));assert.deepEqual(b.query(q),a.query(q))}
  // Shared values added under distinct handles remain duplicate results.
  const r=[-1,1,-1,1],x=a.add('same',r),y=b.add('same',r);a.add('same',r);b.add('same',r);assert.deepEqual(b.query(r),a.query(r));a.remove(x);b.remove(y);assert.deepEqual(b.query(r),a.query(r));
 }
});
