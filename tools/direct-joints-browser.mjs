import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadDirectPlan,directWorld,jointField,jointClosureExact} from '../packages/model/index.js';
import {straightJoints,jointPoint,jointHeading} from '../packages/model/direct-joints.js';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));await mkdir(resolve(root,'test-results'),{recursive:true});
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true}),rect={left:0,top:0,width:390,height:844};
try{
 const n=16,h={id:'p0',kind:'house',anchor:[-15,12],yaw:0,style:'cottage',color:'cream',variant:0,cells:Array.from({length:n},(_,i)=>[i,0])};
 const plan=loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:0,roads:[],places:[h]}),page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.addInitScript(p=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p)),plan);await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test',{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
 const stats=()=>page.locator('#town').evaluate(c=>({...c.dataset})),read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3'))),cdp=await page.context().newCDPSession(page),touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y,id:1}))});
 const initial=JSON.parse((await stats()).view);await page.mouse.move(195,422);await page.mouse.wheel(0,-Math.log(.24/initial.zoom)/.0015);await page.waitForFunction(()=>Math.abs(JSON.parse(document.querySelector('#town').dataset.view).zoom-.24)<.01);
 const v=JSON.parse((await stats()).view),ref=[(n-.5)*2.5-.45,0],screen=(point,y=2.25)=>projectWorldPoint(v,rect,[h.anchor[0]+point[0],y,h.anchor[1]+point[1]]);
 const start=screen(ref);let path=Array.from({length:64},(_,i)=>screen(jointPoint(straightJoints(h,0,0,2*Math.PI/n*(i+1)/64),...ref)));
 assert.ok([start,...path].every(([x,y])=>x>12&&x<378&&y>75&&y<740),JSON.stringify({start,path,v}));
 await page.locator('#brushes [data-brush=shape]').tap();await touch('touchStart',[start]);await page.waitForFunction(()=>document.querySelector('#town').dataset.shapeGrip==='clay',{},{timeout:10000});
 for(let i=0;i<path.length;i++){await touch('touchMove',[path[i]]);await page.waitForTimeout(55);if(i%12===0){let s=await stats();console.log('sample',i,s.shapeGrip,s.shapeModelMs,JSON.parse(s.shapeJoints)?.turns?.reduce((a,v)=>a+v[1],0),JSON.parse(s.shapeJoints)?.closed,s.shapeProfile)}}
 await touch('touchEnd',[]);await page.waitForTimeout(400);const saved=loadDirectPlan(await read());assert.equal(saved.places[0].cells.length,n);assert.ok(saved.places[0].joints?.closed,JSON.stringify(saved.places[0]));assert.ok(jointClosureExact(saved.places[0].joints));assert.deepEqual(errors,[]);
 await page.locator('#home').tap();await page.waitForTimeout(400);await page.screenshot({path:resolve(root,'test-results/direct-clay-loop.png'),timeout:90000});
 const ringView=JSON.parse((await stats()).view);await page.mouse.move(195,422);await page.mouse.wheel(0,-Math.log(.86/ringView.zoom)/.0015);await page.waitForFunction(()=>Math.abs(JSON.parse(document.querySelector('#town').dataset.view).zoom-.86)<.02);await page.locator('#roof-view').tap();await page.waitForFunction(()=>document.querySelector('#town').dataset.interiorReady==='true'&&Number(document.querySelector('#town').dataset.interiorFade)>.9,{},{timeout:90000});await page.screenshot({path:resolve(root,'test-results/direct-clay-loop-interior.png'),timeout:90000});await page.locator('#roof-view').tap();await page.waitForFunction(()=>document.querySelector('#town').dataset.interiorFade==='0');
 await page.locator('#undo').tap();await page.waitForFunction(()=>!JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].joints);assert.deepEqual(loadDirectPlan(await read()),plan);
 console.log('Actual held touch: 16-module clay strip returns to its own end, exact paired opening, checked save and Undo.');
 await page.locator('#home').tap();await page.waitForTimeout(200);let vv=JSON.parse((await stats()).view);await page.mouse.move(195,422);await page.mouse.wheel(0,-Math.log(.18/vv.zoom)/.0015);await page.waitForFunction(()=>Math.abs(JSON.parse(document.querySelector('#town').dataset.view).zoom-.18)<.015);vv=JSON.parse((await stats()).view);
 const screen2=(q,y=2.25)=>projectWorldPoint(vv,rect,[h.anchor[0]+q[0],y,h.anchor[1]+q[1]]),a2=screen2(ref),bendTargets=Array.from({length:22},(_,i)=>screen2(jointPoint(straightJoints(h,0,0,.075*(i+1)/22),...ref)));
 assert.ok([a2,...bendTargets].every(([x,y])=>x>10&&x<380&&y>70&&y<745));await touch('touchStart',[a2]);await page.waitForFunction(()=>document.querySelector('#town').dataset.shapeGrip==='clay');
 for(const point of bendTargets){await touch('touchMove',[point]);await page.waitForTimeout(55)}let ss=await stats();assert.equal(Number(ss.rooms),16);const j2=JSON.parse(ss.shapeJoints);assert.ok(j2?.turns.length===16);
 const tip=jointPoint(j2,...ref),heading=jointHeading(j2,ref);
 for(let i=1;i<=20;i++){const q=[tip[0]+Math.cos(heading)*i*.25,tip[1]-Math.sin(heading)*i*.25],x=screen2(q);assert.ok(x[0]>10&&x[0]<380&&x[1]>70&&x[1]<745,JSON.stringify({x,i,vv,tip,heading}));await touch('touchMove',[x]);await page.waitForTimeout(65)}
 await touch('touchEnd',[]);await page.waitForTimeout(200);const grown=loadDirectPlan(await read());assert.ok(grown.places[0].cells.length>16,JSON.stringify(grown.places[0]));assert.ok(grown.places[0].joints);assert.deepEqual(errors,[]);console.log('Actual same held gesture bends first, then a deliberate tip-tangent pull adds checked room(s):',grown.places[0].cells.length);
 await page.locator('#undo').tap();await page.waitForFunction(()=>!JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].joints);assert.deepEqual(loadDirectPlan(await read()),plan);

 await page.close()
}finally{await browser.close();server.close()}
