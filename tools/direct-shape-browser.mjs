import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadDirectPlan,createDirectEditor,emptyDirectPlan,directPlacement,directDoor,directWorld,directLocal} from '../packages/model/index.js';
import {cameraFrame} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
const base='http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html',url=base+'?direct-test',errors=[];
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const old={type:'direct-town',version:2,seed:41,nextRoad:0,nextPlace:1,roads:[],places:[{id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'cream',variant:0,cells:[[0,0]]}]};
 await page.addInitScript(p=>{if(!localStorage.getItem('sadies-direct-test-v3'))localStorage.setItem('sadies-direct-test-v2',JSON.stringify(p))},old);
 await page.goto(url,{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');assert.equal(await page.locator('#app-version').textContent(),'v0.13.1');
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3'))),canvas=page.locator('#town'),cdp=await page.context().newCDPSession(page),touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y,id=1])=>({x,y,id}))});
 const initialGeometry=Number(await canvas.getAttribute('data-geometry-cache'));assert.ok(initialGeometry>0);const migrated=await read();assert.deepEqual(migrated.places,old.places);assert.equal(migrated.version,3);
 async function tap(p){await touch('touchStart',[p]);await touch('touchEnd',[])}
 async function drag(a,b){await touch('touchStart',[a]);for(let i=1;i<=8;i++){await touch('touchMove',[[a[0]+(b[0]-a[0])*i/8,a[1]+(b[1]-a[1])*i/8]]);await page.waitForTimeout(35)}await touch('touchEnd',[])}
 async function projection(){const v=JSON.parse(await canvas.getAttribute('data-view')),fr=cameraFrame(v,390/844),c=Math.cos(v.yaw),s=Math.sin(v.yaw),sp=Math.sin(v.pitch),cp=Math.cos(v.pitch),scale=844/fr.verticalSpan;return {point:([x,z],h=0)=>[195+((x-v.target[0])*c-(z-v.target[1])*s)*scale,422-((h-(v.targetHeight??0))*cp-((x-v.target[0])*s+(z-v.target[1])*c)*sp)*scale],delta:([x,z])=>[(x*c-z*s)*scale,(x*s+z*c)*sp*scale]}}
 await page.locator('#brushes [data-brush=shape]').tap();
 const proj=await projection();await tap(proj.point([0,0],2.55));await page.waitForFunction(()=>document.querySelector('#town').dataset.shapeSelected==='p0');
 const grip=page.locator('#shape-grips [data-axis="0"][data-sign="1"]');assert.ok(await grip.isVisible());
 async function gripCenter(){const r=await grip.boundingBox();assert.ok(r);return [r.x+r.width/2,r.y+r.height/2]}
 let a=await gripCenter(),d=proj.delta([5,0]);await drag(a,[a[0]+d[0],a[1]+d[1]]);
 await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.rooms)===3);
 const stretched=await read();assert.equal(stretched.places.length,1);assert.equal(stretched.places[0].cells.length,3);
 await page.locator('#home').tap();await page.waitForTimeout(250);assert.ok(await grip.isVisible());
 a=await gripCenter();d=(await projection()).delta([0,1.7]);await drag(a,[a[0]+d[0],a[1]+d[1]]);
 await page.waitForFunction(()=>Math.abs(JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].bend??0)>.015);
 const bent=await read();assert.equal(bent.places[0].cells.length,3);const fixed=directWorld(stretched.places[0],-1.25,0),after=directWorld(bent.places[0],-1.25,0);assert.ok(Math.hypot(fixed[0]-after[0],fixed[1]-after[1])<.005);
 await page.screenshot({path:resolve(root,'test-results/direct-shape-bent-phone.png'),timeout:90000});
 const h=bent.places[0],roof=(await projection()).point(directWorld(h,2.5,0),2.55);
 await drag(roof,[roof[0]-45,roof[1]+25]);await page.waitForFunction(p=>Math.hypot(JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].anchor[0]-p[0],JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places[0].anchor[1]-p[1])>.3,h.anchor);
 const moved=await read();assert.deepEqual(moved.places[0].cells,h.cells);assert.equal(moved.places[0].bend,h.bend);
 await page.locator('#undo').tap();await page.waitForFunction(p=>JSON.stringify(JSON.parse(localStorage.getItem('sadies-direct-test-v3')))===JSON.stringify(p),bent);
 // The bent roof, floor, walls and checked furniture use the same mesh
 // deformation. Reveal the whole curved floor at the new earlier zoom.
 await page.locator('#brushes [data-brush=building]').tap();const inside=(await projection()).point(directWorld(h,2.5,0),2.3),v=JSON.parse(await canvas.getAttribute('data-view')),target=Math.max(2.12,v.zoom*1.05),startSpread=50,endSpread=startSpread*target/v.zoom,pinch=spread=>[[inside[0]-spread/2,inside[1],1],[inside[0]+spread/2,inside[1],2]];
 await touch('touchStart',pinch(startSpread));await touch('touchMove',pinch(endSpread));await touch('touchEnd',[]);
 await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.interiorFade)>.95);assert.ok(JSON.parse(await canvas.getAttribute('data-view')).zoom<2.5);
 await page.screenshot({path:resolve(root,'test-results/direct-shape-bent-interior.png'),timeout:90000});assert.deepEqual(await read(),bent);
 await page.locator('#brushes [data-brush=building]').tap();await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.interiorFade)===0);

 await page.locator('#undo').tap();await page.waitForFunction(p=>JSON.stringify(JSON.parse(localStorage.getItem('sadies-direct-test-v3')))===JSON.stringify(p),stretched);
 await page.locator('#undo').tap();await page.waitForFunction(p=>JSON.stringify(JSON.parse(localStorage.getItem('sadies-direct-test-v3')))===JSON.stringify(p),migrated);
 await page.waitForFunction(n=>Number(document.querySelector('#town').dataset.geometryCache)<=n&&Number(document.querySelector('#town').dataset.templates)===1,initialGeometry);console.log('Dynamic geometry cache returns to initial size after Undo:',initialGeometry,await canvas.getAttribute('data-geometry-cache'));
 assert.deepEqual(errors,[]);console.log('Real mobile grips: stretch 1→3 rooms, continuous bend and fixed opposite edge, whole-house move, three independent undos, v2→v3 safe.');
 await page.close();
 // An actual finger tap beside a road-linked house, not a synthetic
 // model edit in the browser, adds the next curved connected piece.
 const e=createDirectEditor(emptyDirectPlan(1));e.begin('path',[-8,0]);e.extend([0,0]);e.extend([5,1.5]);e.extend([10,5]);e.end();e.begin('building',[-2,3]);e.end({tap:true});const street=e.snapshot(),oldHouse=street.places[0],curveTarget=directWorld(oldHouse,-2.5,0);
 const curvePage=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});curvePage.on('pageerror',e=>errors.push(e.message));await curvePage.addInitScript(p=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p)),street);
 await curvePage.goto(url,{waitUntil:'load'});await curvePage.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');const cv=JSON.parse(await curvePage.locator('#town').getAttribute('data-view')),cf=cameraFrame(cv,390/844),cs=Math.sin(cv.yaw),cc=Math.cos(cv.yaw),csp=Math.sin(cv.pitch),ccp=Math.cos(cv.pitch);
 const spot=[195+((curveTarget[0]-cv.target[0])*cc-(curveTarget[1]-cv.target[1])*cs)*844/cf.verticalSpan,422-((0-(cv.targetHeight??0))*ccp-((curveTarget[0]-cv.target[0])*cs+(curveTarget[1]-cv.target[1])*cc)*csp)*844/cf.verticalSpan],cdc=await curvePage.context().newCDPSession(curvePage);
 await cdc.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:spot[0],y:spot[1],id:1}]});await cdc.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await curvePage.waitForFunction(()=>Number(document.querySelector('#town').dataset.rooms)===2);const grown=await curvePage.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')));assert.equal(grown.places.length,1);assert.ok(Math.abs(grown.places[0].bend)>.03);assert.equal(grown.places[0].link,oldHouse.link);await curvePage.close();console.log('Actual road-adjacent finger tap bent a single connected house, preserving its original link.');
 const example=await browser.newPage({viewport:{width:1100,height:850},deviceScaleFactor:1});example.on('pageerror',e=>errors.push(e.message));await example.goto(base+'?example=little-town',{waitUntil:'load'});await example.waitForFunction(()=>Number(document.querySelector('#town').dataset.houses)>=10);await example.waitForTimeout(300);
 const saved=await example.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-showcase-v3')));assert.ok(saved.places.some(p=>p.bend&&p.cells.length>1&&p.link));await example.screenshot({path:resolve(root,'test-results/direct-shape-showcase.png'),timeout:90000});await example.close();assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
