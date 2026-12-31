import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyDocument,loadDocument,makePiece,applyCommand,createEditor,snapPlacement,halfExtents,localAxes,resizeFromFace,MAX_ART_SEGMENTS,MAX_ART_SAMPLES,MAX_ART_POINTS_PER_SEGMENT} from '../packages/model/index.js';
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
test('a brush stroke across multiple objects is one atomic undoable paint command',()=>{
 const e=createEditor();e.dispatch({type:'add',shape:'slab',material:'timber',position:[0,.125,0]});
 e.dispatch({type:'add',shape:'sphere',material:'stone',position:[2,.5,0]});
 e.dispatch({type:'add',shape:'block',color:'sage',position:[4,.5,0]});
 const before=e.snapshot();
 e.dispatch({type:'paint-many',ids:['p1','p2'],color:'coral',tint:'#ba4578'});
 assert.deepEqual(e.snapshot().pieces.map(p=>p.material),['timber','stone','paint']);
 assert.deepEqual(e.snapshot().pieces.map(p=>p.color),['coral','coral','sage']);
 assert.deepEqual(e.snapshot().pieces.map(p=>p.tint),['#ba4578','#ba4578',null]);
 e.undo();assert.equal(e.snapshot(),before);e.redo();
 const after=e.snapshot();assert.throws(()=>e.dispatch({type:'paint-many',ids:['p1','p99'],color:'azure'}));assert.equal(e.snapshot(),after);
 assert.throws(()=>e.dispatch({type:'paint-many',ids:['p1','p1'],color:'azure'}));
});

test('local axes match the renderer YXZ quarter-turn convention exactly',()=>{
 assert.deepEqual(localAxes({rotation:0,tilt:0}),[[1,0,0],[0,1,0],[0,0,1]]);
 assert.deepEqual(localAxes({rotation:1,tilt:0}),[[0,0,-1],[0,1,0],[1,0,0]]);
 assert.deepEqual(localAxes({rotation:0,tilt:1}),[[1,0,0],[0,0,1],[0,-1,0]]);
 assert.deepEqual(localAxes({rotation:1,tilt:1}),[[0,0,-1],[1,0,0],[0,-1,0]]);
});
test('face resize preserves the opposite face for every quarter-turn orientation',()=>{
 for(let rotation=0;rotation<4;rotation++)for(let tilt=0;tilt<4;tilt++){
  const piece={...makePiece('block'),size:[1.5,2,3],position:[1,2,3],rotation,tilt};
  for(let axis=0;axis<3;axis++)for(const delta of [-.26,.31,4,-30,30]){
   const result=resizeFromFace(piece,axis,delta,true),v=localAxes(piece)[axis];
   const fixed=(p,size)=>p.map((x,i)=>x-v[i]*size/2);
   assert.deepEqual(fixed(result.position,result.size[axis]),fixed(piece.position,piece.size[axis]));
   assert.equal(result.size[axis]%.125,0);
   assert.ok(result.size[axis]>=.125&&result.size[axis]<=20);
   assert.equal(piece.size[axis], [1.5,2,3][axis]);
  }
 }
});
test('unsnapped resize remains smooth; bounds clamp the size without sliding the anchored face',()=>{
 const piece={...makePiece('block'),position:[99.875,1,0],rotation:0};
 assert.deepEqual(resizeFromFace(piece,0,.24,true),{size:[1.25,1,1],position:[100,1,0]});
 const continuous=resizeFromFace({...piece,position:[0,1,0]},0,.17,false);
 assert.ok(Math.abs(continuous.size[0]-1.17)<1e-10);
 assert.ok(Math.abs(continuous.position[0]-.085)<1e-10);
 assert.throws(()=>resizeFromFace(piece,3,1));assert.throws(()=>resizeFromFace(piece,1,NaN));
});

test('normal building prevents either piece swallowing the other, and partial overlap, while allowing flush contact',()=>{
 const e=createEditor();
 e.dispatch({type:'add',shape:'cylinder',size:[1,1,1],position:[0,.5,0]});
 e.dispatch({type:'add',shape:'block',size:[3,3,3],position:[5,1.5,0]});
 const before=e.snapshot();
 for(const c of [
  {type:'move',id:'p2',position:[0,1.5,0]},
  {type:'move',id:'p1',position:[5,1.5,0]},
  {type:'add',shape:'sphere',size:[.5,.5,.5],position:[5,1.5,0]},
  {type:'resize',id:'p1',size:[16,5,8],position:[2,2.5,0]},
 ]){assert.throws(()=>e.dispatch(c),/enclose/);assert.equal(e.snapshot(),before)}
 assert.throws(()=>e.dispatch({type:'move',id:'p2',position:[1.75,1.5,0]}),/overlap/); // partial crossing
 e.dispatch({type:'move',id:'p2',position:[2,1.5,0]}); // face contact
 assert.equal(e.snapshot().pieces.length,2);
});

test('old documents with enclosed pieces remain recoverable, without bypassing new placement checks',()=>{
 const e=createEditor({version:1,nextId:3,pieces:[
  {id:'p1',shape:'block',color:'wood',size:[3,3,3],position:[0,1.5,0],rotation:0},
  {id:'p2',shape:'cylinder',color:'sage',size:[1,1,1],position:[0,1.5,0],rotation:0},
 ]});
 e.dispatch({type:'paint',id:'p2',color:'azure'});
 assert.throws(()=>e.dispatch({type:'move',id:'p2',position:[.2,1.5,0]}),/enclose/);
 e.dispatch({type:'move',id:'p2',position:[2,.5,0]});assert.deepEqual(e.snapshot().pieces[1].position,[2,.5,0]);
 e.undo();assert.deepEqual(e.snapshot().pieces[1].position,[0,1.5,0]);
});

test('canonical immutable piece reuse does not trust caller-frozen input',()=>{
 const a=applyCommand(emptyDocument(),{type:'add',shape:'block',position:[0,.5,0]});
 const b=applyCommand(a,{type:'add',shape:'block',position:[2,.5,0]});
 assert.equal(a.pieces[0],b.pieces[0],'unchanged validated identity is retained');
 assert.equal(Object.isFrozen(b.pieces[0].size),true);
 const c=applyCommand(b,{type:'move',id:'p1',position:[-2,.5,0]});
 assert.notEqual(c.pieces[0],a.pieces[0]);assert.equal(c.pieces[1],b.pieces[1]);
 const forged=Object.freeze({...a.pieces[0],size:Object.freeze([-1,1,1])});
 assert.throws(()=>loadDocument({...a,pieces:[forged]}),/Invalid size/);
 assert.throws(()=>loadDocument({...a,pieces:[a.pieces[0],a.pieces[0]]}),/Duplicate/);
 assert.throws(()=>loadDocument({...a,nextId:1}),/Duplicate/);
});
test('cached art is charged again for the complete document and untrusted frozen art is checked',()=>{
 const stroke={face:5,color:'#abcdef',width:8,points:[[100,100]]};
 const art=Array.from({length:Math.floor(MAX_ART_SEGMENTS/2)+1},()=>stroke);
 const a=applyCommand(emptyDocument(),{type:'add',shape:'block',position:[0,.5,0],art});
 assert.throws(()=>applyCommand(a,{type:'add',shape:'block',position:[3,.5,0],art}),/painting limit/);
 const long={...stroke,points:Array.from({length:MAX_ART_POINTS_PER_SEGMENT},()=>[100,100])},longArt=Array.from({length:Math.floor(MAX_ART_SAMPLES/2/MAX_ART_POINTS_PER_SEGMENT)+1},()=>long);
 const b=applyCommand(emptyDocument(),{type:'add',shape:'block',position:[0,.5,0],art:longArt});
 assert.throws(()=>applyCommand(b,{type:'add',shape:'block',position:[3,.5,0],art:b.pieces[0].art}),/painting limit/);
 const forged=Object.freeze({...b.pieces[0],art:Object.freeze([Object.freeze({...stroke,points:Object.freeze([Object.freeze([-1,0])])})])});
 assert.throws(()=>loadDocument({...b,pieces:[forged]}),/Invalid surface paint point/);
 const moved=applyCommand(b,{type:'move',id:'p1',position:[-3,.5,0]});
 assert.equal(moved.pieces[0].art,b.pieces[0].art,'unchanged canonical artwork is retained');
});

test('incremental canonical add and art match the full rebuilt-document path at every step',()=>{
 let fast=emptyDocument(),slow=emptyDocument();
 const stroke={face:3,color:'#bf5d88',width:38,points:[[20,40],[400,880]]};
 for(let i=0;i<120;i++){
  const cmd={type:'add',shape:['block','slab','sphere','cylinder','wedge'][i%5],position:[(i%12)*2-11,1,Math.floor(i/12)*2-9],size:[.5,.5,.5],rotation:i%4,tilt:(i>>2)%4,art:i%7===0?[stroke]:[]};
  const old=fast;fast=applyCommand(fast,cmd);slow=applyCommand(JSON.parse(JSON.stringify(slow)),cmd);
  assert.deepEqual(fast,slow);assert.equal(old.pieces.length,i);
  if(i%3===0){const draw={type:'draw-stroke',segments:[{...stroke,id:'p'+(i+1)}]};fast=applyCommand(fast,draw);slow=applyCommand(JSON.parse(JSON.stringify(slow)),draw);assert.deepEqual(fast,slow)}
 }
 const groups={type:'create-group',ids:['p1','p2']};fast=applyCommand(fast,groups);slow=applyCommand(JSON.parse(JSON.stringify(slow)),groups);
 const addition={type:'add',shape:'sphere',position:[40,1,40]};assert.deepEqual(applyCommand(fast,addition),applyCommand(JSON.parse(JSON.stringify(slow)),addition));
 const forged={...JSON.parse(JSON.stringify(fast)),nextId:1};assert.throws(()=>applyCommand(forged,addition),/Duplicate or invalid piece ID/);
});
test('incremental art budget refuses an addition or gesture crossing the combined limit atomically',()=>{
 const stroke={face:0,color:'#123456',width:2,points:[[1,1]]};
 const base=applyCommand(emptyDocument(),{type:'add',shape:'block',position:[0,1,0],art:Array.from({length:MAX_ART_SEGMENTS},()=>stroke)});
 const extra={type:'add',shape:'block',position:[3,1,0],art:[stroke]};
 const gesture={type:'draw-stroke',segments:[{id:'p1',...stroke}]};
 assert.throws(()=>applyCommand(base,extra),/painting limit/);assert.throws(()=>applyCommand(base,gesture));
 assert.equal(base.pieces[0].art.length,MAX_ART_SEGMENTS);assert.equal(base.pieces.length,1);
});
