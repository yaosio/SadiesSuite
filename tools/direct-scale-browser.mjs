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
const e=createDirectEditor(emptyDirectPlan(12345));
for(let i=0;i<200;i++){const pt=[-220+(i%20)*23,-220+Math.floor(i/20)*48];e.begin('building',pt);e.end({tap:true})}
const plan=e.snapshot();assert.equal(plan.places.length,200);assert.deepEqual(loadDirectPlan(plan),plan);
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.addInitScript(p=>{localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p));},plan);
 await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test&no-atlas',{waitUntil:'load'});
 await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='200');
 await page.locator('#home').tap();await page.waitForFunction(()=>document.querySelector('#town').dataset.cachedOverview==='true',{},{timeout:40000});await page.waitForTimeout(500);
 const stats=await page.locator('#town').evaluate(e=>({...e.dataset})),view=JSON.parse(stats.view),fr=cameraFrame(view,390/844),s=Math.sin(view.yaw),c=Math.cos(view.yaw),sp=Math.sin(view.pitch),cp=Math.cos(view.pitch);
 for(const p of plan.places){const t=directPlacement(p);for(const [x,z] of t.corners)for(const y of [0,t.height]){
  const right=(x-view.target[0])*c-(z-view.target[1])*s,up=(y-(view.targetHeight??0))*cp-((x-view.target[0])*s+(z-view.target[1])*c)*sp;
  assert.ok(Math.abs(right)<=fr.verticalSpan*fr.aspect/2);assert.ok(Math.abs(up)<=fr.verticalSpan/2);
 }}
 assert.equal(Number(stats.drawCalls),1);assert.equal(Number(stats.residentFine),0);assert.ok(Number(stats.lastBakeCalls)>0);assert.ok(Number(stats.captureGroups)>0&&Number(stats.captureGroups)<Number(stats.chunks));
 await page.screenshot({path:resolve(root,'test-results/direct-scale-portrait.png')});
 const cdp=await page.context().newCDPSession(page),touch=async(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y,id=1])=>({x,y,id}))});
 await touch('touchStart',[[90,400,1],[270,400,2]]);await touch('touchMove',[[100,409,1],[280,409,2]]);await touch('touchEnd',[]);
 await page.waitForTimeout(450);const pan=await page.locator('#town').evaluate(e=>({...e.dataset}));
 assert.equal(Number(pan.drawCalls),1);assert.equal(pan.overviewBakes,stats.overviewBakes);assert.deepEqual(JSON.parse(await page.evaluate(()=>localStorage.getItem('sadies-direct-test-v3'))),plan);
 console.log('Actual 200-house world spanning 437×432 units, portrait Home fit, cached pan', {instances:stats.instances,sceneChunks:stats.chunks,captureGroups:stats.captureGroups,captureBucket:stats.captureBucket,coarseChunks:stats.coarseChunks,lastBakeCalls:stats.lastBakeCalls,stablePanCalls:pan.drawCalls,zoom:view.zoom});
 // At full scale, zoom into one region and add one garden object. The
 // animation and static update must not rebuild distant chunks.
 await page.mouse.move(195,422);await page.mouse.wheel(0,-2600);
 await page.waitForFunction(()=>JSON.parse(document.querySelector('#town').dataset.view).zoom>.5);
 await page.locator('#brushes [data-brush=garden]').tap();
 await page.evaluate(()=>{const c=document.querySelector('#town');window.chunkPeak=0;window.ownerPeak=0;new MutationObserver(()=>{window.chunkPeak=Math.max(window.chunkPeak,Number(c.dataset.rebuiltChunks));window.ownerPeak=Math.max(window.ownerPeak,Number(c.dataset.changedOwners))}).observe(c,{attributes:true,attributeFilter:['data-rebuilt-chunks','data-changed-owners']})});
 const nearStats=await page.locator('#town').evaluate(c=>({...c.dataset}));assert.ok(Number(nearStats.residentFine)<Number(nearStats.chunks),JSON.stringify(nearStats));
 const localView=JSON.parse(await page.locator('#town').getAttribute('data-view')),localFr=cameraFrame(localView,390/844),sx=Math.sin(localView.yaw),cx=Math.cos(localView.yaw),pitch=Math.sin(localView.pitch),cosPitch=Math.cos(localView.pitch);
 function world(x,y){const right=(x-195)*localFr.verticalSpan/844,up=(422-y)*localFr.verticalSpan/844,back=(-up-(localView.targetHeight??0)*cosPitch)/pitch;return [localView.target[0]+right*cx+back*sx,localView.target[1]-right*sx+back*cx]}
 const spots=[[60,400],[195,400],[315,400],[110,510],[285,510]].filter(x=>{const at=world(...x);return Math.abs(at[0])<250&&Math.abs(at[1])<250&&plan.places.every(p=>Math.hypot(at[0]-p.anchor[0],at[1]-p.anchor[1])>4)});
 assert.ok(spots.length);await touch('touchStart',[[...spots[0],1]]);await touch('touchEnd',[]);
 await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.places)===201);await page.waitForFunction(()=>document.querySelector('#town').dataset.animations==='0');
 const peak=await page.evaluate(()=>({chunks:window.chunkPeak,owners:window.ownerPeak}));assert.ok(peak.chunks<=2&&peak.owners===1,JSON.stringify(peak));
 const updated=JSON.parse(await page.evaluate(()=>localStorage.getItem('sadies-direct-test-v3')));assert.deepEqual(updated.places.slice(0,200),plan.places);assert.deepEqual(loadDirectPlan(updated),updated);
 console.log('Local edit in 200-house world:',peak,'one changed owner, only affected chunk.');

 // Move one existing house in the same large town using real touch.
 // Local-preview optimization must not invalidate 199 other owners.
 await page.locator('#home').tap();await page.waitForFunction(()=>document.querySelector('#town').dataset.cachedOverview==='true',{},{timeout:40000});
 let mv=JSON.parse(await page.locator('#town').getAttribute('data-view'));
 const chosen=[...plan.places].sort((a,b)=>Math.hypot(a.anchor[0]-mv.target[0],a.anchor[1]-mv.target[1])-Math.hypot(b.anchor[0]-mv.target[0],b.anchor[1]-mv.target[1]))[0];
 function project(p,y,v){const f=cameraFrame(v,390/844),c=Math.cos(v.yaw),s=Math.sin(v.yaw),sp=Math.sin(v.pitch),cp=Math.cos(v.pitch);return [195+((p[0]-v.target[0])*c-(p[1]-v.target[1])*s)*844/f.verticalSpan,422-((y-(v.targetHeight??0))*cp-((p[0]-v.target[0])*s+(p[1]-v.target[1])*c)*sp)*844/f.verticalSpan]}
 let spot=project(chosen.anchor,0,mv);await page.locator('#brushes [data-brush=shape]').tap();
 await page.mouse.move(...spot);await page.mouse.wheel(0,-Math.log(1.35/mv.zoom)/.0015);await page.locator('#roof-view').tap();await page.waitForFunction(()=>JSON.parse(document.querySelector('#town').dataset.view).zoom>1.25);
 // Shape now remains transparent on zoom-in. Close inspection for this
 // specific exterior roof-body move; the separate shape test exercises
 // moving the visible floor inside.
 await page.locator('#roof-view').tap();await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.interiorFade)===0);await page.locator('#brushes [data-brush=shape]').tap();
 mv=JSON.parse(await page.locator('#town').getAttribute('data-view'));spot=project(chosen.anchor,2.55,mv);assert.ok(spot[0]>30&&spot[0]<360&&spot[1]>80&&spot[1]<700,JSON.stringify(spot));
 await touch('touchStart',[[...spot,1]]);await touch('touchEnd',[]);await page.waitForFunction(id=>document.querySelector('#town').dataset.shapeSelected===id,chosen.id);
 await page.evaluate(()=>{window.chunkPeak=0;window.ownerPeak=0});
 await touch('touchStart',[[...spot,1]]);for(let i=1;i<=8;i++){await touch('touchMove',[[spot[0]+i*5,spot[1]+i*2,1]]);await page.waitForTimeout(25)}await touch('touchEnd',[]);
 await page.waitForFunction(p=>{const h=JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places.find(v=>v.id===p.id);return Math.hypot(h.anchor[0]-p.anchor[0],h.anchor[1]-p.anchor[1])>.3},chosen);
 const moved=JSON.parse(await page.evaluate(()=>localStorage.getItem('sadies-direct-test-v3'))),movePeak=await page.evaluate(()=>({chunks:window.chunkPeak,owners:window.ownerPeak}));
 for(const p of updated.places)if(p.id!==chosen.id)assert.deepEqual(moved.places.find(v=>v.id===p.id),p);
 assert.deepEqual(loadDirectPlan(moved),moved);assert.ok(movePeak.owners===1&&movePeak.chunks<=2,JSON.stringify(movePeak));console.log('Actual shape move in 200-house world:',movePeak,'all other owners unchanged.');
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
