import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutActions} from '../apps/workshop/action-layout.js';
const square=(p,size=44)=>({left:p.x-size/2,right:p.x+size/2,top:p.y-size/2,bottom:p.y+size/2});
const intersects=(a,b)=>a.left<b.right-1e-7&&a.right>b.left+1e-7&&a.top<b.bottom-1e-7&&a.bottom>b.top+1e-7;
function verify(input,result,{outside=true}={}){
 assert.equal(result.overflow,0);assert.equal(result.positions.length,input.count);
 const occupied=(input.occupied??[]).map(p=>p.right!=null?p:square(p));
 const targets=result.positions.map(p=>square(p,input.size??44));
 for(let i=0;i<targets.length;i++){
  const a=targets[i],v=input.viewport;
  assert.ok(a.left>=v.left-1e-7&&a.right<=v.right+1e-7&&a.top>=v.top-1e-7&&a.bottom<=v.bottom+1e-7,'target inside safe viewport');
  if(outside)assert.equal(intersects(a,input.object),false,'target outside object');
  for(const b of occupied)assert.equal(intersects(a,b),false,'target clear of existing controls');
  for(const b of targets.slice(0,i))assert.equal(intersects(a,b),false,'targets do not overlap');
 }
 assert.deepEqual(layoutActions(input),result,'deterministic stable layout');
}
const cases=[
 {name:'phone portrait centered',viewport:{left:8,top:112,right:382,bottom:760},object:{left:123,top:290,right:266,bottom:463},count:8,occupied:[{x:300,y:408},{x:94,y:365},{x:195,y:252},{x:245,y:502}]},
 {name:'phone portrait near top edge',viewport:{left:8,top:95,right:382,bottom:730},object:{left:5,top:100,right:220,bottom:380},count:7,occupied:[{x:250,y:200},{x:246,y:400}]},
 {name:'tablet portrait large group',viewport:{left:12,top:110,right:812,bottom:1100},object:{left:105,top:235,right:661,bottom:805},count:9,occupied:[{x:738,y:505},{x:700,y:850},{left:12,top:110,right:100,bottom:260}]},
 {name:'phone landscape',viewport:{left:8,top:75,right:836,bottom:337},object:{left:280,top:92,right:552,bottom:318},count:8,occupied:[{x:240,y:180},{x:590,y:182},{x:252,y:290}]},
 {name:'partially offscreen selection',viewport:{left:8,top:100,right:382,bottom:730},object:{left:-160,top:230,right:180,bottom:560},count:7,occupied:[{x:220,y:420},{x:181,y:186}]}
];
for(const input of cases)test(input.name+' keeps all individual controls outside object',()=>{
 const result=layoutActions(input);assert.equal(result.mode,'outside');verify(input,result);
});
test('fully zoomed object uses safe edge targets, never placed on one another',()=>{
 const input={viewport:{left:8,top:100,right:382,bottom:730},object:{left:-100,top:-100,right:500,bottom:900},count:8,occupied:[{x:30,y:120},{x:360,y:690}]};
 const result=layoutActions(input);assert.equal(result.mode,'edge');verify(input,result,{outside:false});
 const v=input.viewport;
 for(const p of result.positions)assert.ok(Math.min(p.x-v.left-22,v.right-p.x-22,p.y-v.top-22,v.bottom-p.y-22)<1e-6,'fallback remains on safe edge');
});
test('small viewport reports capacity rather than overlapping or shrinking touch targets',()=>{
 const result=layoutActions({viewport:{left:0,top:0,right:45,bottom:45},object:{left:0,top:0,right:45,bottom:45},count:3});
 assert.equal(result.mode,'edge');assert.equal(result.positions.length,1);assert.equal(result.overflow,2);
});
