import test from 'node:test';import assert from 'node:assert/strict';
import {buildDirectAssetDetails,buildToyTown,directDoor,loadDirectPlan} from '../packages/model/index.js';
import {floorSpace,footprintOnFloor} from '../packages/model/floor-space.js';
import {zoneBlueprint,zoneSupported,DIRECT_ZONE_KINDS} from '../packages/model/toy-zones.js';
const cottage=(cells,upper=[],entry=null)=>({id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'cream',variant:0,cells,...(upper.length?{upper}:{}),...(entry?{entry,link:'r0'}:{})});
const kind=z=>z.kind==='kitchenette'?'kitchen':z.kind==='living-compact'?'living':['bedroom-compact','bedroom-simple'].includes(z.kind)?'bedroom':z.kind;
const zones=d=>d.cells.flatMap(c=>(c.zones??[]).map(z=>({c,z})));
function inspect(d){
 assert.deepEqual(buildToyTown(d.cells),d,'ordinary checked model round trips the actual furnished geometry');
 assert.equal(new Set(d.cells.map(c=>c.decorTheme)).size,1,'single house-wide decor palette');
 for(const {c,z} of zones(d)){
  const sp=floorSpace(d.cells,c),b=zoneBlueprint(z.kind,z.seed,z.version);assert.ok(zoneSupported(d.cells,c,z,sp),'checked floor and doors');
  if(b.pieces.some(p=>p.part==='fridge'))assert.equal(c.roomUse,'kitchen','fridge belongs in an actual kitchen');
  const [cos,sin]=[[1,0],[0,1],[-1,0],[0,-1]][z.turn];for(const p of b.pieces.filter(p=>p.position[1]+p.size[1]/2>.2&&p.position[1]-p.size[1]/2<1.6)){const [a,,b0]=p.position,rot=(p.rotation+z.turn)%4,hx=p.size[rot%2?2:0]/2,hz=p.size[rot%2?0:2]/2,x=c.x*2.5+z.x+a*cos+b0*sin,zz=c.z*2.5+z.z-a*sin+b0*cos;assert.ok(!sp.doors.some(([l,r,n,f])=>x+hx>l-.099&&x-hx<r+.099&&zz+hz>n-.099&&zz-hz<f+.099),'actual furniture avoids buffered door approach')}
  if(z.kind!=='dining'){
   const [sin,cos]=[[0,1],[1,0],[0,-1],[-1,0]][z.turn],x=c.x*2.5+z.x,zz=c.z*2.5+z.z,depth=b.half[2]+.09;
   assert.ok(!footprintOnFloor(sp.rects,x-sin*depth,zz-cos*depth,.009,.009),'back faces an actual wall, not an arbitrary floor center');
  }
 }
}
test('compact direct groups are ordinary checked assets, old recipe versions are not invented',()=>{
 for(const k of DIRECT_ZONE_KINDS){
  assert.throws(()=>zoneBlueprint(k,31,1),/Unknown furniture group/);
  const bp=zoneBlueprint(k,31,3);assert.ok(bp.pieces.length>=(k==='bedroom-simple'?5:6));
  const base={x:0,z:0,y:0,color:'cream',seed:0,house:'h',roomUse:'common',kit:5},upper={...base,y:1,roomUse:k==='bedroom-compact'?'bedroom':'common',zones:[{kind:k,x:0,z:0,turn:0,seed:31,version:3}]};
  const d=buildToyTown([base,upper]);assert.ok(Object.values(d.owners).some(o=>o.part.startsWith('furniture-zone-')));
 }
});
test('long houses keep a connected shared space, not a bathroom corridor, and have complementary useful furnishing',()=>{
 const p=cottage(Array.from({length:6},(_,i)=>[i,0])),d=buildDirectAssetDetails(p,{furnished:true});
 inspect(d);const kinds=zones(d).map(({z})=>kind(z));for(const k of ['living','kitchen','dining','bedroom'])assert.ok(kinds.includes(k),k);
 for(const c of d.cells.filter(c=>c.roomUse!=='common')){
  const sp=floorSpace(d.cells,c);assert.equal(sp.doors.length,1,'private room is a destination, not a passage');assert.ok(c.zones?.length);
 }
 assert.deepEqual(buildDirectAssetDetails(p,{furnished:true}),d);
});
test('square and multi-room houses furnish private and shared rooms without duplicating common programs',()=>{
 const p=cottage(Array.from({length:9},(_,i)=>[i%3,Math.floor(i/3)])),d=buildDirectAssetDetails(p,{furnished:true});inspect(d);
 const kinds=zones(d).map(({z})=>kind(z));assert.equal(kinds.filter(k=>k==='kitchen').length,1);assert.ok(kinds.includes('bedroom'));assert.ok(kinds.includes('bathroom-wall')||kinds.includes('washroom-wall'));
 for(const c of d.cells.filter(c=>c.roomUse==='bathroom'||c.roomUse==='bedroom'))assert.equal(floorSpace(d.cells,c).doors.length,1);
});
test('separate supported upper rooms each get their own bed, not just the first component on a floor',()=>{
 const p=cottage([[0,0],[1,0],[2,0]],[[0,0,1],[2,0,1]]),d=buildDirectAssetDetails(p,{furnished:true});inspect(d);
 for(const c of d.cells.filter(c=>c.y===1))assert.ok(c.zones.some(z=>kind(z)==='bedroom'));
});
test('linked entrance stays physically pinned under the more purposeful partition',()=>{
 const p=cottage([[0,0],[1,0],[1,1]],[],{cell:[0,0],face:'2:1'}),door=directDoor(p),plan={type:'direct-town',version:2,seed:1,nextRoad:1,nextPlace:1,roads:[{id:'r0',a:door.approach,b:[door.approach[0],door.approach[1]+1]}],places:[p]};
 const saved=loadDirectPlan(plan),d=buildDirectAssetDetails(saved.places[0],{furnished:true});inspect(d);
 assert.deepEqual(directDoor(saved.places[0]).entry,p.entry);assert.equal(d.cells.find(c=>c.x===0&&c.z===0&&c.y===0).entry,'2:1');
});

test('direct washroom toilet tank and sink back share the same wall line',()=>{
 for(const k of ['washroom-wall','bathroom-wall']){
  const b=zoneBlueprint(k,31,3),tank=b.pieces.find(p=>p.part==='toilet-tank'),sink=b.pieces.find(p=>p.part==='sink-bowl');assert.ok(tank&&sink);
  assert.ok(Math.abs(tank.position[2]-tank.size[2]/2-(sink.position[2]-sink.size[2]/2))<1e-6);
  assert.ok(Math.abs(tank.position[2]-tank.size[2]/2+b.half[2])<1e-6);
 }
});
