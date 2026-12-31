import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadDirectPlan,unpackDirectSave,directWorld} from '../packages/model/index.js';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html';
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
const h={id:'p0',kind:'house',anchor:[-8.75,0],yaw:0,style:'cottage',color:'cream',variant:0,cells:Array.from({length:8},(_,i)=>[i,0])},plan=loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:0,roads:[],places:[h]});
try{
 const page=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true,deviceScaleFactor:1,permissions:['clipboard-read','clipboard-write']}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(p=>{if(!localStorage.getItem('sadies-direct-town-v3'))localStorage.setItem('sadies-direct-town-v3',JSON.stringify(p));if(!localStorage.getItem('sadies-direct-test-v3'))localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p))},plan);
 await page.goto(base+'?profile=1',{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
 assert.ok(await page.locator('#perf-profile').isVisible());assert.deepEqual(loadDirectPlan(unpackDirectSave(await page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-town-v3'))))),plan);
 await page.locator('#new-town').tap();await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='0');await page.locator('#undo').tap();await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
 assert.deepEqual(loadDirectPlan(unpackDirectSave(await page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-town-v3'))))),plan);
 // Production mode has the actual saved world; test mode supplies exact
 // camera diagnostics for repeatable physical touch inputs.
 await page.goto(base+'?profile=1&direct-test&string=1',{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
 await page.locator('#home').tap();await page.waitForTimeout(100);
 let view=JSON.parse(await page.locator('#town').getAttribute('data-view'));await page.mouse.move(640,400);await page.mouse.wheel(0,-Math.log(.30/view.zoom)/.0015);
 await page.waitForFunction(()=>Math.abs(JSON.parse(document.querySelector('#town').dataset.view).zoom-.30)<.02);
 view=JSON.parse(await page.locator('#town').getAttribute('data-view'));const rect={left:0,top:0,width:1280,height:800},from=projectWorldPoint(view,rect,[8.75,2.25,0]),to=projectWorldPoint(view,rect,[8.75,2.25,-4]);
 await page.locator('#perf-record').tap();await page.locator('#brushes [data-brush=shape]').tap();await page.locator('#perf-minimize').tap();
 const cdp=await page.context().newCDPSession(page),touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y,id:1}))});
 await touch('touchStart',[from]);await page.waitForFunction(()=>document.querySelector('#town').dataset.shapeGrip==='clay');
 for(let i=1;i<=8;i++){await touch('touchMove',[[from[0]+(to[0]-from[0])*i/8,from[1]+(to[1]-from[1])*i/8]]);await page.waitForTimeout(35)}
 await touch('touchEnd',[]);await page.waitForTimeout(400);await page.locator('#perf-minimize').tap();await page.locator('#perf-stop').tap();await page.locator('#perf-copy').tap();
 await page.waitForFunction(()=>document.querySelector('#perf-status').textContent.includes('Copied')||!document.querySelector('#perf-text').hidden);
 const value=await page.evaluate(async()=>document.querySelector('#perf-text').hidden?await navigator.clipboard.readText():document.querySelector('#perf-text').value),report=JSON.parse(value);
 await page.locator('#perf-town').tap();const town=JSON.parse(await page.evaluate(async()=>document.querySelector('#perf-text').hidden?await navigator.clipboard.readText():document.querySelector('#perf-text').value));assert.equal(town.type,'direct-town');assert.equal(town.version,3);assert.equal(report.type,undefined);
 assert.match(report.version,/String lab/);assert.ok(report.shape.samples>0);assert.ok(report.shape.attempts.max>0);assert.ok(report.releases.length);assert.ok(report.phases.release);assert.ok(report.phases.shape);assert.ok(report.worstShape.some(v=>v.selfChecks>0));assert.equal(typeof report.gpu.supported,'boolean');assert.ok(!value.includes('"anchor"')&&!value.includes('"places"')&&!value.includes('"cells"'));assert.deepEqual(errors,[]);
 console.log(JSON.stringify({productionSave:true,samples:report.shape.samples,attempts:report.shape.attempts,releases:report.releases.length,gpu:report.gpu,reportBytes:Buffer.byteLength(value)}));
 await page.goto(base,{waitUntil:'load'});assert.equal(await page.locator('#perf-profile').count(),0);
}finally{await browser.close();server.close()}
