import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';import {resolve,extname} from 'node:path';import {makeBenchmarkTown} from '../apps/workshop/benchmark-fixture.js';
const root=resolve(process.env.SUITE_ROOT??fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,permissions:['clipboard-read','clipboard-write']}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const plan0=makeBenchmarkTown(),plan={...plan0,places:plan0.places.slice(0,4),roads:[],nextRoad:0};
 await page.addInitScript(p=>{localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p));window.viewportReads={rect:0,width:0,height:0,ms:0};
  const attempt=(fn,self,args,key)=>{const a=performance.now(),v=fn.apply(self,args);if(self.id==='town'){window.viewportReads[key]++;window.viewportReads.ms+=performance.now()-a}return v};
  const old=Element.prototype.getBoundingClientRect;Element.prototype.getBoundingClientRect=function(...args){return attempt(old,this,args,'rect')};
  for(const [name,key] of [['clientWidth','width'],['clientHeight','height']]){const d=Object.getOwnPropertyDescriptor(Element.prototype,name);if(d?.get)Object.defineProperty(Element.prototype,name,{...d,get(){return attempt(d.get,this,[],key)}})}
 },plan);
 await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test&profile=1&clay=1',{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='2',{},{timeout:90000});
 await page.locator('#home').tap();await page.waitForTimeout(200);const view=JSON.parse(await page.locator('#town').getAttribute('data-view'));await page.mouse.move(195,422);await page.mouse.wheel(0,-Math.log(.50/view.zoom)/.0015);await page.waitForTimeout(600);
 await page.locator('#perf-record').tap();await page.locator('#perf-minimize').tap();
 await page.evaluate(()=>{window.viewportReads={rect:0,width:0,height:0,ms:0}});const cdp=await page.context().newCDPSession(page),touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y,id])=>({x,y,id}))});
 await touch('touchStart',[[110,410,1],[270,410,2]]);
 // Translation plus a small spread change: a realistic noisy two-finger pan.
 for(let i=1;i<=80;i++){const x=Math.sin(i*.09)*35,y=Math.cos(i*.09)*22,spread=4*Math.sin(i*.5);await touch('touchMove',[[110+x-spread,410+y,1],[270+x+spread,410+y,2]]);await page.waitForTimeout(16)}
 await touch('touchEnd',[]);const reads=await page.evaluate(()=>window.viewportReads);await page.locator('#perf-minimize').tap();await page.locator('#perf-stop').tap();await page.locator('#perf-copy').tap();const raw=await page.evaluate(async()=>document.querySelector('#perf-text').hidden?await navigator.clipboard.readText():document.querySelector('#perf-text').value),report=JSON.parse(raw);
 console.log(JSON.stringify({version:report.version,reads,navigate:report.phases.navigate,navigation:report.navigation,worst:report.worstCpu.filter(x=>x.phase==='navigate').map(x=>({cpu:x.cpu,input:x.input,render:x.render}))}));
 assert.deepEqual(errors,[]);assert.ok(report.phases.navigate.draws>10);assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3'))),plan)
}finally{await browser.close();server.close()}
