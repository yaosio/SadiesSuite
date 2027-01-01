import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three.module.min.js';
import {validFlex,flexField,flexSample,flexPoint,flexInverse,flexBounds,pullFlex,loadDirectPlan,createDirectEditor,directWorld,directLocal,directRoomRect} from '../packages/model/index.js';
import {bendGeometry,updateBentGeometry} from '../packages/view3d/direct-warp.js';
const h={id:'p0',kind:'house',anchor:[0,0],yaw:.17,style:'cottage',color:'cream',variant:0,cells:Array.from({length:9},(_,i)=>[i-4,0])};
const plan=p=>loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:0,roads:[],places:[p]});
test('local clay fields are injective, round trip, bound every sampled point, and reject folds',()=>{
 const nodes=pullFlex(undefined,[0,1.25],[.7,1.3],5.5,.64),field=flexField(nodes),out=new Float64Array(6);
 assert.ok(validFlex(nodes));assert.equal(validFlex([[0,0,5,0]]),false);
 const box=flexBounds(nodes,-4.5,5.3,-1.72,2.7);
 for(let i=0;i<51;i++)for(let j=0;j<43;j++){const x=-4.5+9.8*i/50,z=-1.72+4.42*j/42;flexSample(field,x,z,out);const [a,b]=out,back=flexInverse(nodes,a,b);assert.ok(Math.hypot(x-back[0],z-back[1])<1e-6);assert.ok(a>=box[0]-1e-7&&a<=box[1]+1e-7&&b>=box[2]-1e-7&&b<=box[3]+1e-7);assert.ok(out[2]*out[5]-out[3]*out[4]>0)}
});
test('separate local grabs produce opposite bends without translating distant rooms, and remain editable',()=>{
 const e=createDirectEditor(plan(h));
 const grip=(c,sign,delta)=>{const p=e.snapshot().places[0],a=directWorld(p,c*2.5,sign*1.25),b=directWorld(p,c*2.5+delta[0],sign*1.25+delta[1]);assert.ok(e.begin('shape',a,{houseId:p.id,shapeMode:'edge',shapeIntent:'elastic',edge:{axis:1,sign,cell:[c,0]}}));e.extend(b);return e.end().places[0]};
 const a=grip(-2,1,[.55,1.4]);assert.ok(a.flexNodes?.length);assert.deepEqual(a.cells,h.cells);
 const b=grip(2,-1,[-.54,-1.4]);assert.ok(b.flexNodes.length>a.flexNodes.length);assert.deepEqual(b.cells,h.cells);
 const p=directWorld(b,-5,1.25),q=directWorld(b,5,-1.25),p0=directWorld(h,-5,1.25),q0=directWorld(h,5,-1.25);assert.ok(Math.hypot(p[0]-p0[0],p[1]-p0[1])>.4);assert.ok(Math.hypot(q[0]-q0[0],q[1]-q0[1])>.4);
 const middle=directWorld(b,0,-1.25),oldMiddle=directWorld(h,0,-1.25);assert.ok(Math.hypot(middle[0]-oldMiddle[0],middle[1]-oldMiddle[1])<.025);
 assert.deepEqual(loadDirectPlan(e.snapshot()),e.snapshot());for(const cell of b.cells){const room=directRoomRect(b,cell,true);for(const dx of [-1.5,0,1.5])for(const dz of [-1.72,0,1.72]){const w=directWorld(b,cell[0]*2.5+dx,cell[1]*2.5+dz);assert.ok(w[0]>=room.box[0]-1e-6&&w[0]<=room.box[1]+1e-6&&w[1]>=room.box[2]-1e-6&&w[1]<=room.box[3]+1e-6);const local=directLocal(b,w);assert.ok(Math.hypot(local[0]-cell[0]*2.5-dx,local[1]-cell[1]*2.5-dz)<1e-6)}}
});
test('local flex render uses the same field and live buffer updates match fresh geometry',()=>{
 const nodes=pullFlex(undefined,[0,0],[.5,.7],5.5),v={flexNodes:nodes},source=new THREE.BoxGeometry(2.5,2,2.5),matrix=new THREE.Matrix4(),a=bendGeometry(source,matrix,0,v);
 const other={flexNodes:pullFlex(undefined,[0,0],[.8,.5],5.5)};assert.ok(updateBentGeometry(a,source,matrix,0,other));const b=bendGeometry(source,matrix,0,other);assert.deepEqual(a.attributes.position.array,b.attributes.position.array);assert.deepEqual(a.attributes.normal.array,b.attributes.normal.array);assert.ok(a.attributes.normal.array.every(Number.isFinite));source.dispose();a.dispose();b.dispose()
});

test('a held middle-string bend never adds rooms, and a quick pull cannot switch intent',()=>{
 const doc=plan(h),a=directWorld(h,0,1.25),e=createDirectEditor(doc);e.begin('shape',a,{houseId:h.id,shapeMode:'edge',shapeIntent:'grow',edge:{axis:1,sign:1,cell:[0,0]}});
 for(const z of [1.8,3,5,9,20]){e.extend(directWorld(h,.5,z),{clay:true});assert.deepEqual(e.snapshot().places[0].cells,h.cells);assert.ok(e.snapshot().places[0].joints?.turns.length)}
 e.extend(directWorld(h,.6,5),{clay:false});const bent=e.end();assert.deepEqual(bent.places[0].cells,h.cells);assert.ok(bent.places[0].joints?.turns.length);
 const f=createDirectEditor(doc);f.begin('shape',a,{houseId:h.id,shapeMode:'edge',shapeIntent:'grow',edge:{axis:1,sign:1,cell:[0,0]}});
 f.extend(directWorld(h,0,2.1));assert.equal(f.snapshot().places[0].flexNodes,undefined);f.extend(directWorld(h,0,3.8),{clay:true});const grown=f.end();assert.deepEqual(grown.places[0].cells.filter(c=>c[1]===1),[[0,1]]);assert.equal(grown.places[0].flexNodes,undefined)
});

test('a large unattached clay footprint widens local support instead of translating the building',()=>{
 const p={...h,cells:Array.from({length:120},(_,i)=>[i%12-6,Math.floor(i/12)-5])},doc=plan(p),e=createDirectEditor(doc),grip=[13.75,0],start=directWorld(p,...grip);
 e.begin('shape',start,{houseId:p.id,shapeMode:'edge',edge:{axis:0,sign:1,cell:[5,0]}});let guided=0,blocked=0;
 for(let i=1;i<=20;i++){const target=[start[0],start[1]+i*.18],q=e.extend(target,{clay:true}).places[0],f=e.shapeFeedback();if(f.status==='guided')guided++;if(f.status==='blocked')blocked++;assert.equal(q.cells.length,p.cells.length);assert.deepEqual(loadDirectPlan(e.snapshot()),e.snapshot())}
 const q=e.end().places[0],end=directWorld(q,...grip);assert.ok(q.flexNodes?.length);assert.ok(blocked<5,JSON.stringify({guided,blocked}));assert.ok(Math.hypot(end[0]-start[0],end[1]-start[1])>2.7);assert.deepEqual(q.anchor,p.anchor);assert.equal(q.yaw,p.yaw);assert.deepEqual(directWorld(q,-15,-12.5),directWorld(p,-15,-12.5))
});
