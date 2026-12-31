import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadDirectPlan,directPlacement} from '../packages/model/index.js';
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
 await page.goto(url,{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='0');
 assert.equal(await page.locator('#app-version').textContent(),'v0.12.0');
 await page.evaluate(()=>{const c=document.querySelector('#town');window.peakAnimation=0;window.animationFrames=0;new MutationObserver(()=>{const a=Number(c.dataset.animations);window.peakAnimation=Math.max(window.peakAnimation,a);if(a)window.animationFrames++}).observe(c,{attributes:true,attributeFilter:['data-animations']})});
 const cdp=await page.context().newCDPSession(page),touch=async(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y,id=1])=>({x,y,id}))});
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v1')));
 const swipe=async points=>{await touch('touchStart',[points[0]]);for(const p of points.slice(1)){await touch('touchMove',[p]);await page.waitForTimeout(20)}await touch('touchEnd',[])};
 const settle=()=>page.waitForFunction(()=>document.querySelector('#town').dataset.animations==='0');
 await swipe(Array.from({length:13},(_,i)=>[50+24*i,420]));await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.rooms)>=3);await settle();
 const first=await read();assert.equal(first.places.length,1);assert.equal(first.roads.length,0);assert.deepEqual(loadDirectPlan(first),first);
 const anim=await page.evaluate(()=>({peak:window.peakAnimation,frames:window.animationFrames,settled:Number(document.querySelector('#town').dataset.settled)}));
 assert.ok(anim.peak>=1&&anim.frames>=2&&anim.settled>=1,'actual animation frames occurred and settled');console.log('Animated first house:',first.places[0].cells.length,'rooms',anim);
 await page.screenshot({path:resolve(root,'test-results/direct-first.png')});
 // Tap/drag a rendered roof: project an actual cell, then pull a new wing
 // outward. Starting on the same house must not scatter a second house.
 const view=JSON.parse(await page.locator('#town').getAttribute('data-view')),fr=cameraFrame(view,390/844),s=Math.sin(view.yaw),c=Math.cos(view.yaw),sp=Math.sin(view.pitch),cp=Math.cos(view.pitch);
 function project([x,y,z]){return [195+((x-view.target[0])*c-(z-view.target[1])*s)*844/fr.verticalSpan,422-((y-(view.targetHeight??0))*cp-((x-view.target[0])*s+(z-view.target[1])*c)*sp)*844/fr.verticalSpan]}
 const h=first.places[0],t=directPlacement(h),cell=h.cells[Math.floor(h.cells.length/2)],world=[h.anchor[0]+t.right[0]*cell[0]*2.5+t.front[0]*cell[1]*2.5,h.anchor[1]+t.right[1]*cell[0]*2.5+t.front[1]*cell[1]*2.5],pos=project([world[0],2.25,world[1]]);
 await swipe(Array.from({length:12},(_,i)=>[pos[0],pos[1]+i*11]));await settle();
 const grown=await read();assert.equal(grown.places.length,1);assert.ok(grown.places[0].cells.length>h.cells.length,'dragging the selected house extends its rooms');assert.deepEqual(grown.places[0].anchor,h.anchor);assert.deepEqual(loadDirectPlan(grown),grown);
 await page.locator('#brushes [data-brush=path]').tap();assert.equal(await page.locator('#brushes [data-brush=path]').getAttribute('aria-pressed'),'true');
 await swipe(Array.from({length:13},(_,i)=>[40+25*i,190]));await settle();const paved=await read();assert.ok(paved.roads.length>=2);assert.deepEqual(paved.places,grown.places);
 await page.locator('#brushes [data-brush=garden]').tap();await swipe(Array.from({length:13},(_,i)=>[40+25*i,675]));await settle();const garden=await read();assert.deepEqual(garden.roads,paved.roads);assert.ok(garden.places.length>paved.places.length&&garden.places.slice(1).every(p=>p.kind==='garden'));assert.deepEqual(loadDirectPlan(garden),garden);
 // Tapping the house inspects its actual furnished multiroom model.
 await touch('touchStart',[[pos[0],pos[1],1]]);await touch('touchEnd',[]);await page.waitForFunction(()=>!!document.querySelector('#town').dataset.inspect);
 assert.deepEqual(await read(),garden);await page.waitForTimeout(250);await page.screenshot({path:resolve(root,'test-results/direct-interior.png')});
 await page.locator('#inside-turn').tap();await page.locator('#inside-back').tap();await page.waitForFunction(()=>document.querySelector('#town').dataset.inspect==='');
 // Pinch began before the garden stroke lifted. Preserve its visible plants.
 await touch('touchStart',[[45,570,1]]);for(let i=1;i<=9;i++){await touch('touchMove',[[45+i*25,570,1]]);await page.waitForTimeout(18)}
 await page.waitForFunction(n=>Number(document.querySelector('#town').dataset.places)>n,garden.places.length);
 const before=Number(await page.locator('#town').getAttribute('data-places'));await touch('touchStart',[[270,570,1],[150,560,2]]);
 const committed=await read();assert.ok(committed.places.length>=before);await touch('touchMove',[[300,570,1],[100,560,2]]);await touch('touchEnd',[]);assert.deepEqual(await read(),committed);
 await page.locator('#undo').tap();assert.deepEqual(await read(),garden);await page.reload();await page.waitForFunction(n=>Number(document.querySelector('#town').dataset.places)===n,garden.places.length);assert.deepEqual(await read(),garden);
 await page.locator('#home').tap();await page.waitForTimeout(250);await page.screenshot({path:resolve(root,'test-results/direct-phone.png')});
 console.log('Direct brush actual touch: rooms',grown.places[0].cells.length,'paths',garden.roads.length,'garden objects',garden.places.length-1,'pinch/undo/reload passed');
 const desktop=await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:1});desktop.on('pageerror',e=>errors.push(e.message));await desktop.goto(base+'?example=little-town',{waitUntil:'load'});await desktop.waitForFunction(()=>Number(document.querySelector('#town').dataset.houses)>=6);
 await desktop.waitForTimeout(700);await desktop.screenshot({path:resolve(root,'test-results/direct-showcase.png')});
 const saved=await desktop.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-showcase-v1')));assert.deepEqual(loadDirectPlan(saved),saved);
 console.log('Direct showcase:',saved.roads.length,saved.places.length,await desktop.locator('#town').evaluate(e=>({...e.dataset})));
 // An empty world supports a single tap per brush too, including the
 // reduced-motion accessibility mode. No synthetic prepopulation needed.
 const reduced=await browser.newPage({viewport:{width:800,height:680},deviceScaleFactor:1,reducedMotion:'reduce'});
 await reduced.goto(base,{waitUntil:'load'});await reduced.waitForFunction(()=>document.querySelector('#town').dataset.houses==='0');
 await reduced.mouse.click(260,270);await reduced.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
 await reduced.locator('#brushes [data-brush=path]').click();await reduced.mouse.click(540,290);await reduced.waitForFunction(()=>document.querySelector('#town').dataset.roads==='1');
 await reduced.locator('#brushes [data-brush=garden]').click();await reduced.mouse.click(410,500);await reduced.waitForFunction(()=>document.querySelector('#town').dataset.places==='2');
 assert.equal(await reduced.locator('#town').getAttribute('data-animations'),'0');assert.equal(await reduced.locator('#town').getAttribute('data-settled'),'0');
 const tapped=await reduced.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-town-v1')));assert.deepEqual(loadDirectPlan(tapped),tapped);console.log('Single taps: house, path & garden at player-chosen positions; reduced-motion disables springs.');

 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
