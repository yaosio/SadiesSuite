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
