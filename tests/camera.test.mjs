import test from 'node:test';
import assert from 'node:assert/strict';
import {initialView,viewCommand,cameraFrame,ISOMETRIC_PITCH,LIMITS} from '../packages/camera/index.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
test('restricted camera is isometric orthographic and four turns restore direction',()=>{
 const start=initialView();let v=start;for(let i=0;i<4;i++)v=viewCommand(v,{type:'turn',steps:1});
 near(v.yaw,start.yaw);near(v.pitch,ISOMETRIC_PITCH);assert.equal(cameraFrame(v,1.4).projection,'orthographic');
});
test('free orbit may change angle, restricted mode restores nearest allowed heading',()=>{
 let v=viewCommand(initialView(),{type:'mode',mode:'free'});v=viewCommand(v,{type:'orbit',yaw:.43,pitch:1});
 assert.equal(v.pitch,LIMITS.maxPitch);assert.equal(cameraFrame(v,1.6).projection,'perspective');
 const r=viewCommand(v,{type:'mode',mode:'restricted'});near(r.yaw,Math.PI/4);near(r.pitch,ISOMETRIC_PITCH);
});
test('pan moves in camera-relative direction and cannot mutate previous view',()=>{
 const a=initialView(),b=viewCommand(a,{type:'pan',right:2,back:0});
 near(b.target[0],Math.sqrt(2));near(b.target[1],-Math.sqrt(2));assert.deepEqual(a.target,[0,0]);
 assert.throws(()=>{b.target[0]=0},TypeError);
});
test('zoom clamped, validated and portrait view fits',()=>{
 const a=initialView(),b=viewCommand(a,{type:'zoom',factor:100});assert.equal(b.zoom,LIMITS.maxZoom);
 assert.equal(viewCommand(b,{type:'zoom',factor:.0001}).zoom,LIMITS.minZoom);
 assert.throws(()=>viewCommand(a,{type:'zoom',factor:NaN}));assert.throws(()=>viewCommand(a,{type:'zoom',factor:0}));
 assert.ok(cameraFrame(a,.5).verticalSpan>cameraFrame(a,1.5).verticalSpan);
});
test('reset restores camera while preserving mode; orbit restrictions enforced',()=>{
 const a=initialView('free'),b=viewCommand(a,{type:'orbit',yaw:2,pitch:-.5});assert.deepEqual(viewCommand(b,{type:'reset'}),a);
 assert.throws(()=>viewCommand(initialView(),{type:'orbit',yaw:1,pitch:1}));assert.throws(()=>viewCommand(a,{type:'turn',steps:.5}));
});

test('toy overview and room focus keep an isometric camera at the requested height',()=>{
 const base=initialView(),close=viewCommand(base,{type:'focus',x:5,z:-3,height:4.78,zoom:2.7,range:'toy'});
 const f=cameraFrame(close,.5);
 assert.deepEqual(f.target,[5,4.78,-3]);assert.equal(f.projection,'orthographic');near(close.pitch,ISOMETRIC_PITCH);
 const far=viewCommand(close,{type:'zoom',factor:.001,range:'toy'});assert.equal(far.zoom,.15);assert.ok(cameraFrame(far,.5).distance>25);
 const zoomed=viewCommand(far,{type:'zoom',factor:1000,range:'toy'});assert.equal(zoomed.zoom,8);
 assert.equal(viewCommand(base,{type:'zoom',factor:.001}).zoom,.5,'advanced default remains');
 assert.deepEqual(cameraFrame(viewCommand(close,{type:'turn',steps:1}),.5).target,f.target);
});
