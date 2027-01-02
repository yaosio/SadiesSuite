import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {GROWTH_ASSETS,buildDirectAssetDetails,directPlacement,loadDirectPlan} from '../packages/model/index.js';
import {natureMasterFits,natureMasterLevel,createNatureMasterStore} from '../packages/view3d/direct-storybook-nature.js';
const root=new URL('../content/object-cover-study/orchard-pond/manifest.json',import.meta.url),manifest=JSON.parse(await readFile(root)),byId=new Map(manifest.assets.map(a=>[a.id,a]));
test('all legal direct nature and path-side masters fit original checked reservation without geometric changes',()=>{
 assert.equal(GROWTH_ASSETS.length,31);
 for(const id of GROWTH_ASSETS){const a=byId.get(id);assert.ok(a,id);assert.ok(natureMasterFits(id,a.bounds),id);
  const p={kind:'garden',asset:id,anchor:[1,2],yaw:.72,scale:1.1,id:'p0'},q=directPlacement(p);assert.ok(buildDirectAssetDetails(p).model.pieces.length);
  assert.ok(-a.bounds[0]*p.scale<=q.half[0]&&a.bounds[3]*p.scale<=q.half[0]&&-a.bounds[2]*p.scale<=q.half[1]&&a.bounds[5]*p.scale<=q.half[1]&&a.bounds[4]*p.scale<=q.height);
  const plan=loadDirectPlan({type:'direct-town',version:3,seed:1,nextRoad:0,nextPlace:1,roads:[],places:[p]});assert.equal(plan.places[0].asset,id)
 }
 assert.ok(!natureMasterFits('oak-tree',[-1,0,-1,1,3,1]));assert.ok(!natureMasterFits('sofa',byId.get('sofa').bounds));
});
test('projected error is hysteretic and independent of other visible assets',()=>{
 const a={lod:[{error:1},{error:.5},{error:0}]};assert.equal(natureMasterLevel(a,2.3,0),0);assert.equal(natureMasterLevel(a,2.3,1),1);
 assert.equal(natureMasterLevel(a,4.7,1),1);assert.equal(natureMasterLevel(a,4.7,2),2);assert.equal(natureMasterLevel(a,1.4,2),0);assert.equal(natureMasterLevel(a,100,0),2)
});
test('actual catalog packet loader retains object cover across zoom, shares geometry, caps active fetch and bytes',async()=>{
 let calls=0,active=0,maxActive=0;const fetcher=async(url,{signal})=>{calls++;active++;maxActive=Math.max(maxActive,active);
  try{await new Promise((r,j)=>{const t=setTimeout(r,8);signal.addEventListener('abort',()=>{clearTimeout(t);j(new Error('aborted'))},{once:true})});return new Response(await readFile(new URL(url)))}finally{active--}
 };
 const s=createNatureMasterStore({fetcher}),ids=GROWTH_ASSETS,low=new Map(ids.map(id=>[id,.1])),high=new Map(ids.map(id=>[id,500])); 
 async function settle(v,ok){const deadline=Date.now()+7000;while(Date.now()<deadline){s.sync(v);if(ok())return;await new Promise(r=>setTimeout(r,12))}assert.fail(JSON.stringify(s.stats()))}
 try{
  s.sync(new Map());assert.equal(calls,0);
  await settle(low,()=>ids.every(id=>s.selection(id)?.level===0)&&s.stats().natureMasterPending===0);
  assert.equal(calls,2,'manifest + one persistent low packet, no 31 per-object downloads');assert.equal(s.stats().natureMasterFailures,0);
  const base=s.selection('oak-tree');assert.equal(s.selection('oak-tree'),base);s.retain(base);s.retain(base);
  s.sync(high);assert.equal(s.selection('oak-tree'),base,'old complete cover while detail is pending');
  await settle(high,()=>s.stats().natureMasterPending===0&&s.stats().natureMasterLevels[2]>10);
  assert.ok(ids.every(id=>s.selection(id)));assert.ok(s.stats().natureMasterSourceBytes+s.stats().natureMasterCoverBytes<=3*1024*1024);
  const before=s.stats().natureMasterStreamedBytes;
  s.sync(low);assert.equal(s.selection('oak-tree'),base,'persistent low ready immediately when zooming out');
  assert.ok(ids.every(id=>s.selection(id)?.level===0));assert.equal(s.stats().natureMasterStreamedBytes,before);
  s.release(base);assert.ok(s.geometries().includes(base.geometry));s.release(base);s.sweep();assert.ok(maxActive<=3);
 }finally{s.dispose()}
});

test('all fifteen approved botanical variants are reachable only through derived patches and fit old checked envelopes',async()=>{
 const {natureMasterChoice,natureMasterScale}=await import('../packages/view3d/direct-storybook-nature.js');
 const originals=new Set(GROWTH_ASSETS),seen=new Set();
 for(const base of GROWTH_ASSETS){
  for(let n=0;n<128;n++){
   const p={kind:'garden',asset:base,id:'p'+n,anchor:[1,2],yaw:.72,scale:1.1};
   assert.equal(natureMasterChoice(p),base);
   const id=natureMasterChoice({...p,natureSource:'patch'});if(id===base)continue;
   seen.add(id);const spec=byId.get(id),scale=natureMasterScale(id,spec.bounds),q=directPlacement(p);
   assert.ok(scale>0&&scale<=1);const b=spec.bounds.map(v=>v*scale*p.scale);
   assert.ok(-b[0]<=q.half[0]&&b[3]<=q.half[0]&&-b[2]<=q.half[1]&&b[5]<=q.half[1]&&b[4]<=q.height,id);
  }
 }
 assert.deepEqual([...seen].sort(),['garden-birdhouse','garden-stone-wall','garden-stepping-stones','daisy-meadow','cosmos-border','woodland-fern','creeping-thyme','garden-trellis','clipped-hedge','hydrangea-shrub','lavender-bunch','orchard-apple','rose-hedge','garden-cypress','lily-pond'].sort());
 const store=createNatureMasterStore({fetcher:async url=>new Response(await readFile(new URL(url)))});
 try{
  const ids=[...seen],wanted=new Map(ids.map(id=>[id,1]));store.sync(wanted);for(let t=0;t<100&&!ids.every(id=>store.selection(id));t++){await new Promise(r=>setTimeout(r,20));store.sync(wanted)}
  assert.ok(ids.every(id=>store.selection(id)?.level===0));assert.ok(store.stats().natureMasterSourceBytes+store.stats().natureMasterCoverBytes<=3*1024*1024);
  assert.ok(ids.every(id=>store.selection(id).renderScale===natureMasterScale(id,byId.get(id).bounds)));
 }finally{store.dispose()}
});

test('shared master store merges Nature and furniture demand under one cover and one budget',async()=>{
 const urls=[],s=createNatureMasterStore({allAssets:true,fetcher:async url=>{urls.push(String(url));return new Response(await readFile(new URL(url)))}});
 try{
  const natural=new Map([['oak-tree',30],['daisy-meadow',30]]),inside=new Map([['bed',80],['cup',80],['coffee-table',1000]]);
  for(let i=0;i<200;i++){s.sync(natural);s.sync(inside,'furniture');if([...natural.keys(),...inside.keys()].every(id=>s.selection(id))&&!s.stats().natureMasterPending)break;await new Promise(r=>setTimeout(r,12))}
  assert.ok([...natural.keys(),...inside.keys()].every(id=>s.selection(id)));assert.equal(s.selection('coffee-table').level,2);
  assert.equal(urls.filter(u=>u.includes('manifest.json')).length,1);assert.equal(urls.filter(u=>u.includes(manifest.packs[0].file)).length,1);
  assert.ok(s.stats().natureMasterSourceBytes+s.stats().natureMasterCoverBytes<=3*1024*1024);
  const oak=s.selection('oak-tree');s.sync(new Map(),'furniture');assert.equal(s.selection('oak-tree'),oak);assert.equal(s.selection('bed'),undefined);
 }finally{s.dispose()}
});

test('shared spectator companion placement matches approved stand layout and fits the checked stand',async()=>{
 const {NATURE_COMPANIONS,natureMasterScale}=await import('../packages/view3d/direct-storybook-nature.js'),{GROWTH_GARDEN_HALF}=await import('../packages/model/index.js'),layout=JSON.parse(await readFile(new URL('../content/storybook-assets/race.json',import.meta.url))),stand=layout.find(p=>p.path.endsWith('/spectator-stand.glb')),spectators=layout.filter(p=>p.path.endsWith('/race-spectator.glb')),config=NATURE_COMPANIONS['spectator-stand'],b=byId.get(config.id).bounds,h=GROWTH_GARDEN_HALF['spectator-stand'];
 assert.equal(natureMasterScale(config.id,b),1);assert.equal(spectators.length,config.positions.length);
 for(let i=0;i<spectators.length;i++){const at=config.positions[i];assert.ok(at.every((v,k)=>Math.abs(v+stand.at[k]-spectators[i].at[k])<1e-6));assert.ok(at[0]+b[0]>=-h[0]&&at[0]+b[3]<=h[0]);assert.ok(at[2]+b[2]>=-h[1]&&at[2]+b[5]<=h[1]);assert.ok(at[1]+b[4]<=2)}
});

test('primed catalog cover is available for every authored asset before demand; no raw page or old-art fallback',async()=>{
 const urls=[],store=createNatureMasterStore({allAssets:true,fetcher:async url=>{urls.push(String(url));return new Response(await readFile(new URL(url)))}});
 try{
  assert.equal(await store.prime(),true);assert.equal(await store.prime(),true);assert.equal(urls.length,2);
  const first=store.stats();assert.equal(first.natureMasterAssets,manifest.assets.length);assert.equal(first.natureMasterCoverBytes,0);assert.ok(first.natureMasterPermanentBytes<800000);
  for(const a of manifest.assets)assert.equal(store.selection(a.id)?.level,0,a.id);
  const low=store.selection('coffee-table');store.sync(new Map([['coffee-table',1000]]),'furniture');assert.equal(store.selection('coffee-table'),low);
  for(let i=0;i<150&&store.stats().natureMasterPending;i++)await new Promise(r=>setTimeout(r,10));
  assert.equal(store.selection('coffee-table').level,2);store.sync(new Map(),'furniture');
  assert.equal(store.selection('coffee-table'),low,'unseen/revisited object still has the approved cover without another download');
  assert.equal(store.stats().natureMasterCoverBytes,0);assert.ok(store.stats().natureMasterSourceBytes<=3*1024*1024);
 }finally{store.dispose()}
});
