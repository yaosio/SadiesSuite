import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {createDirectEditor,emptyDirectPlan,loadDirectPlan,directPlacement} from '../packages/model/index.js';
import {cameraFrame,projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const e=createDirectEditor(emptyDirectPlan(77));for(let i=0;i<200;i++){e.begin('building',[-220+(i%20)*23,-220+Math.floor(i/20)*48]);e.end({tap:true})}const fixture=e.snapshot();assert.equal(fixture.places.length,200);
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
const url='http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test';
try{
 const errors=[],page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.addInitScript(p=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p)),fixture);await page.goto(url,{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='200');await page.locator('#home').tap();
 await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.atlasOpacity)>.99&&document.querySelector('#town').dataset.renderSkipped==='true');
 const stats=()=>page.locator('#town').evaluate(c=>({...c.dataset})),start=await stats();assert.equal(Number(start.drawCalls),0);assert.equal(Number(start.atlasHouses),200);
 await page.screenshot({path:resolve(root,'test-results/direct-atlas-200.png'),timeout:90000});
 const cdp=await page.context().newCDPSession(page),touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y,id=1])=>({x,y,id}))});
 await touch('touchStart',[[100,420,1],[280,420,2]]);await touch('touchMove',[[110,430,1],[290,430,2]]);await touch('touchEnd',[]);
 await page.waitForFunction(v=>Math.hypot(JSON.parse(document.querySelector('#town').dataset.view).target[0]-v[0],JSON.parse(document.querySelector('#town').dataset.view).target[1]-v[1])>1,JSON.parse(start.view).target);const pan=await stats();assert.equal(JSON.parse(pan.view).zoom,JSON.parse(start.view).zoom);assert.equal(Number(pan.drawCalls),0);
 assert.deepEqual(JSON.parse(await page.evaluate(()=>localStorage.getItem('sadies-direct-test-v3'))),fixture);
 const zoom=JSON.parse(pan.view).zoom;await page.mouse.move(195,422);await page.mouse.wheel(0,-Math.log(.24/zoom)/.0015);await page.waitForFunction(()=>document.querySelector('#town').dataset.atlasOpacity==='0'&&document.querySelector('#town').dataset.renderSkipped==='false');assert.ok(Number((await stats()).drawCalls)>0);
 console.log('200-house actual atlas: all 200 markers, zero world draw calls, panning preserved zoom, resolves back to real geometry. Local atlas draw ms',start.atlasDrawMs,pan.atlasDrawMs);await page.close();
 // Use three scattered places and deliberately connect only two via
 // their visible, enlarged atlas markers. The third remains untouched.
 const ed=createDirectEditor(emptyDirectPlan(83));for(const a of [[-100,-70],[100,-70],[0,120]]){ed.begin('building',a);ed.end({tap:true})}const sparse=ed.snapshot(),p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(plan=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(plan)),sparse);await p.goto(url,{waitUntil:'load'});await p.waitForFunction(()=>document.querySelector('#town').dataset.houses==='3');await p.locator('#home').tap();await p.waitForFunction(()=>JSON.parse(document.querySelector('#town').dataset.view).zoom<.3);
 const view=JSON.parse(await p.locator('#town').getAttribute('data-view'));await p.mouse.move(195,422);await p.mouse.wheel(0,-Math.log(.033/view.zoom)/.0015);
 await p.waitForFunction(()=>Number(document.querySelector('#town').dataset.atlasOpacity)>.99);
 const v=JSON.parse(await p.locator('#town').getAttribute('data-view')),rect={left:0,top:0,width:390,height:844},proj=([x,z])=>projectWorldPoint(v,rect,[x,0,z]);
 const residentBefore=Number(await p.locator('#town').getAttribute('data-instances')),a=proj(sparse.places[0].anchor),b=proj(sparse.places[1].anchor),mid=proj([0,-63]);await p.locator('#brushes [data-brush=path]').tap();const sc=await p.context().newCDPSession(p),st=(type,pts)=>sc.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y,id=1])=>({x,y,id}))});
 await p.evaluate(()=>{const c=document.querySelector('#town');window.atlasFrames=[];let last=c.dataset.frame;new MutationObserver(()=>{if(last===c.dataset.frame)return;last=c.dataset.frame;const q=c.dataset;window.atlasFrames.push({draw:Number(q.drawMs),map:Number(q.atlasDrawMs),owners:Number(q.changedOwners),chunks:Number(q.rebuiltChunks),...JSON.parse(q.shapeProfile)})}).observe(c,{attributes:true,attributeFilter:['data-frame']})});await st('touchStart',[a]);for(const [u,w] of [[a,mid],[mid,b]])for(let i=1;i<=12;i++){
  const previous=Number(await p.locator('#town').getAttribute('data-frame'));await st('touchMove',[[u[0]+(w[0]-u[0])*i/12,u[1]+(w[1]-u[1])*i/12]]);await p.waitForFunction(f=>Number(document.querySelector('#town').dataset.frame)>f,previous);
 }await st('touchEnd',[]);await p.waitForTimeout(150);const frames=await p.evaluate(()=>window.atlasFrames);
 const med=a=>[...a].sort((a,b)=>a-b)[a.length>>1];console.log('Map path drag frame profile',JSON.stringify({samples:frames.length,drawMedian:med(frames.map(f=>f.draw)),atlasMedian:med(frames.map(f=>f.map)),reconcileMedian:med(frames.map(f=>f.reconcile??0)),drawMedianEdited:med(frames.filter(f=>f.map>0).map(f=>f.draw)),mapMedianEdited:med(frames.filter(f=>f.map>0).map(f=>f.map)),ownersTotal:frames.reduce((a,f)=>a+f.owners,0),chunksTotal:frames.reduce((a,f)=>a+f.chunks,0)}));
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places.filter(p=>p.link).length>=2,{},{timeout:30000});
 assert.ok(frames.every(f=>f.owners===0&&f.chunks===0),'fully covered map must not update invisible 3D owners or chunks');
 const linked=loadDirectPlan(await p.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3'))));assert.equal(linked.places.length,3);assert.ok(linked.places[0].link&&linked.places[1].link);assert.equal(linked.places[2].link,undefined);
 await p.screenshot({path:resolve(root,'test-results/direct-atlas-connected.png'),timeout:90000});console.log('Actual atlas path drag connected the two chosen distant houses; the third remained unlinked.');
 const mapView=JSON.parse(await p.locator('#town').getAttribute('data-view'));await p.mouse.move(195,422);await p.mouse.wheel(0,-Math.log(.24/mapView.zoom)/.0015);
 await p.waitForFunction(()=>document.querySelector('#town').dataset.renderSkipped==='false'&&Number(document.querySelector('#town').dataset.drawCalls)>0);
 assert.ok(Number(await p.locator('#town').getAttribute('data-instances'))>residentBefore+linked.roads.length*4);assert.deepEqual(loadDirectPlan(await p.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')))),linked);
 console.log('Deferred atlas edits reconciled to the actual road geometry on zoom-in.');await p.close();assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
