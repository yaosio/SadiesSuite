import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
const root=resolve(process.env.SUITE_ROOT??fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.json':'application/json'};
const server=createServer(async(req,res)=>{try{if(req.url==='/test'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><style>body{margin:0}canvas{width:640px;height:640px;display:block}</style><canvas id="town"></canvas>');return}const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));await mkdir(resolve(root,'test-results'),{recursive:true});
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
try{
 const page=await browser.newPage({viewport:{width:640,height:640},deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('http://127.0.0.1:'+server.address().port+'/test');
 await page.evaluate(async()=>{
  const {createDirectView}=await import('/packages/view3d/direct-view.js');
  const {loadDirectPlan}=await import('/packages/model/index.js');
  const camera=await import('/packages/camera/index.js');
  const p=loadDirectPlan({type:'direct-town',version:3,seed:11,nextPlace:1,nextRoad:0,roads:[],places:[{id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'villa',color:'cream',variant:1,cells:[[0,0]],upper:Array.from({length:29},(_,i)=>[0,0,i+1])}]});
  const adapter=createDirectView(document.querySelector('canvas'),{pixelRatioCap:1,animations:false,cacheOverview:false});window.tower={p,camera,adapter};
 });
 for(const y of [6,28,49,55]){
  const meta=await page.evaluate(y=>{
   const {p,camera,adapter}=window.tower;const initial=camera.initialView(),back=-y/Math.tan(initial.pitch);
   const v=camera.viewCommand(initial,{type:'focus',x:back*Math.sin(initial.yaw),z:back*Math.cos(initial.yaw),height:0,zoom:1.5,range:'direct'});window.v=v;adapter.draw(v,p,{allowInterior:false,animateEdits:false});
   const hit=adapter.pickHouseHit(320,320,p,v);return {house:hit?.place.id,hitY:hit?.height,fade:adapter.stats().interiorFade,cached:adapter.stats().cachedOverview};
  },y);
  assert.equal(meta.house,'p0','visible tower must be pickable at '+y);assert.equal(meta.fade,0);assert.equal(meta.cached,false);
  let pixels=0;
  // Texture uploads are asynchronous: test the actual rendered pixels,
  // not an arbitrary deadline for image decoding on a busy browser.
  for(let attempt=0;attempt<30&&pixels<=350;attempt++){
   await page.waitForTimeout(250);await page.evaluate(()=>window.tower.adapter.draw(window.v,window.tower.p,{allowInterior:false,animateEdits:false}));
   const bytes=await page.screenshot({path:resolve(root,'test-results/tower-clipping-'+y+'.png'),timeout:90000});
   pixels=await page.evaluate(async b64=>{
   const im=await createImageBitmap(await(await fetch('data:image/png;base64,'+b64)).blob());const can=new OffscreenCanvas(im.width,im.height),ctx=can.getContext('2d');ctx.drawImage(im,0,0);const d=ctx.getImageData(230,30,180,580).data;let blue=0;for(let i=0;i<d.length;i+=4)if(d[i+2]>d[i]+12&&d[i+1]>d[i]+10)blue++;return blue;
   },bytes.toString('base64'));
  }
  console.log({y,pixels,...meta});assert.ok(pixels>350,'Actual blue window pixels must remain visible at '+y+' (got '+pixels+')');
 }
 assert.deepEqual(errors,[]);console.log('Actual 30-storey exterior across four ground-targeted camera pans, with roof view and exact picking.');
}finally{await browser.close();server.close()}
