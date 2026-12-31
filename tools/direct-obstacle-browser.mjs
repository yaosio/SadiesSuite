import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadDirectPlan,directWorld,directDoor} from '../packages/model/index.js';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(process.env.SUITE_ROOT??fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true}),rect={left:0,top:0,width:1280,height:800},quant=(l,q)=>[...l].sort((a,b)=>a-b)[Math.min(l.length-1,Math.floor(l.length*q))];


try{
 const w=20,h={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'sage',variant:0,cells:Array.from({length:w},(_,i)=>[i-10,0]),entry:{cell:[-5,0],face:'2:-1'},link:'r0'},door=directDoor(h),roads=[{id:'r0',a:door.approach,b:door.approach.map((v,i)=>v+door.front[i]*2)}];
 for(let i=0;i<3;i++)roads.push({id:'r'+roads.length,a:[7+i*2.5,4.2],b:[9.5+i*2.5,4.2]});
 const fixture=loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:roads.length,roads,places:[h]}),tip=[23.3,0],page=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true,deviceScaleFactor:1,permissions:['clipboard-read','clipboard-write']}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(p=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p)),fixture);await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test&profile=1',{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');await page.locator('#perf-minimize').tap();
 const stats=()=>page.locator('#town').evaluate(c=>({...c.dataset})),cdp=await page.context().newCDPSession(page),touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y,id:1}))});
 await page.locator('#home').tap();await page.waitForTimeout(120);let v=JSON.parse((await stats()).view),at=projectWorldPoint(v,rect,[tip[0],2.25,tip[1]]);await page.mouse.move(...at);await page.mouse.wheel(0,-Math.log(.34/v.zoom)/.0015);await page.waitForFunction(()=>Math.abs(JSON.parse(document.querySelector('#town').dataset.view).zoom-.34)<.02);v=JSON.parse((await stats()).view);at=projectWorldPoint(v,rect,[tip[0],2.25,tip[1]]);
 const delta=[640-at[0],400-at[1]];await page.mouse.move(640-delta[0]/2,400-delta[1]/2);await page.mouse.down({button:'right'});await page.mouse.move(640+delta[0]/2,400+delta[1]/2,{steps:5});await page.mouse.up({button:'right'});await page.waitForTimeout(120);v=JSON.parse((await stats()).view);
 const project=p=>projectWorldPoint(v,rect,[p[0],2.25,p[1]]),from=project(tip);await page.locator('#brushes [data-brush=shape]').tap();await touch('touchStart',[from]);await page.waitForFunction(()=>document.querySelector('#town').dataset.shapeGrip==='clay');
 for(let i=1;i<=32;i++){const f=i<=16?i/16:(32-i)/16;await touch('touchMove',[project([tip[0],tip[1]+12*f])]);await page.waitForTimeout(40)}
 await touch('touchEnd',[]);await page.waitForTimeout(500);const q=loadDirectPlan(await page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3'))));assert.equal(q.places[0].link,'r0');assert.equal(q.places[0].cells.length,w);assert.deepEqual(q.roads,fixture.roads);
 for(let c=-10;c<=-5;c++)assert.ok(Math.hypot(...directWorld(q.places[0],c*2.5,0).map((v,i)=>v-directWorld(fixture.places[0],c*2.5,0)[i]))<.001);
 await page.locator('#perf-minimize').tap();await page.locator('#perf-stop').tap();await page.locator('#perf-copy').tap();const value=await page.evaluate(async()=>document.querySelector('#perf-text').hidden?await navigator.clipboard.readText():document.querySelector('#perf-text').value),report=JSON.parse(value);assert.ok(report.shape.obstacleGuides>0,JSON.stringify(report.shape));assert.ok(report.largestRoomMoves.length>0);assert.ok(report.shape.maxRoomTravel.max<4.8,JSON.stringify(report.largestRoomMoves));assert.ok(q.places[0].joints,'returning the pointer to its start must not reset a curved backbone');assert.deepEqual(errors,[]);
 console.log(JSON.stringify({shape:report.shape,retained:report.phases.shape.retainedFrames,largestMotion:report.largestRoomMoves.slice(0,2),saved:!!q.places[0].joints}));await page.close()
}finally{await browser.close();server.close()}
