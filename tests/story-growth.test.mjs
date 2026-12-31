import test from 'node:test';import assert from 'node:assert/strict';
import {makeGrowthBlueprint,emptyGrowthPlan,createGrowthEditor,loadGrowthPlan,growthCanAppend,growthPlacement,buildGrowthAsset,buildGrowthAssetDetails,GROWTH_STYLES,GROWTH_LAYOUTS,GROWTH_SITE_ASSETS,growthHalf,growthLayout,halfExtents} from '../packages/model/index.js';
const paint=(e,a,b)=>{assert.ok(e.begin(a));e.extend(b);return e.end()};
const sortedSource=p=>p.roads.map(r=>r.source).sort((a,b)=>a-b);
const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.00002;
const line=r=>[r.a,r.b];
test('latent continuous street plans have one public center, connected blocks, destinations, and reserved larger homes',()=>{
 for(let seed=0;seed<24;seed++){
  const frame={origin:[(seed%5-2)*8,((seed*7)%5-2)*8],heading:Math.sin(seed)*3},p=makeGrowthBlueprint(seed,frame);
  assert.deepEqual(makeGrowthBlueprint(seed,frame),p);
  const adj=new Map();for(const r of p.roads){const a=r.a.join(','),b=r.b.join(',');if(!adj.has(a))adj.set(a,[]);if(!adj.has(b))adj.set(b,[]);adj.get(a).push(b);adj.get(b).push(a)}
  const reached=new Set(),queue=[[...adj.keys()][0]];for(const a of queue){if(reached.has(a))continue;reached.add(a);queue.push(...adj.get(a).filter(x=>!reached.has(x)))}
  assert.equal(reached.size,adj.size);assert.ok(p.roads.length-adj.size+1>=5,'real closed blocks, not one winding ribbon');
  assert.equal(p.places.filter(p=>p.asset==='village-square').length,1);
  assert.ok(p.places.some(p=>p.use==='cafe'));assert.ok(p.places.some(p=>p.use==='school'));
  assert.ok(p.places.some(p=>p.asset==='pocket-park'));assert.ok(p.places.some(p=>p.asset==='orchard'));
  assert.ok(p.places.filter(p=>p.kind==='house'&&p.use==='home'&&p.layout!=='deep').length>=8);
  assert.deepEqual(loadGrowthPlan(p),p);
 }
});
test('only brushed parts materialize; different later brush orders agree on source streets and reserved lots',()=>{
 const e=createGrowthEditor(emptyGrowthPlan(12345,2)),blank=e.snapshot();assert.equal(blank.roads.length+blank.places.length,0);
 const first=paint(e,[0,0],[12,0]),master=makeGrowthBlueprint(first.seed,first.blueprint);
 assert.ok(first.roads.length>3&&first.roads.length<master.roads.length);
 assert.ok(first.places.length<master.places.length&&growthCanAppend(blank,first));
 const a=createGrowthEditor(first),b=createGrowthEditor(first);
 paint(a,[0,0],[0,-18]);const final=paint(a,[0,0],[0,18]);
 paint(b,[0,0],[0,18]);const other=paint(b,[0,0],[0,-18]);
 assert.deepEqual(sortedSource(final),sortedSource(other));
 assert.deepEqual(final.places.map(x=>x.source).sort((a,b)=>a-b),other.places.map(x=>x.source).sort((a,b)=>a-b));
 assert.deepEqual(loadGrowthPlan(final),final);assert.deepEqual(loadGrowthPlan(other),other);
});
test('rebrushing developed land refines real homes and preserves source and stable record identities, reload and undo',()=>{
 const e=createGrowthEditor(emptyGrowthPlan(12345,2)),first=paint(e,[0,0],[12,0]),second=paint(e,[0,0],[12,0]);
 assert.deepEqual(second.roads,first.roads);assert.equal(second.places.length,first.places.length);
 assert.ok(second.places.some(p=>p.revision===1));assert.deepEqual(second.places.map(p=>p.id),first.places.map(p=>p.id));
 assert.ok(!growthCanAppend(first,second),'updated places cannot use append-only renderer lineage');
 assert.deepEqual(loadGrowthPlan(second),second);
 const reloaded=createGrowthEditor(second);assert.deepEqual(paint(e,[0,0],[12,0]),paint(reloaded,[0,0],[12,0]));
 e.replace(first);assert.deepEqual(e.snapshot(),first);
 assert.throws(()=>loadGrowthPlan({...second,places:second.places.map((p,i)=>i===0?{...p,source:9999}:p)}),/story lot/);
});
test('a two-room provisional home adds a genuine wing in its already reserved lot while keeping the door and ID',()=>{
 const e=createGrowthEditor(emptyGrowthPlan(12345,2)),first=paint(e,[0,0],[12,0]),m=makeGrowthBlueprint(first.seed,first.blueprint),visible=new Set(first.roads.map(r=>r.source));
 let found=false;
 for(const intended of m.places.filter(p=>p.use==='home'&&['wing','family'].includes(p.layout))){
  const road=m.roads[Number(intended.road.slice(1))];if(visible.has(road.source))continue;
  const f=createGrowthEditor(first),a=paint(f,...line(road)),small=a.places.find(p=>p.source===intended.source);
  if(!small||small.layout!=='deep')continue;
  const before=growthPlacement(small,a.roads.find(r=>r.id===small.road));
  let grown;for(let i=0;i<3;i++){const p=paint(f,...line(road));grown=p.places.find(p=>p.source===intended.source);if(grown.layout===intended.layout)break}
  if(grown?.layout!==intended.layout)continue;
  const result=f.snapshot(),after=growthPlacement(grown,result.roads.find(r=>r.id===grown.road));
  assert.equal(small.id,grown.id);assert.ok(near(before.step,after.step));assert.ok(near(before.anchor,after.anchor));assert.deepEqual(loadGrowthPlan(result),result);found=true;break;
 }
 assert.ok(found,'at least one actual room extension in this fixture');
});
test('new multiroom and public objects use checked reusable solids, real intended rooms and furniture',()=>{
 for(const style of GROWTH_STYLES)for(const layout of GROWTH_LAYOUTS)for(let variant=0;variant<4;variant++){
  const p={kind:'house',style,layout,variant,color:'cream',use:'home'},model=buildGrowthAsset(p),half=growthHalf(p),center=growthLayout(p).center;
  assert.ok(model.pieces.length>=30);
  for(const piece of model.pieces){const h=halfExtents(piece);assert.ok(Math.abs(piece.position[0]-center[0])+h[0]<=half[0]+1e-6);assert.ok(Math.abs(piece.position[2]-center[1])+h[2]<=half[1]+1e-6)}
 }
 for(const asset of GROWTH_SITE_ASSETS)assert.ok(buildGrowthAsset({kind:'garden',asset}).pieces.length>=10);
 const furnished=buildGrowthAssetDetails({kind:'house',style:'villa',layout:'family',variant:1,color:'cream',use:'home'},{furnished:true});
 assert.deepEqual(new Set(furnished.cells.map(c=>c.roomUse)),new Set(['common','bedroom','bathroom']));
 assert.ok(furnished.cells.some(c=>c.dividers&&Object.values(c.dividers).includes('door')));
 assert.ok(furnished.cells.every(c=>c.zones?.length||furnished.cells.some(v=>v.roomUse===c.roomUse&&v.zones?.length)));
 for(const [use,style,layout,color,variant] of [['cafe','townhouse','deep','ochre',1],['school','villa','family','azure',2]]){
  const d=buildGrowthAssetDetails({kind:'house',style,layout,color,variant,use},{furnished:true});
  assert.ok(d.model.pieces.some(p=>d.owners[p.id]?.part==='public-sign'&&p.art.length));
  const kinds=d.cells.flatMap(c=>(c.zones??[]).map(z=>z.kind));assert.ok(kinds.includes(use==='cafe'?'kitchen':'study'));
 }

});
