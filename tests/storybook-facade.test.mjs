import test from 'node:test';import assert from 'node:assert/strict';
import {buildDirectAssetDetails,loadDirectPlan,createNatureContext} from '../packages/model/index.js';
import {storybookFacade,facadeRenderPiece,directJoinState,sourceKey} from '../packages/view3d/direct-render-parts.js';
import {archedFacadeGeometry,fondantRoofGeometry,createPieceLibrary} from '../packages/view3d/pieces.js';
import {readFile} from 'node:fs/promises';
test('storybook facade is a checked-shell skin, not a different house or door',async()=>{
 const p={id:'p0',kind:'house',style:'cottage',color:'cream',variant:0,anchor:[0,0],yaw:0,cells:[[0,0],[1,0],[2,0],[0,1]],entry:{cell:[0,0],face:'2:-1'},entryPinned:true};
 const details=buildDirectAssetDetails(p,{exterior:true}),joins=directJoinState(details),before=JSON.stringify(details.model);assert.ok(details.cells.every(c=>c.appearance===0));
 let arches=0,roofs=0,doors=0,walls=0;
 for(const piece of details.model.pieces){
  const owner=details.owners[piece.id],old=facadeRenderPiece(piece,joins,owner),styled=storybookFacade(piece,joins,owner,p);
  for(const key of ['size','position','rotation','tilt','shape','joinMask','joinHull'])assert.deepEqual(styled[key],old[key]);
  assert.deepEqual(storybookFacade(piece,joins,owner,{...p,style:'villa'}),styled);
  if(owner.part==='roof'){roofs++;assert.ok(styled.tint==='#fff0ce'||styled.material==='storybook-roof')}
  if(owner.part==='wall'||owner.part==='lintel'){walls++;assert.equal(styled.material,'storybook-plaster')}
  if(owner.part==='door'){doors++;assert.equal(sourceKey(styled),sourceKey(old))}
  if(styled.archAxis!==undefined){arches++;assert.equal(styled.archAxis,owner.face.axis);assert.notEqual(sourceKey(styled),sourceKey(old));assert.ok(styled.art.length>=3);assert.ok(styled.art.every(s=>s.face===owner.face.axis*2+(owner.face.sign===1?1:0)))}
 }
 assert.ok(arches>=5&&roofs>=2&&doors===1&&walls>=6);assert.equal(JSON.stringify(details.model),before);
 for(const axis of [0,2]){const g=archedFacadeGeometry(axis),a=g.attributes.position,n=g.attributes.normal;assert.ok(a.count/3<120);assert.ok(g.boundingBox.min.toArray().every(v=>v>=-.5-1e-6));assert.ok(g.boundingBox.max.toArray().every(v=>v<=.5+1e-6));for(let i=0;i<n.count;i++)assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<1e-5);g.dispose()}
 const lib=createPieceLibrary();for(const shape of ['wedge','pyramid']){const original=lib.geometryFor({shape}),soft=fondantRoofGeometry(shape);assert.deepEqual(soft.attributes.position.array,original.attributes.position.array);assert.notDeepEqual(soft.attributes.normal.array,original.attributes.normal.array);soft.dispose()}lib.dispose();
 for(const name of ['roof','plaster','biscuit','cobble','paving']){const b=await readFile(new URL('../content/materials/storybook-'+name+'.jpg',import.meta.url));assert.ok(b.length<12000&&b[0]===255&&b[1]===216)}
});

test('editable Fondant cottages example is ordinary valid town data and its paths acquire recipes',async()=>{const raw=JSON.parse(await readFile(new URL('../content/examples/storybook-cottages-v1.json',import.meta.url))),p=loadDirectPlan(raw);assert.deepEqual(p,raw);const r=createNatureContext().project(p,0).plan.roads;assert.ok(r.some(v=>v.surface==='garden')&&r.some(v=>v.surface==='square')&&r.some(v=>v.surface==='trail'));assert.ok(p.places.every(x=>x.kind!=='house'||x.style==='cottage'))});

test('all three mutable building families keep exact geometry pivots and real openings when decorated',()=>{
 for(const style of ['cottage','villa','townhouse'])for(let variant=0;variant<3;variant++){
  const p={id:'p0',kind:'house',style,color:'coral',variant,anchor:[0,0],yaw:0,cells:[[0,0],[1,0],[1,1]],upper:[[0,0,1],[0,0,2]],entry:{cell:[0,0],face:'2:-1'},entryPinned:true},d=buildDirectAssetDetails(p,{exterior:true}),joins=directJoinState(d),walls=d.model.pieces.filter(piece=>d.owners[piece.id]?.part==='wall');
  assert.ok(walls.length>0);for(const piece of d.model.pieces){const owner=d.owners[piece.id],old=facadeRenderPiece(piece,joins,owner),next=storybookFacade(piece,joins,owner,p);for(const key of ['shape','size','position','rotation','tilt','joinMask','joinHull'])assert.deepEqual(next[key],old[key]);if(owner.part==='door')assert.equal(sourceKey(next),sourceKey(old));if(owner.part==='wall')assert.equal(next.material,'storybook-plaster')}
 }
});
