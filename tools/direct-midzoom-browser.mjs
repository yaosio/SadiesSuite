import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {createDirectEditor,emptyDirectPlan,loadDirectPlan,directPlacement} from '../packages/model/index.js';
import {cameraFrame} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const e=createDirectEditor(emptyDirectPlan(42));for(let i=0;i<200;i++){e.begin('building',[-95+(i%20)*10,-45+Math.floor(i/20)*10]);e.end({tap:true})}const fixture=e.snapshot();assert.equal(fixture.places.length,200);
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
const median=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)];
try{
 const results=[];
 for(const fine of [true,false]){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(p=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p)),fixture);
  await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test&no-atlas'+(fine?'&fine-batches':''),{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='200');
  const stats=()=>page.locator('#town').evaluate(c=>({...c.dataset})),cdp=await page.context().newCDPSession(page),touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y,id=1])=>({x,y,id}))});
  await page.locator('#home').tap();await page.waitForTimeout(250);const home=JSON.parse((await stats()).view);await page.mouse.move(195,422);await page.mouse.wheel(0,-Math.log(.075/home.zoom)/.0015);await page.waitForFunction(()=>document.querySelector('#town').dataset.cachedOverview==='true',{},{timeout:60000});const cached=await stats();console.log("cache",fine,cached.view,cached.lastBakeCalls,cached.lastBakeMs);
  async function panSamples(n){
   const start=await stats(),timing=[],calls=[],triangles=[];await touch('touchStart',[[110,420,1],[270,420,2]]);
   for(let i=1;i<=n;i++){const prev=Number((await stats()).frame);await touch('touchMove',[[110+i*2,420+i,1],[270+i*2,420+i,2]]);await page.waitForFunction(f=>Number(document.querySelector('#town').dataset.frame)>f,prev);const q=await stats();timing.push(Number(q.drawMs));calls.push(Number(q.drawCalls));triangles.push(Number(q.triangles))}
   await touch('touchEnd',[]);const after=await stats();assert.ok(Math.abs(JSON.parse(after.view).zoom-JSON.parse(start.view).zoom)<1e-8);return {drawMs:median(timing),calls:median(calls),triangles:median(triangles),bakes:Number(after.overviewBakes)-Number(start.overviewBakes)}
  }
  const far=await panSamples(6);console.log("far",fine,far);assert.equal(far.calls,1);assert.equal(far.bakes,0);
  const v=JSON.parse((await stats()).view);await page.mouse.move(195,422);await page.mouse.wheel(0,-Math.log(.24/v.zoom)/.0015);await page.waitForFunction(()=>{const c=document.querySelector('#town');return JSON.parse(c.dataset.view).zoom>.22&&c.dataset.cachedOverview==='false'});await page.waitForTimeout(300);
  const mid=await stats();assert.equal(mid.coarseActive,String(!fine));const live=await panSamples(8);console.log("mid",fine,live);assert.deepEqual(JSON.parse(await page.evaluate(()=>localStorage.getItem('sadies-direct-test-v3'))),fixture);assert.deepEqual(errors,[]);
  if(!fine){const oldBakes=Number((await stats()).overviewBakes);await page.locator('#turn').tap();const midView=JSON.parse((await stats()).view);await page.mouse.move(195,422);await page.mouse.wheel(0,-Math.log(.075/midView.zoom)/.0015);await page.waitForFunction(n=>Number(document.querySelector('#town').dataset.overviewBakes)>n,oldBakes);const warm=await stats();assert.equal(warm.captureBucket,'shared32');console.log('Warm capture reuses live hierarchy:',warm.captureBucket,warm.captureGroups,warm.captureBuildMs,warm.lastBakeMs)}
  results.push({fine,cacheBuildCalls:Number(cached.lastBakeCalls),cacheBakeMs:Number(cached.lastBakeMs),captureBuildMs:Number(cached.captureBuildMs),captureBucket:cached.captureBucket,captureGroups:Number(cached.captureGroups),coarseBuildMs:Number(cached.coarseBuildMs),far,mid:live});await page.close()
 }
 console.log(JSON.stringify(results,null,2));assert.ok(results[1].mid.calls<results[0].mid.calls,'broad live batching should reduce actual middle-distance calls');
}finally{await browser.close();server.close()}
