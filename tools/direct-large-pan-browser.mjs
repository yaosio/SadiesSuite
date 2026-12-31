import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadDirectPlan,directWorld,DIRECT_LIMITS} from '../packages/model/index.js';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true}),rect={left:0,top:0,width:390,height:844};
try{
 const p={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'villa',color:'sage',variant:2,cells:Array.from({length:128},(_,i)=>[i%8-4,Math.floor(i/8)-8])},tower={id:'p1',kind:'house',anchor:[18,0],yaw:0,style:'townhouse',color:'azure',variant:4,cells:[[0,0]],upper:Array.from({length:7},(_,i)=>[0,0,i+1])},plan=loadDirectPlan({type:'direct-town',version:3,seed:91,nextPlace:2,nextRoad:0,roads:[],places:[p,tower]});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.addInitScript(v=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(v)),plan);await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test',{waitUntil:'load'});
 const canvas=page.locator('#town'),stats=()=>canvas.evaluate(c=>({...c.dataset}));
 await page.waitForFunction(()=>document.querySelector('#town').dataset.rooms==='136',{},{timeout:60000});
 assert.equal(Number((await stats()).interiorZones),0);assert.equal((await stats()).interiorBusy,'false');assert.equal((await stats()).interiorWorker,'false');
 await page.locator('#home').tap();await page.waitForTimeout(250);await page.screenshot({path:resolve(root,'test-results/direct-big-house-exterior.png'),timeout:90000});
 const out=await stats(),v=JSON.parse(out.view),center=directWorld(p,-4*DIRECT_LIMITS.room,6*DIRECT_LIMITS.room),at=projectWorldPoint(v,rect,[center[0],2.3,center[1]]);
 const perf=[],sample=async(label)=>{const s=await stats();perf.push({label,draw:+s.drawMs,calls:+s.drawCalls,triangles:+s.triangles,ready:s.interiorReady,progress:+s.interiorProgress,pieces:+s.interiorPieces,fade:+s.interiorFade,lod:s.lodActive,cache:s.cachedOverview,bake:+s.lastBakeMs,profile:JSON.parse(s.shapeProfile)})};
 await page.locator('#roof-view').tap();await page.mouse.move(...at);for(let i=1;i<=8;i++){await page.mouse.wheel(0,-Math.log(1.35/v.zoom)/.0015/8);await page.waitForTimeout(180);await sample('in'+i)}
 await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.interiorFade)>.1,{},{timeout:60000});
 const partial=await stats();
 await page.waitForFunction(()=>document.querySelector('#town').dataset.interiorReady==='true'&&Number(document.querySelector('#town').dataset.interiorFade)>.95,{},{timeout:90000});
 const inside=await stats();assert.equal(inside.interiorWorker,'true');assert.ok(Number(inside.interiorZones)>0);
 await sample('ready');assert.ok(perf.some(s=>s.progress>0&&s.progress<1),JSON.stringify(perf));await page.waitForTimeout(400);await sample('settled');await page.mouse.move(195,422);await page.mouse.down({button:'right'});for(let i=1;i<=12;i++){await page.mouse.move(195+i*6,422-i*3);await page.waitForTimeout(85);await sample('panIn'+i)}await page.mouse.up({button:'right'});
 await page.mouse.move(195,422);for(let i=1;i<=8;i++){await page.mouse.wheel(0,Math.log(1.35/.46)/.0015/8);await page.waitForTimeout(180);await sample('out'+i)}await page.locator('#roof-view').tap();await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.interiorFade)<.01);
 await page.mouse.move(195,422);await page.mouse.down({button:'right'});for(let i=1;i<=12;i++){await page.mouse.move(195-i*6,422+i*3);await page.waitForTimeout(85);await sample('panOut'+i)}await page.mouse.up({button:'right'});assert.equal((await stats()).cachedInterior,'true');assert.equal((await stats()).lodActive,'true');await page.locator('#home').tap();await page.waitForTimeout(200);const re=JSON.parse((await stats()).view),spot=projectWorldPoint(re,rect,[center[0],2.3,center[1]]);await page.mouse.move(...spot);await page.mouse.wheel(0,-Math.log(1.35/re.zoom)/.0015);await page.locator('#roof-view').tap();await page.waitForFunction(()=>document.querySelector('#town').dataset.interiorReady==='true');assert.equal((await stats()).interiorBusy,'false');await sample('reopen');console.log(JSON.stringify(perf));
 assert.deepEqual(loadDirectPlan(await page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')))),plan);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({rooms:p.cells.length,towerFloors:8,exteriorDrawMs:out.drawMs,initialReveal:partial.interiorReady,workerBuildMs:inside.interiorBuildMs,interiorZones:inside.interiorZones,interiorDrawMs:inside.drawMs}));
}finally{await browser.close();server.close()}
