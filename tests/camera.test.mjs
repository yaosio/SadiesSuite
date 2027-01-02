import test from 'node:test';
import assert from 'node:assert/strict';
import {initialView,viewCommand,cameraFrame,ISOMETRIC_PITCH,LIMITS,projectWorldPoint,orthographicGroundProjector,screenPlanePoint,preserveScreenAnchor} from '../packages/camera/index.js';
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

test('continuous growth home fit contains every conservative city corner in all four directions on portrait and desktop',async()=>{
 const {fitGrowthPoints,GROWTH_ZOOM}=await import('../packages/camera/index.js');
 const {createGrowthEditor,emptyGrowthPlan,growthPlacement,growthAssetHeight}=await import('../packages/model/index.js');
 const e=createGrowthEditor(emptyGrowthPlan(42));
 for(let j=0;j<17;j++){const pts=Array.from({length:121},(_,i)=>[-49+i*98/120,-48+j*6+2*Math.sin(.09*i)]);e.begin(pts[0]);for(const p of pts.slice(1))e.extend(p);e.end()}
 const p=e.snapshot(),roads=new Map(p.roads.map(r=>[r.id,r])),points=[];
 for(const road of p.roads)for(const [x,z] of [road.a,road.b])for(const dx of [-.7,.7])for(const dz of [-.7,.7])points.push([x+dx,0,z+dz]);
 for(const place of p.places)for(const [x,z] of growthPlacement(place,roads.get(place.road)).corners)points.push([x,0,z],[x,growthAssetHeight(place)*place.scale,z]);
 const worldCorners=[];for(const x of [-58,58])for(const z of [-58,58])for(const y of [0,4.9])worldCorners.push([x,y,z]);
 for(const aspect of [.35,390/844,.7,1.45,2.2])for(let turn=0;turn<4;turn++)for(const pts of [points,worldCorners,worldCorners.filter(q=>q[0]>0)]){
  const v=fitGrowthPoints(viewCommand(initialView(),{type:'turn',steps:turn}),pts,aspect),f=cameraFrame(v,aspect),c=Math.cos(v.yaw),s=Math.sin(v.yaw),sp=Math.sin(v.pitch),cp=Math.cos(v.pitch);
  assert.equal(v.range,'growth');assert.ok(v.zoom>=GROWTH_ZOOM.min);
  for(const [x,y,z] of pts){const [tx,ty,tz]=f.target,rx=(x-tx)*c-(z-tz)*s,uy=(y-ty)*cp-((x-tx)*s+(z-tz)*c)*sp;assert.ok(Math.abs(rx)<=f.verticalSpan*aspect*.43+1e-9,'horizontal fit');assert.ok(Math.abs(uy)<=f.verticalSpan*.385+1e-9,'vertical fit')}
 }
 const old=viewCommand(initialView(),{type:'zoom',factor:.0001,range:'toy'});assert.equal(old.zoom,.15,'legacy untouched');
 assert.equal(viewCommand(initialView(),{type:'zoom',factor:.0001}).zoom,.5,'advanced untouched');
});


test('gesture projection and inverse agree across viewport offsets, floor heights and turns; anchor survives zoom and camera-height change',()=>{
 const rect={left:13,top:29,width:390,height:844},v0=viewCommand(initialView(),{type:'focus',x:2,z:-3,height:2.8,zoom:1.7,range:'direct'});
 for(let turn=0;turn<4;turn++){
  let v=viewCommand(v0,{type:'turn',steps:turn});
  for(const h of [0,.8,2.8,6.8])for(const [x,z] of [[0,0],[4,-2],[-3,-7]]){
   const screen=projectWorldPoint(v,rect,[x,h,z]),actual=screenPlanePoint(v,rect,...screen,h);
   assert.ok(Math.hypot(actual[0]-x,actual[1]-z)<1e-9);
   const zoomed=viewCommand(v,{type:'focus',x:v.target[0],z:v.target[1],height:.8,zoom:.8,range:'direct'}),preserved=preserveScreenAnchor(v,zoomed,rect,...screen,h);
   assert.ok(Math.hypot(...projectWorldPoint(preserved,rect,[x,h,z]).map((n,i)=>n-screen[i]))<1e-8);
  }
 }
});

test('direct orthographic depth covers every visible ground and tower point when panned, turned or zoomed',()=>{
 for(const aspect of [.4,1,2])for(const height of [0,12,55,99,100])for(const zoom of [.015,.2,.7,2,8])for(let turn=0;turn<4;turn++){
  let v=viewCommand(initialView(),{type:'focus',x:5,z:-9,height,zoom,range:'direct'});v=viewCommand(v,{type:'turn',steps:turn});
  const fr=cameraFrame(v,aspect),sp=Math.sin(v.pitch),cp=Math.cos(v.pitch),sin=Math.sin(v.yaw),cos=Math.cos(v.yaw);
  for(const y of [-.015,0,25,50,99,100])for(const u of [-fr.verticalSpan/2,0,fr.verticalSpan/2]){
   const back=((y-height)*cp-u)/sp,world=[v.target[0]+back*sin,y,v.target[1]+back*cos],toward=(world[0]-v.target[0])*sin*cp+(y-height)*sp+(world[2]-v.target[1])*cos*cp;
   const depth=fr.distance-toward;
   assert.ok(depth>.1&&depth<fr.far,JSON.stringify({height,zoom,turn,y,u,depth,fr}));
   near(projectWorldPoint(v,{width:aspect*100,height:100},world)[1],50-u/fr.verticalSpan*100);
  }
 }
});

test('reusable atlas ground projection is bit-identical to the checked three-coordinate camera projection',()=>{
 for(const zoom of [.018,.035,.12,.8])for(const yaw of [0,Math.PI/4,Math.PI/2,Math.PI]){const v={...viewCommand(initialView(),{type:'focus',x:12,z:-18,height:7,zoom,range:'direct'}),yaw},rect={left:17,top:23,width:390,height:844},ground=orthographicGroundProjector(v,rect),scratch=[0,0];for(const p of [[0,0],[-256,256],[12,-18],[1.234567,-.75]]){assert.equal(ground(p,scratch),scratch);assert.deepEqual(scratch,projectWorldPoint(v,rect,[p[0],0,p[1]]));assert.deepEqual(ground(p),scratch)}}
});
