import test from 'node:test';import assert from 'node:assert/strict';
import {reconcileVisualRecords,pieceVisualKey} from '../packages/view3d/mesh-reconcile.js';
test('renumbered exact visual identities retain their meshes, while changed visuals never masquerade as unchanged',()=>{
 const old=[{id:'p1',key:'a',shape:'block'},{id:'p2',key:'b',shape:'sphere'},{id:'p3',key:'b',shape:'sphere'},{id:'p4',key:'c',shape:'slab'},{id:'p5',key:'e',shape:'block'}];
 const next=[{id:'p1',key:'b',shape:'sphere'},{id:'p3',key:'b',shape:'sphere'},{id:'p4',key:'d',shape:'slab'},{id:'p7',key:'a',shape:'block'},{id:'p8',key:'f',shape:'cone'}];
 const r=reconcileVisualRecords(old,next);assert.deepEqual(r.assignments,[
  {nextId:'p1',previousId:'p2',unchanged:true},{nextId:'p3',previousId:'p3',unchanged:true},
  {nextId:'p4',previousId:'p4',unchanged:false},{nextId:'p7',previousId:'p1',unchanged:true},{nextId:'p8',previousId:null,unchanged:false}
 ]);
 assert.deepEqual(r.removed,['p5']);assert.deepEqual(r.stats,{same:1,remapped:2,changed:1,created:1,removed:1});
});
test('visual identity depends on geometry art finish and actual component origin, never numeric owner identity',()=>{
 const p={id:'p1',shape:'block',position:[1,0,2],size:[1,1,1],rotation:0,tilt:0,color:'cream',material:'paint',tint:null,art:[]};
 const q={...p,id:'p9'},joins={masks:{p1:0,p9:0},hulls:{},components:{p1:'a',p9:'b'}},by=new Map([['a',{position:[0,1,2]}],['b',{position:[0,1,2]}]]);
 const key=pieceVisualKey(p,joins,by);assert.equal(pieceVisualKey(q,joins,by),key);
 for(const change of [{size:[2,1,1]},{position:[2,0,2]},{color:'coral'},{material:'fabric'},{art:[{face:1,points:[[1,2],[2,3]],color:'#eeeeee',width:20}]}])assert.notEqual(pieceVisualKey({...q,...change},joins,by),key);
 by.set('b',{position:[0,1,3]});assert.notEqual(pieceVisualKey(q,joins,by),key);
});
