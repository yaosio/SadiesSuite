import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyDocument,loadDocument,makePiece,applyCommand,createEditor,snapPlacement,halfExtents} from '../packages/model/index.js';
test('editable data serializes, is immutable, and uses stable ids',()=>{
 const a=emptyDocument(),b=applyCommand(a,{type:'add',shape:'slab',position:[0,.125,0],color:'wood'});
 assert.equal(a.pieces.length,0);assert.equal(b.pieces[0].id,'p1');assert.deepEqual(loadDocument(JSON.parse(JSON.stringify(b))),b);
 assert.throws(()=>{b.pieces[0].size[0]=9},TypeError);
});
test('validated edits and undo/redo use one command boundary',()=>{
 const e=createEditor();e.dispatch({type:'add',shape:'block',position:[0,.5,0]});
 e.dispatch({type:'resize',id:'p1',size:[2,2,2],position:[0,1,0]});
 e.dispatch({type:'paint',id:'p1',color:'coral'});e.dispatch({type:'rotate',id:'p1',rotation:1});
 assert.equal(e.snapshot().pieces[0].color,'coral');e.undo();assert.equal(e.snapshot().pieces[0].rotation,0);e.redo();
 e.dispatch({type:'delete',id:'p1'});assert.equal(e.snapshot().pieces.length,0);e.undo();assert.equal(e.snapshot().pieces.length,1);
});
test('invalid edits are atomic and malformed documents rejected',()=>{
 const e=createEditor();e.dispatch({type:'add',shape:'block',position:[0,.5,0]});const before=e.snapshot();
 for(const c of [{type:'resize',id:'p1',size:[0,1,1]},{type:'move',id:'p1',position:[NaN,0,0]},{type:'paint',id:'p1',color:'invalid'},{type:'delete',id:'p99'}]){
  assert.throws(()=>e.dispatch(c));assert.equal(e.snapshot(),before);
 }
 assert.throws(()=>loadDocument({version:2,pieces:[],nextId:1}));
 assert.throws(()=>loadDocument({...before,pieces:[...before.pieces,...before.pieces]}));
});
test('grid placement and face contact are independent of camera and shape purpose',()=>{
 const p=makePiece('slab');assert.deepEqual(snapPlacement(p,{point:[.12,0,.17],normal:[0,1,0]},true),[0,.125,.25]);
 assert.deepEqual(snapPlacement(p,{point:[.12,0,.17],normal:[0,1,0]},false),[.12,.125,.17]);
 assert.deepEqual(snapPlacement(p,{point:[1,.54,.17],normal:[1,0,0]},true),[2,.5,.25]);
 assert.deepEqual(snapPlacement(p,{point:[0,2,0],normal:[0,-1,0]},true),[0,1.875,0]);
});
test('quarter-turn extents and sphere face support are consistent',()=>{
 assert.deepEqual(halfExtents({...makePiece('slab'),rotation:1}),[.5,.125,1]);
 assert.deepEqual(snapPlacement(makePiece('sphere'),{point:[0,0,0],normal:[0,1,0]},true),[0,.5,0]);
});

test('a slab can stand upright while keeping the same asset and dimensions',()=>{
 const e=createEditor();e.dispatch({type:'add',shape:'slab',position:[0,.125,0]});const before=e.snapshot().pieces[0];
 e.dispatch({type:'rotate',id:'p1',tilt:1,position:[0,.5,0]});const after=e.snapshot().pieces[0];
 assert.deepEqual(before.size,after.size);assert.deepEqual(halfExtents(after),[1,.5,.125]);assert.equal(after.tilt,1);
 e.undo();assert.equal(e.snapshot().pieces[0].tilt,0);
});
test('material and color vary independently; legacy documents migrate safely',()=>{
 const legacy={version:1,nextId:2,pieces:[{id:'p1',shape:'block',color:'wood',position:[0,.5,0],size:[1,1,1],rotation:0}]};
 const e=createEditor(loadDocument(legacy));assert.equal(e.snapshot().pieces[0].material,'timber');assert.equal(e.snapshot().pieces[0].tint,null);
 e.dispatch({type:'paint',id:'p1',color:'azure'});assert.equal(e.snapshot().pieces[0].material,'timber');
 e.dispatch({type:'finish',id:'p1',material:'stone'});assert.equal(e.snapshot().pieces[0].color,'azure');
 e.dispatch({type:'paint',id:'p1',tint:'#abcDEF'});assert.equal(e.snapshot().pieces[0].tint,'#abcdef');assert.equal(e.snapshot().pieces[0].material,'stone');
 const before=e.snapshot();assert.throws(()=>e.dispatch({type:'finish',id:'p1',material:'invalid'}));assert.throws(()=>e.dispatch({type:'paint',id:'p1',tint:'bad'}));assert.equal(e.snapshot(),before);
 e.undo();assert.equal(e.snapshot().pieces[0].tint,null);
});
