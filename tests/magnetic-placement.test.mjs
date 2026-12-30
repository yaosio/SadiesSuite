import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyDocument,applyCommand,makePiece,snapPlacement,assistPlacement,pieceSupport} from '../packages/model/index.js';

const add=(doc,shape,position,size)=>applyCommand(doc,{type:'add',shape,position,size});
const block=makePiece('block');
const targetBlock=()=>add(emptyDocument(),'block',[.13,.5,.17],[2,1,2]);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);

test('direct flat-face snap aligns to off-grid neighbor centers without changing normal contact',()=>{
 const doc=targetBlock(),hit={id:'p1',point:[.11,1,.16],normal:[0,1,0]};
 const result=assistPlacement(doc,block,hit);
 assert.deepEqual(result.ordinary,[0,1.5,.25]);
 assert.deepEqual(result.position,[.13,1.5,.17]);
 assert.equal(result.assisted,true);assert.equal(result.kind,'face');assert.equal(result.targetId,'p1');
 near(result.position[1]-pieceSupport(block,[0,-1,0]),hit.point[1]);
 assert.doesNotThrow(()=>add(doc,'block',result.position,block.size));
});

test('nearby same-edge alignment uses real extents; it does not jump from a distant point',()=>{
 const doc=targetBlock(),hit={id:'p1',point:[.62,1,.17],normal:[0,1,0]};
 const result=assistPlacement(doc,block,hit);
 assert.equal(result.kind,'face');near(result.position[0]+pieceSupport(block,[1,0,0]),.13+pieceSupport(doc.pieces[0],[1,0,0]));
 const broad=add(emptyDocument(),'block',[.13,.5,.17],[4,1,4]);
 const distant={id:'p1',point:[.86,1,.90],normal:[0,1,0]};
 const other=assistPlacement(broad,block,distant);
 assert.equal(other.assisted,false);assert.deepEqual(other.position,snapPlacement(block,distant,true));
});

test('snap-off is entirely free and never introduces magnetic adjustments',()=>{
 const doc=targetBlock(),hit={id:'p1',point:[.11,1,.16],normal:[0,1,0]};
 const result=assistPlacement(doc,block,hit,false);
 assert.deepEqual(result.position,snapPlacement(block,hit,false));
 assert.equal(result.assisted,false);assert.equal(result.kind,null);
});

test('ground-near piece settles onto a real neighboring flat side at exact support contact',()=>{
 const doc=add(emptyDocument(),'block',[.11,.5,0],[1,1,1]);
 const hit={id:null,point:[1.04,0,.07],normal:[0,1,0]};
 const result=assistPlacement(doc,block,hit);
 assert.deepEqual(result.ordinary,[1,.5,0]);assert.equal(result.kind,'side');
 near(result.position[0]-pieceSupport(block,[-1,0,0]),.11+pieceSupport(doc.pieces[0],[1,0,0]));
 assert.equal(result.position[1],.5);assert.equal(result.position[2],0);
 assert.doesNotThrow(()=>add(doc,'block',result.position,block.size));
});

test('curved target side and missed support footprint cannot manufacture a flat contact',()=>{
 const hit={id:null,point:[1.04,0,.07],normal:[0,1,0]};
 const cylinder=add(emptyDocument(),'cylinder',[.11,.5,0],[1,1,1]);
 assert.equal(assistPlacement(cylinder,block,hit).assisted,false);
 const doc=add(emptyDocument(),'block',[.11,.5,0],[1,1,1]);
 const sphere=makePiece('sphere');
 const missed={id:null,point:[1.04,0,.99],normal:[0,1,0]};
 assert.equal(assistPlacement(doc,sphere,missed).assisted,false);
 // A cylinder's actual flat cap, unlike its curved side, can align a piece.
 const cap={id:'p1',point:[.1,1,.03],normal:[0,1,0]};
 assert.equal(assistPlacement(cylinder,block,cap).kind,'face');
});

test('an assisted candidate that would newly overlap another object falls back to ordinary placement',()=>{
 let doc=add(emptyDocument(),'block',[.12,.5,0],[2,1,2]);
 doc=add(doc,'sphere',[.565,1.5,0],[.125,.125,.125]);
 const hit={id:'p1',point:[.11,1,0],normal:[0,1,0]};
 const result=assistPlacement(doc,block,hit);
 assert.equal(result.assisted,false);assert.deepEqual(result.position,result.ordinary);
 assert.doesNotThrow(()=>add(doc,'block',result.position,block.size));
 assert.throws(()=>add(doc,'block',[.12,1.5,0],block.size),/overlap/);
});

test('existing drag excludes the moving object and can magnetically settle without changing size or orientation',()=>{
 let doc=add(emptyDocument(),'block',[.11,.5,0],[1,1,1]);
 doc=add(doc,'block',[5,.5,0],[1,1,1]);
 const moving=doc.pieces[1],hit={id:null,point:[1.04,0,0],normal:[0,1,0]};
 const result=assistPlacement(doc,moving,hit,true,moving.id);
 assert.equal(result.kind,'side');
 const next=applyCommand(doc,{type:'move',id:moving.id,position:result.position});
 assert.deepEqual(next.pieces[1],{...moving,position:result.position});
});
