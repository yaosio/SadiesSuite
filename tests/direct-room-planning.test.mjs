import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {directHomeRooms,subdivideDirectRooms} from '../packages/model/direct-room-layout.js';
import {loadDirectPlan,createDirectEditor,directAssetKey,directTop,directLevels,validFlex,flexPoint,DIRECT_LIMITS,MODEL_LIMITS} from '../packages/model/index.js';
function fixture(seed){
 let state=seed>>>0;const rnd=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state>>>8)%n},cells=[[0,0]],seen=new Set(['0,0']),dirs=[[1,0],[-1,0],[0,1],[0,-1]],n=10+seed%51;
 while(cells.length<n){const c=cells[rnd(cells.length)],[dx,dz]=dirs[rnd(4)],v=[c[0]+dx,c[1]+dz],k=v.join(',');if(!seen.has(k)){seen.add(k);cells.push(v)}}
 cells.sort((a,b)=>a[1]-b[1]||a[0]-b[0]);const upper=[];for(const [x,z] of cells){const m=rnd(5)===0?1+rnd(3):0;for(let y=1;y<=m;y++)upper.push([x,z,y])}
 const p={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'villa',color:'sage',variant:seed%6,cells,upper};
 if(seed%3===0){const [x,z]=cells[0];p.entry={cell:[x,z],face:'2:-1'}}
 return p
}

test('indexed room partition and articulation-point choice reproduce 45 irregular mixed-storey plans',()=>{
 const h=createHash('sha256');for(let i=1;i<=45;i++){const p=fixture(i),rooms=directHomeRooms(p);h.update(JSON.stringify([rooms,subdivideDirectRooms(rooms)]))}
 assert.equal(h.digest('hex'),'1d2b03afe7bf7199b03e2cadf89ec69766fe5cbf397bc2cbca7d559b89da15ad');
});
test('room topology and upper summaries are shared across an unchanged-topology shape transaction',()=>{
 const p={...fixture(12),upper:[]};for(const [x,z] of p.cells)for(let y=1;y<4;y++)p.upper.push([x,z,y]);
 const d=loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:0,roads:[],places:[p]}),old=d.places[0],ed=createDirectEditor(d);
 const key=JSON.stringify([old.style,old.color,old.variant,old.cells,old.upper??[],old.entry??null,null]);assert.equal(directAssetKey(old),key);
 assert.equal(directLevels(old),4);for(const c of old.cells)assert.equal(directTop(old,c),3);
 ed.begin('shape',old.anchor,{houseId:old.id,shapeMode:'move'});const changed=ed.extend([old.anchor[0]+6,old.anchor[1]+3]).places[0];assert.equal(changed.cells,old.cells);assert.equal(changed.upper,old.upper);assert.equal(directAssetKey(changed),key);assert.equal(directTop(changed,old.cells[0]),3);assert.deepEqual(loadDirectPlan(ed.end()),ed.snapshot());
});
test('derived ordinary coordinate limits and unique flex control domain have no independent 1024-node cap',()=>{
 assert.equal(DIRECT_LIMITS.localCell,Math.floor((MODEL_LIMITS.maxPosition-1.72)/DIRECT_LIMITS.room));assert.equal(DIRECT_LIMITS.maxFloors,1+Math.floor((MODEL_LIMITS.maxPosition-3.6)/2));
 const nodes=Array.from({length:1200},(_,i)=>[i%40-20,Math.floor(i/40)-15,.01,.01]);assert.ok(validFlex(nodes));assert.deepEqual(flexPoint(nodes,0,0),[.01,.01]);assert.ok(!validFlex([...nodes,nodes[0]]))
});
