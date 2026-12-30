import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyDocument,loadDocument,createEditor,applyCommand,groupAnchor,snapGroupPlacement,pieceSupport,encodeProjectFile,decodeProjectFile} from '../packages/model/index.js';

const build=()=>{
 let model=emptyDocument();
 model=applyCommand(model,{type:'add',shape:'block',color:'azure',position:[0,.5,0]});
 model=applyCommand(model,{type:'add',shape:'slab',color:'coral',position:[2,.125,0],rotation:0});
 return model;
};
const grouped=()=>applyCommand(build(),{type:'create-group',ids:['p1','p2']});

test('schema v1 migrates to v3 without altering geometry or existing IDs',()=>{
 const legacy={version:1,nextId:42,pieces:[{id:'p41',shape:'wedge',color:'wood',position:[-1,2,3],size:[1,2,3],rotation:3,tilt:2,material:'stone',tint:'#face01'}]};
 const model=loadDocument(legacy);
 assert.equal(model.version,3);assert.equal(model.nextId,42);assert.equal(model.nextGroupId,1);assert.deepEqual(model.groups,[]);
 assert.deepEqual(model.pieces,legacy.pieces.map(p=>({...p,art:[]})));
 const fromEnvelope=decodeProjectFile(JSON.stringify({format:'sadies-workshop-project',version:1,name:'Old house',model:legacy}));
 assert.deepEqual(fromEnvelope.model,model);
 assert.deepEqual(loadDocument(JSON.parse(JSON.stringify(model))),model);
});
test('flat groups validate member identities, uniqueness and at least two members',()=>{
 const doc=build();
 for(const ids of [[],['p1'],['p1','p1'],['p1','p9']])assert.throws(()=>applyCommand(doc,{type:'create-group',ids}));
 const model=grouped();assert.deepEqual(model.groups,[{id:'g1',ids:['p1','p2']}]);assert.equal(model.nextGroupId,2);
 assert.ok(Object.isFrozen(model.groups));assert.ok(Object.isFrozen(model.groups[0].ids));
 assert.throws(()=>applyCommand(model,{type:'create-group',ids:['p1','p2']}));
 for(const change of [
  {nextGroupId:1},
  {groups:[{id:'g1',ids:['p1']}]},
  {groups:[{id:'g1',ids:['p1','p9']}]},
  {groups:[{id:'g1',ids:['p1','p1']}]},
  {groups:[{id:'g1',ids:['p1','p2']},{id:'g1',ids:['p1','p2']}]},
  {groups:[{id:'g1',ids:['p1','p2']},{id:'g2',ids:['p1','p2']}],nextGroupId:3},
 ])assert.throws(()=>loadDocument({...model,...change}));
});
test('translation preserves all member geometry, finishes and relative transforms; undo/redo are atomic',()=>{
 const editor=createEditor(grouped()),before=editor.snapshot(),anchor=groupAnchor(before,'g1');
 assert.deepEqual(anchor,[1.25,.5,0]);
 editor.dispatch({type:'move-group',id:'g1',delta:[4,2,-1]});
 const moved=editor.snapshot();
 assert.deepEqual(groupAnchor(moved,'g1'),[5.25,2.5,-1]);
 for(let i=0;i<2;i++){
  const p=before.pieces[i],q=moved.pieces[i];
  assert.deepEqual(q,{...p,position:p.position.map((v,j)=>v+[4,2,-1][j])});
 }
 editor.undo();assert.equal(editor.snapshot(),before);editor.redo();assert.equal(editor.snapshot(),moved);
 editor.dispatch({type:'move-group',id:'g1',position:anchor});
 assert.deepEqual(editor.snapshot(),before);
});
test('invalid delta, world bounds and true outside-group enclosure reject entire translation',()=>{
 const editor=createEditor(grouped());
 editor.dispatch({type:'add',shape:'block',size:[4,4,4],position:[8,2,0]});
 const before=editor.snapshot();
 for(const command of [
  {type:'move-group',id:'g1',delta:[7,0,0]},
  {type:'move-group',id:'g1',delta:[99,0,0]},
  {type:'move-group',id:'g1',delta:[NaN,0,0]},
  {type:'move-group',id:'g1',delta:[0,0,0],position:[0,0,0]},
  {type:'move-group',id:'g99',delta:[0,0,0]},
 ]){assert.throws(()=>editor.dispatch(command));assert.equal(editor.snapshot(),before)}
 assert.throws(()=>editor.dispatch({type:'move-group',id:'g1',delta:[4,0,0]}),/overlap/);
 editor.dispatch({type:'move-group',id:'g1',delta:[3,0,0]});
 assert.deepEqual(editor.snapshot().pieces.map(p=>p.position),[[3,.5,0],[5,.125,0],[8,2,0]]);
});
test('member paint and individual edits preserve groups; deleting or ungrouping never deletes other geometry',()=>{
 let doc=grouped();
 doc=applyCommand(doc,{type:'add',shape:'sphere',position:[4,.5,0]});
 doc=applyCommand(doc,{type:'ungroup',id:'g1'});
 doc=applyCommand(doc,{type:'create-group',ids:['p1','p2','p3']});
 assert.equal(doc.groups[0].id,'g2');
 doc=applyCommand(doc,{type:'paint',id:'p1',color:'plum'});
 assert.deepEqual(doc.groups[0].ids,['p1','p2','p3']);
 doc=applyCommand(doc,{type:'delete',id:'p2'});
 assert.deepEqual(doc.groups,[{id:'g2',ids:['p1','p3']}]);
 doc=applyCommand(doc,{type:'delete',id:'p1'});
 assert.deepEqual(doc.groups,[]);assert.deepEqual(doc.pieces.map(p=>p.id),['p3']);
});
test('group placement snaps tangentially and uses actual support of the complete union',()=>{
 const model=grouped();
 assert.deepEqual(snapGroupPlacement(model,'g1',{point:[4.13,0,1.18],normal:[0,1,0]}),[4.25,.5,1.25]);
 const normal=[.6,.8,0],point=[3,4,5],anchor=groupAnchor(model,'g1');
 const target=snapGroupPlacement(model,'g1',{point,normal},false),delta=target.map((v,i)=>v-anchor[i]);
 const moved=applyCommand(model,{type:'move-group',id:'g1',position:target});
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),opposite=normal.map(x=>-x);
 const lowest=Math.min(...moved.pieces.map(p=>dot(p.position,normal)-pieceSupport(p,opposite)));
 assert.ok(Math.abs(lowest-dot(point,normal))<1e-8);
 assert.deepEqual(moved.pieces[1].position,model.pieces[1].position.map((v,i)=>v+delta[i]));
});
test('portable project envelope round-trips editable groups and allocator state',()=>{
 const model=grouped(),encoded=encodeProjectFile('Cabin',model);
 assert.deepEqual(decodeProjectFile(encoded),{name:'Cabin',model});
 assert.deepEqual(decodeProjectFile(JSON.stringify(model),'Raw group backup').model,model);
 const restored=loadDocument(JSON.parse(encoded).model);
 const ungrouped=applyCommand(restored,{type:'ungroup',id:'g1'});
 const regrouped=applyCommand(ungrouped,{type:'create-group',ids:['p1','p2']});
 assert.equal(regrouped.groups[0].id,'g2');
});
