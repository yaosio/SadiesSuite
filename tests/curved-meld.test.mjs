import test from 'node:test';
import assert from 'node:assert/strict';
import {makePiece,primitiveHull,deriveJoinState,joinGeometry,pieceHull,piecesOverlap,emptyDocument,applyCommand,createEditor,encodeProjectFile,decodeProjectFile,verticalMoveRange} from '../packages/model/index.js';
import {createPieceLibrary} from '../packages/view3d/pieces.js';
const sphere=(id,size=[1,1,1],position=[0,1,0])=>({...makePiece('sphere','coral'),id,size,position});
const a=sphere('p1'),b=sphere('p2',[1,1,1],[1,1,0]);
test('same and unequal spheres share real convex necks, mesh and collision agree, bounds unchanged',()=>{
 const lib=createPieceLibrary();
 for(const other of [b,sphere('p2',[2,2,2],[1.5,1,0])]){
  const state=deriveJoinState([a,other]);assert.deepEqual(state.components,{p1:'p1',p2:'p1'});
  assert.deepEqual(Object.keys(state.hulls).sort(),['p1','p2']);
  for(const piece of [a,other]){
   const p=joinGeometry(piece,state),h=pieceHull(p),g=lib.geometryFor(p);
   assert.ok(h.joinPlanes.length);assert.ok(h.vertices.every(v=>v.every(x=>Math.abs(x)<=.500001)));
   assert.equal(g.attributes.position.count,h.triangles.length);
   for(let i=0;i<h.triangles.length;i++)for(let k=0;k<3;k++)assert.ok(Math.abs(g.attributes.position.array[i*3+k]-h.vertices[h.triangles[i]][k])<1e-7);
   for(const v of primitiveHull('sphere').vertices)for(const [x,y,z,d] of h.planes)assert.ok(x*v[0]+y*v[1]+z*v[2]<=d+1e-6);
  }
  assert.equal(piecesOverlap(joinGeometry(a,state),joinGeometry(other,state)),false);
 }
 lib.dispose();
});
test('sphere on actual flat face gets a foot without modifying the host; gap, offset-only AABB touch, and art are excluded',()=>{
 const host={...makePiece('block','coral'),id:'p1',size:[3,1,3],position:[0,.5,0]},top=sphere('p2',[1,1,1],[.3,1.5,.4]);
 const state=deriveJoinState([host,top]);assert.deepEqual(Object.keys(state.hulls),['p2']);assert.equal(state.components.p1,'p1');
 for(const other of [{...b,position:[1.0001,1,0]},{...b,position:[1,1.05,0]},{...b,color:'azure'},{...b,art:[{}]}]){
  const rejected=deriveJoinState([a,other]);assert.deepEqual(rejected.hulls,{});assert.deepEqual(rejected.components,{});
 }
});
test('angled vertex-to-face sphere contact verifies the actual polyhedral support plane and creates manifold hulls',()=>{
 const a=sphere('p1',[1,1,1],[0,3,0]),h=primitiveHull('sphere');
 const plane=h.planes.find(p=>Math.abs(p[0])>.3&&Math.abs(p[1])>.3&&Math.abs(p[2])>.2),normal=plane.slice(0,3),dot=(x,y)=>x.reduce((s,v,i)=>s+v*y[i],0);
 const feature=h.vertices.filter(v=>Math.abs(dot(v,normal)-plane[3])<1e-6);
 const center=feature.reduce((sum,v)=>sum.map((x,i)=>x+v[i]/feature.length),[0,0,0]);
 const support=h.vertices.reduce((p,v)=>dot(v,normal)<dot(p,normal)?v:p,h.vertices[0]);
 const b=sphere('p2',[1,1,1],a.position.map((x,i)=>x+center[i]-support[i]));
 assert.equal(piecesOverlap(a,b),false);
 const state=deriveJoinState([a,b]);assert.equal(Object.keys(state.hulls).length,2);
 for(const h of Object.values(state.hulls)){
  const edges=new Map();for(let i=0;i<h.triangles.length;i+=3){const [a,b,c]=h.triangles.slice(i,i+3);for(const [u,v] of [[a,b],[b,c],[c,a]]){const key=[Math.min(u,v),Math.max(u,v)].join(',');edges.set(key,(edges.get(key)??0)+1)}}
  assert.ok([...edges.values()].every(n=>n===2));assert.equal(h.vertices.length-edges.size+h.triangles.length/3,2);
 }
 assert.equal(piecesOverlap(joinGeometry(a,state),joinGeometry(b,state)),false);
});
test('new neck truly collides with a tiny outsider, existing outsider stops melding; save, move, art, undo work',()=>{
 const probe={...makePiece('sphere','azure'),id:'p3',size:[.125,.125,.125],position:[.488,1.276,0]},state=deriveJoinState([a,b]);
 assert.equal(piecesOverlap(a,probe),false);assert.equal(piecesOverlap(b,probe),false);
 assert.ok(piecesOverlap(joinGeometry(a,state),probe)||piecesOverlap(joinGeometry(b,state),probe));
 assert.deepEqual(deriveJoinState([a,b,probe]).hulls,{});
 const editor=createEditor();for(const p of [a,b])editor.dispatch({type:'add',...p});
 const joined=editor.snapshot();assert.throws(()=>editor.dispatch({type:'add',...probe}),/overlap/);
 assert.deepEqual(deriveJoinState(decodeProjectFile(encodeProjectFile('Neck',joined)).model).components,state.components);
 editor.dispatch({type:'move',id:'p2',position:[3,1,0]});assert.deepEqual(deriveJoinState(editor.snapshot()).hulls,{});editor.undo();
 editor.dispatch({type:'draw-stroke',segments:[{id:'p1',face:3,color:'#ff0000',width:80,points:[[512,512]]}]});
 assert.deepEqual(deriveJoinState(editor.snapshot()).hulls,{});assert.equal(editor.snapshot().pieces[0].art.length,1);editor.undo();assert.ok(deriveJoinState(editor.snapshot()).hulls.p1);
 const above={...probe,position:[.488,2.276,0]},doc=applyCommand(joined,{type:'add',...above});
 const range=verticalMoveRange(doc,['p1','p2']);assert.ok(range.max>0&&range.max<=1,JSON.stringify(range));
});

test('multiple safe axis contacts batch into one convex hull per sphere, preserving every neighboring contact',()=>{
 const pieces=[sphere('p1',[1,1,1],[0,1,0]),sphere('p2',[1,1,1],[1,1,0]),sphere('p3',[1,1,1],[2,1,0]),sphere('p4',[1,1,1],[1,2,0])];
 const state=deriveJoinState(pieces);assert.equal(Object.keys(state.hulls).length,4);
 assert.equal(state.hulls.p2.joinPlanes.length,3);
 assert.deepEqual(state.components,{p1:'p1',p2:'p1',p3:'p1',p4:'p1'});
 for(let i=0;i<pieces.length;i++)for(let j=i+1;j<pieces.length;j++)assert.equal(piecesOverlap(joinGeometry(pieces[i],state),joinGeometry(pieces[j],state)),false);
 const shifted=pieces.map(p=>({...p,position:p.position.map((v,i)=>v+[4,2,3][i])}));
 assert.equal(deriveJoinState(shifted).hulls.p2,state.hulls.p2,'rigid translation reuses combined hull');
});
