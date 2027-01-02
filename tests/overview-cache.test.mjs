import test from 'node:test';
import assert from 'node:assert/strict';
import {overviewResolution,overviewSharpEnough,overviewUV,OVERVIEW_SPAN,selectOverviewWindow,overviewCovers,overviewCaptureRegion} from '../packages/view3d/overview-cache.js';
import {initialView,viewCommand,cameraFrame} from '../packages/camera/index.js';
test('distant cache resolution is bounded and does not upscale the high-density view',()=>{
 const state=viewCommand(initialView(),{type:'zoom',factor:.48,range:'toy'});
 assert.equal(overviewResolution(4096),2048);assert.equal(overviewResolution(1024),1024);
 assert.equal(overviewSharpEnough(378,cameraFrame(state,378/673),4096),true);
 assert.equal(overviewSharpEnough(1800,cameraFrame(state,1.5),4096),false);
 assert.equal(overviewSharpEnough(378,cameraFrame(state,378/673),1024),false);
});

test('cached crop maps the original orthographic projection exactly at all quarter turns and zooms',()=>{
 const p=[4,2,-6];
 for(let i=0;i<4;i++)for(const zoom of [.15,.24,.48]){
  const state=viewCommand(viewCommand(initialView(),{type:'turn',steps:i}),{type:'focus',x:2,z:-3,height:.6,zoom,range:'toy'}),frame=cameraFrame(state,.6),uv=overviewUV(state,frame);
  const sx=Math.sin(state.yaw),cx=Math.cos(state.yaw),sp=Math.sin(state.pitch),cp=Math.cos(state.pitch),axes=[[cx,0,-sx],[-sx*sp,cp,-cx*sp]],dot=(a,b)=>a.reduce((n,v,j)=>n+v*b[j],0);
  for(let axis=0;axis<2;axis++){const width=axis===0?frame.verticalSpan*frame.aspect:frame.verticalSpan;const screen=.5+(dot(p,axes[axis])-dot(frame.target,axes[axis]))/width;const expected=.5+dot(p,axes[axis])/OVERVIEW_SPAN;assert.ok(Math.abs(uv.offset[axis]+uv.repeat[axis]*screen-expected)<1e-12)}
 }
});

test('a larger continuous-city atlas maps exactly and falls back if the full viewport leaves its bounds',async()=>{
 const {overviewCovers}=await import('../packages/view3d/overview-cache.js'),span=480,p=[41,2,-36];
 for(let i=0;i<4;i++){
  const state=viewCommand(viewCommand(initialView(),{type:'turn',steps:i}),{type:'focus',x:2,z:-3,height:.6,zoom:.085,range:'growth'}),frame=cameraFrame(state,390/844),uv=overviewUV(state,frame,span);
  assert.ok(overviewCovers(state,frame,span));assert.ok(overviewSharpEnough(390,frame,4096,span));
  const sx=Math.sin(state.yaw),cx=Math.cos(state.yaw),sp=Math.sin(state.pitch),cp=Math.cos(state.pitch),axes=[[cx,0,-sx],[-sx*sp,cp,-cx*sp]],dot=(a,b)=>a.reduce((n,v,j)=>n+v*b[j],0);
  for(let axis=0;axis<2;axis++){const width=axis===0?frame.verticalSpan*frame.aspect:frame.verticalSpan,screen=.5+(dot(p,axes[axis])-dot(frame.target,axes[axis]))/width;assert.ok(Math.abs(uv.offset[axis]+uv.repeat[axis]*screen-(.5+dot(p,axes[axis])/span))<1e-12)}
  const far=viewCommand(state,{type:'zoom',factor:.001,range:'growth'});assert.equal(overviewCovers(far,cameraFrame(far,390/844),span),false);
 }
});

test('adaptive bounded window removes large-world cliff, preserves exact projected coordinates off center and stable pan',()=>{
 for(let turn=0;turn<4;turn++){
  const base=viewCommand(initialView(),{type:'turn',steps:turn}),at=(x,z,zoom=.115)=>viewCommand(base,{type:'focus',x,z,height:2,zoom,range:'direct'}),state=at(190,-170),frame=cameraFrame(state,390/844),w=selectOverviewWindow(state,frame,390,4096);
  assert.ok(w);assert.equal(w.span,480);assert.equal(w.resolution,1664);assert.ok(overviewCovers(state,frame,w.span,w.center,w.spanX));assert.ok(overviewSharpEnough(390,frame,4096,w.span));assert.equal(overviewSharpEnough(390,frame,4096,2000),false);
  const region=overviewCaptureRegion(state,w),uv=overviewUV(state,frame,w.span,w.center,w.spanX),p=[170,3,-180],axes=[region.right,region.up],dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
  for(let i=0;i<2;i++){const span=i?frame.verticalSpan:frame.verticalSpan*frame.aspect,screen=.5+(dot(p,axes[i])-dot(frame.target,axes[i]))/span;assert.ok(Math.abs(uv.offset[i]+uv.repeat[i]*screen-(.5+(dot(p,axes[i])-w.center[i])/(i?w.span:w.spanX)))<1e-12)}
  const nearby=at(205,-160);assert.strictEqual(selectOverviewWindow(nearby,cameraFrame(nearby,390/844),390,4096,w),w);
  const opposite=at(-190,170),f=cameraFrame(opposite,390/844),next=selectOverviewWindow(opposite,f,390,4096,w);assert.ok(next);assert.notStrictEqual(next,w);assert.ok(overviewCovers(opposite,f,next.span,next.center,next.spanX));assert.equal(selectOverviewWindow(state,frame,2200,1024),null)
 }
});

test('rectangular adaptive windows keep square texels, full coverage and bounded targets in both orientations',()=>{
 for(const [width,height] of [[390,844],[844,390],[378,673],[673,378]])for(let turn=0;turn<4;turn++){
  const base=viewCommand(initialView(),{type:'turn',steps:turn}),at=(x,z)=>viewCommand(base,{type:'focus',x,z,height:0,zoom:.115,range:'direct'}),state=at(0,0),frame=cameraFrame(state,width/height),square=selectOverviewWindow(state,frame,width,4096,null,false),w=selectOverviewWindow(state,frame,width,4096);
  if(!square){assert.equal(w,null);continue}assert.ok(w);assert.ok(w.resolution*w.resolutionX<=square.resolution*square.resolutionX*.8);assert.ok(Math.abs(w.resolution/w.span-w.resolutionX/w.spanX)<1e-12);assert.ok(Math.abs(w.resolution/w.span-square.resolution/square.span)<1e-12);
  for(let j=0;j<30;j++){const nearby=at(Math.sin(j*.45)*20,Math.cos(j*.45)*10),f=cameraFrame(nearby,width/height);assert.strictEqual(selectOverviewWindow(nearby,f,width,4096,w),w);assert.ok(overviewCovers(nearby,f,w.span,w.center,w.spanX))}
 }
});
