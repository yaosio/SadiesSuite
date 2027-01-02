import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {buildDirectAssetDetails,directStorybookPlacements,buildToyTown,loadDirectPlan,packDirectSave,unpackDirectSave,directFurnitureSupports} from '../packages/model/index.js';
import {storybookBoundsFit,storybookFit} from '../packages/view3d/direct-storybook-furniture.js';
import {zoneBlueprint,zoneHouseholds} from '../packages/model/toy-zones.js';
const catalog=JSON.parse(readFileSync(new URL('../content/object-cover-study/orchard-pond/manifest.json',import.meta.url))),masters=new Map(catalog.assets.map(a=>[a.id,a]));
const house=(cells,upper=[])=>({id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'cream',variant:0,cells,...(upper.length?{upper}:{})});
test('storybook visual placement identity is derived from checked zones and not saved or substituted into collision model',()=>{
 for(const p of [house([[0,0]]),house(Array.from({length:6},(_,i)=>[i%3,Math.floor(i/3)])),house([[0,0],[1,0],[2,0]],[[0,0,1],[2,0,1]])]){
  const d=buildDirectAssetDetails(p,{furnished:true}),v=directStorybookPlacements(d),before=JSON.stringify(d);assert.ok(v.length>=2);assert.equal(directStorybookPlacements(d),v);assert.deepEqual(buildToyTown(d.cells),d);
  const ids=v.flatMap(q=>q.ids);assert.equal(ids.length,new Set(ids).size);
  for(const q of v){assert.ok(q.ids.every(id=>d.owners[id]?.part.startsWith('furniture-zone-')));assert.ok(masters.has(q.kind));const support=directFurnitureSupports(d).get(q.ids[0]);assert.ok(support);assert.ok(q.ids.every(id=>directFurnitureSupports(d).get(id)===support));assert.ok(q.bounds.every(Number.isFinite))}
  assert.equal(JSON.stringify(d),before);
  const plan=loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:0,roads:[],places:[p]});assert.deepEqual(unpackDirectSave(packDirectSave(plan)),plan);
 }
});
test('furniture replacements must remain in exact already checked aggregate envelope across rotations; oversize no-spot furniture may be uniformly fitted without changing support height',()=>{
 const d=buildDirectAssetDetails(house(Array.from({length:10},(_,i)=>[i,0])),{furnished:true}),v=directStorybookPlacements(d);assert.ok(v.length>10);assert.ok(v.some(q=>q.kind==='chair'));assert.ok(v.some(q=>q.kind==='chair'&&!storybookBoundsFit(q,masters.get(q.kind).bounds)));
 const c=v.find(q=>q.kind==='chair');const fit=storybookFit(c,masters.get(c.kind).bounds);assert.ok(fit&&fit.scale>=.85&&fit.scale<1);assert.equal(fit.origin[1],c.origin[1]);assert.equal(storybookFit({...c,hasSpots:true},masters.get(c.kind).bounds),null);
 for(const q of v.filter(q=>q.kind!=='chair'&&!q.fitMode))assert.ok(storybookBoundsFit(q,masters.get(q.kind).bounds),q.kind);
 for(const turn of [0,1,2,3]){const q={origin:[2,3,4],turn,bounds:[1,3,3,3,4,5]};assert.ok(storybookBoundsFit(q,[-1,0,-1,1,1,1]));assert.ok(!storybookBoundsFit(q,[-1.001,0,-1,1,1,1]))}
});
test('recorded household IDs include turned tub and repeat cup/book placements, not guessed by names',()=>{
 const tub=zoneBlueprint('bathroom-wall',7,3),record=zoneHouseholds(tub).find(x=>x.kind==='bathtub');assert.ok(record.ids.length>3);assert.ok(record.ids.every(id=>tub.pieces[Number(id.slice(1))].rotation===1));
 const desk=zoneBlueprint('study',9,3),books=zoneHouseholds(desk).filter(x=>x.kind==='book');assert.equal(books.length,3);assert.equal(new Set(books.flatMap(b=>b.ids)).size,books.flatMap(b=>b.ids).length);
});

test('large focus hides replaced primitives densely and restores exact original instance transforms',async()=>{
 const T=await import('../vendor/three.module.min.js'),{compactStorybookBatch}=await import('../packages/view3d/direct-render-parts.js'),g=new T.BoxGeometry(),material=new T.MeshBasicMaterial(),mesh=new T.InstancedMesh(g,material,5);
 const items=Array.from({length:5},(_,i)=>{mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(i*2,i*.1,i*-3));return {mesh:{userData:{}}}}),original=mesh.instanceMatrix.array.slice(),batch={mesh,items,storyDirty:true};
 const apply=ids=>{for(const [i,item] of items.entries())item.mesh.userData.storybookHidden=ids.includes(i);batch.storyDirty=true;assert.ok(compactStorybookBatch(batch));const visible=items.map((_,i)=>i).filter(i=>!ids.includes(i));assert.equal(mesh.count,visible.length);assert.deepEqual([...mesh.instanceMatrix.array.subarray(0,mesh.count*16)],visible.flatMap(i=>[...original.subarray(i*16,i*16+16)]));};
 try{apply([1,3]);apply([0,2,4]);apply([0,1,2,3,4]);apply([]);assert.equal(batch.fullMatrices,null);assert.deepEqual(mesh.instanceMatrix.array,original);assert.equal(compactStorybookBatch(batch),false)}finally{mesh.dispose();g.dispose();material.dispose()}
});

test('all generated bedroom, living and dining rug primitives share the authored rug and preserve exact checked support thickness and footprint',()=>{
 const assets=masters.get('dining-rug').bounds;
 const seen=new Set();
 for(let variant=0;variant<6;variant++)for(const n of [2,6,9]){
  const d=buildDirectAssetDetails({...house(Array.from({length:n},(_,i)=>[i%3,Math.floor(i/3)])),variant},{furnished:true}),placements=directStorybookPlacements(d),rugs=d.model.pieces.filter(p=>/furniture-zone-\d+-(?:furniture-)?rug$/.test(d.owners[p.id]?.part));
  const sources=new Set(placements.filter(q=>q.fitMode==='rug').flatMap(q=>q.ids));
  assert.deepEqual([...sources].sort(),rugs.map(p=>p.id).sort());
  for(const q of placements.filter(q=>q.fitMode==='rug')){
   seen.add(d.owners[q.ids[0]].part.endsWith('furniture-rug')?'legacy':'catalog');
   assert.equal(q.kind,'dining-rug');
   const f=storybookFit(q,assets);assert.ok(f?.scale3?.length===3);
   const [x,y,z]=f.origin,[sx,sy,sz]=f.scale3,c=[1,0,-1,0][q.turn],sn=[0,1,0,-1][q.turn],points=[];
   for(const a of [assets[0],assets[3]])for(const b of [assets[2],assets[5]])for(const h of [assets[1],assets[4]])points.push([x+a*sx*c+b*sz*sn,y+h*sy,z-a*sx*sn+b*sz*c]);
   const bounds=[...Array.from({length:3},(_,i)=>Math.min(...points.map(p=>p[i]))),...Array.from({length:3},(_,i)=>Math.max(...points.map(p=>p[i])))];
   assert.ok(bounds.every((v,i)=>Math.abs(v-q.bounds[i])<1e-6),JSON.stringify({q,f,bounds}));
   assert.ok(Math.abs(bounds[4]-bounds[1]-.125)<1e-6);
  }
 }
 assert.deepEqual([...seen].sort(),['catalog','legacy']);
});
