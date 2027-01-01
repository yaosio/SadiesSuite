import {directBrowserVersion} from './direct-browser-version.mjs';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {unpackDirectSave,loadDirectPlan,directPlacement,directDoor} from '../packages/model/index.js';
import {cameraFrame} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
const base='http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html',url=base+'?direct-test',errors=[];
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.addInitScript(()=>{crypto.getRandomValues=a=>(a[0]=12345,a)});
 await page.goto(url,{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='0');assert.equal(await page.locator('#app-version').textContent(),await directBrowserVersion(root));
 await page.evaluate(()=>{const c=document.querySelector('#town');window.peakAnimation=0;window.animationFrames=0;window.fadeFrames=[];new MutationObserver(()=>{const a=Number(c.dataset.animations);window.peakAnimation=Math.max(window.peakAnimation,a);if(a)window.animationFrames++;window.fadeFrames.push(Number(c.dataset.interiorFade))}).observe(c,{attributes:true,attributeFilter:['data-animations','data-interior-fade']})});
 const cdp=await page.context().newCDPSession(page),touch=async(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y,id=1])=>({x,y,id}))});
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')));
 const swipe=async points=>{await touch('touchStart',[points[0]]);for(const p of points.slice(1)){await touch('touchMove',[p]);await page.waitForTimeout(20)}await touch('touchEnd',[])};
 const tap=async p=>{await touch('touchStart',[p]);await page.waitForTimeout(40);await touch('touchEnd',[])};
 const settle=()=>page.waitForFunction(()=>document.querySelector('#town').dataset.animations==='0');
 // First a real path, then a deliberate single building piece beside it.
 await page.locator('#brushes [data-brush=path]').tap();await swipe(Array.from({length:13},(_,i)=>[40+25*i,420]));await settle();const path=await read();
 assert.ok(path.roads.length>=3);assert.equal(path.places.length,0);
 await page.locator('#brushes [data-brush=building]').tap();await tap([130,355]);await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');await settle();
 const first=await read(),h=first.places[0],door=directDoor(h);assert.equal(h.cells.length,1);assert.ok(h.link);assert.ok(first.roads.length>=path.roads.length);assert.deepEqual(loadDirectPlan(first),first);
 const anim=await page.evaluate(()=>({peak:window.peakAnimation,frames:window.animationFrames,settled:Number(document.querySelector('#town').dataset.settled)}));assert.ok(anim.peak>=1&&anim.frames>=2&&anim.settled>=1);
 // A long building gesture creates just one piece, never a ribbon.
 await swipe(Array.from({length:12},(_,i)=>[40+27*i,565]));await settle();const afterStamp=await read();
 assert.equal(afterStamp.places.filter(p=>p.kind==='house').length,2);assert.equal(afterStamp.places[1].cells.length,1);assert.deepEqual(loadDirectPlan(afterStamp),afterStamp);
 console.log('Long building swipe: one piece; initial house bound to actual path; animation frames',anim.frames);
 // Extend the first house by tapping a precise adjacent local room center.
 const view=JSON.parse(await page.locator('#town').getAttribute('data-view')),fr=cameraFrame(view,390/844),s=Math.sin(view.yaw),c=Math.cos(view.yaw),sp=Math.sin(view.pitch),cp=Math.cos(view.pitch);
 function project([x,y,z]){return [195+((x-view.target[0])*c-(z-view.target[1])*s)*844/fr.verticalSpan,422-((y-(view.targetHeight??0))*cp-((x-view.target[0])*s+(z-view.target[1])*c)*sp)*844/fr.verticalSpan]}
 const t=directPlacement(h),center=project([h.anchor[0],0,h.anchor[1]]);
 const opts=[-1,1].map(sign=>project([h.anchor[0]+sign*t.right[0]*2.5,0,h.anchor[1]+sign*t.right[1]*2.5])).filter(([x,y])=>x>30&&x<360&&y>100&&y<700);
 assert.ok(opts.length);await tap(opts[0]);await settle();
 const grown=await read();assert.equal(grown.places.filter(p=>p.kind==='house').length,2);assert.equal(grown.places[0].cells.length,2);assert.equal(grown.places[0].link,h.link);assert.deepEqual(loadDirectPlan(grown),grown);
 // Pinch near the first house without tapping it. Observe intermediate
 // opacity and full interior at its original world position, then reverse.
 const mid=center.map((v,i)=>i===0?Math.max(115,Math.min(275,v)):v);const prev=JSON.parse(await page.locator('#town').getAttribute('data-view'));await page.mouse.move(...mid);await page.mouse.wheel(0,Math.log(prev.zoom/.28)/.0015);await page.waitForFunction(()=>Math.abs(JSON.parse(document.querySelector('#town').dataset.view).zoom-.28)<.02);await page.locator('#roof-view').tap();const pin=(spread)=>[[mid[0]-spread/2,mid[1],1],[mid[0]+spread/2,mid[1],2]];
 await touch('touchStart',pin(55));await touch('touchMove',pin(95));
 await page.waitForFunction(()=>{const c=document.querySelector('#town');return !!c.dataset.inspect&&Number(c.dataset.interiorFade)>.08&&Number(c.dataset.interiorFade)<.9});
 await page.screenshot({path:resolve(root,'test-results/direct-interior-fade.png')});
 await touch('touchMove',pin(170));await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.interiorFade)>.95);await touch('touchEnd',[]);
 assert.equal(await page.locator('#inside-controls').isVisible(),false);assert.equal(await page.locator('#town-controls').isVisible(),true);
 assert.deepEqual(await read(),grown);await page.screenshot({path:resolve(root,'test-results/direct-interior.png')});
 const seen=await page.evaluate(()=>window.fadeFrames);assert.ok(seen.some(a=>a>.05&&a<.9)&&seen.some(a=>a>.95),'intermediate and full reveal observed');
 // A one-finger interior drag pans instead of trying to place another room.
 const beforePan=JSON.parse(await page.locator('#town').getAttribute('data-view'));
 await swipe([[195,455],[215,455],[235,455],[255,455]]);
 await page.waitForFunction(v=>Math.hypot(JSON.parse(document.querySelector('#town').dataset.view).target[0]-v.target[0],JSON.parse(document.querySelector('#town').dataset.view).target[1]-v.target[1])>.2,beforePan);
 const afterPan=JSON.parse(await page.locator('#town').getAttribute('data-view'));assert.equal(afterPan.zoom,beforePan.zoom);assert.deepEqual(await read(),grown);
 // Translate both fingers by the same distance, including the native
 // sequential pointer updates. No pinch recenter should cancel the pan.
 await touch('touchStart',[[125,440,1],[265,440,2]]);await touch('touchMove',[[105,457,1],[245,457,2]]);await touch('touchEnd',[]);
 const afterTwo=JSON.parse(await page.locator('#town').getAttribute('data-view'));assert.ok(Math.hypot(afterTwo.target[0]-afterPan.target[0],afterTwo.target[1]-afterPan.target[1])>.12);assert.deepEqual(await read(),grown);

 await touch('touchStart',pin(170));await touch('touchMove',pin(20));await touch('touchEnd',[]);await page.locator('#roof-view').tap();await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.interiorFade)===0);
 assert.deepEqual(await read(),grown);
 console.log('Actual pinch: intermediate transparency, full in-place interior, zoom-out back to opaque; no model mutation.');
 // Garden remains the direct brush; pinch while painting must keep it.
 await page.locator('#brushes [data-brush=garden]').tap();await swipe(Array.from({length:13},(_,i)=>[40+25*i,675]));await settle();const garden=await read();assert.deepEqual(garden.roads,grown.roads);assert.ok(garden.places.length>grown.places.length&&garden.places.slice(2).every(p=>p.kind==='garden'));
 await touch('touchStart',[[45,565,1]]);for(let i=1;i<=9;i++){await touch('touchMove',[[45+i*25,565,1]]);await page.waitForTimeout(18)}
 await page.waitForFunction(n=>Number(document.querySelector('#town').dataset.places)>n,garden.places.length);
 const before=Number(await page.locator('#town').getAttribute('data-places'));await touch('touchStart',[[270,565,1],[150,560,2]]);
 const committed=await read();assert.ok(committed.places.length>=before);await touch('touchMove',[[300,565,1],[100,560,2]]);await touch('touchEnd',[]);assert.deepEqual(await read(),committed);
 await page.locator('#undo').tap();await page.waitForFunction(p=>JSON.stringify(JSON.parse(localStorage.getItem('sadies-direct-test-v3')))===JSON.stringify(p),garden);assert.deepEqual(await read(),garden);
 await page.reload();await page.waitForFunction(n=>Number(document.querySelector('#town').dataset.places)===n,garden.places.length);assert.deepEqual(await read(),garden);
 await page.locator('#home').tap();await page.waitForTimeout(250);await page.screenshot({path:resolve(root,'test-results/direct-phone.png')});
 const ev=JSON.parse(await page.locator('#town').getAttribute('data-view')),ef=cameraFrame(ev,390/844),es=Math.sin(ev.yaw),ec=Math.cos(ev.yaw),esp=Math.sin(ev.pitch),ecp=Math.cos(ev.pitch);
 const ep=([x,y,z])=>[195+((x-ev.target[0])*ec-(z-ev.target[1])*es)*844/ef.verticalSpan,422-((y-(ev.targetHeight??0))*ecp-((x-ev.target[0])*es+(z-ev.target[1])*ec)*esp)*844/ef.verticalSpan];
 const plant=garden.places.find(p=>p.kind==='garden'&&p.asset==='oak-tree')??garden.places.find(p=>p.kind==='garden');
 await page.locator('#brushes [data-brush=erase]').tap();await tap(ep([plant.anchor[0],.15,plant.anchor[1]]));await page.waitForFunction(id=>!JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places.some(p=>p.id===id),plant.id);
 await page.locator('#undo').tap();await page.waitForFunction(p=>JSON.stringify(JSON.parse(localStorage.getItem('sadies-direct-test-v3')))===JSON.stringify(p),garden);
 const road=garden.roads.find(r=>!r.autoFor),midpoint=[(road.a[0]+road.b[0])/2,0,(road.a[1]+road.b[1])/2];
 await tap(ep(midpoint));await page.waitForFunction(id=>!JSON.parse(localStorage.getItem('sadies-direct-test-v3')).roads.some(r=>r.id===id),road.id);
 await page.locator('#undo').tap();await page.waitForFunction(p=>JSON.stringify(JSON.parse(localStorage.getItem('sadies-direct-test-v3')))===JSON.stringify(p),garden);await page.close();
 console.log('Garden brush still direct, pinch/one undo/reload exact; actual plant/path erase and Undo.');
 // Direct user gestures also handle a house placed before its road.
 const late=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 late.on('pageerror',e=>errors.push(e.message));await late.addInitScript(()=>{crypto.getRandomValues=a=>(a[0]=54321,a)});
 await late.goto(url,{waitUntil:'load'});await late.waitForFunction(()=>document.querySelector('#town').dataset.houses==='0');
 const lateCDP=await late.context().newCDPSession(late),lt=async(type,points)=>lateCDP.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y,id=1])=>({x,y,id}))});
 const lread=()=>late.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')));
 await lt('touchStart',[[195,420]]);await lt('touchEnd',[]);await late.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
 const detached=await lread();assert.equal(detached.roads.length,0);assert.equal(detached.places[0].link,undefined);
 await late.locator('#brushes [data-brush=path]').tap();
 async function verticalRoad(x){await lt('touchStart',[[x,260]]);for(let i=1;i<=14;i++){await lt('touchMove',[[x,260+i*21]]);await late.waitForTimeout(18)}await lt('touchEnd',[]);await late.waitForFunction(()=>document.querySelector('#town').dataset.animations==='0')}
 await verticalRoad(315);const connected=await lread();assert.ok(connected.places[0].link);assert.notEqual(connected.places[0].yaw,detached.places[0].yaw);assert.deepEqual(connected.places[0].anchor,detached.places[0].anchor);
 await verticalRoad(60);const later=await lread();assert.deepEqual(later.places[0],connected.places[0]);assert.deepEqual(loadDirectPlan(later),later);await late.close();
 console.log('Actual late path turns and connects an existing house once, later path preserves its binding.');

 // Multi-floor gestures on a fresh phone page, plus v1 migration in
 // the actual browser. Project the roof center using the live camera.
 const stack=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 stack.on('pageerror',e=>errors.push(e.message));
 const v1={type:'direct-town',version:1,seed:42,roads:[],places:[{id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'cream',variant:0,cells:[[0,0]]}]};
 await stack.addInitScript(p=>{if(!localStorage.getItem('sadies-direct-test-v3'))localStorage.setItem('sadies-direct-test-v1',JSON.stringify(p))},v1);
 await stack.goto(url,{waitUntil:'load'});await stack.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
 const sr=()=>stack.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3'))),ss=()=>stack.waitForFunction(()=>document.querySelector('#town').dataset.animations==='0'),scdp=await stack.context().newCDPSession(stack),st=async(type,pts)=>scdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y,id=1])=>({x,y,id}))});
 const migrated=await sr();assert.equal(migrated.version,3);assert.deepEqual(migrated.places,v1.places);
 async function roofSpot(y){const v=JSON.parse(await stack.locator('#town').getAttribute('data-view')),f=cameraFrame(v,390/844),s=Math.sin(v.yaw),c=Math.cos(v.yaw),sp=Math.sin(v.pitch),cp=Math.cos(v.pitch);return [195+(-v.target[0]*c+v.target[1]*s)*844/f.verticalSpan,422-((y-(v.targetHeight??0))*cp+(v.target[0]*s+v.target[1]*c)*sp)*844/f.verticalSpan]}
 for(let level=0;level<2;level++){const spot=await roofSpot(2.6+2*level);await st('touchStart',[spot]);await st('touchEnd',[]);await stack.waitForFunction(n=>Number(document.querySelector('#town').dataset.rooms)===n,level+2);await ss()}
 const stacked=await sr();assert.deepEqual(stacked.places[0].upper,[[0,0,1],[0,0,2]]);assert.ok(await stack.locator('#direct-floors').isHidden());
 const roof=await roofSpot(6.6),pinch=spread=>[[roof[0]-spread/2,roof[1],1],[roof[0]+spread/2,roof[1],2]];
 await st('touchStart',pinch(50));await st('touchMove',pinch(145));await st('touchEnd',[]);await stack.locator('#roof-view').tap();
 await stack.waitForFunction(()=>Number(document.querySelector('#town').dataset.interiorFade)>.95);
 assert.equal(await stack.locator('#direct-floor-label').textContent(),'Floor 3');
 await stack.screenshot({path:resolve(root,'test-results/direct-upper-floor.png'),timeout:90000});
 await stack.locator('#direct-floor-down').tap();await stack.waitForFunction(()=>Math.abs(Number(document.querySelector('#town').dataset.interiorLevel)-1)<.01);assert.equal(await stack.locator('#direct-floor-label').textContent(),'Floor 2');
 await stack.locator('#direct-floor-down').tap();await stack.waitForFunction(()=>Number(document.querySelector('#town').dataset.interiorLevel)<.01);
 await stack.screenshot({path:resolve(root,'test-results/direct-ground-floor.png'),timeout:90000});
 assert.deepEqual(await sr(),stacked);
 await st('touchStart',[[60,420,1],[330,420,2]]);await st('touchMove',[[164,420,1],[226,420,2]]);await st('touchEnd',[]);await stack.locator('#roof-view').tap();await stack.waitForFunction(()=>Number(document.querySelector('#town').dataset.interiorFade)===0);
 await stack.locator('#brushes [data-brush=erase]').tap();const top=await roofSpot(6.6);await st('touchStart',[top]);await st('touchEnd',[]);await stack.waitForFunction(()=>Number(document.querySelector('#town').dataset.rooms)===2);
 assert.deepEqual((await sr()).places[0].upper,[[0,0,1]]);
 await stack.locator('#undo').tap();await stack.waitForFunction(()=>Number(document.querySelector('#town').dataset.rooms)===3);assert.deepEqual(await sr(),stacked);
 await stack.close();console.log('Actual v1 migration, two first-try roof taps, pinch floor 3, down twice, erase one supported upper piece and Undo.');
 const desktop=await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:1});desktop.on('pageerror',e=>errors.push(e.message));await desktop.goto(base+'?example=little-town',{waitUntil:'load'});await desktop.waitForFunction(()=>Number(document.querySelector('#town').dataset.houses)>=6);
 await desktop.waitForTimeout(700);await desktop.screenshot({path:resolve(root,'test-results/direct-showcase.png')});
 const saved=loadDirectPlan(unpackDirectSave(await desktop.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-showcase-v3')))));assert.deepEqual(loadDirectPlan(saved),saved);assert.ok(saved.places.filter(p=>p.kind==='house').every(p=>p.link));
 console.log('All showcase buildings linked:',saved.roads.length,saved.places.length);await desktop.close();
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
