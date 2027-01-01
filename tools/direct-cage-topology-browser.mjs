import {runtimeBrowserVersion} from './direct-browser-version.mjs';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadDirectPlan} from '../packages/model/index.js';
const root=resolve(process.env.SUITE_ROOT??fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.json':'application/json'};
const server=createServer(async(req,res)=>{try{if(req.url==='/test'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><style>body{margin:0}canvas{width:1000px;height:700px;display:block}</style><canvas id="town"></canvas>');return}const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));await mkdir(resolve(root,'test-results'),{recursive:true});
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
try{
 const w=54,h={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'villa',color:'cream',variant:1,cells:Array.from({length:w},(_,i)=>[i-27,0]),upper:[-20,-6,6,21].flatMap(x=>Array.from({length:12},(_,i)=>[x,0,i+1])),joints:{axis:0,center:0,turns:Array.from({length:w},(_,i)=>[i-27,.018])}},fixture=loadDirectPlan(process.env.TEST_FIXTURE?JSON.parse(await readFile(process.env.TEST_FIXTURE,'utf8')):{type:'direct-town',version:3,seed:3,nextPlace:1,nextRoad:0,roads:[],places:[h]});
 const modes=JSON.parse(process.env.MODES??'["gpu"]'),results=[];
 for(const mode of modes){
  const page=await browser.newPage({viewport:{width:1000,height:700},deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});await page.goto('http://127.0.0.1:'+server.address().port+'/test');
  await page.evaluate(async({fixture,gpu,kind,version})=>{
   const {createDirectView}=await import('/packages/view3d/direct-view.js?v='+version),api=await import('/packages/model/index.js?v='+version),camera=await import('/packages/camera/index.js?v='+version);
   const initial=api.loadDirectPlan(fixture),p=api.loadDirectPlan({...initial,places:[api.cageRecord(initial.places[0]),...initial.places.slice(1)]}),house=p.places[0],editor=api.createDirectEditor(p,{clayMesh:true,measure:()=>performance.now()}),adapter=createDirectView(document.querySelector('canvas'),{pixelRatioCap:1,animations:false,cacheOverview:false,gpuBackbone:gpu,clayMesh:true,diagnostic:true});
   const end=kind==='edge'?house.cells.reduce((a,b)=>a[0]<b[0]?a:b):house.cells.find(c=>c[0]===6&&c[1]===0)??house.cells[Math.floor(house.cells.length/2)],local=kind==='edge'?[end[0]*2.5-1.24,end[1]*2.5]:[end[0]*2.5,end[1]*2.5+(kind==='wing'?1.24:0)],start=api.directWorld(house,...local),ahead=api.directWorld(house,local[0]+(kind==='edge'?-.1:0),local[1]+(kind==='wing'?.1:0)),d=ahead.map((x,i)=>(x-start[i])/.1),edge=kind==='edge'?{axis:0,sign:-1,cell:end}:{axis:1,sign:1,cell:end};
   let view=camera.viewCommand(camera.initialView(),{type:'focus',x:start[0],z:start[1],height:kind==='height'?(api.directTop(house,end)+1)*2:1.15,zoom:.6,range:'direct'}),opts={allowInterior:false,animateEdits:false},samples=[];
   adapter.draw(view,p,opts);
   window.lab={api,camera,editor,adapter,view,opts,samples,start,d,local,house,end,p,kind};
   if(!editor.begin('shape',start,{houseId:house.id,shapeMode:kind==='height'?'roof':'edge',shapeIntent:'grow',edge,cell:end,localGrip:local}))throw Error('Could not grab terminal edge');
   window.sample=f=>{const L=window.lab;let t=performance.now(),plan=L.editor.extend(L.start.map((x,i)=>x+L.d[i]*f),L.kind==='height'?{heightDelta:f}:{}),visual=L.editor.visualPreview();L.adapter.draw(L.view,plan,{...L.opts,shapeOwner:L.house.id,shapeEpoch:1,shapeMotion:'edge',visual});const s=L.adapter.stats(),row={f,ms:performance.now()-t,rooms:plan.places[0].cells.length+(plan.places[0].upper?.length??0),residual:visual?.residual??0,gpuOwners:s.gpuOwners,triangles:s.triangles,...s.profile};L.samples.push(row);return row};
   window.finish=()=>{const L=window.lab;const before=L.editor.snapshot();L.editor.extend(L.start.map((x,i)=>x+L.d[i]*6.0),L.kind==='height'?{heightDelta:6}:{});const plan=L.editor.end(),t=performance.now();L.adapter.draw(L.view,plan,L.opts);const s=L.adapter.stats(),result={before:before.places[0].cells.length+(before.places[0].upper?.length??0),after:plan.places[0].cells.length+(plan.places[0].upper?.length??0),ms:performance.now()-t,private:s.privateSettled,gpuOwners:s.gpuOwners,triangles:s.triangles,...s.profile};return {samples:L.samples,result,plan: L.api.loadDirectPlan(plan)}};
  },{fixture,gpu:mode==='gpu',kind:process.env.BEND_CASE??'edge',version:process.env.TEST_VERSION??await runtimeBrowserVersion(root)});
  await page.waitForTimeout(800);let row;
  for(const f of [.25,.6,1.0,1.4,2.2,3.7,4.9]){row=await page.evaluate(f=>window.sample(f),f);assert.ok(row.gpuOwners||mode==='cpu',JSON.stringify(row))}
  await page.waitForTimeout(500);await page.evaluate(()=>window.sample(4.9));const png=await page.screenshot({path:resolve(root,'test-results/cage-topology-'+mode+'.png'),timeout:90000});
  const r=await page.evaluate(()=>window.finish());
  assert.ok(r.result.after>=r.result.before);assert.deepEqual(errors,[]);if(!process.env.EXPECT_BASELINE){assert.ok(r.samples.some(v=>v.reusedSources>100),JSON.stringify(r.samples));assert.equal(r.result.private,true);if(mode==='gpu'){assert.ok(r.samples.slice(1).some(v=>v.gpuOwners===1&&v.gpuWarp===1));assert.ok(r.result.gpuOwners===1)}}
  console.log(JSON.stringify({mode,samples:r.samples,result:r.result}));results.push({mode,plan:r.plan,png});
  await page.close();
 }
 if(results.length===2){assert.deepEqual(results[0].plan,results[1].plan);const page=await browser.newPage();const compare=await page.evaluate(async pair=>{
  const pixels=async encoded=>{const im=await createImageBitmap(await(await fetch('data:image/png;base64,'+encoded)).blob()),c=new OffscreenCanvas(im.width,im.height),ctx=c.getContext('2d');ctx.drawImage(im,0,0);return ctx.getImageData(0,0,im.width,im.height).data};const [a,b]=await Promise.all(pair.map(pixels));let sum=0,n=0,big=0;for(let i=0;i<a.length;i+=4){let m=0;for(let k=0;k<3;k++)m=Math.max(m,Math.abs(a[i+k]-b[i+k]));sum+=m;n++;big+=m>12?1:0}return {meanMax:sum/n,fractionOver12:big/n}
 },results.map(r=>r.png.toString('base64')));console.log({compare});if(!process.env.EXPECT_BASELINE)assert.ok(compare.fractionOver12<.03,JSON.stringify(compare));await page.close()}
}finally{await browser.close();server.close()}
