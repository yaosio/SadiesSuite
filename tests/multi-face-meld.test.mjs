import test from 'node:test';
import assert from 'node:assert/strict';
import {makePiece,emptyDocument,applyCommand,deriveJoinState,joinGeometry,piecesOverlap,pieceHull,resizeFromFace,createEditor,assistPlacement,encodeProjectFile,decodeProjectFile,localAxes} from '../packages/model/index.js';
const slab=makePiece('slab'),block=makePiece('block');
const connected=(doc,count)=>{const state=deriveJoinState(doc);assert.equal(Object.keys(state.components).length,count);assert.equal(new Set(Object.values(state.components)).size,1);return state};
test('tall side-by-side slab retains its solid weld across stretched bevels, undo and project reload',()=>{
 const editor=createEditor();
 for(const position of [[0,.125,0],[2,.125,0]])editor.dispatch({type:'add',...slab,position});
 const original=editor.snapshot();connected(original,2);
 for(const height of [3.25,4.25,8.25,12,20]){
  const p=editor.snapshot().pieces[0],delta=height-p.size[1];
  editor.dispatch({type:'resize',id:p.id,...resizeFromFace(p,1,delta,false)});
  const doc=editor.snapshot(),state=connected(doc,2);
  assert.ok(state.hulls.p1&&state.hulls.p2);assert.equal(doc.pieces[1].position[1],.125);
  assert.equal(piecesOverlap(...doc.pieces.map(p=>joinGeometry(p,state))),false);
  assert.deepEqual(deriveJoinState(decodeProjectFile(encodeProjectFile('Tall',doc)).model).components,state.components);
 }
 for(let i=0;i<5;i++)editor.undo();assert.deepEqual(editor.snapshot(),original);
});
test('stretch weld actually fills visible geometry and never swallows another solid',()=>{
 const tall={...slab,id:'p1',size:[2,8.25,1],position:[0,4.125,0]},short={...slab,id:'p2',position:[2,.125,0]};
 const probe={...makePiece('sphere','azure'),id:'p3',size:[.125,.125,.125],position:[.91,.26,.54]},state=connected([tall,short],2);
 assert.equal(piecesOverlap(tall,probe),false);assert.equal(piecesOverlap(short,probe),false);
 assert.ok(piecesOverlap(joinGeometry(tall,state),probe)||piecesOverlap(joinGeometry(short,state),probe));
 assert.deepEqual(deriveJoinState([tall,short,probe]).components,{});
 let doc=emptyDocument();for(const p of [tall,short])doc=applyCommand(doc,{type:'add',...p});
 assert.throws(()=>applyCommand(doc,{type:'add',...probe}),/overlap/);
 // Stacked resize does not silently push another independent authored part.
 let stacked=emptyDocument();for(const position of [[0,.125,0],[0,.375,0]])stacked=applyCommand(stacked,{type:'add',...slab,position});
 assert.throws(()=>applyCommand(stacked,{type:'resize',id:'p1',...resizeFromFace(stacked.pieces[0],1,.5,false)}),/overlap|enclose/);
});
test('eight incremental straight slabs and a right-angle continuation all meld; detach and undo are independent',()=>{
 const editor=createEditor();editor.dispatch({type:'add',...slab,position:[0,.125,0]});
 for(let i=1;i<8;i++){
  const target=editor.snapshot().pieces.at(-1),p=assistPlacement(editor.snapshot(),slab,{id:target.id,point:[target.position[0]+1,.125,0],normal:[1,0,0]},true);
  assert.equal(p.valid,true);editor.dispatch({type:'add',...slab,position:p.position});connected(editor.snapshot(),i+1);
 }
 const last=editor.snapshot().pieces.at(-1),p=assistPlacement(editor.snapshot(),slab,{id:last.id,point:[last.position[0],.125,.5],normal:[0,0,1]},true);
 editor.dispatch({type:'add',...slab,position:p.position});
 const joined=editor.snapshot(),state=connected(joined,9);assert.ok(state.hulls[last.id]);
 editor.dispatch({type:'move',id:'p9',position:[14,.125,3]});connected(editor.snapshot(),8);editor.undo();assert.deepEqual(editor.snapshot(),joined);
 // Plane-bin roundoff must not create a false cap on a four-piece chain.
 const slightly=joined.pieces.slice(0,4).map((p,i)=>({...p,position:[p.position[0]+i*.0000006,p.position[1],p.position[2]]}));
 connected(slightly,4);
});
test('L/T and multiple child neighbors preserve all substantive face connections, including rotated pieces',()=>{
 const center={...block,id:'p1',position:[0,.5,0]};
 const pieces=[center,{...center,id:'p2',position:[1,.5,0]},{...center,id:'p3',position:[0,1.5,0]},{...center,id:'p4',position:[0,.5,1],rotation:1},{...center,id:'p5',position:[-1,.5,0]}];
 const state=connected(pieces,5);assert.ok(state.hulls.p1);assert.equal(state.hulls.p1.joinMask&42,42);
 for(let i=0;i<pieces.length;i++)for(let j=i+1;j<pieces.length;j++)assert.equal(piecesOverlap(joinGeometry(pieces[i],state),joinGeometry(pieces[j],state)),false);
 const host={...center,size:[4,1,4]},children=[host,...[[-1.2,1.5,-1.2],[1.2,1.5,-1.2],[0,1.5,1.2],[2.5,.5,0]].map((position,i)=>({...center,id:'p'+(i+2),position,rotation:i%4}))];
 connected(children,5);
 // No arbitrary tiny overlap becomes a weld.
 const narrow={...center,id:'p2',position:[1,.5,.97]};assert.deepEqual(deriveJoinState([center,narrow]).components,{});
});

test('a third slab spanning an existing seam fills the three-way top corner, with solid shared geometry',()=>{
 const mk=(id,position,rotation=0)=>({...slab,id,position,rotation});
 const fixtures=[
  [mk('p1',[0,.125,0]),mk('p2',[2,.125,0]),mk('p3',[1,.125,1])],
  [mk('p1',[0,.125,0]),mk('p2',[0,.125,1]),mk('p3',[1.5,.125,.5],1)],
  [mk('p1',[0,.125,0]),mk('p2',[2,.125,0]),mk('p3',[1,.375,0])],
 ];
 for(const pieces of fixtures){
  const state=connected(pieces,3);
  const world=[1,.25,.5];
  for(const piece of pieces){
   const d=world.map((v,i)=>v-piece.position[i]);
   const point=localAxes(piece).map((axis,i)=>axis.reduce((sum,v,j)=>sum+v*d[j],0)/piece.size[i]);
   assert.ok(pieceHull(joinGeometry(piece,state)).planes.every(([x,y,z,b])=>x*point[0]+y*point[1]+z*point[2]<=b+1e-6),'T-junction corner is not a divot');
  }
  for(let i=0;i<pieces.length;i++)for(let j=i+1;j<pieces.length;j++)assert.equal(piecesOverlap(joinGeometry(pieces[i],state),joinGeometry(pieces[j],state)),false);
 }
});
test('default slabs joined on long faces accept a new short face through placement API',()=>{
 const editor=createEditor();
 editor.dispatch({type:'add',...slab,position:[0,.125,0]});
 let pos=assistPlacement(editor.snapshot(),slab,{id:'p1',point:[0,.125,.5],normal:[0,0,1]},true);
 assert.equal(pos.valid,true);editor.dispatch({type:'add',...slab,position:pos.position});
 connected(editor.snapshot(),2);
 pos=assistPlacement(editor.snapshot(),slab,{id:'p1',point:[1,.125,0],normal:[1,0,0]},true);
 assert.equal(pos.valid,true);editor.dispatch({type:'add',...slab,position:pos.position});
 connected(editor.snapshot(),3);
 assert.deepEqual(editor.snapshot().pieces[2].position,[2,.125,0]);
});
