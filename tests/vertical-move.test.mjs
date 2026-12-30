import test from 'node:test';
import assert from 'node:assert/strict';
import {makePiece,emptyDocument,applyCommand,verticalMoveRange,verticalMoveDelta,piecesOverlap,minimumY,createEditor,loadDocument} from '../packages/model/index.js';

test('vertical sweep cannot skip through a ceiling or another block even in a single huge gesture',()=>{
 let doc=emptyDocument();
 for(const y of [.5,2.5])doc=applyCommand(doc,{type:'add',shape:'block',position:[0,y,0]});
 const lower=verticalMoveRange(doc,'p1'),upper=verticalMoveRange(doc,'p2');
 assert.equal(lower.max,1);assert.equal(Math.abs(lower.min),0);
 assert.equal(upper.min,-1);assert.equal(verticalMoveDelta(lower,50),1);
 assert.equal(verticalMoveDelta(upper,-50),-1);
 assert.equal(verticalMoveDelta(lower,.34),.375);
 assert.equal(verticalMoveDelta(lower,.34,false),.34);
 const moved=applyCommand(doc,{type:'move',id:'p2',position:[0,1.5,0]});
 assert.equal(piecesOverlap(...moved.pieces),false);
});
test('a group lifts and lowers rigidly, snaps to real off-grid support and cannot cross it',()=>{
 let doc=emptyDocument();
 for(const position of [[0,3,0],[1,3,0],[1,.63,0]])doc=applyCommand(doc,{type:'add',shape:'block',position});
 doc=applyCommand(doc,{type:'create-group',ids:['p1','p2']});
 const range=verticalMoveRange(doc,['p1','p2']),delta=verticalMoveDelta(range,-50,true);
 assert.ok(Math.abs(delta+1.37)<1e-7);
 const moved=applyCommand(doc,{type:'move-group',id:'g1',delta:[0,delta,0]});
 assert.ok(Math.abs(moved.pieces[0].position[1]-1.63)<1e-7);
 assert.equal(moved.pieces[0].position[1],moved.pieces[1].position[1]);
});
test('curved solids stop at actual surface rather than an AABB face',()=>{
 const a={...makePiece('sphere'),id:'p1',position:[0,.5,0]},b={...a,id:'p2',position:[.8,2.5,0]};
 const doc=loadDocument({version:3,nextId:3,nextGroupId:1,groups:[],pieces:[a,b]});
 const range=verticalMoveRange(doc,'p1');
 assert.ok(range.max>1.2&&range.max<1.55,JSON.stringify(range));
 assert.equal(piecesOverlap({...a,position:[0,.5+range.max,0]},b),false);
 assert.equal(piecesOverlap({...a,position:[0,.5+range.max+.01,0]},b),true);
});
test('floor and group bounds clamp, and preview commands are one undoable authored edit',()=>{
 const editor=createEditor();
 editor.dispatch({type:'add',shape:'wedge',position:[0,.5,0]});
 const before=editor.snapshot(),p=before.pieces[0],range=verticalMoveRange(before,p.id);
 assert.equal(Math.abs(range.min),0);
 const dy=verticalMoveDelta(range,2.1);
 const command={type:'move',id:p.id,position:[0,.5+dy,0]};
 const preview=applyCommand(before,command);
 assert.equal(editor.snapshot(),before);assert.ok(minimumY(preview.pieces[0])>0);
 editor.dispatch(command);editor.undo();assert.deepEqual(editor.snapshot(),before);
});

test('mixed curved hull sweeps recover the edge-axis boundary and cannot tunnel',()=>{
 for(const [s,t] of [['sphere','cylinder'],['cylinder','sphere'],['wedge','sphere']]){
  const a={...makePiece(s),id:'p1',size:[1,1,1],position:[0,.5,0]},b={...makePiece(t),id:'p2',size:[1.3,1.2,.8],position:[.35,3,.2],tilt:1,rotation:1};
  const doc=loadDocument({version:3,nextId:3,nextGroupId:1,groups:[],pieces:[a,b]});
  const {max}=verticalMoveRange(doc,'p1');
  assert.ok(max>1.59&&max<1.7);
  assert.equal(piecesOverlap({...a,position:[0,.5+max,0]},b),false);
  assert.equal(piecesOverlap({...a,position:[0,.5+max+.0001,0]},b),true);
 }
});
