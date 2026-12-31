import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadDirectPlan,directWorld,directDoor} from '../packages/model/index.js';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=process.env.SUITE_ROOT??resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true}),rect={left:0,top:0,width:390,height:844},quant=(l,q)=>[...l].sort((a,b)=>a-b)[Math.min(l.length-1,Math.floor(l.length*q))];
try{
 for(const [w,h,kind] of JSON.parse(process.env.WORKLOADS??'[[4,4,"grow"],[16,20,"grow"],[4,4,"bend"],[16,20,"bend"]]')){
  const p={id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'villa',color:'sage',variant:2,cells:Array.from({length:w*h},(_,i)=>[i%w-Math.floor(w/2),Math.floor(i/w)-Math.floor(h/2)])},fixture=loadDirectPlan({type:'direct-town',version:3,seed:1,nextPlace:1,nextRoad:0,roads:[],places:[p]}),page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(v=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(v)),fixture);await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test',{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1',{},{timeout:90000});
  const stats=()=>page.locator('#town').evaluate(c=>({...c.dataset})),cdp=await page.context().newCDPSession(page),touch=(type,pts,timestamp)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y])=>({x,y,id:1})),...(timestamp!==undefined?{timestamp}:{})});
  await page.locator('#home').tap();await page.waitForTimeout(200);
  const end=Math.max(...p.cells.map(c=>c[0])),door=directDoor(p),z=door.entry.cell[0]===end&&door.entry.cell[1]===0?2.5:0,world=[end*2.5+1.24,z],height=1.03,point=(v,q)=>projectWorldPoint(v,rect,[q[0],height,q[1]]);
  let v=JSON.parse((await stats()).view),at=point(v,world);await page.mouse.move(...at);await page.mouse.wheel(0,-Math.log(.78/v.zoom)/.0015);await page.waitForFunction(()=>Math.abs(JSON.parse(document.querySelector('#town').dataset.view).zoom-.78)<.025);v=JSON.parse((await stats()).view);at=point(v,world);
  const delta=[195-at[0],422-at[1]];await page.mouse.move(195-delta[0]/2,422-delta[1]/2);await page.mouse.down({button:'right'});await page.mouse.move(195+delta[0]/2,422+delta[1]/2,{steps:8});await page.mouse.up({button:'right'});await page.waitForTimeout(150);
  v=JSON.parse((await stats()).view);const from=point(v,world),to=point(v,kind==='grow'?[world[0]+5,z]:[world[0],z+3.4]);assert.ok([from,to].every(([x,y])=>x>15&&x<375&&y>70&&y<740),JSON.stringify({from,to,v,w,h}));
  await page.locator('#brushes [data-brush=shape]').tap();const time=Date.now()/1000;await touch('touchStart',[from],time);if(kind==='bend')await page.waitForFunction(()=>document.querySelector('#town').dataset.shapeGrip==='clay');else{await touch('touchMove',[[from[0]+(to[0]-from[0])*.22,from[1]+(to[1]-from[1])*.22]],time+.035);await page.waitForFunction(()=>document.querySelector('#town').dataset.shapeGrip==='edge',{},{timeout:10000})}const old=await stats(),samples=[];
  for(let i=1;i<=24;i++){const f=kind==='grow'?.22+.78*i/24:i/24;await touch('touchMove',[[from[0]+(to[0]-from[0])*f,from[1]+(to[1]-from[1])*f]],time+(kind==='grow'?.035:.26)+i*.055);await page.waitForTimeout(50);const s=await stats();if(Number(s.frame)>(samples.at(-1)?.frame??Number(old.frame)))samples.push({frame:+s.frame,rooms:+s.rooms,model:+s.shapeModelMs,draw:+s.drawMs,...JSON.parse(s.shapeProfile),calls:+s.drawCalls})}
  await touch('touchEnd',[],time+1.8);await page.waitForTimeout(200);const saved=loadDirectPlan(await page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')))),endStats=await stats();
  assert.equal(saved.places.length,1);if(kind==='grow')assert.ok(saved.places[0].cells.length>w*h,JSON.stringify({w,h,final:saved.places[0].cells.length,grip:endStats.shapeGrip}));else assert.ok(saved.places[0].flexNodes?.length||saved.places[0].joints);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({rooms:w*h,kind,samples:samples.length,final:saved.places[0].cells.length,input:JSON.parse(endStats.shapeInputTrace??'null'),actual:{first:+endStats.shapeFirstActual,peak:+endStats.shapePeakActual,topology:+endStats.shapeTopologyPeak,reconcile:+endStats.shapePeakReconcile,topologyReconcile:+endStats.shapeTopologyReconcile},metrics:Object.fromEntries(['model','draw','reconcile'].map(k=>[k,{median:quant(samples.map(s=>s[k]),.5),p95:quant(samples.map(s=>s[k]),.95),max:Math.max(...samples.map(s=>s[k]))}])),changes:samples.filter((s,i)=>i&&s.rooms!==samples[i-1].rooms).map(s=>({rooms:s.rooms,model:s.model,draw:s.draw,reconcile:s.reconcile,recipe:s.templateRecipeMs,source:s.templateSourcesMs,merge:s.templateMergeMs,reused:s.shapeReusedBatches,updated:s.shapeUpdatedSlots,created:s.shapeCreatedBatches}))}));
  await page.close()
 }
}finally{await browser.close();server.close()}
