import test from 'node:test';
import assert from 'node:assert/strict';
import {makePiece,piecesOverlap,pieceSupport,localAxes,emptyDocument,applyCommand,loadDocument,createEditor,snapPlacement,assistPlacement,MAGNETIC_RANGE,deriveJoinState,joinGeometry} from '../packages/model/index.js';

const shapes=['block','slab','panel','sphere','cylinder','wedge'];
const piece=(shape,size=[1,1,1],position=[0,0,0],rotation=0,tilt=0)=>({...makePiece(shape),shape,size,position,rotation,tilt});
const shifted=(p,axis,amount)=>({...p,position:p.position.map((v,i)=>v+(i===axis?amount:0))});
const unit=(axis,sign)=>[0,1,2].map(i=>i===axis?sign:0);

test('every primitive and quarter-turn orientation allows exact flush contacts and gaps but blocks shallow real penetration',()=>{
 for(const shape of shapes)for(let rotation=0;rotation<4;rotation++)for(let tilt=0;tilt<4;tilt++){
  const a=piece(shape,[1.25,2.5,.75],[4,7,-3],rotation,tilt);
  assert.equal(piecesOverlap(a,a),true,shape+' coincident solids');
  for(let axis=0;axis<3;axis++){
   const distance=pieceSupport(a,unit(axis,1))+pieceSupport(a,unit(axis,-1));
   const touch=shifted(a,axis,distance),near=shifted(a,axis,distance+.0001);
   const into=shifted(a,axis,distance-.005);
   assert.equal(piecesOverlap(a,touch),false,shape+' exact face contact');
   assert.equal(piecesOverlap(a,near),false,shape+' small gap');
   assert.equal(piecesOverlap(a,into),true,shape+' shallow volume overlap');
   assert.equal(piecesOverlap(into,a),true,shape+' symmetric result');
  }
 }
});
test('AABB intersection does not mean curved or beveled shapes collide',()=>{
 const sphere=piece('sphere',[2,2,2]);
 assert.equal(piecesOverlap(sphere,piece('sphere',[2,2,2],[1.5,1.5,0])),false);
 assert.equal(piecesOverlap(sphere,piece('sphere',[2,2,2],[1.3,1.3,0])),true);
 const cube=piece('block',[2,2,2]);
 // The round corner leaves this thin diagonal gap, despite overlapping AABBs.
 assert.equal(piecesOverlap(cube,piece('block',[2,2,2],[1.99,1.99,1.99])),false);
 const wedge=piece('wedge',[2,2,2]);
 assert.equal(piecesOverlap(wedge,piece('block',[.125,.125,.125],[.9,.9,0])),false);
 assert.equal(piecesOverlap(wedge,piece('block',[.125,.125,.125],[0,0,0])),true);
});
test('oblique separating support planes and thin dimensions remain stable',()=>{
 const directions=[[.6,.8,0],[.42,.56,.714142842854285],[0,.7071067811865475,.7071067811865475]];
 for(const shape of shapes)for(const d of directions){
  const a=piece(shape,[.125,4,2],[0,0,0],1,1),b=piece('wedge',[.125,3,2],[0,0,0],3,2);
  const s=pieceSupport(a,d)+pieceSupport(b,d.map(v=>-v));
  for(const gap of [0,.00001]){
   const separated={...b,position:d.map(v=>v*(s+gap))};
   assert.equal(piecesOverlap(a,separated),false,shape+' oblique support separation');
   assert.equal(piecesOverlap(separated,a),false);
  }
  assert.equal(piecesOverlap(a,b),true);
 }
});
test('normal placement of a slab against a block works, pushing slab through visible wall is rejected atomically',()=>{
 const editor=createEditor();
 editor.dispatch({type:'add',shape:'block',size:[2,2,2],position:[0,1,0]});
 const slab=makePiece('slab');
 const contact=snapPlacement(slab,{id:'p1',point:[1,.125,0],normal:[1,0,0]},true);
 editor.dispatch({type:'add',...slab,position:contact});
 const before=editor.snapshot();
 assert.equal(piecesOverlap(before.pieces[0],before.pieces[1]),false);
 assert.throws(()=>editor.dispatch({type:'move',id:'p2',position:[contact[0]-.12,contact[1],contact[2]]}),/overlap/);
 assert.equal(editor.snapshot(),before);
 assert.throws(()=>editor.dispatch({type:'resize',id:'p2',size:[3,.25,1]}),/overlap/);
 assert.equal(editor.snapshot(),before);
});
test('legacy overlapping groups load, move and copy together, but outside pieces cannot cross them',()=>{
 const fixture=loadDocument({version:2,nextId:3,nextGroupId:2,groups:[{id:'g1',ids:['p1','p2']}],pieces:[
  {...piece('block',[1,1,1],[0,.5,0]),id:'p1'},
  {...piece('slab',[2,.25,1],[1,.125,0]),id:'p2'},
 ]});
 assert.ok(piecesOverlap(fixture.pieces[0],fixture.pieces[1]));
 const moved=applyCommand(fixture,{type:'move-group',id:'g1',delta:[3,0,0]});
 assert.ok(piecesOverlap(moved.pieces[0],moved.pieces[1]));
 const copy=applyCommand(moved,{type:'insert-object',model:fixture,position:[9,.5,0]});
 assert.equal(copy.groups.length,2);assert.ok(piecesOverlap(copy.pieces[2],copy.pieces[3]));
 assert.throws(()=>applyCommand(copy,{type:'move-group',id:'g2',delta:[-4.7,0,0]}),/overlap|enclose/);
 // An old independently overlapping object can be moved out.
 const cleared=applyCommand(fixture,{type:'move',id:'p2',position:[4,.125,0]});
 assert.equal(piecesOverlap(cleared.pieces[0],cleared.pieces[1]),false);
});
test('ordinary exact flush reports real contact, stronger magnet captures nearby but not distant positions',()=>{
 let doc=applyCommand(emptyDocument(),{type:'add',shape:'block',size:[4,1,4],position:[.3,.5,.3]});
 const moving=makePiece('block');
 const exact=assistPlacement(doc,moving,{id:'p1',point:[.3,1,.3],normal:[0,1,0]},true);
 assert.equal(exact.contact,true);assert.equal(exact.valid,true);
 assert.deepEqual(exact.position,[.3,1.5,.3]);
 doc=applyCommand(emptyDocument(),{type:'add',shape:'block',size:[4,1,4],position:[0,.5,0]});
 const ordinary=assistPlacement(doc,moving,{id:'p1',point:[0,1,0],normal:[0,1,0]},true);
 assert.equal(ordinary.assisted,false);assert.equal(ordinary.contact,true);
 const nearby=assistPlacement(doc,moving,{id:'p1',point:[.31,1,0],normal:[0,1,0]},true);
 assert.equal(nearby.assisted,true);assert.equal(nearby.contact,true);
 assert.ok(Math.abs(nearby.position[0]-nearby.ordinary[0])<=MAGNETIC_RANGE);
 const distant=assistPlacement(doc,moving,{id:'p1',point:[.75,1,.75],normal:[0,1,0]},true);
 assert.equal(distant.assisted,false);assert.equal(distant.contact,true);
});

test('lazy broad-phase rejection matches the full joined-geometry placement oracle',()=>{
 let doc=emptyDocument();
 for(const command of [
  {shape:'block',size:[2,2,2],position:[0,1,0]},
  {shape:'block',size:[2,2,2],position:[2,1,0]},
  {shape:'slab',size:[2,.25,1],position:[0,2.125,0]},
  {shape:'sphere',size:[1,1,1],position:[-3,.5,0]},
  {shape:'cylinder',size:[1,2,1],position:[0,1,4]}
 ])doc=applyCommand(doc,{type:'add',...command,color:'cream'});
 const state=deriveJoinState(doc);
 const joined=doc.pieces.map(p=>joinGeometry(p,state));
 assert.ok(Object.keys(state.hulls).length+Object.values(state.masks).filter(Boolean).length>0);
 let seed=20261230;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const probes=[];
 for(let i=0;i<180;i++){
  const q=piece(shapes[i%shapes.length],[.125+rand()*.9,.125+rand()*.9,.125+rand()*.9],[rand()*10-4,1+rand()*2,rand()*6-2],i%4,Math.floor(i/4)%4);
  probes.push(q);
 }
 for(const x of [-1.50001,-1.5,-1.49999,1,3.49999,3.5,3.50001])probes.push(piece('block',[1,1,1],[x,1,0]));
 for(const q of probes){
  const expected=joined.some(p=>piecesOverlap(q,p));
  if(expected)assert.throws(()=>applyCommand(doc,{type:'add',...q}),/overlap|enclose/);
  else assert.doesNotThrow(()=>applyCommand(doc,{type:'add',...q}));
 }
 const moving=doc.pieces[2],outside=doc.pieces.filter(p=>p.id!==moving.id),outsideState=deriveJoinState(outside);
 for(const position of [[10,2,10],[0,1,0],[0,2.125,0],[2,2.125,0],[-3,.6,0]]){
  const candidate={...moving,position},expected=outside.some(p=>piecesOverlap(candidate,joinGeometry(p,outsideState)));
  if(expected)assert.throws(()=>applyCommand(doc,{type:'move',id:moving.id,position}),/overlap|enclose/);
  else assert.doesNotThrow(()=>applyCommand(doc,{type:'move',id:moving.id,position}));
 }
});
