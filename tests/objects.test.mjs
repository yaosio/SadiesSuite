import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyDocument,loadDocument,createEditor,applyCommand,extractGroupDocument,objectAnchor,groupAnchor,snapObjectPlacement,snapGroupPlacement,snapPlacement,encodeProjectFile,decodeProjectFile,MODEL_LIMITS} from '../packages/model/index.js';

const buildSource=()=>{
 let model=emptyDocument();
 model=applyCommand(model,{type:'add',shape:'block',color:'azure',material:'stone',tint:'#aabbee',position:[2,.5,1]});
 model=applyCommand(model,{type:'add',shape:'sphere',color:'sage',position:[-4,.5,-3]});
 model=applyCommand(model,{type:'add',shape:'wedge',color:'coral',material:'timber',size:[1.5,2,.5],rotation:1,tilt:1,position:[5,1.25,2]});
 return applyCommand(model,{type:'create-group',ids:['p1','p3']});
};

test('group extraction includes only selected members and relative geometry, with fresh standalone IDs',()=>{
 const doc=buildSource(),source=extractGroupDocument(doc,'g1'),anchor=groupAnchor(doc,'g1');
 assert.equal(source.version,3);assert.deepEqual(source.groups,[{id:'g1',ids:['p1','p2']}]);
 assert.equal(source.nextId,3);assert.equal(source.nextGroupId,2);
 assert.deepEqual(objectAnchor(source),[0,0,0]);
 const originals=doc.pieces.filter(p=>['p1','p3'].includes(p.id));
 for(let i=0;i<2;i++)assert.deepEqual(source.pieces[i],{...originals[i],id:'p'+(i+1),position:originals[i].position.map((x,j)=>x-anchor[j])});
 assert.deepEqual(decodeProjectFile(encodeProjectFile('Tiny cottage',source)).model,source);
 assert.throws(()=>extractGroupDocument(doc,'g99'));
});

test('two independent insertions remap pieces and groups, retaining relative transforms and one-step undo',()=>{
 const source=decodeProjectFile(encodeProjectFile('Cottage',extractGroupDocument(buildSource(),'g1'))).model;
 let target=emptyDocument();
 target=applyCommand(target,{type:'add',shape:'block',position:[-8,.5,0]});
 target=applyCommand(target,{type:'add',shape:'slab',position:[-6,.125,0]});
 target=applyCommand(target,{type:'create-group',ids:['p1','p2']});
 const editor=createEditor(target),original=editor.snapshot();
 const anchors=[[4,1.25,0],[12,2.5,2]];
 editor.dispatch({type:'insert-object',model:source,position:anchors[0]});
 const first=editor.snapshot();
 editor.dispatch({type:'insert-object',model:source,position:anchors[1]});
 const second=editor.snapshot();
 assert.deepEqual(second.groups,[{id:'g1',ids:['p1','p2']},{id:'g2',ids:['p3','p4']},{id:'g3',ids:['p5','p6']}]);
 assert.equal(second.nextId,7);assert.equal(second.nextGroupId,4);
 for(let copy=0;copy<2;copy++)for(let i=0;i<2;i++){
  const p=source.pieces[i],q=second.pieces[2+2*copy+i];
  assert.deepEqual(q,{...p,id:'p'+(3+2*copy+i),position:p.position.map((v,j)=>v+anchors[copy][j])});
 }
 editor.undo();assert.equal(editor.snapshot(),first);
 editor.undo();assert.equal(editor.snapshot(),original);editor.redo();editor.redo();assert.equal(editor.snapshot(),second);
 // The copies are independently editable and their relative membership is retained.
 editor.dispatch({type:'move-group',id:'g2',delta:[0,1,0]});
 assert.deepEqual(editor.snapshot().pieces.slice(4),second.pieces.slice(4));
});

test('source objects with multiple flat groups are inserted as one new flat group',()=>{
 let model=buildSource();
 model=applyCommand(model,{type:'add',shape:'slab',position:[-6,.125,-3]});
 model=applyCommand(model,{type:'create-group',ids:['p2','p4']});
 const result=applyCommand(emptyDocument(),{type:'insert-object',model,position:[0,2,0]});
 assert.equal(result.pieces.length,4);
 assert.deepEqual(result.groups,[{id:'g1',ids:['p1','p2','p3','p4']}]);
});

test('single-piece imports remain individual pieces; placement uses the same surface support as ordinary pieces',()=>{
 const source=loadDocument({version:1,nextId:9,pieces:[{id:'p8',shape:'sphere',color:'cream',size:[2,2,2],position:[4,2,1],rotation:1}]});
 const hit={point:[.14,0,2.17],normal:[0,1,0]};
 assert.deepEqual(snapObjectPlacement(source,hit),snapPlacement(source.pieces[0],hit));
 const pos=snapObjectPlacement(source,hit);
 const result=applyCommand(emptyDocument(),{type:'insert-object',model:source,position:pos});
 assert.deepEqual(result.groups,[]);assert.equal(result.nextGroupId,1);
 assert.deepEqual(result.pieces[0],{...source.pieces[0],id:'p1',position:pos});
 const model=buildSource(),group=extractGroupDocument(model,'g1');
 assert.deepEqual(snapObjectPlacement(group,hit),snapGroupPlacement(model,'g1',hit));
});

test('invalid source, containment, center bounds and capacity reject the entire insert command',()=>{
 const source=extractGroupDocument(buildSource(),'g1');
 const editor=createEditor();editor.dispatch({type:'add',shape:'block',size:[8,8,8],position:[0,4,0]});
 const before=editor.snapshot();
 const enclosed=loadDocument({version:1,nextId:3,pieces:[
  {id:'p1',shape:'block',color:'wood',size:[4,4,4],position:[0,2,0],rotation:0},
  {id:'p2',shape:'sphere',color:'sage',size:[.5,.5,.5],position:[0,2,0],rotation:0},
 ]});
 for(const command of [
  {type:'insert-object',model:emptyDocument(),position:[10,2,0]},
  {type:'insert-object',model:{version:2,nextId:1,pieces:[]},position:[10,2,0]},
  {type:'insert-object',model:enclosed,position:[10,2,0]},
  {type:'insert-object',model:source,position:[0,4,0]},
  {type:'insert-object',model:source,position:[100,2,0]},
  {type:'insert-object',model:source,position:[NaN,2,0]},
 ]){assert.throws(()=>editor.dispatch(command));assert.equal(editor.snapshot(),before)}
 const full=loadDocument({version:1,nextId:MODEL_LIMITS.maxPieces+1,pieces:Array.from({length:MODEL_LIMITS.maxPieces},(_,i)=>({id:'p'+(i+1),shape:'block',color:'wood',size:[1,1,1],position:[0,0,0],rotation:0}))});
 assert.throws(()=>applyCommand(full,{type:'insert-object',model:source,position:[10,2,0]}),/Too many pieces/);
});

test('edge-spanning asymmetric groups can still be exported without overflowing relative center bounds',()=>{
 let doc=emptyDocument();
 doc=applyCommand(doc,{type:'add',shape:'block',size:[20,1,1],position:[-100,.5,0]});
 doc=applyCommand(doc,{type:'add',shape:'slab',size:[.125,.125,.125],position:[100,.0625,0]});
 doc=applyCommand(doc,{type:'create-group',ids:['p1','p2']});
 const source=extractGroupDocument(doc,'g1');
 assert.equal(source.pieces[1].position[0]-source.pieces[0].position[0],200);
 assert.ok(source.pieces.every(p=>p.position.every(v=>Math.abs(v)<=100)));
 assert.deepEqual(loadDocument(JSON.parse(JSON.stringify(source))),source);
});
