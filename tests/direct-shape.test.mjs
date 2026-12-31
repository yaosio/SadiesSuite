import test from 'node:test';import assert from 'node:assert/strict';
import {createDirectEditor,emptyDirectPlan,loadDirectPlan,directWorld,directLocal,directPlacement,directRoomRect,directDoor,directCellYaw,arcPoint,arcInverse,arcSafe,arcBounds,buildDirectAssetDetails} from '../packages/model/index.js';
import {bendGeometry} from '../packages/view3d/direct-warp.js';
import * as THREE from '../vendor/three.module.min.js';
const stroke=(e,b,a,c,o={})=>{assert.ok(e.begin(b,a,o));if(c)e.extend(c);return e.end({tap:!c})};
const house=(cells,bend=0)=>({kind:'house',id:'p0',anchor:[2,-3],yaw:.6,style:'cottage',color:'cream',variant:0,cells,...(bend?{bend}:{})});
const plan=p=>loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:p.length,nextRoad:0,roads:[],places:p});
const near=(a,b,e=1e-5)=>Math.hypot(a[0]-b[0],a[1]-b[1])<e;
test('injective circular-strip maps round trip and exact oriented collision envelopes enclose actual warped points',()=>{
 for(const k of [-.12,0,.12]){const p=house([[0,0],[1,0],[2,0],[2,1]],k);assert.ok(arcSafe(p.cells,k));
  for(const cell of p.cells){const r=directRoomRect(p,cell,true);
   for(let i=0;i<=10;i++)for(let j=0;j<=10;j++){const x=cell[0]*2.5-1.5+i*.3,z=cell[1]*2.5-1.72+j*.344,w=directWorld(p,x,z);assert.ok(near(directLocal(p,w),[x,z]));const d=w.map((v,i)=>v-r.center[i]);assert.ok(Math.abs(d[0]*r.right[0]+d[1]*r.right[1])<=r.half[0]+1e-7);assert.ok(Math.abs(d[0]*r.front[0]+d[1]*r.front[1])<=r.half[1]+1e-7)}
  }
 }
 assert.throws(()=>plan([house([[0,0],[1,0]],.4)]),/Invalid building bend/);
});
test('connected pieces really bend to the next street tangent while keeping the actual original doorstep',()=>{
 const e=createDirectEditor(emptyDirectPlan(1));e.begin('path',[-8,0]);e.extend([0,0]);e.extend([5,1.5]);e.extend([10,5]);e.end();
 const first=stroke(e,'building',[-2,3]).places[0],door=directDoor(first);
 const grown=stroke(e,'building',directWorld(first,-2.5,0)),p=grown.places[0];
 assert.equal(grown.places.length,1);assert.equal(p.cells.length,2);assert.ok(Math.abs(p.bend)>.03);assert.ok(Math.abs(directCellYaw(p,[-1,0])-directCellYaw(p,[0,0]))>.18);assert.equal(p.link,first.link);assert.ok(near(door.approach,directDoor(p).approach,.002));assert.deepEqual(loadDirectPlan(grown),grown);
 assert.ok(buildDirectAssetDetails(p,{furnished:true}).cells.length>=2);
});
test('edge grips stretch real cells, bend the continuous shape, then move a whole house without changing its other geometry',()=>{
 const e=createDirectEditor(emptyDirectPlan(4));let p=stroke(e,'building',[0,0]).places[0];p=stroke(e,'building',[0,0],[2.5,0],{houseId:p.id}).places[0];
 const first=e.snapshot(),start=directWorld(p,3.75,0),grown=stroke(e,'shape',start,[start[0]+5,start[1]],{houseId:p.id,shapeMode:'edge',edge:{axis:0,sign:1}});
 p=grown.places[0];assert.equal(p.cells.length,4);assert.equal(p.id,first.places[0].id);assert.deepEqual(p.anchor,first.places[0].anchor);
 const fixed=directWorld(p,-1.25,0),grip=directWorld(p,8.75,0);
 const curved=stroke(e,'shape',grip,[grip[0],grip[1]+2.1],{houseId:p.id,shapeMode:'edge',edge:{axis:0,sign:1}});p=curved.places[0];assert.ok(Math.abs(p.bend)>.02);assert.ok(near(fixed,directWorld(p,-1.25,0),.002));assert.deepEqual(p.cells,grown.places[0].cells);
 const moved=stroke(e,'shape',p.anchor,[p.anchor[0]+5,p.anchor[1]+4],{houseId:p.id,shapeMode:'move'});assert.equal(moved.places[0].bend,p.bend);assert.deepEqual(moved.places[0].cells,p.cells);assert.ok(near(moved.places[0].anchor,[p.anchor[0]+5,p.anchor[1]+4]));
 e.replace(curved);assert.deepEqual(e.snapshot(),curved);e.replace(first);assert.deepEqual(e.snapshot(),first);
});
test('move collision cannot move an existing house through another; cancel restores exact prior town',()=>{
 const p=house([[0,0],[1,0]],.1),other={...house([[0,0]]),id:'p1',anchor:[12,0]},initial=plan([p,other]),e=createDirectEditor(initial);
 const r=stroke(e,'shape',p.anchor,other.anchor,{houseId:'p0',shapeMode:'move'});assert.deepEqual(r,initial);
 e.begin('shape',p.anchor,{houseId:p.id,shapeMode:'move'});e.extend([-8,-8]);assert.notDeepEqual(e.snapshot(),initial);assert.deepEqual(e.cancel(),initial);
});
test('bent ground splits retain the same mapped positions; v2 migration retains old geometry and counters',()=>{
 const p=house([[0,0],[1,0],[2,0]],.09),initial=plan([p]),e=createDirectEditor(initial);
 const r=stroke(e,'erase',directWorld(p,2.5,0));assert.equal(r.places.length,2);for(const h of r.places)for(const c of h.cells)assert.ok(near(directWorld(h,c[0]*2.5,c[1]*2.5),directWorld(p,c[0]*2.5,c[1]*2.5)));
 assert.deepEqual(loadDirectPlan(r),r);
 const old={...initial,version:2,places:[house([[0,0],[1,0]])]},m=loadDirectPlan(old);assert.equal(m.version,3);assert.equal(m.nextPlace,old.nextPlace);assert.deepEqual(m.places,old.places)
});
test('warped real triangle meshes share the boundary between adjacent floors and preserve finite normals/UVs',()=>{
 const g=new THREE.BoxGeometry(2.5,.16,2.5),a=bendGeometry(g,new THREE.Matrix4(),.12),b=bendGeometry(g,new THREE.Matrix4().makeTranslation(2.5,0,0),.12);
 const seam=geo=>{const p=geo.getAttribute('position'),set=new Set();for(let i=0;i<p.count;i++){const [x,z]=arcInverse(.12,p.getX(i),p.getZ(i));if(Math.abs(x-1.25)<1e-5)set.add([p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(6)).join(','));assert.ok(Number.isFinite(p.getX(i))&&Number.isFinite(p.getZ(i)))}return set};
 assert.deepEqual(seam(a),seam(b));assert.ok(seam(a).size>=4);for(const geo of [a,b]){const n=geo.getAttribute('normal');assert.equal(n.count,geo.getAttribute('uv').count);for(let i=0;i<n.count;i++)assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<1e-5);geo.dispose()}g.dispose();
});
test('local shape preview passes independent full replay at every accepted point, keeps other owner records immutable, and commits once',()=>{
 const e=createDirectEditor(emptyDirectPlan(91));stroke(e,'path',[-10,0],[10,0]);const h=stroke(e,'building',[0,4]).places[0];stroke(e,'building',[12,8]);stroke(e,'garden',[9,-4]);const prior=e.snapshot(),other=prior.places.filter(p=>p.id!==h.id);
 assert.ok(h.link);assert.ok(e.begin('shape',h.anchor,{houseId:h.id,shapeMode:'move'}));
 for(let i=1;i<=24;i++){
  const q=e.extend([h.anchor[0]+i*.22,h.anchor[1]+i*.13]);assert.deepEqual(loadDirectPlan(q),q,'full validator agrees with localized preview');
  for(const p of other)assert.equal(q.places.find(v=>v.id===p.id),p,'unchanged owners keep reference identity');
  const n=q.roads.length+q.places.reduce((s,p)=>s+(p.kind==='house'?p.cells.length+(p.upper?.length??0):1),0);assert.equal(e.statistics().records,n);
 }
 const final=e.end();assert.deepEqual(loadDirectPlan(final),final);assert.deepEqual(final.roads.filter(r=>!r.autoFor),prior.roads.filter(r=>!r.autoFor));
 e.replace(prior);const restored=e.snapshot();assert.equal(e.begin('shape',h.anchor,{houseId:h.id,shapeMode:'move'}),true);e.extend([h.anchor[0]+3,h.anchor[1]+6]);assert.equal(e.cancel(),restored);
});
