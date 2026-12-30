import test from 'node:test';
import assert from 'node:assert/strict';
import {makePiece,deriveJoinMasks,primitiveHull,piecesOverlap,emptyDocument,applyCommand,encodeProjectFile,decodeProjectFile,createEditor} from '../packages/model/index.js';
import {createPieceLibrary} from '../packages/view3d/pieces.js';

const a={...makePiece('block'),id:'p1',position:[0,.5,0]};
const b={...a,id:'p2',position:[1,.5,0]};
const c={...a,id:'p3',position:[2,.5,0]};
test('matching blocks join only along a full flush face, opposite ends form a chain',()=>{
 assert.deepEqual(deriveJoinMasks([a,b,c]),{p1:2,p2:3,p3:1});
 for(const variant of [{position:[1.01,.5,0]},{position:[1,.5,.01]},{size:[1,1,.75]},{color:'coral'},{material:'paint'},{tint:'#ff0000'},{art:[{}]}]){
  assert.deepEqual(deriveJoinMasks([a,{...b,...variant}]),{});
 }
 assert.deepEqual(deriveJoinMasks([a,{...b,rotation:1}]),{p1:2,p2:16});
 assert.equal(Object.keys(deriveJoinMasks([a,b,{...c,position:[0,1.5,0]}])).length,2,'perpendicular corners deliberately unsupported');
});
test('canonical joined convex hulls drive actual mesh triangles and keep original bounds',()=>{
 const lib=createPieceLibrary();
 for(const mask of [1,2,3,4,8,12,16,32,48]){
  const hull=primitiveHull('block',mask),g=lib.geometryFor({...a,joinMask:mask});
  const positions=g.attributes.position;
  assert.equal(positions.count,hull.triangles.length);
  for(let i=0;i<positions.count;i++){
   const v=hull.vertices[hull.triangles[i]];
   for(let j=0;j<3;j++)assert.ok(Math.abs(positions.array[i*3+j]-v[j])<1e-7);
  }
  assert.deepEqual(g.boundingBox.min.toArray(),[-.5,-.5,-.5]);
  assert.deepEqual(g.boundingBox.max.toArray(),[.5,.5,.5]);
 }
 lib.dispose();
});
test('actual merged bevel prevents new collisions and does not swallow an existing third piece',()=>{
 const probe={...makePiece('sphere'),id:'p3',size:[.125,.125,.125],position:[.5,1.04,0]};
 assert.equal(piecesOverlap(a,probe),false);assert.equal(piecesOverlap(b,probe),false);
 assert.equal(piecesOverlap({...a,joinMask:2},probe),true);
 assert.deepEqual(deriveJoinMasks([a,b,probe]),{});
 let doc=emptyDocument();
 for(const p of [a,b])doc=applyCommand(doc,{type:'add',...p});
 assert.deepEqual(deriveJoinMasks(doc),{p1:2,p2:1});
 assert.throws(()=>applyCommand(doc,{type:'add',...probe}),/overlap/);
 doc=applyCommand(doc,{type:'move',id:'p2',position:[2,.5,0]});
 assert.deepEqual(deriveJoinMasks(doc),{});
 doc=applyCommand(doc,{type:'add',...probe});
 assert.equal(doc.pieces.length,3);
});

test('portable projects derive the same join without storing transient masks; painting detaches visually and undo restores it',()=>{
 const editor=createEditor();
 for(const p of [a,b])editor.dispatch({type:'add',...p});
 const joined=editor.snapshot();
 const text=encodeProjectFile('Joined',joined);
 assert.ok(!text.includes('joinMask'));
 assert.deepEqual(deriveJoinMasks(decodeProjectFile(text).model),{p1:2,p2:1});
 editor.dispatch({type:'draw-stroke',segments:[{id:'p1',face:3,color:'#ff0000',width:80,points:[[512,512]]}]});
 assert.deepEqual(deriveJoinMasks(editor.snapshot()),{});
 assert.equal(editor.snapshot().pieces[0].art.length,1);
 assert.deepEqual(editor.snapshot().pieces[1],joined.pieces[1]);
 editor.undo();assert.deepEqual(deriveJoinMasks(editor.snapshot()),{p1:2,p2:1});
 editor.redo();assert.equal(editor.snapshot().pieces[0].art.length,1);
 editor.dispatch({type:'clear-art',id:'p1'});
 assert.deepEqual(deriveJoinMasks(editor.snapshot()),{p1:2,p2:1});
});
