import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadGrowthPlan,growthPlacement} from '../packages/model/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
const url='http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?layout=free',errors=[];
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.addInitScript(()=>{crypto.getRandomValues=a=>(a[0]=12345,a)});
 await page.goto(url,{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.roads==='0');
 const cdp=await page.context().newCDPSession(page),touch=async(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y,id=1])=>({x,y,id}))});
 const swipe=async points=>{await touch('touchStart',[points[0]]);for(const p of points.slice(1)){await touch('touchMove',[p]);await page.waitForTimeout(18)}await touch('touchEnd',[])};
 await swipe(Array.from({length:16},(_,i)=>[45+18*i,350+85*Math.sin(i/15*Math.PI)]));
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-growth-town-v1')));
 await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.places)>2);
 const first=await read();assert.ok(first.roads.length>=2);assert.ok(first.places.some(p=>p.kind==='house'));assert.deepEqual(loadGrowthPlan(first),first);
 const angles=first.places.filter(p=>p.kind==='house').map(p=>growthPlacement(p,first.roads.find(r=>r.id===p.road)).yaw);
 assert.ok(angles.some(a=>Math.abs(a/(Math.PI/2)-Math.round(a/(Math.PI/2)))>.05));
 // Two-finger navigation never changes the semantic model.
 await touch('touchStart',[[130,400,1],[240,400,2]]);await touch('touchMove',[[100,420,1],[270,420,2]]);await touch('touchEnd',[]);assert.deepEqual(await read(),first);
 // A second finger must commit the build already under the first finger,
 // then navigate without adding more roads from either finger.
 await page.locator('#home').tap();await page.waitForTimeout(300);
 const heldStroke=Array.from({length:16},(_,i)=>[330-i*18,520-95*Math.sin(i/15*Math.PI),1]);
 async function buildThenPinch(){
  await touch('touchStart',[heldStroke[0]]);
  for(const point of heldStroke.slice(1)){await touch('touchMove',[point]);await page.waitForTimeout(18)}
  await page.waitForFunction(n=>Number(document.querySelector('#town').dataset.roads)>n,first.roads.length);
  const visible=await page.locator('#town').evaluate(e=>({roads:Number(e.dataset.roads),places:Number(e.dataset.places)}));
  assert.deepEqual(await read(),first,'held stroke is still uncommitted');
  const lastPoint=heldStroke.at(-1);
  await touch('touchStart',[lastPoint,[250,500,2]]);
  const committed=await read();assert.ok(committed.roads.length>=visible.roads&&committed.places.length>=visible.places,'pinch preserves visible construction');
  assert.deepEqual(loadGrowthPlan(committed),committed);
  await touch('touchMove',[[30,560,1],[290,480,2]]);
  await touch('touchMove',[[30,560,1]]);await touch('touchMove',[[50,600,1]]);
  await touch('touchEnd',[]);assert.deepEqual(await read(),committed,'navigation and remaining finger do not build');
  return committed;
 }
 await buildThenPinch();
 // Let native touch navigation release its gesture before the next tap.
 await page.waitForTimeout(150);await page.locator('#undo').tap();await page.waitForFunction(p=>JSON.stringify(JSON.parse(localStorage.getItem('sadies-growth-town-v1')))===JSON.stringify(p),first);assert.deepEqual(await read(),first,'one undo restores the pre-swipe town');
 await page.locator('#home').tap();await page.waitForTimeout(300);
 const committed=await buildThenPinch();
 await page.reload({waitUntil:'load'});await page.waitForFunction(n=>Number(document.querySelector('#town').dataset.roads)===n,committed.roads.length);
 assert.deepEqual(await read(),committed,'pinch-committed town survives reload');
 console.log('Build-to-pinch regression: visible construction survives navigation, undo and reloading.');
 // Keep the original test's baseline so its ordinary swipe/undo coverage is unchanged.
 await page.evaluate(plan=>localStorage.setItem('sadies-growth-town-v1',JSON.stringify(plan)),first);await page.reload({waitUntil:'load'});await page.waitForFunction(n=>Number(document.querySelector('#town').dataset.roads)===n,first.roads.length);
 await page.locator('#turn').tap();await page.waitForTimeout(300);assert.deepEqual(await read(),first);
 await page.locator('#home').tap();await page.waitForTimeout(300);
 await swipe(Array.from({length:16},(_,i)=>[330-i*18,520-95*Math.sin(i/15*Math.PI)]));await page.waitForTimeout(300);
 const second=await read();assert.ok(second.roads.length>first.roads.length);assert.deepEqual(loadGrowthPlan(second),second);
 await page.locator('#home').tap();await page.waitForTimeout(350);
 await page.screenshot({path:resolve(root,'test-results/growth-phone.png')});
 await page.locator('#undo').tap();assert.deepEqual(await read(),first);
 await page.reload({waitUntil:'load'});await page.waitForFunction(n=>Number(document.querySelector('#town').dataset.roads)===n,first.roads.length);assert.deepEqual(await read(),first);
 assert.deepEqual(errors,[]);
 console.log('Actual touch swipes grow curved streets and street-facing houses; two fingers, turn, reload and single undo preserve the validated plan.');
 await page.close();
 const desktop=await browser.newPage({viewport:{width:1100,height:760},deviceScaleFactor:1});desktop.on('pageerror',e=>errors.push(e.message));desktop.on('console',m=>{if(m.type()==='error')errors.push(m.text())});await desktop.addInitScript(()=>{crypto.getRandomValues=a=>(a[0]=54321,a)});
 await desktop.goto(url,{waitUntil:'load'});await desktop.waitForFunction(()=>document.querySelector('#town').dataset.roads==='0');
 const mouseStroke=async pts=>{await desktop.mouse.move(...pts[0]);await desktop.mouse.down();for(const p of pts.slice(1))await desktop.mouse.move(...p,{steps:4});await desktop.mouse.up()};
 await desktop.mouse.move(550,380);await desktop.mouse.wheel(0,500);await desktop.waitForTimeout(300);
 const zoom=.72*Math.exp(-500*.0015),u=760/(13/zoom),a=Math.PI/4,e=Math.asin(1/Math.sqrt(3)),screen=([x,z])=>[550+(x*Math.cos(a)-z*Math.sin(a))*u,380+(x*Math.sin(a)+z*Math.cos(a))*Math.sin(e)*u];
 await mouseStroke(Array.from({length:19},(_,i)=>screen([-20+i*2.1,-4+4*Math.sin(i/18*Math.PI)])));
 const firstDesktop=await desktop.evaluate(()=>JSON.parse(localStorage.getItem('sadies-growth-town-v1')));assert.ok(firstDesktop.roads.length>=8&&firstDesktop.places.length>=10);
 const last=firstDesktop.roads.at(-1),v=[last.b[0]-last.a[0],last.b[1]-last.a[1]],l=Math.hypot(...v),dir=[v[0]/l,v[1]/l];
 await mouseStroke(Array.from({length:10},(_,i)=>screen([last.b[0]+i*dir[0]*.7,last.b[1]+i*dir[1]*.7])));
 await desktop.locator('#home').click();await desktop.waitForTimeout(850);
 const p=await desktop.evaluate(()=>JSON.parse(localStorage.getItem('sadies-growth-town-v1')));console.log('Desktop plan',p.roads.length,p.places.length);assert.deepEqual(loadGrowthPlan(p),p);
 await desktop.screenshot({path:resolve(root,'test-results/growth-desktop.png')});assert.ok(p.roads.length>=8&&p.places.length>=10);
 console.log('Desktop:',p.roads.length,'roads',p.places.length,'places',await desktop.locator('#town').evaluate(e=>({...e.dataset})));assert.deepEqual(errors,[]);
 await desktop.goto(url+'&example=little-town',{waitUntil:'load'});await desktop.waitForFunction(()=>Number(document.querySelector('#town').dataset.places)>30);
 await desktop.waitForTimeout(800);
 const isolated=await desktop.evaluate(()=>({normal:JSON.parse(localStorage.getItem('sadies-growth-town-v1')),showcase:JSON.parse(localStorage.getItem('sadies-growth-showcase-v1'))}));
 assert.deepEqual(isolated.normal,p);assert.ok(isolated.showcase.places.length>30);assert.deepEqual(loadGrowthPlan(isolated.showcase),isolated.showcase);
 await desktop.screenshot({path:resolve(root,'test-results/growth-showcase.png')});
 console.log('Showcase:',isolated.showcase.roads.length,'roads',isolated.showcase.places.length,'places',await desktop.locator('#town').evaluate(e=>({...e.dataset})));assert.deepEqual(errors,[]);
 await desktop.close();

 const crossing=await browser.newPage({viewport:{width:1100,height:760},deviceScaleFactor:1});crossing.on('pageerror',e=>errors.push(e.message));crossing.on('console',m=>{if(m.type()==='error')errors.push(m.text())});await crossing.addInitScript(()=>{crypto.getRandomValues=a=>(a[0]=1,a)});
 await crossing.goto(url,{waitUntil:'load'});await crossing.waitForFunction(()=>document.querySelector('#town').dataset.roads==='0');
 await crossing.mouse.move(550,380);await crossing.mouse.wheel(0,500);await crossing.waitForTimeout(300);
 async function crossSwipe(a,b){const pts=Array.from({length:23},(_,i)=>screen(a.map((x,k)=>x+(b[k]-x)*i/22)));await crossing.mouse.move(...pts[0]);await crossing.mouse.down();for(const pt of pts.slice(1))await crossing.mouse.move(...pt,{steps:2});await crossing.mouse.up();}
 const crossRead=()=>crossing.evaluate(()=>JSON.parse(localStorage.getItem('sadies-growth-town-v1')));
 await crossSwipe([-20,0],[20,0]);const original=await crossRead();assert.ok(original.roads.length>=9);
 await crossSwipe([0,-18],[0,18]);const crossed=await crossRead();assert.deepEqual(loadGrowthPlan(crossed),crossed);assert.deepEqual(crossed.places.slice(0,original.places.length),original.places);
 const newRoads=crossed.roads.slice(original.roads.length),up=newRoads.find(r=>Math.abs(r.a[1])<.08&&r.b[1]>1),down=newRoads.find(r=>Math.abs(r.a[1])<.08&&r.b[1]<-1);
 assert.ok(up&&down,'two actual crossing branches');assert.ok(Math.hypot(up.a[0]-down.a[0],up.a[1]-down.a[1])<.1,'single actual junction');
 assert.deepEqual(errors,[]);console.log('Actual mouse crossing joins opposite branches while retaining earlier houses',crossed.roads.length,crossed.places.length);await crossing.locator('#home').click();await crossing.waitForTimeout(800);await crossing.screenshot({path:resolve(root,'test-results/growth-crossing.png'),timeout:90000});assert.deepEqual(errors,[]);

}finally{await browser.close();server.close()}
