import test from 'node:test';import assert from 'node:assert/strict';
import {createDirectEditor,emptyDirectPlan,loadDirectPlan,directWorld,directLocal,directPlacement,directRoomRect,directDoor,directRoofCellAt,directCellYaw,arcPoint,arcInverse,arcSafe,arcBounds,buildDirectAssetDetails} from '../packages/model/index.js';
import {bendGeometry,elasticPoint,updateBentGeometry} from '../packages/view3d/direct-warp.js';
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
test('edge pulls stretch real cells, bend the continuous shape, then move a whole house without changing its other geometry',()=>{
 const e=createDirectEditor(emptyDirectPlan(4));let p=stroke(e,'building',[0,0]).places[0];p=stroke(e,'building',[0,0],[2.5,0],{houseId:p.id}).places[0];
 const first=e.snapshot(),start=directWorld(p,3.75,0),grown=stroke(e,'shape',start,[start[0]+5,start[1]],{houseId:p.id,shapeMode:'edge',edge:{axis:0,sign:1}});
 p=grown.places[0];assert.equal(p.cells.length,4);assert.equal(p.id,first.places[0].id);assert.deepEqual(p.anchor,first.places[0].anchor);
 const fixed=directWorld(p,-1.25,0),grip=directWorld(p,8.75,0);
 const curved=stroke(e,'shape',grip,[grip[0],grip[1]+2.1],{houseId:p.id,shapeMode:'edge',edge:{axis:0,sign:1}});p=curved.places[0];assert.ok(Math.abs(p.bend)>.02);assert.ok(near(fixed,directWorld(p,-1.25,0),.002));assert.deepEqual(p.cells,grown.places[0].cells);
 const moved=stroke(e,'shape',p.anchor,[p.anchor[0]+5,p.anchor[1]+4],{houseId:p.id,shapeMode:'move'});assert.equal(moved.places[0].bend,p.bend);assert.deepEqual(moved.places[0].cells,p.cells);assert.ok(near(moved.places[0].anchor,[p.anchor[0]+5,p.anchor[1]+4]));
 e.replace(curved);assert.deepEqual(e.snapshot(),curved);e.replace(first);assert.deepEqual(e.snapshot(),first);
});
test('blocked move advances toward the finger only as far as checked space allows; cancel restores exact prior town',()=>{
 const p=house([[0,0],[1,0]],.1),other={...house([[0,0]]),id:'p1',anchor:[12,0]},initial=plan([p,other]),e=createDirectEditor(initial);
 const r=stroke(e,'shape',p.anchor,other.anchor,{houseId:'p0',shapeMode:'move'});assert.notDeepEqual(r,initial);assert.ok(near(r.places[1].anchor,other.anchor));assert.ok(Math.hypot(r.places[0].anchor[0]-other.anchor[0],r.places[0].anchor[1]-other.anchor[1])<Math.hypot(p.anchor[0]-other.anchor[0],p.anchor[1]-other.anchor[1]));assert.deepEqual(loadDirectPlan(r),r);e.replace(initial);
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
test('indexed live curvature updates reproduce freshly generated geometry and retain the exact shared tessellation',()=>{
 const source=new THREE.BoxGeometry(5,.3,2.5),matrix=new THREE.Matrix4().makeTranslation(2.5,.15,0),live=bendGeometry(source,matrix,.02),index=live.index,uv=live.getAttribute('uv'),position=live.getAttribute('position');
 assert.ok(index.count>position.count);const initialTriangles=index.count/3;
 for(const k of [.04,-.05,.11,-.08]){
  assert.ok(updateBentGeometry(live,source,matrix,k,null));const fresh=bendGeometry(source,matrix,k);
  assert.equal(live.index,index);assert.equal(live.getAttribute('uv'),uv);assert.equal(live.getAttribute('position'),position);assert.equal(fresh.index.count/3,initialTriangles);
  assert.deepEqual(live.index.array,fresh.index.array);assert.deepEqual(position.array,fresh.getAttribute('position').array);assert.deepEqual(live.getAttribute('normal').array,fresh.getAttribute('normal').array);
  for(let i=0;i<position.count;i++){const point=new THREE.Vector3().fromBufferAttribute(position,i);assert.ok(live.boundingBox.containsPoint(point));assert.ok(live.boundingSphere.center.distanceTo(point)<=live.boundingSphere.radius+1e-6)}fresh.dispose();
 }
 assert.equal(updateBentGeometry(live,source,new THREE.Matrix4(),.04,null),false);assert.equal(updateBentGeometry(live,source,matrix,0,null),false);
 live.dispose();source.dispose();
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

test('elastic pull preview follows the finger between complete checked rooms without changing the saved room count',()=>{
 const e=createDirectEditor(emptyDirectPlan(1)),p=stroke(e,'building',[0,0]).places[0],prior=e.snapshot();
 assert.ok(e.begin('shape',[1.25,0],{houseId:p.id,shapeMode:'edge',shapeIntent:'stretch',edge:{axis:0,sign:1,cell:[0,0]}}));
 const q=e.extend([1.95,0]),v=e.visualPreview();assert.equal(q.places[0].cells.length,1);assert.ok(Math.abs(v.residual-.7)<.06);assert.deepEqual(q,prior);
 const grown=e.extend([2.85,0]),g=e.visualPreview();assert.equal(grown.places[0].cells.length,2);assert.ok(Math.abs(g.end+g.residual-2.85)<.06);assert.deepEqual(loadDirectPlan(grown),grown);
 assert.equal(e.end().places[0].cells.length,2);assert.equal(e.visualPreview(),null);
});
test('a blocked next strip cannot elastically extend through another house; a recessed wall pulls its own exposed run',()=>{
 const a={...house([[0,0]]),anchor:[0,0],yaw:0},b={...a,id:'p1',anchor:[3.5,0]},e=createDirectEditor(plan([a,b]));e.begin('shape',[1.25,0],{houseId:a.id,shapeMode:'edge',shapeIntent:'stretch',edge:{axis:0,sign:1,cell:[0,0]}});e.extend([2,0]);assert.equal(e.visualPreview().residual,0);assert.equal(e.end().places[0].cells.length,1);
 const h={...house([[0,0],[1,0],[1,1]]),anchor:[0,0],yaw:0},x=createDirectEditor(plan([h]));const r=stroke(x,'shape',[1.25,2.5],[-1.25,2.5],{houseId:h.id,shapeMode:'edge',shapeIntent:'stretch',edge:{axis:0,sign:-1,cell:[1,1]}});assert.ok(r.places[0].cells.some(c=>c[0]===0&&c[1]===1));assert.ok(!r.places[0].cells.some(c=>c[0]===-1));
});
test('continuous roof click resolves actual touched column, not a shared roof mesh owner',()=>{
 const p=house([[0,0],[1,0],[2,0]],.04);
 for(const x of [0,2.5,5])assert.deepEqual(directRoofCellAt(p,[x,0],0),[x/2.5,0]);
 const h={...p,upper:[[0,0,1]]};assert.deepEqual(directRoofCellAt(h,[4.8,.1],0),[2,0]);assert.deepEqual(directRoofCellAt(h,[.2,0],1),[0,0]);
});
test('elastic deformation fixes the inner seam, follows the pulled edge and stays monotone',()=>{
 const visual={axis:0,sign:1,end:3.75,residual:1.1,crossMin:-1.25,crossMax:1.25,openMin:true,openMax:true};
 assert.deepEqual(elasticPoint([1.25,1,0],[1,0,0],visual).position,[1.25,1,0]);
 const outer=elasticPoint([3.75,1,0],[1,0,0],visual);assert.ok(Math.abs(outer.position[0]-4.85)<1e-8);
 let previous=-Infinity;for(let i=0;i<=100;i++){const p=elasticPoint([1.25+i/40,1,.4],[1,0,0],{...visual,residual:-1.2}).position;assert.ok(p[0]>previous);previous=p[0]}
});
test('wall and explicit Build extension follow a feasible nearby road tangent; established frontage is explained',()=>{
 const e=createDirectEditor(emptyDirectPlan(1));e.begin('path',[-8,0]);e.extend([0,0]);e.extend([5,1.5]);e.extend([10,5]);e.end();const h=stroke(e,'building',[-2,3]).places[0],point=directWorld(h,-1.24,0);
 const r=stroke(e,'building',point,null,{houseId:h.id,cell:[0,0],face:{axis:0,sign:-1}});assert.equal(r.places.length,1);assert.equal(r.places[0].cells.length,2);assert.ok(Math.abs(r.places[0].bend)>.03);
 const linked=r.places[0];e.begin('path',[-6,7]);e.extend([-2,6]);e.end();assert.equal(e.snapshot().places[0].link,linked.link);assert.ok(e.outcome()?.includes('already'));
});
test('a new path blocked by the neighboring house leaves geometry intact and reports why it cannot turn',()=>{
 const a={...house([[0,0]]),anchor:[0,0],yaw:0},b={...a,id:'p1',anchor:[3.2,0]},e=createDirectEditor(plan([a,b]));
 e.begin('path',[-3,-4]);e.extend([-3,1]);const p=e.end();assert.equal(p.places[0].yaw,0);assert.equal(p.places[0].link,undefined);assert.match(e.outcome()??'',/Not enough clear space/);
});
test('a deliberate pull from a linked frontage follows the next bend while keeping the actual doorway',()=>{
 const e=createDirectEditor(emptyDirectPlan(1));e.begin('path',[-8,0]);e.extend([0,0]);e.extend([5,1.5]);e.extend([10,5]);e.end();const h=stroke(e,'building',[-2,3]).places[0],door=directDoor(h),a=directWorld(h,-1.25,0),b=directWorld(h,-3.75,0);
 const r=stroke(e,'shape',a,b,{houseId:h.id,shapeMode:'edge',shapeIntent:'stretch',edge:{axis:0,sign:-1,cell:[0,0]}});assert.equal(r.places.length,1);assert.equal(r.places[0].cells.length,2);assert.equal(r.places[0].link,h.link);assert.ok(Math.abs(r.places[0].bend)>.03);assert.ok(near(door.approach,directDoor(r.places[0]).approach,.002));
});
test('drawing a path directly from a house and close to another doorway joins chosen houses without turning or populating the world',()=>{
 const e=createDirectEditor(emptyDirectPlan(14));const a=stroke(e,'building',[0,0]).places[0],b=stroke(e,'building',[12,0]).places[1],ad=directDoor(a),bd=directDoor(b);assert.equal(e.snapshot().roads.length,0);
 e.begin('path',a.anchor,{houseId:a.id});e.extend([bd.approach[0]-.2,bd.approach[1]+.2]);const r=e.end();
 assert.equal(r.places.length,2);for(const p of r.places)assert.ok(p.link);assert.equal(r.places[0].yaw,a.yaw);assert.equal(r.places[1].yaw,b.yaw);assert.ok(r.roads.some(x=>near(x.a,ad.approach,.3)||near(x.b,ad.approach,.3)));assert.ok(r.roads.some(x=>near(x.a,bd.approach,.4)||near(x.b,bd.approach,.4)));
});

test('one elastic end drag independently changes length and curvature, reverses and commits one exact checked plan',()=>{
 const original={...house([[0,0],[1,0],[2,0]]),anchor:[0,0],yaw:0},initial=plan([original]),start=directWorld(original,6.25,0),fixed=directWorld(original,-1.25,0),e=createDirectEditor(initial);
 assert.ok(e.begin('shape',start,{houseId:'p0',shapeMode:'edge',shapeIntent:'elastic',edge:{axis:0,sign:1,cell:[2,0]}}));
 let sample=e.extend([start[0]+.6,start[1]+.7]);assert.equal(sample.places[0].cells.length,3);assert.ok(Math.abs(sample.places[0].bend)>.01&&e.visualPreview().residual>.5);
 sample=e.extend([start[0]+2.8,start[1]+1.5]);assert.equal(sample.places[0].cells.length,4);assert.ok(Math.abs(sample.places[0].bend)>.01);assert.ok(near(fixed,directWorld(sample.places[0],-1.25,0),.002));assert.deepEqual(loadDirectPlan(sample),sample);
 sample=e.extend([start[0]-1.8,start[1]+1.5]);assert.equal(sample.places[0].cells.length,2);assert.ok(Math.abs(sample.places[0].bend)>.01);assert.deepEqual(loadDirectPlan(sample),sample);
 sample=e.extend([start[0]+2.8,start[1]-1.5]);assert.equal(sample.places[0].cells.length,4);assert.ok(sample.places[0].bend>0);const final=e.end();assert.deepEqual(loadDirectPlan(final),final);assert.deepEqual(e.replace(initial),initial);
 assert.ok(e.begin('shape',start,{houseId:'p0',shapeMode:'edge',shapeIntent:'elastic',edge:{axis:0,sign:1,cell:[2,0]}}));e.extend([start[0]+2.8,start[1]+1.5]);assert.deepEqual(e.cancel(),initial);
});

test('strip-aligned section reuse preserves exact UVs and triangle topology under translated curved geometry',()=>{
 const g=new THREE.BoxGeometry(2.5,.3,2.5),a=new THREE.Matrix4().makeTranslation(.08,.15,-.08),b=new THREE.Matrix4().makeTranslation(5.08,2.15,2.42);
 const flat=bendGeometry(g,a,1e-10),shifted=bendGeometry(g,b,1e-10),curved=bendGeometry(g,b,.07);
 assert.deepEqual(flat.index.array,shifted.index.array);assert.deepEqual(flat.getAttribute('uv').array,shifted.getAttribute('uv').array);
 const p=flat.getAttribute('position'),q=shifted.getAttribute('position'),r=curved.getAttribute('position');
 for(let i=0;i<p.count;i++){
  assert.ok(Math.abs(q.getX(i)-p.getX(i)-5)<1e-6&&Math.abs(q.getY(i)-p.getY(i)-2)<1e-6&&Math.abs(q.getZ(i)-p.getZ(i)-2.5)<1e-6);
  const [x,z]=arcPoint(.07,q.getX(i),q.getZ(i));assert.ok(Math.hypot(r.getX(i)-x,r.getZ(i)-z)<2e-6)
 }
 for(const geo of [flat,shifted,curved,g])geo.dispose()
});
test('unchanged distant elastic sections keep their existing vertex buffer while terminal sections update',()=>{
 const source=new THREE.BoxGeometry(1,.16,1),v={axis:0,sign:1,end:3.75,residual:.3,crossMin:-1.25,crossMax:1.25,openMin:true,openMax:true},nearMatrix=new THREE.Matrix4().makeTranslation(3,0,0),farMatrix=new THREE.Matrix4(),far=bendGeometry(source,farMatrix,0,v),near=bendGeometry(source,nearMatrix,0,v),version=far.getAttribute('position').version;
 const next={...v,residual:1.1};assert.ok(updateBentGeometry(far,source,farMatrix,0,next));assert.equal(far.getAttribute('position').version,version);assert.ok(updateBentGeometry(near,source,nearMatrix,0,next));
 const fresh=bendGeometry(source,nearMatrix,0,next);assert.deepEqual(near.getAttribute('position').array,fresh.getAttribute('position').array);
 for(const geo of [source,far,near,fresh])geo.dispose()
});

test('a positive elastic pull exposes only its checked next room for render preparation',()=>{
 const h={...house([[0,0],[1,0]]),anchor:[0,0],yaw:0},initial=plan([h]),e=createDirectEditor(initial),start=directWorld(h,3.75,0);
 e.begin('shape',start,{houseId:h.id,shapeMode:'edge',shapeIntent:'grow',edge:{axis:0,sign:1,cell:[1,0]}});
 e.extend([start[0]+.8,start[1]]);const predicted=e.nextShapePreview();assert.ok(predicted);assert.equal(e.snapshot().places[0].cells.length,2);assert.equal(predicted.house.cells.length,3);assert.deepEqual(loadDirectPlan({...initial,places:[predicted.house]}).places[0],predicted.house);
 e.extend([start[0]+2.5,start[1]]);assert.deepEqual(e.snapshot().places[0].cells,predicted.house.cells);assert.equal(e.end().places[0].cells.length,3);assert.equal(e.nextShapePreview(),null)
});

test('a side extrusion from a curved strip keeps nearly constant actual width without disturbing its original seam',()=>{
 for(const kind of ['arc','joint']){
  const p={...house([[-2,0],[-1,0],[0,0],[1,0],[2,0]]),anchor:[0,0],yaw:0};
  if(kind==='arc')p.bend=.1;else p.joints={axis:0,center:0,turns:p.cells.map(c=>[c[0],.25])};
  const initial=plan([p]),e=createDirectEditor(initial),start=directWorld(p,0,1.25),width=(h,z)=>Math.hypot(...directWorld(h,-1.25,z).map((v,i)=>v-directWorld(h,1.25,z)[i]));
  e.begin('shape',start,{houseId:p.id,shapeMode:'edge',shapeIntent:'grow',edge:{axis:1,sign:1,cell:[0,0]}});
  for(let i=1;i<=28;i++){e.extend(directWorld(p,0,1.25+i*.25));assert.deepEqual(loadDirectPlan(e.snapshot()),e.snapshot())}
  const q=e.end().places[0];assert.ok(q.cells.some(c=>c[1]===3));assert.ok(q.flexNodes?.length);
  const base=width(p,1.25);for(let row=1;row<=3;row++)assert.ok(width(q,1.25+row*2.5)<=base*1.1+.03);assert.ok(width(q,8.75)<width(p,8.75)*.75);
  for(const x of [-1.25,0,1.25])assert.ok(near(directWorld(p,x,1.25),directWorld(q,x,1.25),.001))
 }
});

test('opt-in shape timing records candidate and self-contact work without changing checked results',()=>{
 const p=house(Array.from({length:8},(_,i)=>[i,0])),a=createDirectEditor(plan([p])),b=createDirectEditor(plan([p]),{measure:(()=>{let t=0;return ()=>++t})()}),start=directWorld(p,18.75,0);
 for(const e of [a,b])assert.ok(e.begin('shape',start,{houseId:p.id,shapeMode:'edge',edge:{axis:0,sign:1,cell:[7,0]}}));
 for(let i=1;i<=12;i++){const target=[start[0]+.1*i,start[1]+.25*i];a.extend(target,{clay:true});b.extend(target,{clay:true});assert.deepEqual(a.snapshot(),b.snapshot());const m=b.shapeProfile();assert.ok(m.attempts>=1&&m.selfChecks>=1);assert.ok(m.validationMs>0&&m.selfMs>0);assert.equal(a.shapeProfile(),null)}
 assert.deepEqual(a.end(),b.end())
});
