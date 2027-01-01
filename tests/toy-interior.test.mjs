import test from 'node:test';
import assert from 'node:assert/strict';
import {nearestClearPoint} from '../packages/model/toy-interior.js';
import {buildToyTown,planInteriorAccent,toyDrop,removeUnsupportedFloorAccents} from '../packages/model/index.js';
const room=(seed=1,x=0,z=0)=>({x,y:0,z,color:'cream',seed:1,house:'h',furnishSeed:seed});
const add=(town,accent)=>buildToyTown(town.cells.map(c=>c.x===0&&c.y===0&&c.z===0?{...c,accents:[...(c.accents??[]),accent]}:c));
test('nearest viable placement uses actual footprint boundaries, not a fixed grid',()=>{
 assert.deepEqual(nearestClearPoint([.137,-.287],[-1,1,-1,1],[]),[.137,-.287]);
 assert.deepEqual(nearestClearPoint([.3,.1],[-1,1,-1,1],[[0,.5,-.2,.2]]),[.3,.2]);
 assert.equal(nearestClearPoint([0,0],[-1,1,-1,1],[[-2,2,-2,2]]),null);
});
test('tap existing table or sofa creates supported matching props; later clicks respect their occupancy',()=>{
 let town=buildToyTown([room()]);const original=town;
 const support=part=>town.model.pieces.find(p=>town.owners[p.id].part==='furniture-'+part);
 for(const part of ['table-top','sofa-seat']){
  const p=support(part),hit={id:p.id,point:[p.position[0]+.1,p.position[1]+p.size[1]/2,p.position[2]+.1],normal:[0,1,0]};
  const a=planInteriorAccent(town,town.cells[0],hit,17);assert.equal(a.anchor,part);town=add(town,a);
  const second=planInteriorAccent(town,town.cells[0],hit,18);if(second){assert.notDeepEqual([second.x,second.z],[a.x,a.z]);town=add(town,second)}
 }
 assert.ok(town.cells[0].accents.length>=2);assert.ok(town.model.pieces.length>original.model.pieces.length);
 for(const p of original.model.pieces.filter(p=>original.owners[p.id].part.startsWith('furniture-')))assert.deepEqual(town.model.pieces.find(q=>q.id===p.id),p,'existing furniture remains unchanged');
 const moved=toyDrop(town.cells,town.cells[0],2,1);assert.ok(moved);const rebuilt=buildToyTown(moved.cells);
 assert.deepEqual(rebuilt.cells[0].accents,town.cells[0].accents);
});
test('continuous floor accents fit all four entrance directions and room themes; preserve doorway clearance',()=>{
 for(const seed of [0,1,2])for(const [dx,dz] of [[0,1],[0,-1],[1,0],[-1,0]]){
  const neighbors=[[0,1],[0,-1],[1,0],[-1,0]].filter(([a,b])=>a!==dx||b!==dz).map(([x,z])=>({...room(seed,x,z),furnishSeed:undefined,house:'next'+x+'_'+z}));
  let town=buildToyTown([room(seed),...neighbors]),center=town.cells.find(c=>c.x===0&&c.z===0),floor=town.model.pieces.find(p=>town.owners[p.id].part==='floor'&&town.owners[p.id].x===0&&town.owners[p.id].z===0);
  let placed=0;
  for(const point of [[.6,.16,.65],[-.8,.16,.7],[0,.16,0],[.9,.16,-.2]]){
   const a=planInteriorAccent(town,center,{id:floor.id,point,normal:[0,1,0]},seed+2);
   if(a){town=add(town,a);center=town.cells.find(c=>c.x===0&&c.z===0);placed++}
  }
  assert.ok(placed>0,'at least one sensible place in '+seed+' '+dx+','+dz);
 }
});
test('invalid decoration anchors, out-of-bounds and overlapping props cannot enter the validated model',()=>{
 const a={kind:'cup',anchor:'table-top',x:.475,z:.20,seed:1};
 assert.doesNotThrow(()=>buildToyTown([{...room(1),accents:[a]}]));
 assert.throws(()=>buildToyTown([{...room(0),accents:[a]}]),/original furniture/);
 assert.throws(()=>buildToyTown([{...room(1),accents:[{...a,x:1.1}]}]),/fit on its support/);
 assert.throws(()=>buildToyTown([{...room(1),accents:[a,a]}]),/overlap|enclose/);
 assert.throws(()=>buildToyTown([{...room(1),accents:[{kind:'stool',anchor:'floor',x:0,z:.8,seed:1}]}]),/clear doorway/);
});

test('contiguous floor permits a prop centered directly over the former cell seam, without creating a second preset room',()=>{
 const cells=[room(1),{...room(1,1,0),furnishSeed:undefined}],town=buildToyTown(cells),c=town.cells[1],floor=town.model.pieces.find(p=>town.owners[p.id].part==='floor'&&town.owners[p.id].x===1);
 const accent=planInteriorAccent(town,c,{id:floor.id,point:[1.25,.16,-.6],normal:[0,1,0]},1,1);
 assert.equal(accent.anchor,'floor-space');assert.equal(accent.x,-1.25,'the exact continuous touch position crosses both floor tiles');
 const plan=[town.cells[0],{...c,accents:[accent]}],next=buildToyTown(plan);assert.equal(next.cells[1].furnishSeed,undefined);assert.equal(next.cells[1].accents.length,1);
 assert.ok(next.model.pieces.some(p=>town.owners[p.id]?.part!=='floor'&&p.position[0]===1.25));
 const reduced=removeUnsupportedFloorAccents(plan.slice(1));assert.equal(reduced[0].accents.length,0);assert.doesNotThrow(()=>buildToyTown(reduced));
 const moved=toyDrop(next.cells,next.cells[0],2,1);assert.ok(moved);assert.doesNotThrow(()=>buildToyTown(moved.cells));
});

test('distance-budget pruning preserves the exhaustive nearest-point oracle',async()=>{
 const {nearestClearPoint}=await import('../packages/model/toy-interior.js');
 const clip=(x,a,b)=>Math.max(a,Math.min(b,x));
 function exhaustive(touch,limits,obstacles,maxDistance,{support=()=>true,edgesX=[],edgesZ=[]}={}){
  const [xmin,xmax,zmin,zmax]=limits;if(xmin>xmax||zmin>zmax)return null;
  const xs=new Set([clip(touch[0],xmin,xmax),xmin,xmax]),zs=new Set([clip(touch[1],zmin,zmax),zmin,zmax]);
  for(const [a,b,c,d] of obstacles){if(a>=xmin&&a<=xmax)xs.add(a);if(b>=xmin&&b<=xmax)xs.add(b);if(c>=zmin&&c<=zmax)zs.add(c);if(d>=zmin&&d<=zmax)zs.add(d)}
  for(const x of edgesX)if(x>=xmin&&x<=xmax)xs.add(x);for(const z of edgesZ)if(z>=zmin&&z<=zmax)zs.add(z);
  let best=null,dist=maxDistance*maxDistance;
  for(const x0 of xs)for(const z0 of zs){
   const x=Math.round(x0*1000)/1000,z=Math.round(z0*1000)/1000;
   if(x<xmin-.001||x>xmax+.001||z<zmin-.001||z>zmax+.001)continue;
   // Still enumerate every Cartesian pair independently of production's
   // axis pruning; only test collision for a strictly improving distance.
   const delta=(x-touch[0])**2+(z-touch[1])**2;
   if(delta<=dist&&(best===null||delta<dist)&&!obstacles.some(([a,b,c,d])=>x>a+.001&&x<b-.001&&z>c+.001&&z<d-.001)&&support(x,z)){best=[x,z];dist=delta}
  }return best;
 }
 let seed=17;const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),rnd=n=>(rng()-.5)*n;
 for(let i=0;i<400;i++){
  const touch=[rnd(16),rnd(16)],limits=[-10,10,-10,10],obstacles=Array.from({length:30},()=>{const x=rnd(20),z=rnd(20);return[x,x+rng()*4,z,z+rng()*4]}),opts={edgesX:Array.from({length:50},()=>rnd(20)),edgesZ:Array.from({length:50},()=>rnd(20)),support:(x,z)=>x*x+z*z<60};
  assert.deepEqual(nearestClearPoint(touch,limits,obstacles,2.3,opts),exhaustive(touch,limits,obstacles,2.3,opts));
 }
});
test('one floor-space reader reuses exactly one immutable connected component computation',async()=>{
 const {createFloorSpaceReader,floorSpace}=await import('../packages/model/floor-space.js');
 const cells=[{x:0,y:0,z:0},{x:1,y:0,z:0},{x:2,y:0,z:0},{x:6,y:0,z:0},{x:0,y:1,z:0}];
 const read=createFloorSpaceReader(cells),a=read(cells[0]);
 assert.equal(read(cells[1]),a);assert.equal(read(cells[2]),a);assert.notEqual(read(cells[3]),a);assert.notEqual(read(cells[4]),a);
 assert.deepEqual(a,floorSpace(cells,cells[0]));
 assert.throws(()=>a.rects[0][0]=0,TypeError);
 const changed=createFloorSpaceReader(cells.filter(c=>c.x!==1));assert.notEqual(changed(cells[0]),changed(cells[2]));
});

test('shared spatial and entrance index agrees with independent room reads across the town',async()=>{
 const {createFloorSpaceReader,floorSpace}=await import('../packages/model/floor-space.js');
 const cells=[];
 for(let x=-12;x<=12;x+=2)for(let z=-12;z<=12;z+=2)cells.push({x,y:0,z,roomUse:'common',entry:'2:1',style:'cottage',house:'h'+x+'_'+z,color:'cream',seed:123});
 const read=createFloorSpaceReader(cells);
 for(const c of cells)assert.deepEqual(read(c),floorSpace(cells,c));
 assert.equal(cells.length,169);
});
