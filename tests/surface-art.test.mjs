import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyDocument,loadDocument,createEditor,applyCommand,makePiece,surfaceProjection,MAX_ART_SAMPLES,MAX_ART_SEGMENTS,MAX_ART_POINTS_PER_SEGMENT,encodeProjectFile,decodeProjectFile,extractGroupDocument,objectAnchor} from '../packages/model/index.js';
import {buildProjectFile,readProjectFile} from '../apps/workshop/project-files.js';
import {createCloudSync} from '../apps/workshop/cloud-sync-core.js';

const build=()=>{
 let d=emptyDocument();
 d=applyCommand(d,{type:'add',shape:'block',color:'wood',position:[0,.5,0]});
 return applyCommand(d,{type:'add',shape:'sphere',color:'sage',position:[2,.5,0]});
};
const stroke=(id='p1',face=1)=>({id,face,color:'#C0FFEE',width:32,points:[[0,0],[256,512],[1024,1024]]});

test('legacy v1/v2 projects migrate unchanged geometry with empty artwork; v3 requires explicit art',()=>{
 const p={id:'p1',shape:'block',color:'wood',position:[0,.5,0],size:[1,1,1],rotation:0};
 for(const legacy of [
  {version:1,nextId:2,pieces:[p]},
  {version:2,nextId:2,nextGroupId:1,groups:[],pieces:[p]},
 ]){
  const next=loadDocument(legacy);
  assert.equal(next.version,3);assert.deepEqual(next.pieces[0].art,[]);
  assert.deepEqual(next.pieces[0].position,p.position);
 }
 assert.throws(()=>loadDocument({version:3,nextId:2,nextGroupId:1,groups:[],pieces:[p]}));
 assert.throws(()=>loadDocument({version:2,nextId:2,nextGroupId:1,groups:[],pieces:[{...p,art:[stroke()]}]}),/version 3/);
 assert.deepEqual(makePiece('slab').art,[]);
});

test('surface projection matches the six atlas island convention and quantizes stable points',()=>{
 const p=[.25,-.125,.5];
 assert.deepEqual(surfaceProjection(p,[-1,0,0]),{face:0,u:384,v:1024});
 assert.deepEqual(surfaceProjection(p,[1,.1,0]),{face:1,u:384,v:1024});
 assert.deepEqual(surfaceProjection(p,[0,-1,0]),{face:2,u:768,v:1024});
 assert.deepEqual(surfaceProjection(p,[.2,.8,.1]),{face:3,u:768,v:1024});
 assert.deepEqual(surfaceProjection(p,[0,0,-1]),{face:4,u:768,v:384});
 assert.deepEqual(surfaceProjection(p,[0,0,1]),{face:5,u:768,v:384});
 assert.deepEqual(surfaceProjection([-.500001,.500001,0],[1,1,0]),{face:1,u:1024,v:512});
 assert.throws(()=>surfaceProjection(p,[0,0,0]));
 assert.throws(()=>surfaceProjection([0,NaN,0],[0,0,1]));
 assert.throws(()=>surfaceProjection(Array(3),[0,0,1]));
});

test('drawing on multiple faces and pieces commits one immutable undoable gesture',()=>{
 const editor=createEditor(build()),before=editor.snapshot();
 const raw=stroke(),other=stroke('p2',4);
 editor.dispatch({type:'draw-stroke',segments:[raw,stroke('p1',3),other]});
 const painted=editor.snapshot();
 assert.equal(painted.pieces[0].art.length,2);assert.equal(painted.pieces[1].art.length,1);
 assert.deepEqual(painted.pieces[0].art[0],{face:1,color:'#c0ffee',width:32,points:[[0,0],[256,512],[1024,1024]]});
 assert.ok(Object.isFrozen(painted.pieces[0].art[0].points[1]));
 raw.points[0][0]=999;assert.equal(painted.pieces[0].art[0].points[0][0],0);
 editor.undo();assert.equal(editor.snapshot(),before);editor.redo();assert.equal(editor.snapshot(),painted);
});

test('base pigment, custom tint, texture material, movement, resize, and rotation preserve doodles and references',()=>{
 const editor=createEditor(build());
 editor.dispatch({type:'draw-stroke',segments:[stroke()]});
 const pixels=editor.snapshot().pieces[0].art;
 for(const command of [
  {type:'paint',id:'p1',color:'azure',tint:'#ff00aa'},
  {type:'finish',id:'p1',material:'stone'},
  {type:'paint-many',ids:['p1','p2'],color:'coral'},
  {type:'move',id:'p1',position:[-1,.5,0]},
  {type:'resize',id:'p1',size:[1.5,1,1]},
  {type:'rotate',id:'p1',rotation:1},
 ]){
  editor.dispatch(command);assert.equal(editor.snapshot().pieces[0].art,pixels,'art reference remains unchanged');
 }
 editor.dispatch({type:'clear-art',id:'p1'});assert.deepEqual(editor.snapshot().pieces[0].art,[]);
 editor.undo();assert.equal(editor.snapshot().pieces[0].art,pixels);
});

test('invalid stroke or large document budget rejects whole gesture without losing earlier artwork',()=>{
 const editor=createEditor(build());editor.dispatch({type:'draw-stroke',segments:[stroke()]});
 const before=editor.snapshot();
 for(const bad of [
  {...stroke(),id:'p99'},{...stroke(),face:6},{...stroke(),color:'red'},{...stroke(),width:0},
  {...stroke(),width:257},{...stroke(),points:[]},{...stroke(),points:[[0,-1]]},{...stroke(),points:[[0,1025]]},
  {...stroke(),points:[[.1,1]]},{...stroke(),points:[Array(2)]},{...stroke(),points:Array(2)},
  {...stroke(),points:Array.from({length:MAX_ART_POINTS_PER_SEGMENT+1},()=>[0,0])},
 ]){assert.throws(()=>editor.dispatch({type:'draw-stroke',segments:[stroke('p2'),bad]}));assert.equal(editor.snapshot(),before)}
 const full=Array.from({length:Math.floor((MAX_ART_SAMPLES-3)/1000)},()=>({...stroke(),points:Array.from({length:1000},()=>[512,512])}));
 editor.dispatch({type:'draw-stroke',segments:full});
 const after=editor.snapshot();
 assert.throws(()=>editor.dispatch({type:'draw-stroke',segments:[{...stroke('p2'),points:Array.from({length:1000},()=>[0,0])}]}),/limit/);
 assert.equal(editor.snapshot(),after);
 const many=Array.from({length:MAX_ART_SEGMENTS+1},()=>({...stroke(),points:[[0,0]]}));
 assert.throws(()=>editor.dispatch({type:'draw-stroke',segments:many}));
});

test('painted piece copies, group extraction, insertion, portable File and cloud coordinator preserve artwork',async()=>{
 let model=build();
 model=applyCommand(model,{type:'draw-stroke',segments:[stroke(),stroke('p2',4)]});
 const copy=applyCommand(model,{type:'add',...model.pieces[0],position:[4,.5,0]});
 assert.deepEqual(copy.pieces[2].art,model.pieces[0].art);
 model=applyCommand(model,{type:'create-group',ids:['p1','p2']});
 const object=extractGroupDocument(model,'g1');
 const file=buildProjectFile('Painted toys',object);
 const loaded=(await readProjectFile(file)).model;
 assert.deepEqual(loaded,object);
 const placed=applyCommand(emptyDocument(),{type:'insert-object',model:loaded,position:[5,objectAnchor(model)[1],0]});
 assert.deepEqual(placed.pieces.map(p=>p.art),model.pieces.map(p=>p.art));
 const text=encodeProjectFile('Art',model);
 assert.deepEqual(decodeProjectFile(text).model,model);
 const calls=[];
 const sync=createCloudSync({backend:{async compareAndSet(id,expectedRevision,body){calls.push(body);return {ok:true,revision:1}}},createId:()=> 'copy-art',delay:10000});
 try{sync.open({id:'painted',body:text});await sync.flush();assert.deepEqual(decodeProjectFile(calls[0]).model,model)}finally{sync.close()}
});
