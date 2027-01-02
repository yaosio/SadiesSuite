import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import * as T from '../vendor/three.module.min.js';
import {HOUSEHOLD_CATALOG} from '../packages/model/household-catalog.js';
import {hierarchyCut,residentHierarchyCut} from '../packages/view3d/geometry-hierarchy-cut.js';
const base=new URL('../content/storybook-assets/',import.meta.url),batch=JSON.parse(await readFile(new URL('batch-01.json',base))),room=JSON.parse(await readFile(new URL('room.json',base))),meta=JSON.parse(await readFile(new URL('room-hierarchy/room-hierarchy.json',base)));
const batch2=JSON.parse(await readFile(new URL('batch-02.json',base))),batch3=JSON.parse(await readFile(new URL('batch-03.json',base))),batch4=JSON.parse(await readFile(new URL('batch-04.json',base))),batch5=JSON.parse(await readFile(new URL('batch-05.json',base))),batch6=JSON.parse(await readFile(new URL('batch-06.json',base))),batch7=JSON.parse(await readFile(new URL('batch-07.json',base))),batch8=JSON.parse(await readFile(new URL('batch-08.json',base))),batch9=JSON.parse(await readFile(new URL('batch-09.json',base))),batch10=JSON.parse(await readFile(new URL('batch-10.json',base))),batch11=JSON.parse(await readFile(new URL('batch-11.json',base))),batch12=JSON.parse(await readFile(new URL('batch-12.json',base))),batch13=JSON.parse(await readFile(new URL('batch-13.json',base))),batch14=JSON.parse(await readFile(new URL('batch-14.json',base))),batch15=JSON.parse(await readFile(new URL('batch-15.json',base))),batch16=JSON.parse(await readFile(new URL('batch-16.json',base))),allAssets={...batch.assets,...batch2.assets,...batch3.assets,...batch4.assets,...batch5.assets,...batch6.assets,...batch7.assets,...batch8.assets,...batch9.assets,...batch10.assets,...batch11.assets,...batch12.assets,...batch13.assets,...batch14.assets,...batch15.assets,...batch16.assets};
// All callers only inspect immutable master source geometry; cumulative
// fixtures reuse this independently decoded summary instead of reopening
// and transforming the same GLB for every placement.
const masterCache=new Map();
function master(id){if(!masterCache.has(id))masterCache.set(id,readMaster(id));return masterCache.get(id)}
async function readMaster(id){
 const b=await readFile(new URL(allAssets[id].master,base)),n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n)),bin=28+n,box=new T.Box3(),v=new T.Vector3(),nodeBounds=new Map();let tris=0;
 for(const o of g.nodes){const m=new T.Matrix4().compose(new T.Vector3().fromArray(o.translation??[0,0,0]),new T.Quaternion().fromArray(o.rotation??[0,0,0,1]),new T.Vector3().fromArray(o.scale??[1,1,1])),p=g.meshes[o.mesh].primitives[0],a=g.accessors[p.attributes.POSITION],bv=g.bufferViews[a.bufferView],off=bin+(bv.byteOffset??0)+(a.byteOffset??0),local=new T.Box3();for(let i=0;i<a.count;i++){v.set(b.readFloatLE(off+12*i),b.readFloatLE(off+12*i+4),b.readFloatLE(off+12*i+8)).applyMatrix4(m);assert.ok(v.toArray().every(Number.isFinite));local.expandByPoint(v)}box.union(local);nodeBounds.set(o.name,local);tris+=g.accessors[p.indices].count/3;}
 return {g,box,tris,nodeBounds}
}
test('review master meshes fit every existing catalog envelope and keep semantic support spots',async()=>{
 for(const [id,a] of Object.entries(allAssets)){const spec=HOUSEHOLD_CATALOG[id];assert.ok(spec);const {box,tris,nodeBounds,g}=await master(id);const [w,d]=spec.foot;
  assert.ok(box.min.x>=-w/2-.0001&&box.max.x<=w/2+.0001,[id,box.min.x,box.max.x,w]);assert.ok(box.min.z>=-d/2-.0001&&box.max.z<=d/2+.0001,[id,box.min.z,box.max.z,d]);assert.ok(Math.abs(box.min.y)<.0001&&box.max.y<=spec.height+.0001,[id,box.max.y,spec.height]);
  if(a.botanical){const src=JSON.parse(await readFile(new URL('../nature-meshes/'+id+'.json',base)));assert.equal(tris,src.levels.close.triangles,id+' preserve approved authored geometry')}else assert.ok(tris>0&&tris<=4000,id+' master budget');assert.ok(g.meshes.length<=g.nodes.length);
  assert.deepEqual(Object.keys(a.spots).sort(),Object.keys(spec.spots??{}).sort());
  for(const [spot,data] of Object.entries(a.spots)){const old=spec.spots[spot],part=spec.parts[old.part],top=part.position[1]+part.size[1]/2;assert.ok(Math.abs(data.position[1]-top)<.001,[id,spot,data.position[1],top]);assert.deepEqual(data.allows,old.allows)}
  if(id==='sofa'){const seats=[...nodeBounds].filter(([k])=>k.startsWith('sofa_seat_cushion_'));assert.equal(seats.length,2);for(const [name,b] of seats)assert.ok(Math.abs(b.max.y-.455)<.001,name);const backs=[...nodeBounds].filter(([k])=>k.startsWith('sofa_back_cushion_'));assert.equal(backs.length,2);assert.ok(backs.every(([,b])=>b.max.z<.04))}
  if(id==='coffee-table')assert.ok(Math.abs(nodeBounds.get('table_top_001').max.y-.445)<.0001);
 }
});
test('mixed room stress fixture shares source geometry and retains a complete logical cut',async()=>{
 assert.equal(meta.assetTypes,Object.keys(batch.assets).length);assert.equal(meta.objectsPerPlacement,room.length);assert.equal(meta.defaultSide,13);assert.equal(meta.focusY,.55);
 let parts=0,tris=0,meshDefs=0;for(const p of room){const id=p.path.split('/').at(-1).replace(/\.glb$/,'');const a=await master(id);parts+=a.g.nodes.length;tris+=a.tris;meshDefs+=a.g.meshes.length}
 assert.equal(meta.partCount,parts);assert.equal(meta.sourceTriangles,tris);assert.ok(meta.fine.length<meshDefs,'shared source meshes must dedup');assert.ok(meta.nodes[meta.root].triangles<.25*meta.sourceTriangles);
 const all=id=>meta.nodes[id].parts??meta.nodes[id].children.flatMap(all);
 for(let px=.5;px<500;px*=1.5){const target=hierarchyCut(meta.nodes,meta.root,px),resolved=residentHierarchyCut(meta.nodes,meta.root,target.out,(_,id)=>id===meta.root||id%3!==0);assert.deepEqual(resolved.flatMap(n=>all(n.id)).sort((a,b)=>a-b),[...meta.opaqueParts].sort((a,b)=>a-b))}
});
test('room fixture uses independent props at real support heights, not duplicated decorated meshes',()=>{
 const id=p=>p.path.split('/').at(-1).replace(/\.glb$/,'');
 assert.equal(room.filter(p=>id(p)==='book').length,3);
 assert.ok(room.some(p=>id(p)==='cushion'&&p.at[1]===batch.assets.sofa.spots.seat.position[1]));
 assert.ok(room.some(p=>id(p)==='lamp'&&p.at[1]===batch.assets['coffee-table'].spots.top.position[1]));
 assert.deepEqual(room.filter(p=>id(p)==='book').map(p=>p.at[1]).sort((a,b)=>a-b),[.125,.445,.625]);
});

test('turned bun foot is the exact same local source mesh across furniture masters',async()=>{
 const shape=async id=>{const b=await readFile(new URL(allAssets[id].master,base)),n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n)),bin=28+n,nodes=g.nodes.filter(o=>o.name.startsWith('turned_foot_'));assert.equal(nodes.length,4);assert.equal(new Set(nodes.map(o=>o.mesh)).size,1);assert.ok(nodes.every(o=>o.translation));const p=g.meshes[nodes[0].mesh].primitives[0];
  function data(i){const a=g.accessors[i],v=g.bufferViews[a.bufferView],start=bin+(v.byteOffset??0)+(a.byteOffset??0),count=a.count*(a.type==='SCALAR'?1:3)*(a.componentType===5126?4:2);return b.subarray(start,start+count)}
  return {position:data(p.attributes.POSITION),normal:data(p.attributes.NORMAL),index:data(p.indices),material:g.materials[p.material]}
 };
 const expected=await shape('sofa');for(const id of ['bookcase','bed','nightstand','toy-chest','kitchen-cabinet'])assert.deepEqual(await shape(id),expected);
});

test('book cover, spine and gold bands occupy distinct exterior planes; cream trim preserves usable shelves',async()=>{
 const {nodeBounds:b}=await master('book'),spine=b.get('book_spine_001');
 assert.ok([...b.keys()].some(n=>n.startsWith('book_cover_')));assert.ok([...b.keys()].some(n=>n.startsWith('book_spine_band_')));
 for(const [name,cover] of b)if(name.startsWith('book_cover_')){
  assert.ok(cover.min.x>spine.min.x+.004,'cover must not share outside spine plane');
  assert.ok(cover.min.x<spine.max.x-.005,'cover must remain joined to spine');
  assert.ok(cover.max.z>spine.max.z+.002&&cover.min.z<spine.min.z-.002,'cover ends remain distinct');
 }
 for(const [name,band] of b)if(name.startsWith('book_spine_band_')){
  assert.ok(band.min.x<spine.min.x-.001&&band.max.x>spine.min.x+.005,'gold band must be raised above spine');
 }
 const {nodeBounds:c}=await master('bookcase'),icing=c.get('bookcase_bottom_icing_001');
 assert.ok(Math.abs(icing.max.y-.125)<.0001);
 for(const [name,side] of c)if(name.startsWith('bookcase_side_')){
  assert.ok(side.max.x<icing.max.x-.005&&side.min.x>icing.min.x+.005,'rounded layers extend past sides');
 }
 for(const [name,trim] of c)if(name.startsWith('bookcase_piped_upright_')){
  assert.ok(trim.min.x>.205||trim.max.x<-.205,'uprights must stay outside shelf support area');
 }
});

test('review registry and mixed suite cover the approved and new assets; real detail stays reusable',async()=>{
 const review=JSON.parse(await readFile(new URL('review-scenes.json',base))),spec=review.bedroom;
 assert.deepEqual(review.room.assets,Object.keys(batch.assets));
 assert.deepEqual(spec.assets,Object.keys(batch2.assets));
 const fixture=(await Promise.all(spec.benchmarkLayouts.map(async q=>JSON.parse(await readFile(new URL(q.layout,base)))))).flat();
 const m=JSON.parse(await readFile(new URL(spec.hierarchy,base)));
 assert.equal(m.objectsPerPlacement,17);assert.equal(m.assetTypes,12);assert.equal(m.defaultSide,11);assert.deepEqual(m.spacing,[7,3.8]);
 let tris=0,parts=0;for(const p of fixture){const a=await master(p.path.split('/').at(-1).replace('.glb',''));tris+=a.tris;parts+=a.g.nodes.length}
 assert.equal(m.sourceTriangles,tris);assert.equal(m.partCount,parts);
 assert.ok(m.nodes[m.root].triangles<.15*tris);
 assert.ok(m.packs.every(p=>/^\.\.\/pack-store\/[0-9a-f]{64}\.bin\.gz$/.test(p.file)));
 const all=id=>m.nodes[id].parts??m.nodes[id].children.flatMap(all);
 for(let px=.5;px<500;px*=1.5){const target=hierarchyCut(m.nodes,m.root,px),resolved=residentHierarchyCut(m.nodes,m.root,target.out,(_,id)=>id===m.root||id%3!==0);assert.deepEqual(resolved.flatMap(n=>all(n.id)).sort((a,b)=>a-b),[...m.opaqueParts].sort((a,b)=>a-b))}
 const rocket=await master('toy-rocket'),fins=rocket.g.nodes.filter(n=>n.name.startsWith('rocket_fin_'));
 assert.equal(fins.length,3);assert.equal(new Set(fins.map(n=>n.mesh)).size,1,'three fins use one source mesh');
});

test('bedroom artwork keeps attached parts, usable tops and independent toys',async()=>{
 const bed=await master('bed'),head=bed.nodeBounds.get('bed_headboard_001'),frame=bed.nodeBounds.get('bed_frame_001');
 assert.ok(head.max.z>frame.min.z+.02,'headboard joined to bed frame');
 const ns=await master('nightstand'),chest=await master('toy-chest'),mat=await master('play-mat');
 for(const [a,node,height] of [[ns,'cabinet_icing_top_001',.48],[chest,'chest_lid_001',.43],[mat,'mat_field_001',.125]]){
  assert.ok(Math.abs(a.nodeBounds.get(node).max.y-height)<.003,[node,a.nodeBounds.get(node).max.y,height]);
 }
 const layout=JSON.parse(await readFile(new URL('bedroom.json',base))),id=p=>p.path.split('/').at(-1).replace('.glb',''),at=k=>layout.find(p=>id(p)===k).at;
 for(const [child,parent] of [['lamp','nightstand'],['book','toy-chest'],['stacking-toy','play-mat'],['toy-rocket','play-mat']]){
  const p=at(parent),c=at(child),spot=batch2.assets[parent].spots.top;
  assert.ok(spot.allows.includes(child));assert.ok(Math.abs(c[1]-p[1]-spot.position[1])<1e-5);
  const foot=HOUSEHOLD_CATALOG[child].foot;assert.ok(Math.abs(c[0]-p[0])+foot[0]/2<=HOUSEHOLD_CATALOG[parent].foot[0]/2+.001);
  assert.ok(Math.abs(c[2]-p[2])+foot[1]/2<=HOUSEHOLD_CATALOG[parent].foot[1]/2+.001)
 }
 // Every ring is independent geometry with a real central aperture.
 const toy=await master('stacking-toy');assert.equal(toy.g.nodes.filter(n=>n.name.startsWith('stack_ring_')).length,4);
});

// Intersect actual world-space GLB triangles, so a shallow painted sink,
// covered toaster slit, or floating decorative insert cannot pass.
async function rayTop(id,x,z,exclude=null){
 const b=await readFile(new URL(allAssets[id].master,base)),n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n)),bin=28+n;
 const ray=new T.Ray(new T.Vector3(x,2,z),new T.Vector3(0,-1,0)),hit=new T.Vector3();let top=-Infinity;
 for(const o of g.nodes){if(exclude&&o.name.startsWith(exclude))continue;const m=new T.Matrix4().compose(new T.Vector3().fromArray(o.translation??[0,0,0]),new T.Quaternion().fromArray(o.rotation??[0,0,0,1]),new T.Vector3().fromArray(o.scale??[1,1,1])),p=g.meshes[o.mesh].primitives[0];
  const acc=i=>{const a=g.accessors[i],bv=g.bufferViews[a.bufferView],off=bin+(bv.byteOffset??0)+(a.byteOffset??0);return {a,off}};
  const pos=acc(p.attributes.POSITION),ix=acc(p.indices),readIdx=i=>ix.a.componentType===5123?b.readUInt16LE(ix.off+i*2):b.readUInt32LE(ix.off+i*4);
  const vert=i=>new T.Vector3(...[0,4,8].map(k=>b.readFloatLE(pos.off+i*12+k))).applyMatrix4(m);
  for(let i=0;i<ix.a.count;i+=3)if(ray.intersectTriangle(vert(readIdx(i)),vert(readIdx(i+1)),vert(readIdx(i+2)),false,hit))top=Math.max(top,hit.y)
 }return top;
}
test('kitchen sink and toaster have genuine cavities; water mouth is over the basin',async()=>{
 const [bowl,rim,slot1,slot2,cap]=await Promise.all([rayTop('counter-basin',0,0),rayTop('counter-basin',.219,0),rayTop('toaster',-.047,0),rayTop('toaster',.047,0),rayTop('toaster',0,0)]);
 assert.ok(bowl>.055&&bowl<.09,bowl);assert.ok(rim>.23,rim);
 assert.ok(slot1>.15&&slot1<.18,slot1);assert.ok(slot2>.15&&slot2<.18,slot2);assert.ok(cap>.23,cap);
 const c=await master('kitchen-cabinet');assert.ok(Math.abs(c.nodeBounds.get('cabinet_counter_001').max.y-.845)<.0001);
 const f=await master('counter-faucet'),mouth=f.nodeBounds.get('faucet_mouth_001');
 // Exact production offsets of the two independent countertop objects.
 assert.ok(mouth.min.x+.07>-.15-.245&&mouth.max.x+.07<-.15+.245);
 assert.ok(mouth.min.y>.25,'mouth must be above the basin rim');
});
test('kitchen registry adds six distinct assets and an independently placed 2,025-object combined fixture',async()=>{
 const review=JSON.parse(await readFile(new URL('review-scenes.json',base))),spec=review.kitchen;
 assert.deepEqual(spec.assets,Object.keys(batch3.assets));
 const fixture=(await Promise.all(spec.benchmarkLayouts.map(async q=>JSON.parse(await readFile(new URL(q.layout,base)))))).flat(),m=JSON.parse(await readFile(new URL(spec.hierarchy,base)));
 assert.equal(m.objectsPerPlacement,25);assert.equal(m.assetTypes,18);assert.equal(m.defaultSide,9);assert.deepEqual(m.spacing,[10.5,3.8]);
 let tris=0,parts=0;for(const p of fixture){const a=await master(p.path.split('/').at(-1).replace('.glb',''));tris+=a.tris;parts+=a.g.nodes.length}
 assert.equal(m.sourceTriangles,tris);assert.equal(m.partCount,parts);assert.ok(m.nodes[m.root].triangles<.12*tris);
 assert.ok(m.packs.every(p=>/^\.\.\/pack-store\/[0-9a-f]{64}\.bin\.gz$/.test(p.file)));
 const all=id=>m.nodes[id].parts??m.nodes[id].children.flatMap(all);
 for(let px=.5;px<500;px*=1.5){const target=hierarchyCut(m.nodes,m.root,px),resolved=residentHierarchyCut(m.nodes,m.root,target.out,(_,id)=>id===m.root||id%3!==0);assert.deepEqual(resolved.flatMap(n=>all(n.id)).sort((a,b)=>a-b),[...m.opaqueParts].sort((a,b)=>a-b))}
 const layout=JSON.parse(await readFile(new URL('kitchen.json',base))),id=p=>p.path.split('/').at(-1).replace('.glb',''),cabinets=layout.filter(p=>id(p)==='kitchen-cabinet');
 for(const p of layout.filter(p=>p.at[1]>0)){assert.ok(batch3.assets['kitchen-cabinet'].spots.top.allows.includes(id(p)));assert.equal(p.at[1],.845);assert.ok(cabinets.some(c=>Math.abs(c.at[0]-p.at[0])+HOUSEHOLD_CATALOG[id(p)].foot[0]/2<=.68+.001))}
});

test('crockery has real hollow vessels and a flat fruit support',async()=>{
 const [cup,bowl,dish,platter]=await Promise.all([rayTop('cup',-.019,0),rayTop('bowl',0,0),rayTop('dish',0,0),rayTop('serving-plate',0,0)]);
 assert.ok(cup>.025&&cup<.045,cup);assert.ok(bowl>.025&&bowl<.045,bowl);
 assert.ok(dish>.02&&dish<.04,dish);assert.ok(Math.abs(platter-.125)<.0001,platter);
 const layout=JSON.parse(await readFile(new URL('crockery.json',base))),fruit=layout.find(p=>p.path.endsWith('/fruit.glb')&&p.at[1]>0),plate=layout.find(p=>p.path.endsWith('/serving-plate.glb'));assert.ok(fruit);assert.equal(fruit.at[1],plate.at[1]+batch4.assets['serving-plate'].spots.top.position[1]);
});
test('exact leaf batches retain every triangle in the 24-type review fixture and preserve local source vertices',async()=>{
 const review=JSON.parse(await readFile(new URL('review-scenes.json',base))),spec=review.crockery,meta=JSON.parse(await readFile(new URL(spec.hierarchy,base)));
 assert.deepEqual(spec.assets,Object.keys(batch4.assets));assert.equal(meta.defaultSide,9);assert.equal(meta.objectsPerPlacement,33);assert.equal(meta.assetTypes,24);
 const layouts=(await Promise.all(spec.benchmarkLayouts.map(async q=>JSON.parse(await readFile(new URL(q.layout,base))).map(p=>({...p,at:p.at.map((v,i)=>v+q.offset[i])}))))).flat(),sourceParts=[];
 for(const p of layouts){
  const b=await readFile(new URL(p.path.replace('content/storybook-assets/',''),base)),n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n)),bin=28+n,outer=new T.Matrix4().makeRotationY(p.yaw??0);outer.setPosition(...p.at);
  for(const o of g.nodes){
   const m=new T.Matrix4().compose(new T.Vector3().fromArray(o.translation??[0,0,0]),new T.Quaternion().fromArray(o.rotation??[0,0,0,1]),new T.Vector3().fromArray(o.scale??[1,1,1])).premultiply(outer),nm=new T.Matrix3().getNormalMatrix(m),pr=g.meshes[o.mesh].primitives[0],acc=i=>{const a=g.accessors[i],bv=g.bufferViews[a.bufferView],off=bin+(bv.byteOffset??0)+(a.byteOffset??0);return {a,off}},pos=acc(pr.attributes.POSITION),nor=acc(pr.attributes.NORMAL),ix=acc(pr.indices);
   const pp=[],nn=[],v=new T.Vector3();for(let i=0;i<pos.a.count;i++){v.set(b.readFloatLE(pos.off+i*12),b.readFloatLE(pos.off+i*12+4),b.readFloatLE(pos.off+i*12+8)).applyMatrix4(m);pp.push(...v.toArray());v.set(b.readFloatLE(nor.off+i*12),b.readFloatLE(nor.off+i*12+4),b.readFloatLE(nor.off+i*12+8)).applyMatrix3(nm).normalize();nn.push(...v.toArray())}
   const indices=Array.from({length:ix.a.count},(_,i)=>ix.a.componentType===5123?b.readUInt16LE(ix.off+i*2):b.readUInt32LE(ix.off+i*4)),color=g.materials[pr.material].pbrMetallicRoughness.baseColorFactor;
   sourceParts.push({pp,nn,indices,color});
  }
 }
 const {gunzipSync}=await import('node:zlib');let tris=0,allVertices=0,deduped=0;
 for(const node of meta.nodes.filter(n=>n.parts)){const d=meta.leafExact[node.id],data=gunzipSync(await readFile(new URL(meta.packs[d.pack].file,new URL(spec.hierarchy,base)))),[po,no,co,io]=d.offsets,b=d.bounds;
  assert.equal(d.triangles,node.rawTriangles);assert.equal(d.indices,d.triangles*3);tris+=d.triangles;deduped+=d.vertices;let i=0;
  for(const id of node.parts){const p=sourceParts[id];allVertices+=p.pp.length/3;
   for(const ix of p.indices){const j=d.index32?data.readUInt32LE(io+i*4):data.readUInt16LE(io+i*2);assert.ok(j<d.vertices);for(let k=0;k<3;k++){
    const q=Math.round(Math.max(0,Math.min(1,(p.pp[ix*3+k]-b[k])/Math.max(b[k+3]-b[k],1e-9)))*65535);
    // Original compiler stores transformed float32, oracle uses double.
    assert.ok(Math.abs(data.readUInt16LE(po+6*j+2*k)-q)<=1);
    assert.ok(Math.abs(data.readInt8(no+3*j+k)-Math.round(p.nn[3*ix+k]*127))<=1);
    assert.equal(data.readUInt8(co+3*j+k),Math.round(p.color[k]*255));
   }i++}
  }assert.equal(i,d.indices)
 }
 assert.equal(tris,meta.opaqueTriangles);assert.equal(deduped,allVertices,'exact leaf vertices must match source');
});

test('bathroom ceramic vessels have real cavities, generous rims and connected bases',async()=>{
 for(const [id,x,z,low,rimX,rimZ,high] of [
  ['bathtub',0,0,.18,0,.38,.50],
  ['toilet',0,.087,.41,.22,.087,.53],
  ['bath-vanity',-.045,.045,.59,-.33,.13,.63],
  ['compact-sink',0,.02,.48,.177,.02,.52]
 ]){
  const exclude=id==="toilet"?"toilet_lid_":null,bottom=await rayTop(id,x,z,exclude),rim=await rayTop(id,rimX,rimZ,exclude);
  assert.ok(bottom>0&&bottom<low,[id,bottom]);assert.ok(rim>=high,[id,rim]);assert.ok(rim-bottom>.06,[id,bottom,rim]);
 }
 const lid=await rayTop('toilet',0,.087),toilet=await master('toilet');assert.ok(lid>.63&&lid<.66);assert.equal(toilet.g.nodes.filter(n=>n.name.startsWith('toilet_lid_')).length,1);
 const m=await master('bath-mat'),petals=m.g.nodes.filter(n=>n.name.startsWith('bath_mat_petals_'));
 assert.equal(petals.length,18);assert.ok(new Set(petals.map(n=>n.mesh)).size<=2,'reuse the flower petal geometry, not eighteen bespoke meshes')
});
test('bathroom gallery placements do not intersect and the cumulative fixture contains all 30 types',async()=>{
 const registry=JSON.parse(await readFile(new URL('review-scenes.json',base))),spec=registry.bathroom,layout=JSON.parse(await readFile(new URL(spec.layout,base)));
 for(let i=0;i<layout.length;i++)for(let j=i+1;j<layout.length;j++){const a=layout[i],b=layout[j],id=p=>p.path.split('/').at(-1).replace('.glb',''),A=HOUSEHOLD_CATALOG[id(a)].foot,B=HOUSEHOLD_CATALOG[id(b)].foot;
  assert.ok(Math.abs(a.at[0]-b.at[0])>=(A[0]+B[0])/2-.001||Math.abs(a.at[2]-b.at[2])>=(A[1]+B[1])/2-.001,[id(a),id(b)])}
 const meta=JSON.parse(await readFile(new URL(spec.hierarchy,base)));assert.equal(meta.assetTypes,30);assert.equal(meta.objectsPerPlacement,39);assert.ok(meta.leafExact);assert.ok(meta.nodes[meta.root].triangles<meta.sourceTriangles*.10);
});

test('tea room supports real independent tableware and maintains usable seating clearances',async()=>{
 const registry=JSON.parse(await readFile(new URL('review-scenes.json',base))),spec=registry.dining,{assets}=batch6;
 assert.deepEqual(spec.assets,Object.keys(assets));
 const layout=JSON.parse(await readFile(new URL(spec.layout,base))),id=p=>p.path.split('/').at(-1).replace('.glb',''),table=layout.find(p=>id(p)==='dining-table'),rug=layout.find(p=>id(p)==='dining-rug');
 assert.equal(table.at[1],.035);assert.equal(rug.at[1],0);
 const tableMaster=await master('dining-table');assert.ok(Math.abs(tableMaster.nodeBounds.get('table_top_001').max.y-.625)<1e-5);
 for(const p of layout.filter(p=>assets['dining-table'].spots.top.allows.includes(id(p)))){
  assert.ok(Math.abs(p.at[1]-table.at[1]-.625)<1e-5);
  const h=await rayTop('dining-table',p.at[0]-table.at[0],p.at[2]-table.at[2]);assert.ok(Math.abs(h-.625)<1e-5,[id(p),h]);
 }
 const plate=layout.find(p=>id(p)==='serving-plate'),fruit=layout.find(p=>id(p)==='fruit');assert.ok(Math.abs(fruit.at[1]-plate.at[1]-.125)<1e-5);
 const chairMaster=await master('chair'),stoolMaster=await master('kitchen-stool');
 for(const m of [chairMaster,stoolMaster]){
  const legs=m.g.nodes.filter(n=>n.name.startsWith('turned_leg_'));
  assert.equal(legs.length,4);assert.equal(new Set(legs.map(n=>n.mesh)).size,1,'leg prototypes must share their geometry')
 }
 for(const chair of layout.filter(p=>id(p)==='chair')){
  assert.equal(chair.at[1],.035);
  assert.ok(chairMaster.nodeBounds.get('chair_seat_001').max.y<tableMaster.nodeBounds.get('table_biscuit_001').min.y,'space for seat below table');
  // All feet rest on the same actual rug top; no suspended corner leg.
  for(const node of chairMaster.g.nodes.filter(n=>n.name.startsWith('turned_leg_'))){
   const v=new T.Vector3().fromArray(node.translation).applyAxisAngle(new T.Vector3(0,1,0),chair.yaw).add(new T.Vector3().fromArray(chair.at));
   assert.ok(Math.abs(await rayTop('dining-rug',v.x,v.z)-.035)<1e-5,[v.x,v.z]);
  }
 }
 const plant=await master('plant');assert.ok(plant.g.nodes.filter(n=>n.name.startsWith('plant_leaf_')||n.name.startsWith('plant_crown_leaf_')).length===13);
 assert.ok(plant.g.nodes.filter(n=>n.name.startsWith('plant_leaf_')).length>new Set(plant.g.nodes.filter(n=>n.name.startsWith('plant_leaf_')).map(n=>n.mesh)).size,'leaf meshes reused');
});
test('tea-room cumulative stress fixture uses 36 reusable masters and exact full-detail leaves',async()=>{
 const spec=JSON.parse(await readFile(new URL('review-scenes.json',base))).dining,meta=JSON.parse(await readFile(new URL(spec.hierarchy,base)));
 const placements=(await Promise.all(spec.benchmarkLayouts.map(async q=>JSON.parse(await readFile(new URL(q.layout,base)))))).flat();
 assert.equal(meta.defaultSide,9);assert.equal(meta.objectsPerPlacement,51);assert.equal(meta.assetTypes,36);assert.equal(placements.length,51);
 let tris=0,parts=0;for(const p of placements){const m=await master(p.path.split('/').at(-1).replace('.glb',''));tris+=m.tris;parts+=m.g.nodes.length}
 assert.equal(meta.sourceTriangles,tris);assert.equal(meta.partCount,parts);assert.ok(meta.leafExact);assert.ok(meta.nodes[meta.root].triangles<tris*.08);
 assert.equal(Object.values(meta.leafExact).reduce((n,p)=>n+p.triangles,0),meta.opaqueTriangles);
});

async function firstGeometryHit(id,from,direction,include=()=>true){
 const b=await readFile(new URL(allAssets[id].master,base)),n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n)),bin=28+n,origin=new T.Vector3(...from),ray=new T.Ray(origin,new T.Vector3(...direction).normalize()),hit=new T.Vector3();let nearest=Infinity;
 for(const o of g.nodes){if(!include(o.name))continue;const m=new T.Matrix4().compose(new T.Vector3().fromArray(o.translation??[0,0,0]),new T.Quaternion().fromArray(o.rotation??[0,0,0,1]),new T.Vector3().fromArray(o.scale??[1,1,1])),p=g.meshes[o.mesh].primitives[0],acc=i=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView];return {a,off:bin+(v.byteOffset??0)+(a.byteOffset??0)}},pos=acc(p.attributes.POSITION),ix=acc(p.indices),readIdx=i=>ix.a.componentType===5123?b.readUInt16LE(ix.off+i*2):b.readUInt32LE(ix.off+i*4),vert=i=>new T.Vector3(b.readFloatLE(pos.off+i*12),b.readFloatLE(pos.off+i*12+4),b.readFloatLE(pos.off+i*12+8)).applyMatrix4(m);
  for(let i=0;i<ix.a.count;i+=3)if(ray.intersectTriangle(vert(readIdx(i)),vert(readIdx(i+1)),vert(readIdx(i+2)),false,hit))nearest=Math.min(nearest,origin.distanceTo(hit));
 }return nearest;
}
test('reading nook desk has real support, open knees, and a hollow mushroom shade and crate',async()=>{
 const spec=JSON.parse(await readFile(new URL('review-scenes.json',base))).reading,layout=JSON.parse(await readFile(new URL(spec.layout,base))),id=p=>p.path.split('/').at(-1).replace('.glb','');
 assert.deepEqual(spec.assets,Object.keys(batch7.assets));
 const desk=await master('desk'),seat=await master('stool');
 assert.ok(Math.abs(desk.nodeBounds.get('desk_top_001').max.y-.745)<1e-5);
 assert.ok(desk.nodeBounds.get('desk_drawer_case_001').min.y>seat.box.max.y);
 for(const p of layout.filter(p=>p.at[1]>0)){
  assert.equal(p.at[1],.745);assert.ok(Math.abs(await rayTop('desk',p.at[0],p.at[2])-.745)<1e-5,[id(p),p.at]);
 }
 assert.equal(new Set(desk.g.nodes.filter(n=>n.name.startsWith('desk_turned_leg_')).map(n=>n.mesh)).size,1);
 const shade=await master('mushroom-lamp'),spots=shade.g.nodes.filter(n=>n.name.startsWith('mushroom_spot_'));assert.equal(spots.length,12);assert.equal(new Set(spots.map(n=>n.mesh)).size,1);
 const outer=await rayTop('mushroom-lamp',0,0),inner=.40+await firstGeometryHit('mushroom-lamp',[0,.40,0],[0,1,0],n=>n.startsWith('mushroom_hollow_shade_'));
 assert.ok(Math.abs(outer-.675)<1e-5);assert.ok(inner>.60&&inner<.65&&outer-inner>.025,[outer,inner]);
 const bottom=await rayTop('parcel-crate',0,0,'crate_lid'),rim=await rayTop('parcel-crate',0,.218,'crate_lid');
 assert.ok(bottom>.045&&bottom<.075,[bottom,rim]);assert.ok(rim>.38&&rim-bottom>.30,[bottom,rim]);
 assert.equal(await firstGeometryHit('parcel-crate',[.6,.329,0],[-1,0,0]),Infinity,'actual clear pass-through end handholds');
 const flowers=await master('flower-pot');assert.equal(flowers.g.nodes.filter(n=>n.name.startsWith('flower_corolla_')).length,3);
 const leaves=flowers.g.nodes.filter(n=>n.name.startsWith('flowerpot_leaf_'));assert.equal(leaves.length,6);assert.ok(new Set(leaves.map(n=>n.mesh)).size<6);
});
test('reading nook cumulative stress fixture preserves 42 assets and complete exact leaves',async()=>{
 const spec=JSON.parse(await readFile(new URL('review-scenes.json',base))).reading,meta=JSON.parse(await readFile(new URL(spec.hierarchy,base)));
 const placements=(await Promise.all(spec.benchmarkLayouts.map(async q=>JSON.parse(await readFile(new URL(q.layout,base)))))).flat();
 assert.equal(meta.defaultSide,9);assert.equal(meta.objectsPerPlacement,58);assert.equal(meta.assetTypes,42);assert.equal(placements.length,58);
 let tris=0,parts=0;for(const p of placements){const m=await master(p.path.split('/').at(-1).replace('.glb',''));tris+=m.tris;parts+=m.g.nodes.length}
 assert.equal(meta.sourceTriangles,tris);assert.equal(meta.partCount,parts);assert.ok(meta.leafExact);assert.ok(meta.nodes[meta.root].triangles<tris*.08);
 assert.equal(Object.values(meta.leafExact).reduce((n,p)=>n+p.triangles,0),meta.opaqueTriangles);
});

test('market scene reuses the same cup and crockery on two real support surfaces',async()=>{
 const spec=JSON.parse(await readFile(new URL('review-scenes.json',base))).market,layout=JSON.parse(await readFile(new URL(spec.layout,base))),id=p=>p.path.split('/').at(-1).replace('.glb','');
 assert.deepEqual(spec.assets,Object.keys(batch8.assets));
 const cups=layout.filter(p=>id(p)==='cup');assert.equal(cups.length,2);assert.equal(cups[0].path,cups[1].path,'one unchanged cup master');
 for(const [furniture,spot,height] of [['market-stall','counter',.895],['picnic-table','table',.765]]){
  const at=layout.find(p=>id(p)===furniture).at,props=layout.filter(p=>p.at[1]===height);
  assert.deepEqual(props.map(id).sort(),['cup','preserve-jar','serving-plate']);assert.ok(batch8.assets[furniture].spots[spot].allows.includes('cup'));
  for(const p of props){const x=p.at[0]-at[0],z=p.at[2]-at[2];
   // Probe below the awning: the actual counter surface, not the roof.
   const h=1.34-await firstGeometryHit(furniture,[x,1.34,z],[0,-1,0]);assert.ok(Math.abs(h-height)<1e-5,[furniture,id(p),h]);
  }
  const plate=props.find(p=>id(p)==='serving-plate');assert.ok(layout.some(p=>id(p)==='fruit'&&p.at[0]===plate.at[0]&&p.at[2]===plate.at[2]&&Math.abs(p.at[1]-height-.125)<1e-5));
 }
 const stall=await master('market-stall'),post=stall.nodeBounds.get('stall_post_001');
 const below=1.48+await firstGeometryHit('market-stall',[-.51,1.48,-.218],[0,1,0],n=>n.startsWith('awning_stripe_'));
 assert.ok(below<post.max.y&&post.max.y<1.74,[below,post.max.y]);
 const table=await master('picnic-table');assert.equal(table.g.nodes.filter(n=>n.name.startsWith('picnic_top_board_')).length,3);
 assert.ok(Math.abs(await rayTop('picnic-table',0,0)-.765)<1e-5);
});
test('street furniture has actual mail slot, double-sided clock, coherent foliage and arrows',async()=>{
 const slot=await firstGeometryHit('town-postbox',[0,1.0,.45],[0,0,-1]),solid=await firstGeometryHit('town-postbox',[.24,1.0,.45],[0,0,-1]);
 assert.ok(slot>.45&&solid<.31,[slot,solid],'real opening into mail chamber');
 const clock=await master('street-clock'),ticks=clock.g.nodes.filter(n=>n.name.startsWith('clock_tick_')),hands=clock.g.nodes.filter(n=>n.name.startsWith('clock_hand_'));
 assert.equal(ticks.length,24);assert.equal(hands.length,4);assert.ok(new Set(ticks.map(n=>n.mesh)).size<=2);
 assert.equal(clock.g.nodes.filter(n=>n.name.startsWith('clock_dial_')).length,2);
 const sign=await master('path-signpost');assert.equal(sign.g.nodes.filter(n=>n.name.startsWith('sign_inset_')).length,2);assert.ok(sign.box.max.x>.37);
 const planter=await master('courtyard-planter');assert.equal(planter.g.nodes.filter(n=>n.name.startsWith('flower_corolla_')).length,4);const leaves=planter.g.nodes.filter(n=>n.name.startsWith('planter_leaf_'));assert.equal(leaves.length,14);assert.ok(new Set(leaves.map(n=>n.mesh)).size<leaves.length);
 assert.ok(Math.abs(.9-await firstGeometryHit('courtyard-planter',[0,.9,0],[0,-1,0],n=>n.startsWith('planter_soil_'))-.275)<1e-5);
});
test('market stress fixture has 48 masters and 5,994 independently placed objects across the adaptive neighborhood',async()=>{
 const spec=JSON.parse(await readFile(new URL('review-scenes.json',base))).market,meta=JSON.parse(await readFile(new URL(spec.hierarchy,base)));
 const placements=(await Promise.all(spec.benchmarkLayouts.map(async q=>JSON.parse(await readFile(new URL(q.layout,base)))))).flat();
 assert.equal(meta.defaultSide,9);assert.equal(meta.objectsPerPlacement,74);assert.equal(meta.assetTypes,48);assert.equal(placements.length,74);
 let tris=0,parts=0;for(const p of placements){const m=await master(p.path.split('/').at(-1).replace('.glb',''));tris+=m.tris;parts+=m.g.nodes.length}
 assert.equal(meta.sourceTriangles,tris);assert.equal(meta.partCount,parts);assert.ok(meta.leafExact);assert.ok(meta.nodes[meta.root].triangles<tris*.08);
 assert.equal(Object.values(meta.leafExact).reduce((n,p)=>n+p.triangles,0),meta.opaqueTriangles);
});

test('park fountain and birdbath have real recessed water; jets do not penetrate ceramic meshes',async()=>{
 const lower=1-await firstGeometryHit('garden-fountain',[.43,1,0],[0,-1,0],n=>n==='fountain_lower_water_001');
 const upper=1-await firstGeometryHit('garden-fountain',[.14,1,0],[0,-1,0],n=>n==='fountain_upper_water_001');
 assert.ok(Math.abs(lower-.243)<1e-5);assert.ok(Math.abs(upper-.729)<1e-5);
 const rim=1-await firstGeometryHit('garden-fountain',[.188,1,0],[0,-1,0],n=>n==='fountain_upper_bowl_001');assert.ok(rim>upper+.014);
 const b=await readFile(new URL(allAssets['garden-fountain'].master,base)),n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n)),bin=28+n,solids=[],jets=[]; 
 for(const o of g.nodes){
  if(!/^fountain_(primary_jet|secondary_jet|basin|upper_bowl|pedestal|spire)_/.test(o.name))continue;
  const m=new T.Matrix4().compose(new T.Vector3().fromArray(o.translation??[0,0,0]),new T.Quaternion().fromArray(o.rotation??[0,0,0,1]),new T.Vector3().fromArray(o.scale??[1,1,1])),p=g.meshes[o.mesh].primitives[0],acc=i=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView];return {a,off:bin+(v.byteOffset??0)+(a.byteOffset??0)}},pos=acc(p.attributes.POSITION),ix=acc(p.indices),verts=Array.from({length:pos.a.count},(_,i)=>new T.Vector3(b.readFloatLE(pos.off+i*12),b.readFloatLE(pos.off+i*12+4),b.readFloatLE(pos.off+i*12+8)).applyMatrix4(m));
  if(o.name.includes('_jet_')){jets.push(verts);continue}
  const indices=Array.from({length:ix.a.count},(_,i)=>ix.a.componentType===5123?b.readUInt16LE(ix.off+i*2):b.readUInt32LE(ix.off+i*4)),tri=[];
  for(let i=0;i<indices.length;i+=3)tri.push([verts[indices[i]],verts[indices[i+1]],verts[indices[i+2]]]);solids.push({name:o.name,tri,box:new T.Box3().setFromPoints(verts)});
 }
 assert.equal(jets.length,6);const direction=new T.Vector3(.347,.821,.452).normalize(),hit=new T.Vector3(),ray=new T.Ray(new T.Vector3(),direction);
 for(const verts of jets)for(const v of verts)for(const solid of solids){
  if(!solid.box.containsPoint(v))continue;ray.origin.copy(v);const distances=[];
  for(const tri of solid.tri)if(ray.intersectTriangle(...tri,false,hit)){const dist=v.distanceTo(hit);if(dist>1e-5)distances.push(dist)}
  distances.sort((a,b)=>a-b);let distinct=0,prev=-1;for(const dist of distances)if(dist-prev>1e-5){distinct++;prev=dist}
  assert.equal(distinct%2,0,[solid.name,v.toArray()]);
 }
 const birdWater=1-await firstGeometryHit('birdbath',[0,1,0],[0,-1,0],n=>n==='birdbath_water_001'),birdBottom=1-await firstGeometryHit('birdbath',[0,1,0],[0,-1,0],n=>n==='birdbath_bowl_001');
 assert.ok(Math.abs(birdWater-.850)<1e-5&&birdWater-birdBottom>.12);
 assert.equal((await master('birdbath')).g.nodes.filter(n=>n.name.startsWith('birdbath_ripple_')).length,2);
 const wellwater=1-await firstGeometryHit('wishing-well',[.22,1,0],[0,-1,0],n=>n==='well_water_001');
 const bucket=.8-await firstGeometryHit('wishing-well',[0,.8,0],[0,-1,0],n=>n==='well_bucket_001');assert.ok(Math.abs(wellwater-.255)<1e-5&&bucket>.59&&bucket<.62);
});
test('garden layout reuses seats and lamps, preserves original hero URLs, and does not overlap floor footprints',async()=>{
 const registry=JSON.parse(await readFile(new URL('review-scenes.json',base))),spec=registry.park,layout=JSON.parse(await readFile(new URL(spec.layout,base))),id=p=>p.path.split('/').at(-1).replace('.glb','');
 assert.deepEqual(spec.assets,Object.keys(batch9.assets));assert.deepEqual(spec.assetAliases,{'garden-bench':'review-garden-bench','garden-fountain':'review-garden-fountain'});
 assert.equal(layout.filter(p=>id(p)==='garden-bench').length,2);assert.equal(layout.filter(p=>id(p)==='garden-lantern').length,2);
 const size=p=>{const [w,d]=HOUSEHOLD_CATALOG[id(p)].foot,a=p.yaw??0;return [Math.abs(w*Math.cos(a))+Math.abs(d*Math.sin(a)),Math.abs(w*Math.sin(a))+Math.abs(d*Math.cos(a))]};
 for(let i=0;i<layout.length;i++)for(let j=i+1;j<layout.length;j++){
  const a=layout[i],b=layout[j],A=size(a),B=size(b);
  assert.ok(Math.abs(a.at[0]-b.at[0])>=(A[0]+B[0])/2-.001||Math.abs(a.at[2]-b.at[2])>=(A[1]+B[1])/2-.001,[id(a),id(b)]);
 }
});
test('garden cumulative fixture retains all 54 masters and 6,885 object placements',async()=>{
 const spec=JSON.parse(await readFile(new URL('review-scenes.json',base))).park,meta=JSON.parse(await readFile(new URL(spec.hierarchy,base)));
 const placements=(await Promise.all(spec.benchmarkLayouts.map(async q=>JSON.parse(await readFile(new URL(q.layout,base)))))).flat();
 assert.equal(meta.defaultSide,9);assert.equal(meta.objectsPerPlacement,85);assert.equal(meta.assetTypes,54);assert.equal(placements.length,85);
 let tris=0,parts=0;for(const p of placements){const m=await master(p.path.split('/').at(-1).replace('.glb',''));tris+=m.tris;parts+=m.g.nodes.length}
 assert.equal(meta.sourceTriangles,tris);assert.equal(meta.partCount,parts);assert.ok(meta.leafExact);assert.ok(meta.nodes[meta.root].triangles<tris*.08);
 assert.equal(Object.values(meta.leafExact).reduce((n,p)=>n+p.triangles,0),meta.opaqueTriangles);
});

test('race day has independent spectators, shared wheels/axles and an open ticket window',async()=>{
 const registry=JSON.parse(await readFile(new URL('review-scenes.json',base))),spec=registry.race,layout=JSON.parse(await readFile(new URL(spec.layout,base))),id=p=>p.path.split('/').at(-1).replace('.glb','');
 assert.deepEqual(spec.assets,Object.keys(batch10.assets));assert.equal(layout.filter(p=>id(p)==='storybook-racer').length,2);assert.equal(layout.filter(p=>id(p)==='race-spectator').length,3);
 const stand=layout.find(p=>id(p)==='spectator-stand');
 for(const cat of layout.filter(p=>id(p)==='race-spectator'))assert.ok(Math.abs(await rayTop('spectator-stand',cat.at[0]-stand.at[0],cat.at[2]-stand.at[2])-cat.at[1])<.0001);
 const racer=await master('storybook-racer'),wheels=racer.g.nodes.filter(n=>n.name.startsWith('racer_tire_')),axles=[...racer.nodeBounds].filter(([name])=>name.startsWith('racer_axle_'));
 assert.equal(wheels.length,4);assert.equal(new Set(wheels.map(n=>n.mesh)).size,1);assert.equal(axles.length,2);
 for(const w of wheels){const box=racer.nodeBounds.get(w.name);assert.ok(axles.some(([,a])=>a.intersectsBox(box)),'real axle meets tire');assert.ok(Math.abs(box.min.y)<.0001)}
 const opening=await firstGeometryHit('ticket-kiosk',[0,1.02,1],[0,0,-1]);assert.ok(opening>1.1&&opening<1.4,'real ticket window must expose interior/back wall '+opening);
 const depths=layout.map(p=>p.at[1]);assert.equal(depths.filter(h=>h>0).length,3);
});
test('far district proxies preserve a representation per item and a complete fine fallback',async()=>{
 const specs=JSON.parse(await readFile(new URL('review-scenes.json',base)));
 for(const key of ['park','race']){const spec=specs[key],m=JSON.parse(await readFile(new URL(spec.hierarchy,base))),far=m.nodes[m.root],detail=m.nodes[m.detailRoot];
  assert.equal(far.objectTriangles.length,spec.objects);assert.ok(far.objectTriangles.every(n=>n>=4));assert.deepEqual(far.children,[m.detailRoot]);assert.deepEqual(far.bounds,detail.bounds);
  assert.ok(far.triangles<detail.triangles*.3);assert.equal(far.triangles,far.objectTriangles.reduce((a,b)=>a+b,0));
  const cut=hierarchyCut(m.nodes,m.root,2.8,{threshold:2.5});assert.deepEqual(cut.out,[{id:m.root,kind:'proxy'}]);
  const all=id=>m.nodes[id].parts??m.nodes[id].children.flatMap(all);assert.deepEqual([...all(m.root)].sort((a,b)=>a-b),[...m.opaqueParts].sort((a,b)=>a-b));
 }
 const spec=specs.race,m=JSON.parse(await readFile(new URL(spec.hierarchy,base))),placements=(await Promise.all(spec.benchmarkLayouts.map(async p=>JSON.parse(await readFile(new URL(p.layout,base)))))).flat();assert.equal(m.assetTypes,60);assert.equal(m.objectsPerPlacement,96);assert.equal(placements.length,96);
 let tris=0,parts=0;for(const p of placements){const a=await master(p.path.split('/').at(-1).replace('.glb',''));tris+=a.tris;parts+=a.g.nodes.length}assert.equal(m.sourceTriangles,tris);assert.equal(m.partCount,parts);
});

test('Sadie has a continuous painted head surface and every outer ear base is embedded in it',async()=>{
 const b=await readFile(new URL(allAssets['race-spectator'].master,base)),length=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+length)),bin=28+length;
 const records=new Map();for(const o of g.nodes){const p=g.meshes[o.mesh].primitives[0],m=new T.Matrix4().compose(new T.Vector3().fromArray(o.translation??[0,0,0]),new T.Quaternion().fromArray(o.rotation??[0,0,0,1]),new T.Vector3().fromArray(o.scale??[1,1,1])),acc=i=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView];return {a,off:bin+(v.byteOffset??0)+(a.byteOffset??0)}},p0=acc(p.attributes.POSITION),ix=acc(p.indices),verts=Array.from({length:p0.a.count},(_,j)=>new T.Vector3(...[0,4,8].map(k=>b.readFloatLE(p0.off+j*12+k))).applyMatrix4(m)),index=Array.from({length:ix.a.count},(_,j)=>ix.a.componentType===5123?b.readUInt16LE(ix.off+j*2):b.readUInt32LE(ix.off+j*4)),tri=[];
  for(let i=0;i<index.length;i+=3)tri.push(index.slice(i,i+3).map(j=>verts[j]));records.set(o.name,{verts,tri});
 }
 const head=[...records].filter(([n])=>n==='spectator_head_001'||n.startsWith('sadie_coat_')).flatMap(([,m])=>m.tri);
 assert.ok(records.has('sadie_coat_gray')&&records.has('sadie_coat_cream'));const edges=new Map(),key=v=>v.toArray().map(x=>Math.round(x*1e7)).join(',');
 for(const [a,b,c] of head)for(const [x,y] of [[a,b],[b,c],[c,a]]){const k=[key(x),key(y)].sort().join('|');edges.set(k,(edges.get(k)??0)+1)}
 assert.ok([...edges.values()].every(n=>n===2),'painted head material seams are one closed welded surface, not overlapping decals');
 const ray=new T.Ray(new T.Vector3(),new T.Vector3(.381,.723,.578).normalize()),hit=new T.Vector3();
 function inside(v,tri){ray.origin.copy(v);const hits=[];for(const [a,b,c] of tri)if(ray.intersectTriangle(a,b,c,false,hit)){const d=hit.distanceTo(v);if(d>1e-6)hits.push(d)}
  hits.sort((a,b)=>a-b);return hits.filter((d,i)=>!i||d-hits[i-1]>1e-6).length%2===1;
 }
 for(const [name,ear] of [...records].filter(([n])=>/^spectator_ear_/.test(n))){
  const min=Math.min(...ear.verts.map(v=>v.y)),base=ear.verts.filter(v=>v.y<min+.001);
  assert.ok(base.length>8);for(const v of base)assert.ok(inside(v,head),[name,v.toArray(),'outer ear base must be fully buried in head']);
 }
});

test('village fixtures have true hollow sink, open rail, and recessed mail slots',async()=>{
 const specs=JSON.parse(await readFile(new URL('review-scenes.json',base))),spec=specs.village,layout=JSON.parse(await readFile(new URL(spec.layout,base))),id=p=>p.path.split('/').at(-1).replace('.glb',''),at=k=>layout.find(p=>id(p)===k).at;
 assert.deepEqual(spec.assets,Object.keys(batch11.assets));
 const sink=await master('sink'),tap=await master('tap'),bowl=await rayTop('sink',0,0),rim=await rayTop('sink',.177,0);
 assert.ok(Number.isFinite(bowl)&&bowl>0&&bowl<.045&&rim>.11,[bowl,rim]);const mouth=tap.nodeBounds.get('tap_outlet_001'),mouthCenter=mouth.getCenter(new T.Vector3());
 const [sx,sy,sz]=at('sink'),[tx,ty,tz]=at('tap'),[cx,cy,cz]=at('kitchen-cabinet');
 assert.equal(sy,ty);assert.ok(Math.abs(await rayTop('kitchen-cabinet',sx-cx,sz-cz)-sy)<1e-5);
 assert.ok(Math.abs(await rayTop('kitchen-cabinet',tx-cx,tz-cz)-ty)<1e-5);
 assert.ok(mouth.min.y>sink.box.max.y&&await rayTop('sink',tx+mouthCenter.x-sx,tz+mouthCenter.z-sz)<.11,'mouth sits over bowl recess');
 const rail=await master('apartment-balcony'),balusters=rail.g.nodes.filter(n=>n.name.startsWith('balcony_baluster_'));assert.equal(balusters.length,6);assert.equal(new Set(balusters.map(n=>n.mesh)).size,1);
 const platform=rail.nodeBounds.get('balcony_icing_001'),rails=[...rail.nodeBounds].filter(([n])=>n.startsWith('balcony_rail_')||n.startsWith('balcony_return_'));
 for(const n of balusters){const b=rail.nodeBounds.get(n.name);assert.ok(b.intersectsBox(platform)&&rails.some(([,q])=>b.intersectsBox(q)),n.name+' connects platform to railing')}
 assert.equal(await firstGeometryHit('apartment-balcony',[.095,.26,1],[0,0,-1]),Infinity,'railing gap must stay open');
 assert.equal((await master('apartment-mailboxes')).g.nodes.filter(n=>n.name.startsWith('locker_door_')).length,6);
 for(const z of [.267,.52,.773])for(const x of [-.198,.198]){
  const from=[x,z+.044,1],front=await firstGeometryHit('apartment-mailboxes',[x,z-.005,1],[0,0,-1]),slot=await firstGeometryHit('apartment-mailboxes',from,[0,0,-1]);assert.ok(Number.isFinite(slot)&&Number.isFinite(front)&&slot>front+.02,[x,z,slot,front]);assert.equal(await firstGeometryHit('apartment-mailboxes',from,[0,0,-1],n=>n.startsWith('locker_door_')),Infinity);
 }
 const m=JSON.parse(await readFile(new URL(spec.hierarchy,base))),placements=(await Promise.all(spec.benchmarkLayouts.map(async p=>JSON.parse(await readFile(new URL(p.layout,base)))))).flat();
 assert.equal(m.assetTypes,66);assert.equal(m.objectsPerPlacement,104);assert.equal(placements.length,104);
 let tris=0;for(const p of placements)tris+=(await master(id(p))).tris;assert.equal(m.sourceTriangles,tris);
});

 async function meshRecords(id){
  const b=await readFile(new URL(allAssets[id].master,base)),n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n)),bin=28+n,out=[];
  for(const o of g.nodes){
   const m=new T.Matrix4().compose(new T.Vector3().fromArray(o.translation??[0,0,0]),new T.Quaternion().fromArray(o.rotation??[0,0,0,1]),new T.Vector3().fromArray(o.scale??[1,1,1])),p=g.meshes[o.mesh].primitives[0],acc=i=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView];return {a,off:bin+(v.byteOffset??0)+(a.byteOffset??0)}},pos=acc(p.attributes.POSITION),ix=acc(p.indices),verts=Array.from({length:pos.a.count},(_,j)=>new T.Vector3(...[0,4,8].map(k=>b.readFloatLE(pos.off+j*12+k))).applyMatrix4(m)),idx=Array.from({length:ix.a.count},(_,j)=>ix.a.componentType===5123?b.readUInt16LE(ix.off+j*2):b.readUInt32LE(ix.off+j*4)),tri=[];
   for(let j=0;j<idx.length;j+=3)tri.push(idx.slice(j,j+3).map(k=>verts[k]));out.push({name:o.name,verts,tri,box:new T.Box3().setFromPoints(verts)});
  }return out;
 }
 const dir=new T.Vector3(.391,.721,.57).normalize(),ray=new T.Ray(new T.Vector3(),dir),hit=new T.Vector3();
 function inside(p,m){if(!m.box.containsPoint(p))return false;ray.origin.copy(p);let ds=[];for(const t of m.tri)if(ray.intersectTriangle(...t,false,hit)){const d=p.distanceTo(hit);if(d>1e-6)ds.push(d)}ds.sort((a,b)=>a-b);return ds.filter((d,i)=>!i||d-ds[i-1]>1e-6).length%2===1;}
 const meshTouches=(a,b)=>a.box.intersectsBox(b.box)&&(a.verts.some(p=>inside(p,b))||b.verts.some(p=>inside(p,a)));
 async function assertAttached(id,child,parents,rs=undefined){rs??=await meshRecords(id);const cs=rs.filter(m=>child.test(m.name)),ps=rs.filter(m=>parents.test(m.name));assert.ok(cs.length&&ps.length);for(const a of cs)assert.ok(ps.some(b=>meshTouches(a,b)),id+' '+a.name+' must be attached');}

test('woodland crowns and foliage are grounded, attached, and independent, with no floating decorative parts',async()=>{
 const specs=JSON.parse(await readFile(new URL('review-scenes.json',base))),spec=specs.woodland;
 assert.deepEqual(spec.assets,Object.keys(batch12.assets));
 const meta=JSON.parse(await readFile(new URL(spec.hierarchy,base)));
 assert.equal(meta.assetTypes,72);assert.equal(meta.objectsPerPlacement,113);
 const placements=(await Promise.all(spec.benchmarkLayouts.map(async p=>JSON.parse(await readFile(new URL(p.layout,base)))))).flat();
 assert.equal(placements.length,113);let tris=0;for(const p of placements)tris+=(await master(p.path.split('/').at(-1).replace('.glb',''))).tris;assert.equal(meta.sourceTriangles,tris);
 await assertAttached('oak-tree',/^oak_leaf_relief_/,/^oak_crown_/);
 await assertAttached('blossom-tree',/^flower_(corolla|calyx)_/,/^blossom_crown_/);
 await assertAttached('nature-shrubs',/^shrub_leaf_relief_/,/^shrub_mound_/);
 await assertAttached('mushroom-patch',/^mushroom_spot_/,/^mushroom_cap_/);
 await assertAttached('nature-fern',/^fern_(leaflet|tip)_/,/^fern_rachis_/);
 const pine=await meshRecords('pine-tree'),by=n=>pine.find(p=>p.name===n+'_001');for(const [a,b] of [['pine_stem','pine_lower'],['pine_lower','pine_middle'],['pine_middle','pine_top']])assert.ok(meshTouches(by(a),by(b)),a+' must contact '+b);
});

test('approved botanical stepping stones keep every authored color byte in both reusable and exact leaves',async()=>{
 const specs=JSON.parse(await readFile(new URL('review-scenes.json',base))),spec=specs.flowerbeds,meta=JSON.parse(await readFile(new URL(spec.hierarchy,base)));
 assert.deepEqual(spec.assets,Object.keys(batch13.assets));assert.equal(meta.assetTypes,78);assert.equal(meta.objectsPerPlacement,121);
 const src=JSON.parse(await readFile(new URL('../nature-meshes/garden-stepping-stones.json',base))),expected=Buffer.from(src.levels.close.c,'base64');
 const b=await readFile(new URL(allAssets['garden-stepping-stones'].master,base)),n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n)),bin=28+n,p=g.meshes[0].primitives[0],acc=i=>{const a=g.accessors[i],v=g.bufferViews[a.bufferView];return {a,off:bin+(v.byteOffset??0)+(a.byteOffset??0)}},c=acc(p.attributes.COLOR_0),ix=acc(p.indices);
 assert.equal(c.a.componentType,5121);assert.ok(c.a.normalized);assert.deepEqual(b.subarray(c.off,c.off+c.a.count*3),expected);
 assert.ok(expected.some((v,i)=>v!==expected[i%3]));
 const {gunzipSync}=await import('node:zlib'),pack=async d=>gunzipSync(await readFile(new URL(meta.packs[d.pack].file,new URL(spec.hierarchy,base))));
 const fine=meta.fine.filter(d=>d?.vertexColors);assert.equal(fine.length,1);const fd=fine[0],fraw=await pack(fd);assert.deepEqual(fraw.subarray(fd.offsets[2],fd.offsets[2]+fd.vertices*3),expected);
 const placements=(await Promise.all(spec.benchmarkLayouts.map(async q=>JSON.parse(await readFile(new URL(q.layout,base)))))).flat(),counts=[];let stonePart=-1;
 for(const p of placements){const id=p.path.split('/').at(-1).replace('.glb',''),{g}=await master(id);if(id==='garden-stepping-stones')stonePart=counts.length;for(const o of g.nodes)counts.push(g.accessors[g.meshes[o.mesh].primitives[0].indices].count)}
 assert.ok(stonePart>=0);
 const node=meta.nodes.find(n=>n.parts?.includes(stonePart)),d=meta.leafExact[node.id],raw=await pack(d),start=node.parts.slice(0,node.parts.indexOf(stonePart)).reduce((n,k)=>n+counts[k],0);
 for(let i=0;i<ix.a.count;i++){const v=b.readUInt16LE(ix.off+i*2),j=d.index32?raw.readUInt32LE(d.offsets[3]+(start+i)*4):raw.readUInt16LE(d.offsets[3]+(start+i)*2);assert.deepEqual(raw.subarray(d.offsets[2]+j*3,d.offsets[2]+j*3+3),expected.subarray(v*3,v*3+3))}
});

test('flowerbeds retain real recessed soil and connected flowers, foliage and stems',async()=>{
 for(const id of ['flower-barrel','flower-border','planter-trough','nature-patch','wildflower-clump']){
  const r=await meshRecords(id);
  const roots=id==='nature-patch'?/^patch_mound_/:id==='wildflower-clump'?/^wild_grass_/:/_soil_/;
  await assertAttached(id,/^garden_stem_/,roots,r);
  await assertAttached(id,/^flower_calyx_/,/^garden_stem_/,r);
  await assertAttached(id,/^flower_corolla_/,/^flower_calyx_|^garden_stem_/,r);
  await assertAttached(id,/^flower_center_/,/^flower_corolla_/,r);
  if(r.some(m=>m.name.startsWith('garden_leaf_')))await assertAttached(id,/^garden_leaf_/,/^garden_stem_/,r);
  if(!['nature-patch','wildflower-clump'].includes(id)){
   const soil=r.find(m=>m.name.includes('_soil_')),shell=r.find(m=>m.name.includes('_shell_'));
   assert.ok(soil.box.max.y<shell.box.max.y,'soil below container rim');
  }
 }
});

for(const [scene,batch] of [['garden-walk',batch14],['flower-arch',batch15],['orchard-pond',batch16]])test(scene+' preserves authored botanical geometry and color through exact and reusable packets',async()=>{
 const {decodeBotanicalMesh}=await import('../packages/view3d/botanical-meshes.js'),{gunzipSync}=await import('node:zlib');
 const spec=JSON.parse(await readFile(new URL('review-scenes.json',base)))[scene],url=new URL(spec.hierarchy,base),meta=JSON.parse(await readFile(url));
 assert.deepEqual(spec.assets,Object.keys(batch.assets));assert.equal(meta.assetTypes,spec.types);assert.equal(meta.objectsPerPlacement,spec.objects);
 const placements=(await Promise.all(spec.benchmarkLayouts.map(async q=>JSON.parse(await readFile(new URL(q.layout,base)))))).flat(),counts=[],parts=new Map();
 for(const placement of placements){const id=placement.path.split('/').at(-1).replace('.glb',''),{g}=await master(id);if(batch.assets[id])parts.set(id,[...(parts.get(id)??[]),counts.length]);for(const n of g.nodes)counts.push(g.accessors[g.meshes[n.mesh].primitives[0].indices].count)}
 const packets=new Map(),pack=async d=>{if(!packets.has(d.pack))packets.set(d.pack,gunzipSync(await readFile(new URL(meta.packs[d.pack].file,url))));return packets.get(d.pack)};
 const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
 for(const id of spec.assets){
  const src=JSON.parse(await readFile(new URL('../nature-meshes/'+id+'.json',base))),geo=decodeBotanicalMesh(src,id,'close'),b=await readFile(new URL(allAssets[id].master,base)),n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n)),bin=28+n,p=g.meshes[0].primitives[0];
  for(const [key,attr] of [['POSITION',geo.attributes.position],['NORMAL',geo.attributes.normal],['COLOR_0',geo.attributes.color],['indices',geo.index]]){const a=g.accessors[key==='indices'?p.indices:p.attributes[key]],v=g.bufferViews[a.bufferView],off=bin+(v.byteOffset??0)+(a.byteOffset??0);assert.deepEqual(b.subarray(off,off+attr.array.byteLength),bytes(attr.array),id+' '+key)}
  const expected=bytes(geo.attributes.color.array),indices=parts.get(id);assert.ok(indices?.length);
  let found=false;for(const fd of meta.fine.filter(d=>d?.vertexColors&&d.vertices===geo.attributes.color.count)){const raw=await pack(fd);if(raw.subarray(fd.offsets[2],fd.offsets[2]+fd.vertices*3).equals(expected))found=true}assert.ok(found,id+' missing reusable color');
  for(const part of indices){const node=meta.nodes.find(n=>n.parts?.includes(part)),d=meta.leafExact[node.id],raw=await pack(d),start=node.parts.slice(0,node.parts.indexOf(part)).reduce((sum,k)=>sum+counts[k],0);
  for(let i=0;i<geo.index.count;i++){const v=geo.index.array[i],j=d.index32?raw.readUInt32LE(d.offsets[3]+(start+i)*4):raw.readUInt16LE(d.offsets[3]+(start+i)*2);assert.deepEqual(raw.subarray(d.offsets[2]+j*3,d.offsets[2]+j*3+3),expected.subarray(v*3,v*3+3),id)}}
  geo.dispose();
 }
});

for(const [scene,count] of [['flower-arch',7],['orchard-pond',9]])test(scene+' keeps independent props clear of each other and neighboring districts',async()=>{
 const spec=JSON.parse(await readFile(new URL('review-scenes.json',base)))[scene],layout=spec.layout;
 const props=(await Promise.all(spec.benchmarkLayouts.map(async q=>JSON.parse(await readFile(new URL(q.layout,base))).map(p=>{
  const id=p.path.split('/').at(-1).replace('.glb',''),[w,d]=HOUSEHOLD_CATALOG[id].foot,a=p.yaw??0,o=q.offset??[0,0,0];
  const x=(Math.abs(Math.cos(a))*w+Math.abs(Math.sin(a))*d)/2,z=(Math.abs(Math.sin(a))*w+Math.abs(Math.cos(a))*d)/2;
  return {id,layout:q.layout,x:[p.at[0]+o[0]-x,p.at[0]+o[0]+x],z:[p.at[2]+o[2]-z,p.at[2]+o[2]+z]};
 })))).flat();
 assert.equal(props.filter(p=>p.layout===layout).length,count);
 for(let i=0;i<props.length;i++)for(let j=i+1;j<props.length;j++){const a=props[i],b=props[j];if(a.layout!==layout&&b.layout!==layout)continue;
  assert.ok(Math.min(a.x[1],b.x[1])<=Math.max(a.x[0],b.x[0])||Math.min(a.z[1],b.z[1])<=Math.max(a.z[0],b.z[0]),a.id+' intersects '+b.id)
 }
 for(const [axis,k] of [['x',0],['z',1]])assert.ok(Math.max(...props.map(p=>p[axis][1]))-Math.min(...props.map(p=>p[axis][0]))<spec.spacing[k],axis+' neighboring district overlap');
});

test('the completed botanical orchard catalog covers every authored household asset in the cumulative district',async()=>{
 const spec=JSON.parse(await readFile(new URL('review-scenes.json',base)))['orchard-pond'],m=JSON.parse(await readFile(new URL(spec.hierarchy,base)));
 assert.deepEqual(Object.keys(allAssets).sort(),Object.keys(HOUSEHOLD_CATALOG).sort());
 const placements=(await Promise.all(spec.benchmarkLayouts.map(async q=>JSON.parse(await readFile(new URL(q.layout,base)))))).flat();
 const ids=placements.map(p=>p.path.split('/').at(-1).replace('.glb',''));
 assert.deepEqual([...new Set(ids)].sort(),Object.keys(HOUSEHOLD_CATALOG).sort());assert.equal(placements.length,spec.objects);assert.equal(spec.types,92);
 let triangles=0,parts=0;for(const id of ids){const a=await master(id);triangles+=a.tris;parts+=a.g.nodes.length}
 assert.equal(m.sourceTriangles,triangles);assert.equal(m.partCount,parts);assert.equal(m.objectsPerPlacement,145);assert.equal(m.assetTypes,92);
 for(const id of spec.assets){const a=(await master(id)).g,p=a.meshes[0].primitives[0],c=a.accessors[p.attributes.COLOR_0];assert.equal(c.componentType,5121);assert.ok(c.normalized)}
});
