import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoadGeometry,buildPathEntries} from '../packages/view3d/direct-render-parts.js';
test('connected straight segments omit hidden end caps while keeping exact width',()=>{
 const context={...createRoadGeometry(),edge:{},paving:{}};
 const count=r=>buildPathEntries(r,[(r.a[0]+r.b[0])/2,0],context).reduce((n,e)=>n+e.geometry.index.count/3,0);
 let ordinary=0,joined=0;for(let i=0;i<100;i++){const r={a:[1.55*i,0],b:[1.55*(i+1),0]};ordinary+=count(r);joined+=count({...r,joinA:i?0:1,joinB:i===99?1:0})}
 assert.equal(ordinary,15600);assert.equal(joined,1344);assert.ok(joined<ordinary*.1);
});
