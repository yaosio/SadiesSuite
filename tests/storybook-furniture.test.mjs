import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import * as T from '../vendor/three.module.min.js';
import {HOUSEHOLD_CATALOG} from '../packages/model/household-catalog.js';
import {hierarchyCut,residentHierarchyCut} from '../packages/view3d/geometry-hierarchy-cut.js';
const base=new URL('../content/storybook-assets/',import.meta.url),batch=JSON.parse(await readFile(new URL('batch-01.json',base))),room=JSON.parse(await readFile(new URL('room.json',base))),meta=JSON.parse(await readFile(new URL('room-hierarchy/room-hierarchy.json',base)));
const batch2=JSON.parse(await readFile(new URL('batch-02.json',base))),allAssets={...batch.assets,...batch2.assets};
async function master(id){
 const b=await readFile(new URL(allAssets[id].master,base)),n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n)),bin=28+n,box=new T.Box3(),v=new T.Vector3(),nodeBounds=new Map();let tris=0;
 for(const o of g.nodes){const m=new T.Matrix4().compose(new T.Vector3().fromArray(o.translation??[0,0,0]),new T.Quaternion().fromArray(o.rotation??[0,0,0,1]),new T.Vector3().fromArray(o.scale??[1,1,1])),p=g.meshes[o.mesh].primitives[0],a=g.accessors[p.attributes.POSITION],bv=g.bufferViews[a.bufferView],off=bin+(bv.byteOffset??0)+(a.byteOffset??0),local=new T.Box3();for(let i=0;i<a.count;i++){v.set(b.readFloatLE(off+12*i),b.readFloatLE(off+12*i+4),b.readFloatLE(off+12*i+8)).applyMatrix4(m);assert.ok(v.toArray().every(Number.isFinite));local.expandByPoint(v)}box.union(local);nodeBounds.set(o.name,local);tris+=g.accessors[p.indices].count/3;}
 return {g,box,tris,nodeBounds}
}
test('review master meshes fit every existing catalog envelope and keep semantic support spots',async()=>{
 for(const [id,a] of Object.entries(allAssets)){const spec=HOUSEHOLD_CATALOG[id];assert.ok(spec);const {box,tris,nodeBounds,g}=await master(id);const [w,d]=spec.foot;
  assert.ok(box.min.x>=-w/2-.0001&&box.max.x<=w/2+.0001,[id,box.min.x,box.max.x,w]);assert.ok(box.min.z>=-d/2-.0001&&box.max.z<=d/2+.0001,[id,box.min.z,box.max.z,d]);assert.ok(Math.abs(box.min.y)<.0001&&box.max.y<=spec.height+.0001,[id,box.max.y,spec.height]);
  assert.ok(tris>0&&tris<=4000,id+' master budget');assert.ok(g.meshes.length<=g.nodes.length);
  assert.deepEqual(Object.keys(a.spots).sort(),Object.keys(spec.spots??{}).sort());
  for(const [spot,data] of Object.entries(a.spots)){const old=spec.spots[spot],part=spec.parts[old.part],top=part.position[1]+part.size[1]/2;assert.ok(Math.abs(data.position[1]-top)<.001,[id,spot,data.position[1],top]);assert.deepEqual(data.allows,old.allows)}
  if(id==='sofa'){const seats=[...nodeBounds].filter(([k])=>k.startsWith('sofa_seat_cushion_'));assert.equal(seats.length,2);for(const [name,b] of seats)assert.ok(Math.abs(b.max.y-.455)<.001,name);assert.ok([...nodeBounds].filter(([k])=>k.startsWith('sofa_back_cushion_')).every(([,b])=>b.max.z<.04))}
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
 const expected=await shape('sofa');for(const id of ['bookcase','bed','nightstand','toy-chest'])assert.deepEqual(await shape(id),expected);
});

test('book cover, spine and gold bands occupy distinct exterior planes; cream trim preserves usable shelves',async()=>{
 const {nodeBounds:b}=await master('book'),spine=b.get('book_spine_001');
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
 assert.ok(m.packs.every(p=>p.file.endsWith('?content='+m.sourceHash)));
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
