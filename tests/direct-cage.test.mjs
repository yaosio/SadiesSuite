import test from 'node:test';import assert from 'node:assert/strict';
import {loadDirectPlan,createDirectEditor,directWorld,directLocal,directDoor,packDirectSave,unpackDirectSave,directTop} from '../packages/model/index.js';
import {cageRecord,cageField,cageLocalPoint,cageStructure,validProductionCage,resizeProductionCage} from '../packages/model/direct-cage.js';
import {cageFurniturePose} from '../packages/view3d/direct-warp.js';
const house=(cells,extra={})=>({id:'p0',kind:'house',style:'cottage',color:'sage',variant:0,anchor:[0,0],yaw:0,cells,...extra});
const town=(p,roads=[],other=[])=>loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1+other.length,nextRoad:roads.length,roads,places:[p,...other]});
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function pull(doc,local,delta){const e=createDirectEditor(doc,{clayMesh:true}),p=doc.places[0],at=directWorld(p,...local);assert.ok(e.begin('shape',at,{houseId:p.id,shapeMode:'move',localGrip:local}));for(let i=1;i<=18;i++){e.extend([at[0]+delta[0]*i/18,at[1]+delta[1]*i/18],{clay:true});if(i%6===0)assert.deepEqual(loadDirectPlan(e.snapshot()),e.snapshot())}return e.end()}
test('connected irregular footprint bends with shared seams, exact save transport and inverse',()=>{
 const p=house([...Array.from({length:12},(_,i)=>[i,0]),[4,1],[4,2],[5,2]],{upper:[[5,0,1],[5,0,2]]}),d=town(p),q=pull(d,[11*2.5,0],[0,5]).places[0];
 assert.ok(q.cage);assert.ok(dist(directWorld(p,27.5,0),directWorld(q,27.5,0))>4);assert.ok(dist(directWorld(p,0,0),directWorld(q,0,0))<.2);
 assert.ok(validProductionCage(q));assert.equal(directTop(q,[5,0]),2);assert.deepEqual(unpackDirectSave(packDirectSave(town(q))),town(q));
 for(const [x,z] of q.cells)for(const k of [-.8,0,.8]){const a=[x*2.5+k,z*2.5-k];assert.ok(dist(directLocal(q,directWorld(q,...a)),a)<1e-4)}
 const field=cageField(q);for(const [x,z] of q.cells){const pose=cageFurniturePose(field,[x*2.5,z*2.5,0]);assert.ok(pose.scale>.1&&pose.scale<=1);assert.ok(Math.abs(pose.c**2+pose.s**2-1)<1e-8)}
});
test('extruding one cell preserves existing connected cage nodes and allows floors and save',()=>{
 const d=town(house(Array.from({length:10},(_,i)=>[i,0]))),m=pull(d,[22.5,0],[0,3]),p=m.places[0],c=resizeProductionCage(p,[...p.cells,[10,0]]);assert.ok(c);
 for(const [x,z] of p.cells)for(const a of [-1.25,1.25])for(const b of [-1.25,1.25])assert.ok(dist(cageLocalPoint(p,x*2.5+a,z*2.5+b),cageLocalPoint({...p,cage:c,cells:[...p.cells,[10,0]]},x*2.5+a,z*2.5+b))<1e-7);
 const e=createDirectEditor(m,{clayMesh:true}),edge=[23.75,0],from=directWorld(p,...edge),next=directWorld(p,24.75,0),v=next.map((x,i)=>x-from[i]);e.begin('shape',from,{houseId:p.id,shapeMode:'edge',shapeIntent:'stretch',edge:{axis:0,sign:1,cell:[9,0]}});e.extend(from.map((x,i)=>x+v[i]*2.8));const grown=e.end();assert.ok(grown.places[0].cells.length>10);assert.deepEqual(loadDirectPlan(grown),grown);
 const h=grown.places[0],where=directWorld(h,12.5,0);e.begin('building',where,{houseId:h.id,cell:[5,0],level:0,roof:true});const taller=e.end({tap:true});assert.ok(taller.places[0].upper?.length);assert.deepEqual(loadDirectPlan(taller),taller)
});
test('real path anchor is fixed and cuts off unrelated branch motion',()=>{
 let p=house(Array.from({length:14},(_,i)=>[i,0]),{entry:{cell:[6,0],face:'2:-1'},entryPinned:true});const door=directDoor(p),r={id:'r0',a:door.approach,b:[door.approach[0],door.approach[1]-2.5],autoFor:[p.id]};p={...p,link:'r0'};const d=town(p,[r]),m=pull(d,[30,0],[0,4]),q=m.places[0];assert.ok(q.cage);assert.equal(q.link,'r0');assert.ok(dist(directDoor(q).approach,door.approach)<.002);for(let i=0;i<6;i++)assert.ok(dist(directWorld(p,i*2.5,0),directWorld(q,i*2.5,0))<.002);assert.ok(dist(directWorld(p,30,0),directWorld(q,30,0))>2);const e=createDirectEditor(m,{clayMesh:true}),u=e.toggleAnchor(q.id);assert.equal(u.places[0].link,undefined);assert.equal(u.roads.length,1)
});
test('the connected solver bends around fixed buildings without rewriting them',()=>{
 const p=house(Array.from({length:12},(_,i)=>[i,0])),other=house([[0,0]],{id:'p1',anchor:[27.5,5]}),d=town(p,[],[other]),m=pull(d,[27.5,0],[5,7]);assert.ok(m.places[0].cage);assert.equal(m.places[1],d.places[1]);assert.deepEqual(loadDirectPlan(m),m);assert.ok(dist(directWorld(p,27.5,0),directWorld(m.places[0],27.5,0))>2)
});

import {buildDirectAssetDetails,directFurnitureSupports,halfExtents} from '../packages/model/index.js';
test('multi-cell furnishing groups stay on the actual deformed wall-inset floor, with props sharing one pose',()=>{
 const d=town(house(Array.from({length:20},(_,i)=>[i,0]))),q=pull(d,[19*2.5,0],[-3,7]).places[0],field=cageField(q),details=buildDirectAssetDetails(q,{furnished:true}),groups=directFurnitureSupports(details);
 assert.ok(groups.size>20);const unique=new Set(groups.values());assert.ok([...unique].some(g=>Math.abs(g.x-Number(g.key.split(',')[0])*2.5)>2.5),'a real group belongs to a remote logical-room owner');
 function inside(pos,rect){const [a,b,c,d]=rect,p=[[a,c],[b,c],[b,d],[a,d]].map(v=>cageLocalPoint(q,...v));return p.every((v,i)=>{const w=p[(i+1)%4];return (w[0]-v[0])*(pos[1]-v[1])-(w[1]-v[1])*(pos[0]-v[0])>=-2e-4})}
 let checked=0,oldEscaped=0;const poses=new Map([...unique].map(g=>[g,cageFurniturePose(field,g)]));for(const piece of details.model.pieces){const g=groups.get(piece.id);if(!g)continue;const pose=poses.get(g),h=halfExtents(piece);assert.ok(pose.scale>.1&&pose.scale<=1);assert.equal(pose.y,Number(g.key.split(',')[1])*2+.16);const o=details.owners[piece.id],old=cageFurniturePose(field,[o.x*2.5,o.z*2.5,o.y*2]);for(const x of [-h[0],h[0]])for(const z of [-h[2],h[2]]){const mapped=r=>{const dx=piece.position[0]+x-r.x,dz=piece.position[2]+z-r.z;return [r.a+r.scale*(dx*r.c-dz*r.s),r.b+r.scale*(dx*r.s+dz*r.c)]};assert.ok(g.rects.some(rect=>inside(mapped(pose),rect)),'actual piece footprint escaped its deformed floor');if(!g.rects.some(rect=>inside(mapped(old),rect)))oldEscaped++;checked++}}
 assert.ok(checked>80);assert.ok(oldEscaped>0,'the old owner-cell transform reproduces escaped furniture')
});

import {makeBuildingCage,beginCagePull,advanceCagePull,cageGrip} from '../packages/model/direct-graph-lab.js';
import {cageSample,cageFacadeSample} from '../packages/model/direct-cage.js';
import {smallRoundedBlock} from '../packages/view3d/pieces.js';
test('a synthetic severe branched bend cannot invert the owning facade continuation',()=>{
 const cells=[[0,0],[1,0],[2,0],[3,0],[4,0],[5,0],[2,1],[2,2],[3,2],[4,2],[4,1],[0,-1],[0,-2],[1,-2]].sort((a,b)=>a[1]-b[1]||a[0]-b[0]),cg=makeBuildingCage(cells);let pos=cg.initial,seed=15;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/2**32;
 for(let g=0;g<=5;g++){const st=beginCagePull(cg,pos,cageGrip(cg,Math.floor(rand()*cells.length),.5,.5)),start=st.lastTarget,angle=rand()*Math.PI*2,r=3+rand()*15;for(let j=1;j<=(g===5?10:50);j++){const t=j/50;pos=advanceCagePull(st,[start[0]+r*t*Math.cos(angle+t*2),start[1]+r*t*Math.sin(angle+t*2)]).positions}}
 const p={cells,cage:{points:Array.from(pos)}},f=cageField(p);assert.ok(validProductionCage(p));let inverted=0,checked=0;
 for(const [x,z] of cells)for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])if(!cells.some(c=>c[0]===x+a&&c[1]===z+b))for(const t of [-1,-.5,0,.5,1]){
  const u=x*2.5+a*1.375+b*t,v=z*2.5+b*1.375+a*t,face=[x,z,a?0:2,a||b],old=cageSample(f,u,v,new Float64Array(6)),now=cageFacadeSample(f,u,v,face,new Float64Array(6));
  if(old[2]*old[5]-old[3]*old[4]<-.02)inverted++;assert.ok(now[2]*now[5]-now[3]*now[4]>.1);const edge=cageSample(f,u-a*.125,v-b*.125,new Float64Array(6)),edge2=cageFacadeSample(f,u-a*.125,v-b*.125,face,new Float64Array(6));assert.ok(dist(edge,edge2)<1e-7);checked++
 }assert.ok(inverted>0&&checked>100)
});
test('small rounded architectural detail retains exact extents with 44 triangles rather than 300',()=>{
 const g=smallRoundedBlock();assert.equal(g.attributes.position.count/3,44);assert.deepEqual(g.boundingBox.min.toArray(),[-.5,-.5,-.5]);assert.deepEqual(g.boundingBox.max.toArray(),[.5,.5,.5]);for(let i=0;i<g.attributes.normal.count;i++)assert.ok(Math.abs(Math.hypot(g.attributes.normal.getX(i),g.attributes.normal.getY(i),g.attributes.normal.getZ(i))-1)<1e-6);g.dispose()
});

import {createDirectEditorInternal} from '../packages/model/direct-plan.js';
test('a checked cage at its geometry budget does not retry the same impossible extent each frame',()=>{
 const p=cageRecord(house(Array.from({length:8},(_,i)=>[i,0]))),d=town(p),count=v=>v.cells.length+(v.upper?.length??0);let rejected=0;
 const validator=(v,detail)=>{if(count(v)<=8)return true;rejected++;if(detail)detail.reason='geometry-budget';return false};
 const e=createDirectEditorInternal(d,validator,()=>performance.now(),false,true),edge={axis:0,sign:1,cell:[7,0]},start=directWorld(p,18.74,0);e.begin('shape',start,{houseId:p.id,shapeMode:'edge',shapeIntent:'stretch',edge,localGrip:[18.74,0]});
 e.extend([start[0]+3,start[1]]);const old=e.snapshot(),attempts=rejected;assert.ok(attempts>0);assert.equal(e.shapeFeedback().status,'blocked');
 for(let i=0;i<60;i++){e.extend([start[0]+3+.04*Math.sin(i),start[1]]);assert.equal(e.snapshot(),old);assert.equal(e.shapeProfile().attempts,0)}assert.equal(rejected,attempts);
 e.extend([start[0]-2,start[1]]);assert.ok(e.snapshot().places[0].cells.length<8,'reversing direction remains possible');assert.deepEqual(loadDirectPlan(e.end()),e.snapshot())
});

import * as THREE from '../vendor/three.module.min.js';
import {bendGeometry,updateBentGeometry,flatWarpSection} from '../packages/view3d/direct-warp.js';
test('GPU-only sources share immutable authored buffers until their first CPU pick',()=>{
 const p=cageRecord(house([[0,0],[1,0],[2,0]])),field=cageField(p),g0=new THREE.BoxGeometry(1,1,1),m=new THREE.Matrix4(),visual={cage:field},g=bendGeometry(g0,m,0,visual,true),basis=flatWarpSection(g),before=basis.position.slice();
 assert.equal(g.attributes.position.array,basis.position);assert.equal(g.attributes.normal.array,basis.normal);
 assert.ok(updateBentGeometry(g,g0,m,0,visual,true));assert.notEqual(g.attributes.position.array,basis.position);assert.notEqual(g.attributes.normal.array,basis.normal);assert.deepEqual(basis.position,before);assert.deepEqual(g.attributes.position.array,before);
 g.dispose();g0.dispose()
});

test('GPU-only translated cage sources retain one normalized array and copy exact authored vertices',async()=>{
 const {copyFlatWarpAttribute,warpBasisArrays}=await import('../packages/view3d/direct-warp.js');
 const p=cageRecord(house(Array.from({length:10},(_,i)=>[i,0]))),visual={cage:cageField(p)},src=new THREE.BoxGeometry(.9,.4,.2);
 const matrices=[0,2.5,5,7.5].map(x=>new THREE.Matrix4().makeTranslation(x,2,0));
 const gpu=matrices.map(m=>bendGeometry(src,m,0,visual,true));
 const bases=gpu.map(g=>flatWarpSection(g));assert.equal(new Set(bases.map(s=>s.position.buffer)).size,1,'normalized source allocation shared');
 for(let i=0;i<gpu.length;i++){
  const s=bases[i],flat=new Float32Array(s.position.length);assert.ok(copyFlatWarpAttribute(gpu[i],'position',flat));
  const ref=bendGeometry(src,matrices[i],0,visual,false);assert.ok(updateBentGeometry(gpu[i],src,matrices[i],0,visual,true));assert.deepEqual(gpu[i].attributes.position.array,ref.attributes.position.array);assert.deepEqual(gpu[i].attributes.normal.array,ref.attributes.normal.array);
  // The shared display basis never receives the actual CPU pose.
  assert.equal(flatWarpSection(gpu[i]).position.buffer,bases[0].position.buffer);
  assert.ok(warpBasisArrays(gpu[i]).includes(s.position));assert.ok(flat.every(Number.isFinite));ref.dispose();gpu[i].dispose()
 }
 src.dispose();
});
