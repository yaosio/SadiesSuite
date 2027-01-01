import test from 'node:test';
import assert from 'node:assert/strict';
import {makePiece,deriveJoinMasks,deriveJoinState,joinGeometry,pieceHull,primitiveHull,piecesOverlap,verticalMoveRange,emptyDocument,applyCommand,encodeProjectFile,decodeProjectFile,createEditor} from '../packages/model/index.js';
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
 const corner=deriveJoinState([a,b,{...c,position:[0,1.5,0]}]);assert.equal(Object.keys(corner.masks).length,2);assert.equal(Object.keys(corner.hulls).length,2);assert.deepEqual(corner.components,{p1:'p1',p2:'p1',p3:'p1'},'perpendicular face now melds through shared dynamic patch');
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

test('off-center small face attachments meld onto the actual flat interior, not an overhanging selection box',()=>{
 const host={...a,size:[4,1,4]},top={...b,position:[.75,1.5,-.75]},side={...c,position:[2.5,.5,0],size:[1,.5,1]};
 assert.deepEqual(deriveJoinState([host,top,side]),{masks:{p2:4,p3:1},hulls:{},components:{p1:'p1',p2:'p1',p3:'p1'}});
 for(const position of [[2.1,1.5,0],[.75,1.51,-.75]])assert.deepEqual(deriveJoinState([host,{...top,position}]),{masks:{},hulls:{},components:{}});
 let doc=emptyDocument();for(const p of [host,top,side])doc=applyCommand(doc,{type:'add',...p});
 const before=deriveJoinState(doc);
 assert.deepEqual(deriveJoinState(decodeProjectFile(encodeProjectFile('T',doc)).model),before);
 doc=applyCommand(doc,{type:'move',id:'p2',position:[.75,2.5,-.75]});
 assert.deepEqual(deriveJoinState(doc).masks,{p3:1});
});
test('continuous component material shares one anchor, retains independent local paint and prunes disconnected material',()=>{
 const lib=createPieceLibrary(),ma=lib.meshFor(a),mb=lib.meshFor(b),local=ma.material;
 assert.equal(local,mb.material);
 const component={id:'p1',origin:[0,.5,0]};
 lib.setColor(ma,a.color,a.material,a.tint,component);lib.setColor(mb,b.color,b.material,b.tint,component);
 const shared=ma.material;assert.equal(shared,mb.material);assert.notEqual(shared,local);
 assert.deepEqual(shared.userData.textureOrigin.toArray(),component.origin);
 const shader={uniforms:{},vertexShader:'#include <worldpos_vertex>',fragmentShader:'#include <map_fragment>\n#include <normal_fragment_maps>'};
 shared.onBeforeCompile(shader);
 assert.equal(shader.uniforms.sadieTextureAnchor.value,shared.userData.textureOrigin);
 assert.match(shader.vertexShader,/modelMatrix \* vec4\(transformed, 1.0\).*sadieTextureAnchor/);
 // Planar faces take exactly one gradient sample; the only fallback
 // still blends all three axes, and bump derives from that same sample.
 assert.match(shader.fragmentShader,/if\(sadieWeights\.x>\.999999\)/);
 assert.match(shader.fragmentShader,/else if\(sadieWeights\.y>\.999999\)/);
 assert.match(shader.fragmentShader,/else if\(sadieWeights\.z>\.999999\)/);
 for(const axis of ['zy','xz','xy'])assert.equal(shader.fragmentShader.split('textureGrad(map,sadieCoord.'+axis).length-1,2);
 assert.match(shader.fragmentShader,/sadieHeight = bumpScale \* sampledDiffuseColor\.r/);
 lib.setColor(ma,a.color,a.material,a.tint,{id:'p1',origin:[3,1.5,-2]});
 assert.deepEqual(shader.uniforms.sadieTextureAnchor.value.toArray(),[3,1.5,-2]);
 lib.setColor(mb,b.color,b.material,b.tint);
 assert.equal(mb.material,local);
 let disposed=false;shared.addEventListener('dispose',()=>disposed=true);lib.pruneComponents(new Set());
 assert.equal(disposed,true);
 let localDisposed=false;local.addEventListener('dispose',()=>localDisposed=true);lib.pruneMaterials(new Set());assert.equal(localDisposed,true);lib.dispose();
});

test('substantial overhang creates exact shared convex hulls; thin or painted contacts stay clean',()=>{
 const a={...makePiece('block'),id:'p1',size:[2,2,2],position:[0,1,0]};
 const b={...makePiece('block'),id:'p2',size:[1.5,1.5,1.5],position:[1.75,1.7,.65]};
 const state=deriveJoinState([a,b]);assert.deepEqual(state.masks,{});assert.deepEqual(Object.keys(state.hulls),['p1','p2']);
 assert.deepEqual(state.components,{p1:'p1',p2:'p1'});
 const lib=createPieceLibrary();
 for(const p of [a,b]){
  const derived=joinGeometry(p,state),h=pieceHull(derived),positions=lib.geometryFor(derived).attributes.position;
  assert.equal(positions.count,h.triangles.length);
  for(let i=0;i<positions.count;i++)for(let k=0;k<3;k++)assert.ok(Math.abs(positions.array[i*3+k]-h.vertices[h.triangles[i]][k])<1e-7);
  assert.ok(h.vertices.every(v=>v.every(x=>Math.abs(x)<=.5+1e-7)));
  for(const v of primitiveHull('block').vertices)for(const [x,y,z,d] of h.planes)assert.ok(x*v[0]+y*v[1]+z*v[2]<=d+1e-6);
 }
 assert.equal(piecesOverlap(joinGeometry(a,state),joinGeometry(b,state)),false);
 assert.deepEqual(deriveJoinState([a,{...b,position:[1.75,1.4,1.42]}]).hulls,{});
 assert.deepEqual(deriveJoinState([a,{...b,art:[{}]}]).hulls,{});
 const shifted=[a,b].map(p=>({...p,position:p.position.map((v,i)=>v+[8,3,-5][i])}));
 const shiftedState=deriveJoinState(shifted);
 assert.equal(shiftedState.hulls.p1,state.hulls.p1,'rigid group translation reuses normalized hull cache');
 assert.equal(shiftedState.hulls.p2,state.hulls.p2);
 let disposed=false;lib.geometryFor(joinGeometry(a,state)).addEventListener('dispose',()=>disposed=true);
 lib.pruneGeometry(new Set());assert.ok(disposed);lib.dispose();
});
test('partial overhang uses actual solids for outsider guard and group swept vertical movement',()=>{
 const a={...makePiece('block'),id:'p1',size:[2,2,2],position:[0,1,0]};
 const b={...makePiece('block'),id:'p2',size:[1.5,1.5,1.5],position:[1.75,1.7,.65]};
 const probe={...makePiece('block'),id:'p3',size:[.125,.125,.125],position:[.91,1.97,1.04]};
 const joined=deriveJoinState([a,b]);assert.equal(piecesOverlap(a,probe),false);
 assert.equal(piecesOverlap(joinGeometry(a,joined),probe),true);
 assert.deepEqual(deriveJoinState([a,b,probe]).hulls,{});
 const editor=createEditor();for(const p of [a,b])editor.dispatch({type:'add',...p});
 const before=editor.snapshot();assert.throws(()=>editor.dispatch({type:'add',...probe}),/overlap/);assert.equal(editor.snapshot(),before);
 const portable=decodeProjectFile(encodeProjectFile('Overhang',before)).model;
 assert.equal(deriveJoinState(portable).hulls.p1,joined.hulls.p1);
 editor.dispatch({type:'move',id:'p2',position:[4,1.7,.65]});assert.deepEqual(deriveJoinState(editor.snapshot()).hulls,{});
 editor.undo();assert.equal(deriveJoinState(editor.snapshot()).hulls.p1,joined.hulls.p1);
 editor.dispatch({type:'draw-stroke',segments:[{id:'p2',face:3,color:'#ff0000',width:80,points:[[512,512]]}]});
 assert.deepEqual(deriveJoinState(editor.snapshot()).hulls,{});assert.equal(editor.snapshot().pieces[1].art.length,1);
 editor.undo();assert.ok(deriveJoinState(editor.snapshot()).hulls.p1);
 // A probe above the new portion of bevel is reached by the swept hull,
 // even though the original rounded block would miss it at that height.
 const above={...probe,position:[.91,3,1.04]};
 const d=applyCommand(before,{type:'add',...above});
 const range=verticalMoveRange(d,['p1','p2']);assert.ok(range.max<1.1&&range.max>.5,JSON.stringify(range));
 const moved=joinGeometry({...a,position:[0,1+range.max,0]},joined);
 assert.equal(piecesOverlap(moved,above),false);
 assert.equal(piecesOverlap({...moved,position:[0,1+range.max+.01,0]},above),true);
});
