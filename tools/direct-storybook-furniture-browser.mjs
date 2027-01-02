import {directBrowserVersion,runtimeBrowserVersion} from './direct-browser-version.mjs';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadDirectPlan,buildDirectAssetDetails,directPlacement,directDoor} from '../packages/model/index.js';
import {cameraFrame} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{if(req.url==='/fixture'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas>');return}let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
const base='http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html',url=base+'?direct-test',errors=[];
try{
 for(const enabled of process.argv.includes('--portrait-only')?[]:process.argv.includes('--enabled-only')?[true]:[false,true]){
 const page=await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:1}),requests=[];page.on('request',r=>{if(r.url().includes('/object-cover-study/'))requests.push(r.url())});
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const house={id:'p0',kind:'house',anchor:[-3.75,-2.5],yaw:0,style:'cottage',color:'cream',variant:0,cells:Array.from({length:6},(_,i)=>[i%3,Math.floor(i/3)])},plan=loadDirectPlan({type:'direct-town',version:2,seed:42,nextRoad:0,nextPlace:1,roads:[],places:[house]});
 const expected=buildDirectAssetDetails(plan.places[0],{furnished:true});assert.ok(expected.cells.flatMap(c=>c.zones??[]).length>=4);
 await page.addInitScript(p=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p)),plan);
 await page.goto(url+(enabled?'&storybook-interiors=1&storybook=1':'&storybook=1'),{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
 assert.ok((await page.locator('#app-version').textContent()).startsWith(await directBrowserVersion(root)));assert.equal(requests.length,enabled?2:0,'one manifest and authored cover before cutaway, no fine requests');
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')));
 await page.locator('#home').click();
 await page.waitForTimeout(300);
 const view=JSON.parse(await page.locator('#town').getAttribute('data-view')),fr=cameraFrame(view,1280/900);
 const target=expected.cells.find(c=>c.roomUse==='common'&&typeof c.entry==='string')??expected.cells.find(c=>c.roomUse==='common');
 const p=[house.anchor[0]+target.x*2.5,house.anchor[1]+target.z*2.5],c=Math.cos(view.yaw),s=Math.sin(view.yaw),sp=Math.sin(view.pitch),cp=Math.cos(view.pitch);
 const x=640+((p[0]-view.target[0])*c-(p[1]-view.target[1])*s)*900/fr.verticalSpan,y=450-((.8-(view.targetHeight??0))*cp-((p[0]-view.target[0])*s+(p[1]-view.target[1])*c)*sp)*900/fr.verticalSpan;
 await page.mouse.move(x,y);await page.mouse.wheel(0,-Math.log(Math.max(2.12,view.zoom*1.1)/view.zoom)/.0015);await page.locator('#roof-view').click();
 await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.interiorFade)>.95&&document.querySelector('#town').dataset.interiorReady==='true');
 if(enabled){await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.storybookObjects)>=8&&document.querySelector('#town').dataset.storybookPending==='0', {timeout:30000});assert.equal(await page.locator('#town').getAttribute('data-storybook-failures'),'0');assert.ok(requests.length>=2&&requests.length<35);}
 await page.screenshot({path:resolve(root,'test-results/storybook-interior-'+enabled+'.png'),timeout:90000});
 console.log(JSON.stringify({enabled,...await page.locator('#town').evaluate(el=>Object.fromEntries(['interiorZones','interiorPieces','storybookObjects','storybookEligible','storybookReplacedParts','storybookSourceBytes','storybookStreamedBytes','triangles','drawCalls','interiorLevel','interiorFade'].map(k=>[k,el.dataset[k]])))}));
 assert.deepEqual(await saved(),plan);assert.deepEqual(errors,[]);
 console.log('Actual 6-room home: in-place checked furnished interior, unchanged town save,',expected.cells.flatMap(c=>(c.zones??[]).map(z=>z.kind)).join(', '));
 if(enabled){await page.locator('#roof-view').click();await page.waitForFunction(()=>document.querySelector('#town').dataset.storybookObjects==='0');assert.deepEqual(await saved(),plan);}
 await page.close();
 }
 if(!process.argv.includes('--desktop-only')){
 const phone=await browser.newPage({viewport:{width:390,height:824},deviceScaleFactor:1,hasTouch:true,isMobile:true}),phoneErrors=[];
 phone.on('pageerror',e=>phoneErrors.push(e.message));phone.on('console',m=>{if(m.type()==='error')phoneErrors.push(m.text())});
 await phone.goto('http://127.0.0.1:'+server.address().port+'/fixture');
 const actual=await phone.evaluate(async(version)=>{
  const api=await import('/packages/model/index.js?v='+version),cam=await import('/packages/camera/index.js?v='+version),{createDirectView}=await import('/packages/view3d/direct-view.js?v='+version);
  const p={kind:'house',id:'p0',anchor:[-5,0],yaw:0,style:'cottage',color:'cream',variant:0,cells:[[0,0],[1,0],[2,0],[3,0],[4,0]],upper:[[0,0,1]]};
  const plan=api.loadDirectPlan({...api.emptyDirectPlan(9),nextPlace:1,places:[p]});const e=api.createDirectEditor(plan,{clayMesh:true}),at=api.directWorld(plan.places[0],10,0);e.begin('shape',at,{houseId:p.id,shapeMode:'move',localGrip:[10,0]});
  for(let i=1;i<=26;i++)e.extend([at[0]-i*.065,at[1]+i*.11],{clay:true});const curved=e.end();if(!curved.places[0].cage)throw Error('fixture needs real accepted cage');
  let a=createDirectView(document.querySelector('canvas'),{pixelRatioCap:1,animations:false,cacheOverview:false,coarseLive:false,gpuBackbone:true,clayMesh:true,diagnostic:true,storybook:true,storybookInteriors:true});
  const focus=(x,z,h,zoom)=>cam.viewCommand(cam.initialView(),{type:'focus',x,z,height:h,zoom,range:'direct'}),v=focus(-1,0,.9,2.8),options={allowInterior:true,focusOwner:'p0',focusHint:[-1,0],focusLevel:0,focusLevelOwner:'p0'};
  window.S={a,v,options,curved,focus};
  const deadline=performance.now()+35000;let stats;do{a.draw(v,curved,options);stats=a.stats();await new Promise(r=>setTimeout(r,50))}while((!stats.interiorReady||stats.interiorFade<.99||stats.storybookObjects<4||stats.storybookPending)&&performance.now()<deadline);
  a.draw(v,curved,options);stats=a.stats();return {stats,geometry:a.memoryStats(),rooms:curved.places[0].cells.length+curved.places[0].upper.length,checked:api.directStorybookPlacements(api.buildDirectAssetDetails(curved.places[0],{furnished:true})).length}
 },await runtimeBrowserVersion(root));
 assert.ok(actual.stats.storybookObjects>=4,JSON.stringify(actual.stats));assert.ok(actual.stats.storybookSourceBytes<=3*1024*1024);assert.equal(actual.stats.storybookFailures,0);assert.ok(actual.geometry.categories.storybookMasters>0);await phone.screenshot({path:resolve(root,'test-results/storybook-interior-cage-phone.png')});console.log(JSON.stringify({cagePortrait:true,rooms:actual.rooms,checked:actual.checked,objects:actual.stats.storybookObjects,replaced:actual.stats.storybookReplacedParts,bytes:actual.stats.storybookSourceBytes,triangles:actual.stats.triangles,calls:actual.stats.drawCalls}));
 const shape=await phone.evaluate(async(version)=>{
  const {a,curved,v,options}=S,api=await import('/packages/model/index.js?v='+version),before=a.stats().storybookObjects;
  const editor=api.createDirectEditor(curved,{clayMesh:true}),at=api.directWorld(curved.places[0],10,0);if(!editor.begin('shape',at,{houseId:'p0',shapeMode:'move',localGrip:[10,0]}))throw Error('cannot hold fixture');
  const opts={...options,shapeOwner:'p0',shapeEpoch:1,shapePulse:.03,allowCapture:false};a.draw(v,editor.snapshot(),opts);const held=a.stats().storybookObjects;
  const rows=[];for(let i=1;i<=5;i++){editor.extend([at[0]-.03*i,at[1]+.12*i],{clay:true});a.draw(v,editor.snapshot(),{...opts,visual:editor.visualPreview()});rows.push(a.stats().storybookObjects)}
  const changed=JSON.stringify(curved)!==JSON.stringify(editor.snapshot());editor.cancel();a.draw(v,curved,options);return {before,held,rows,changed,after:a.stats().storybookObjects}
 },await runtimeBrowserVersion(root));
 assert.ok(shape.changed);assert.equal(shape.held,shape.before,'touching a furnished cage must retain authored art');assert.ok(shape.rows.every(n=>n===shape.before),JSON.stringify(shape));assert.equal(shape.after,shape.before);console.log(JSON.stringify({sculpt:shape}));
 const level=await phone.evaluate(async()=>{const {a,curved,focus,options}=S,v=focus(-5,0,3.0,3),opts={...options,focusLevel:1,focusHint:[-5,0]};let stats;const deadline=performance.now()+20000;do{a.draw(v,curved,opts);stats=a.stats();await new Promise(r=>setTimeout(r,55))}while((Math.abs(stats.interiorLevel-1)>.02||stats.storybookPending)&&performance.now()<deadline);return {level:stats.interiorLevel,objects:stats.storybookObjects,pending:stats.storybookPending}});
 assert.equal(Math.round(level.level),1);assert.ok(level.objects>0);await phone.screenshot({path:resolve(root,'test-results/storybook-interior-cage-upper.png')});
 const closed=await phone.evaluate(async()=>{const {a,curved,focus}=S,v=focus(0,0,1,.7),opts={allowInterior:false};for(let i=0;i<18;i++){a.draw(v,curved,opts);await new Promise(r=>setTimeout(r,30))}return a.stats()});assert.equal(closed.storybookObjects,0);assert.equal(closed.storybookPending,0);await phone.waitForTimeout(12500);assert.equal(await phone.evaluate(()=>S.a.stats().storybookSourceBytes),0,'idle release without a new draw');assert.deepEqual(phoneErrors,[]);await phone.close();
 }
}finally{await browser.close();server.close()}
