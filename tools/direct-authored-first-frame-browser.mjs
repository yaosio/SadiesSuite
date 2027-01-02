// Simulate slow fine-packet delivery and real portrait touch. The new
// authored low representation must be available before any owner draws.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {runtimeBrowserVersion} from './direct-browser-version.mjs';
import {loadDirectPlan,emptyDirectPlan,buildDirectAssetDetails,directStorybookPlacements,directWorld} from '../packages/model/index.js';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.svg':'image/svg+xml'},server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://localhost').pathname;if(path==='/fixture'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas/>');return}const p=resolve(root,'.'+path);if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],headless:true}),url='http://127.0.0.1:'+server.address().port,version=await runtimeBrowserVersion(root),rect={left:0,top:0,width:390,height:844};
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));let release;const fine=new Promise(r=>release=r);
 await page.route('**/object-cover-study/**/*.gz*',async r=>{if(!r.request().url().includes('page-0.bin.gz'))await fine;else await new Promise(r=>setTimeout(r,250));try{await r.continue()}catch{}});
 await page.goto(url+'/fixture');
 const initial=await page.evaluate(async version=>{
  const api=await import('/packages/model/index.js?v='+version),cam=await import('/packages/camera/index.js?v='+version),{createDirectView}=await import('/packages/view3d/direct-view.js?v='+version),a=createDirectView(document.querySelector('canvas'),{pixelRatioCap:1,natureMode:true,storybook:true,storybookNature:true,storybookInteriors:true,animations:true,cacheOverview:false,coarseLive:false});
  const garden=(id,asset,x)=>({id,asset,kind:'garden',anchor:[x,0],yaw:0,scale:1}),p=api.loadDirectPlan({...api.emptyDirectPlan(12),places:[garden('p0','oak-tree',0)],nextPlace:1}),q=api.loadDirectPlan({...p,places:[...p.places,garden('p1','flower-pot',2)],nextPlace:2}),v=cam.viewCommand(cam.initialView(),{type:'focus',x:0,z:0,height:.5,zoom:3.2,range:'direct'}),opts={allowInterior:false,allowOverview:false};
  a.draw(v,p,opts);const loading=a.stats().drawCalls;if(!await a.ready())throw Error('cover load failed');
  a.draw(v,p,opts);const first=a.stats();a.draw(v,q,{...opts,animateEdits:true});const added=a.stats();
  const far=cam.viewCommand(v,{type:'focus',x:200,z:0,height:0,zoom:1.2,range:'direct'});a.draw(far,q,opts);a.draw(v,q,opts);const returned=a.stats();
  const point=cam.projectWorldPoint(v,{left:0,top:0,width:390,height:844},[0,.45,0]),pick=a.pickPlaceHit(...point,q,true,false,v)?.place.id;const out={pick,loading,first:first.natureMasterOwners,added:added.natureMasterOwners,returned:returned.natureMasterOwners,triangles:added.triangles,permanent:added.natureMasterPermanentBytes,raw:added.natureMasterCoverBytes,pending:added.natureMasterPending};a.dispose();return out
 },version);
 assert.equal(initial.loading,0);assert.equal(initial.first,1);assert.equal(initial.added,2);assert.equal(initial.returned,2);assert.ok(initial.triangles>0&&initial.permanent===711210,JSON.stringify(initial));assert.equal(initial.raw,0);assert.equal(initial.pick,'p0','authored oak itself is pickable');
 console.log(JSON.stringify({firstFrame:initial}));release();await page.close();
 const native=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),house={id:'p0',kind:'house',anchor:[-2.5,-1.25],yaw:0,cells:Array.from({length:6},(_,i)=>[i%3,Math.floor(i/3)]),style:'villa',color:'cream',variant:0},plan=loadDirectPlan({...emptyDirectPlan(42),nextPlace:1,places:[house]});
 native.on('pageerror',e=>errors.push(e.message));let releaseNative;const nativeFine=new Promise(r=>releaseNative=r);await native.route('**/object-cover-study/**/*.gz*',async r=>{if(!r.request().url().includes('page-0.bin.gz'))await nativeFine;try{await r.continue()}catch{}});
 await native.addInitScript(p=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p)),plan);
 await native.goto(url+'/apps/workshop/toy.html?direct-test&clay=1&storybook=1&storybook-nature=1&storybook-interiors=1');await native.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
 await native.mouse.move(195,422);await native.mouse.wheel(0,-650);await native.locator('#roof-view').tap();
 const expected=directStorybookPlacements(buildDirectAssetDetails(plan.places[0],{furnished:true})).length;
 await native.waitForFunction(n=>{const d=document.querySelector('#town').dataset;return d.interiorReady==='true'&&+d.interiorFade>.95&&+d.storybookObjects===n},expected,{timeout:60000});
 const stats=()=>native.locator('#town').evaluate(c=>({...c.dataset})),before=await stats();assert.ok(+before.storybookPending>0,'fine packets intentionally still blocked');
 await native.locator('#brushes [data-brush=shape]').tap();const view=JSON.parse((await stats()).view),at=directWorld(plan.places[0],2.5,0),point=projectWorldPoint(view,rect,[at[0],.8,at[1]]),cdp=await native.context().newCDPSession(native);
 assert.ok(point.every(Number.isFinite));await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:point[0],y:point[1],id:1}]});
 await native.waitForFunction(()=>document.querySelector('#town').dataset.shapeGrip==='clay',{},{timeout:15000});const held=await stats();
 assert.equal(+held.storybookObjects,expected,'native held sculpt must not revert furniture');
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});releaseNative();
 assert.deepEqual(await native.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3'))),plan);
 console.log(JSON.stringify({nativeTouch:{expected,before:+before.storybookObjects,held:+held.storybookObjects,pending:+held.storybookPending,grip:held.shapeGrip}}));await native.close();assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
