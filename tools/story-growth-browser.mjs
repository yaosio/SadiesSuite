import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadGrowthPlan,growthPlacement,growthAssetHeight} from '../packages/model/index.js';
import {initialView,fitGrowthPoints,cameraFrame} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
const url='http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?layout=story',errors=[];
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.addInitScript(()=>{crypto.getRandomValues=a=>(a[0]=12345,a)});
 await page.goto(url,{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.roads==='0');
 const cdp=await page.context().newCDPSession(page),touch=async(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y,id=1])=>({x,y,id}))});
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-story-town-v2')));
 const swipe=async points=>{await touch('touchStart',[points[0]]);for(const p of points.slice(1)){await touch('touchMove',[p]);await page.waitForTimeout(18)}await touch('touchEnd',[])};
 const paint=Array.from({length:14},(_,i)=>[40+23*i,390+75*Math.sin(i/13*Math.PI)]);await swipe(paint);
 await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.roads)>4);
 const first=await read();assert.equal(first.version,2);assert.ok(first.roads.length>=8);assert.deepEqual(loadGrowthPlan(first),first);
 const degree=new Map();for(const r of first.roads)for(const p of [r.a,r.b])degree.set(p.join(','),(degree.get(p.join(','))??0)+1);
 assert.ok([...degree.values()].some(n=>n>=3),'one swipe reveals branching roads, not a winding ribbon');
 assert.ok(first.places.some(p=>p.layout==='deep'||p.layout==='family'));
 assert.ok(first.places.some(p=>p.asset==='village-square'||p.use==='cafe'));
 // A second pass reevaluates existing homes in actual local context
 // without relocating the street network or creating extra duplicate lots.
 await swipe(paint);await page.waitForFunction(()=>!document.querySelector('#undo').disabled);
 const refined=await read();assert.deepEqual(refined.roads,first.roads);assert.equal(refined.places.length,first.places.length);assert.ok(refined.places.some(p=>p.revision),'revisit refines a house');
 assert.deepEqual(loadGrowthPlan(refined),refined);await page.locator('#undo').tap();assert.deepEqual(await read(),first);
 await page.locator('#home').tap();await page.waitForTimeout(400);await page.screenshot({path:resolve(root,'test-results/story-growth-first.png')});
 // Project an actual house roof to the touch screen using the same fit
 // geometry; tap should open a furnished cutaway, never edit saved town.
 const pts=[],roads=new Map(first.roads.map(r=>[r.id,r]));
 for(const r of first.roads)for(const [x,z] of [r.a,r.b])for(const dx of [-.7,.7])for(const dz of [-.7,.7])pts.push([x+dx,0,z+dz]);
 const homes=first.places.filter(p=>p.kind==='house');
 for(const p of first.places){const t=growthPlacement(p,roads.get(p.road));for(const [x,z] of t.corners)pts.push([x,0,z],[x,growthAssetHeight(p)*p.scale,z])}
 const fitted=fitGrowthPoints(initialView(),pts,390/844),fr=cameraFrame(fitted,390/844),s=Math.sin(fitted.yaw),c=Math.cos(fitted.yaw),sp=Math.sin(fitted.pitch),cp=Math.cos(fitted.pitch);
 const project=([x,y,z])=>[195+((x-fitted.target[0])*c-(z-fitted.target[1])*s)*844/fr.verticalSpan,422-((y-(fitted.targetHeight??0))*cp-((x-fitted.target[0])*s+(z-fitted.target[1])*c)*sp)*844/fr.verticalSpan];
 const sorted=homes.sort((a,b)=>{const A=growthPlacement(a,roads.get(a.road)).center,B=growthPlacement(b,roads.get(b.road)).center;return (B[0]-A[0])*s+(B[1]-A[1])*c});
 for(const p of sorted){
  const t=growthPlacement(p,roads.get(p.road)),[x,y]=project([t.center[0],growthAssetHeight(p)*p.scale*.7,t.center[1]]);
  if(x<10||x>380||y<70||y>790)continue;
  await touch('touchStart',[[x,y,1]]);await touch('touchEnd',[]);await page.waitForTimeout(150);
  if(await page.locator('#town').getAttribute('data-inspect'))break;
 }
 await page.waitForFunction(()=>!!document.querySelector('#town').dataset.inspect);
 assert.deepEqual(await read(),first);await page.screenshot({path:resolve(root,'test-results/story-growth-interior.png')});
 await page.locator('#inside-turn').tap();await page.waitForTimeout(250);await page.locator('#inside-back').tap();
 await page.waitForFunction(()=>document.querySelector('#town').dataset.inspect==='');assert.deepEqual(await read(),first);
 console.log('Repainting revised existing homes; actual tap opens and turns furnished home without editing town.');

 // Brush from an existing edge outward, then start pinch with the first
 // finger held. This should commit all visible world and preserve save.
 await touch('touchStart',[[36,650,1]]);
 for(let i=1;i<=12;i++){await touch('touchMove',[[36+i*25,650-11*i,1]]);await page.waitForTimeout(18)}
 await page.waitForFunction(n=>Number(document.querySelector('#town').dataset.roads)>n,first.roads.length);
 const n=Number(await page.locator('#town').getAttribute('data-roads'));
 await touch('touchStart',[[336,518,1],[120,500,2]]);
 const second=await read();assert.ok(second.roads.length>=n);assert.deepEqual(loadGrowthPlan(second),second);assert.deepEqual(second.blueprint,first.blueprint);
 await touch('touchMove',[[350,520,1],[80,480,2]]);await touch('touchEnd',[]);
 assert.deepEqual(await read(),second);
 await page.locator('#undo').tap();assert.deepEqual(await read(),first);
 await page.reload();await page.waitForFunction(n=>Number(document.querySelector('#town').dataset.roads)===n,first.roads.length);
 assert.deepEqual(await read(),first);
 console.log('Story brush actual touch:',first.roads.length,first.places.length,'then',second.roads.length,second.places.length,'branches, valid save, pinch and undo.');
 await page.goto(url+'&example=little-town',{waitUntil:'load'});await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.roads)>70);
 await page.waitForTimeout(750);await page.screenshot({path:resolve(root,'test-results/story-growth-portrait.png')});
 const desktop=await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:1});
 desktop.on('pageerror',e=>errors.push(e.message));await desktop.goto(url+'&example=little-town',{waitUntil:'load'});await desktop.waitForFunction(()=>Number(document.querySelector('#town').dataset.roads)>70);
 await desktop.waitForTimeout(850);await desktop.screenshot({path:resolve(root,'test-results/story-growth-showcase.png')});
 const saved=await desktop.evaluate(()=>JSON.parse(localStorage.getItem('sadies-story-showcase-v2')));assert.deepEqual(loadGrowthPlan(saved),saved);
 console.log('Showcase',saved.roads.length,saved.places.length,saved.places.filter(p=>p.kind==='house').length,await desktop.locator('#town').evaluate(e=>({...e.dataset})));
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
