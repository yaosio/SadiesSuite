import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadDirectPlan,directWorld} from '../packages/model/index.js';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
const fixture=loadDirectPlan({type:'direct-town',version:3,seed:41,nextRoad:0,nextPlace:1,roads:[],places:[{id:'p0',kind:'house',anchor:[-1.25,0],yaw:0,style:'cottage',color:'cream',variant:0,cells:[[0,0],[1,0]]}]});
const quant=(a,q)=>[...a].sort((a,b)=>a-b)[Math.floor((a.length-1)*q)],rect={left:0,top:0,width:390,height:844};
try{
 for(const inside of process.env.INSIDE_ONLY?[true]:process.env.OUTSIDE_ONLY?[false]:[false,true]){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(p=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p)),fixture);
  await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test',{waitUntil:'load'});
  const stats=()=>page.locator('#town').evaluate(c=>({...c.dataset}));
  await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');await page.locator('#home').tap();
  await page.waitForTimeout(300);
  const v=JSON.parse((await stats()).view);
  // Zoom so the end and grip fit a phone viewport, then deliberately
  // reveal cutaway for second workload, keeping the same checked house.
  const target=.48,mid=[195,422];
  await page.mouse.move(...mid);await page.mouse.wheel(0,-Math.log(target/v.zoom)/.0015);
  await page.waitForFunction(z=>Math.abs(JSON.parse(document.querySelector('#town').dataset.view).zoom-z)<.025,target);
  if(inside){const before=JSON.parse((await stats()).view),point=directWorld(fixture.places[0],2.5,0),at=projectWorldPoint(before,rect,[point[0],2.3,point[1]]);await page.mouse.move(...at);await page.mouse.wheel(0,-Math.log(1.05/before.zoom)/.0015);await page.locator('#roof-view').tap();await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.interiorFade)>.5&&document.querySelector('#town').dataset.interiorReady==='true')}
  await page.locator('#brushes [data-brush=shape]').tap();if(process.env.SHAPE_WARM_MS)await page.waitForTimeout(Number(process.env.SHAPE_WARM_MS));
  const vv=JSON.parse((await stats()).view),world=directWorld(fixture.places[0],3.73,0),a=projectWorldPoint(vv,rect,[world[0],inside?.16:1.05,world[1]]),b=projectWorldPoint(vv,rect,[world[0]+5,inside?.16:1.05,world[1]]);
  assert.ok(a[0]>0&&a[0]<390&&a[1]>0&&a[1]<844,JSON.stringify({a,vv}));
  const cdp=await page.context().newCDPSession(page),touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y,id:1}))});
  await touch('touchStart',[a]);await touch('touchMove',[[a[0]+(b[0]-a[0])*.22,a[1]+(b[1]-a[1])*.22]]);await page.waitForFunction(()=>document.querySelector('#town').dataset.shapeGrip==='edge');
  const samples=[];let prior=await stats();
  for(let i=1;i<=32;i++){
   const f=i<=24?.22+.78*i/24:1-(i-24)/32,pt=[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
   await touch('touchMove',[pt]);await page.waitForTimeout(65);const now=await stats();
   if(inside&&now.rooms!==prior.rooms){assert.equal(now.interiorBusy,"false");assert.equal(now.interiorReady,"false")}
   if((now.elastic!==prior.elastic||now.rooms!==prior.rooms)&&Number(now.frame)>Number(prior.frame))samples.push({rooms:Number(now.rooms),elastic:Number(now.elastic),changedRooms:now.rooms!==prior.rooms,draw:Number(now.drawMs),model:Number(now.shapeModelMs),...JSON.parse(now.shapeProfile),rebuilt:Number(now.rebuiltChunks),calls:Number(now.drawCalls)});
   prior=now;
  }
  await touch('touchEnd',[]);await page.waitForFunction(()=>document.querySelector('#town').dataset.shapeDragging==='false');
  if(inside)await page.waitForFunction(()=>document.querySelector("#town").dataset.interiorReady==="true");
  const final=loadDirectPlan(await page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3'))));assert.ok(samples.length>=12,JSON.stringify(samples));assert.ok(final.places[0].cells.length>=3,JSON.stringify(final));assert.equal(final.places.length,1);assert.deepEqual(errors,[]);
  const end=await stats(),actual={first:+end.shapeFirstActual,peak:+end.shapePeakActual,topologyPeak:+end.shapeTopologyPeak,topologyReconcile:+end.shapeTopologyReconcile};assert.ok(actual.topologyPeak>0);const summary={inside,actual,warmMs:Number(process.env.SHAPE_WARM_MS??0),samples:samples.length,firstChangedDrawMs:samples[0].draw,topologyChanges:samples.filter(s=>s.changedRooms).map(s=>({rooms:s.rooms,draw:s.draw,model:s.model,reconcile:s.reconcile,reusedSources:s.reusedSources,reusedFocusSources:s.reusedFocusSources,recipe:s.templateRecipeMs,source:s.templateSourcesMs,merge:s.templateMergeMs,focusRecipe:s.focusRecipeMs,focusSources:s.focusSourcesMs,focusBatch:s.focusBatchMs})),final:final.places[0],metrics:Object.fromEntries(['draw','model','reconcile','focus','flush','rebuilt','calls'].map(k=>[k,{median:quant(samples.map(s=>s[k]),.5),p95:quant(samples.map(s=>s[k]),.95),max:Math.max(...samples.map(s=>s[k]))}]))};console.log(JSON.stringify(summary));await page.close();
 }
}finally{await browser.close();server.close()}
