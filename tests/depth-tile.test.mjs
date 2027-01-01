import test from 'node:test';import assert from 'node:assert/strict';
import {initialView,viewCommand,cameraFrame,projectWorldPoint} from '../packages/camera/index.js';
import {tileProjection,tileDepthTransform} from '../packages/view3d/depth-tile-cache.js';
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
test('projected cached tiles cover the viewport and reconstruct exact orthographic world depth across pans, turns and zoom',()=>{
 for(let turn=0;turn<4;turn++)for(const zoom of [.08,.17,.27,1.1]){
  const v=viewCommand(viewCommand(initialView(),{type:'turn',steps:turn}),{type:'focus',x:24,z:-12,height:8,zoom,range:'direct'}),f=cameraFrame(v,1.4),span=16,p=tileProjection(v,f,span),d=tileDepthTransform(v,f,650,.1,1300,.1,f.far);
  assert.ok(p.tiles.length>0);const seen=new Set(p.tiles.map(t=>t.key));assert.equal(seen.size,p.tiles.length);
  for(const world of [[0,0,0],[30,32,-20],[24,8,-12],[100,0,-80]]){
   const bakeZ=(650-dot(p.toward,world)-.1)/(1300-.1),actual=(f.distance+dot(p.toward,f.target)-dot(p.toward,world)-.1)/(f.far-.1);assert.ok(Math.abs(bakeZ*d[0]+d[1]-actual)<1e-10);
   const [x,y]=projectWorldPoint(v,{left:0,top:0,width:1400,height:1000},world),nx=x/700-1,ny=1-y/500;if(Math.abs(nx)<=1&&Math.abs(ny)<=1)assert.ok(p.tiles.some(t=>nx>=t.rect[0]&&nx<=t.rect[1]&&ny>=t.rect[2]&&ny<=t.rect[3]))
  }
 }
});
