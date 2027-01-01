import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyDocument,loadDocument,makePiece,applyCommand,createEditor,minimumY,clampPositionToFloor,resizeFromFace,snapPlacement,snapGroupPlacement,snapObjectPlacement,extractGroupDocument,assistPlacement} from '../packages/model/index.js';

test('actual rotated visible support determines the floor for every primitive',()=>{
 for(const shape of ['block','slab','panel','sphere','cylinder','wedge'])for(let tilt=0;tilt<4;tilt++){
  const piece={...makePiece(shape),size:[1,2,3],rotation:1,tilt,position:[0,0,0]};
  const position=clampPositionToFloor(piece,piece.position),grounded={...piece,position};
  assert.ok(Math.abs(minimumY(grounded))<1e-7);
  assert.equal(position[0],0);assert.equal(position[2],0);
  assert.doesNotThrow(()=>applyCommand(emptyDocument(),{type:'add',...grounded}));
  assert.throws(()=>applyCommand(emptyDocument(),{type:'add',...grounded,position:[0,position[1]-.05,0]}),/floor/);
 }
});

test('invalid direct geometry commands reject atomically, without silently lifting pieces',()=>{
 const editor=createEditor();
 editor.dispatch({type:'add',shape:'slab',position:[0,.125,0]});
 const before=editor.snapshot();
 for(const c of [
  {type:'move',id:'p1',position:[0,0,0]},
  {type:'resize',id:'p1',size:[2,2,1]},
  {type:'rotate',id:'p1',tilt:1},
 ]){assert.throws(()=>editor.dispatch(c),/floor/);assert.equal(editor.snapshot(),before)}
 editor.dispatch({type:'rotate',id:'p1',tilt:1,position:[0,.5,0]});
 assert.equal(minimumY(editor.snapshot().pieces[0]),0);
 editor.undo();assert.equal(editor.snapshot(),before);
});

test('legacy buried geometry remains readable and can be recovered or painted',()=>{
 const legacy=loadDocument({version:1,nextId:2,pieces:[{id:'p1',shape:'block',color:'wood',size:[1,1,1],position:[0,-2,0],rotation:0}]});
 assert.equal(minimumY(legacy.pieces[0]),-2.5);
 const editor=createEditor(legacy);
 editor.dispatch({type:'paint',id:'p1',color:'coral'});
 assert.equal(minimumY(editor.snapshot().pieces[0]),-2.5);
 editor.dispatch({type:'move',id:'p1',position:[0,.5,0]});
 assert.equal(minimumY(editor.snapshot().pieces[0]),0);
});

test('ground and low side contacts lift only as far as the real visible floor support',()=>{
 const p={...makePiece('block'),size:[1,3,1]};
 const hit={id:'p1',point:[2,.1,.14],normal:[1,0,0]};
 const position=snapPlacement(p,hit,true);
 assert.deepEqual(position,[2.5,1.5,.25]);
 assert.equal(minimumY({...p,position}),0);
 assert.deepEqual(snapPlacement(p,{point:[0,0,0],normal:[0,-1,0]},false),[0,1.5,0]);
 const doc=applyCommand(emptyDocument(),{type:'add',shape:'block',position:[1,.5,0]});
 const candidate=assistPlacement(doc,p,{id:'p1',point:[1.5,.1,.08],normal:[1,0,0]});
 assert.ok(minimumY({...p,position:candidate.position})>=-1e-7);
});

test('downward resize stops at the floor while preserving the opposite face',()=>{
 const piece={...makePiece('block'),position:[0,1,0],rotation:0,tilt:2};
 const q=resizeFromFace(piece,1,2,true);
 assert.deepEqual(q,{size:[1,1.5,1],position:[0,.75,0]});
 assert.equal(minimumY({...piece,...q}),0);
 assert.equal(piece.position[1]+piece.size[1]/2,q.position[1]+q.size[1]/2);
 const grounded={...piece,...q};
 assert.deepEqual(resizeFromFace(grounded,1,.5,true),q);
});

test('assembly moves/inserts reject below-floor transforms, placement clamps union to real floor',()=>{
 let model=emptyDocument();
 model=applyCommand(model,{type:'add',shape:'block',position:[0,.5,0]});
 model=applyCommand(model,{type:'add',shape:'slab',position:[2,.125,0]});
 model=applyCommand(model,{type:'create-group',ids:['p1','p2']});
 const editor=createEditor(model),before=editor.snapshot();
 assert.throws(()=>editor.dispatch({type:'move-group',id:'g1',delta:[0,-.25,0]}),/floor/);
 assert.equal(editor.snapshot(),before);
 const source=extractGroupDocument(model,'g1');
 assert.throws(()=>applyCommand(emptyDocument(),{type:'insert-object',model:source,position:[0,0,0]}),/floor/);
 const side={id:null,point:[5,.01,0],normal:[1,0,0]};
 const anchor=snapObjectPlacement(source,side);
 const placed=applyCommand(emptyDocument(),{type:'insert-object',model:source,position:anchor});
 assert.ok(placed.pieces.every(p=>minimumY(p)>=-1e-7));
 assert.ok(placed.pieces.some(p=>Math.abs(minimumY(p))<1e-7));
 assert.deepEqual(snapGroupPlacement(model,'g1',side),anchor);
});

test('immutable floor index agrees with the linear coverage test, including boundaries',async()=>{
 const {footprintOnFloor}=await import('../packages/model/floor-space.js');
 const rects=Array.from({length:144},(_,i)=>[(i%12-6)*2.5,(i%12-5)*2.5,(Math.floor(i/12)-6)*2.5,(Math.floor(i/12)-5)*2.5]).filter((_,i)=>i%7!==0);
 const frozen=Object.freeze(rects.map(q=>Object.freeze(q.slice())));
 let state=123456789;const random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/2**32);
 for(let i=0;i<5000;i++){
  const x=i%2?random()*35-17.5:Math.round(random()*12-6)*2.5,z=random()*35-17.5,hx=i%9===0?10:random()*1.3,hz=random()*1.3;
  assert.equal(footprintOnFloor(frozen,x,z,hx,hz),footprintOnFloor(rects,x,z,hx,hz));
 }
 const mutable=rects.map(q=>q.slice());assert.equal(footprintOnFloor(mutable,1,1,.1,.1),footprintOnFloor(frozen,1,1,.1,.1));
 mutable.push([100,101,100,101]);assert.equal(footprintOnFloor(mutable,100.5,100.5,.1,.1),true);
 assert.equal(footprintOnFloor(frozen,1e20,1e20,.1,.1),footprintOnFloor(rects,1e20,1e20,.1,.1));
});
