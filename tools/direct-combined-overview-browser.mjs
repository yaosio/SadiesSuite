import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {createDirectEditor,emptyDirectPlan,loadDirectPlan} from '../packages/model/index.js';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const e=createDirectEditor(emptyDirectPlan(42));for(let i=0;i<200;i++){e.begin('building',[-95+(i%20)*10,-45+Math.floor(i/20)*10]);e.end({tap:true})}const fixture=e.snapshot(),rect={left:0,top:0,width:390,height:844};
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
const med=a=>[...a].sort((a,b)=>a-b)[a.length>>1];let reference=null;
try{
 for(const cache of [true,false]){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(p=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p)),fixture);
  await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test'+(cache?'':'&no-overview'),{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='200');
  const stat=()=>page.locator('#town').evaluate(c=>({...c.dataset})),cdp=await page.context().newCDPSession(page),touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(([x,y,id=1])=>({x,y,id}))});
  async function waitZoom(z){await page.waitForFunction(z=>Math.abs(JSON.parse(document.querySelector('#town').dataset.view).zoom-z)<.004,z)}
  async function wheelTo(z){const v=JSON.parse((await stat()).view);await page.mouse.move(195,422);await page.mouse.wheel(0,-Math.log(z/v.zoom)/.0015);await waitZoom(z)}
  async function pinchTo(z,spread){const v=JSON.parse((await stat()).view),end=spread*z/v.zoom,points=s=>[[195-s/2,422,1],[195+s/2,422,2]];assert.ok(end>8&&end<380);
   await touch('touchStart',points(spread));await touch('touchMove',points(end));const beforeRelease=Number((await stat()).frame),start=performance.now();await touch('touchEnd',[]);await waitZoom(z);await page.waitForFunction(f=>Number(document.querySelector('#town').dataset.frame)>f,beforeRelease);
   const q=await stat();return {wallMs:performance.now()-start,draw:Number(q.drawMs),atlas:Number(q.atlasOpacity),calls:Number(q.drawCalls)}
  }
  await page.locator('#home').tap();await page.waitForTimeout(250);await wheelTo(.24);await page.locator('#brushes [data-brush=garden]').tap();
  const v=JSON.parse((await stat()).view),spot=projectWorldPoint(v,rect,[0,0,0]);await page.touchscreen.tap(...spot);await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places.length===201);await page.waitForFunction(()=>document.querySelector('#town').dataset.animations==='0');
  const partial=await pinchTo(.075,180);await page.waitForFunction(c=>document.querySelector('#town').dataset.cachedOverview===String(c),cache);
  const state=await stat();assert.ok(Number(state.atlasOpacity)>.25&&Number(state.atlasOpacity)<.6);assert.equal(state.renderSkipped,'false');
  const frames=[];await touch('touchStart',[[110,420,1],[270,420,2]]);
  for(let i=1;i<=5;i++){const f=Number((await stat()).frame);await touch('touchMove',[[110+i*2,420+i,1],[270+i*2,420+i,2]]);await page.waitForFunction(f=>Number(document.querySelector('#town').dataset.frame)>f,f);const q=await stat();frames.push({draw:Number(q.drawMs),map:Number(q.atlasDrawMs),calls:Number(q.drawCalls)})}await touch('touchEnd',[]);
  const full=await pinchTo(.033,150);await page.waitForFunction(()=>document.querySelector('#town').dataset.renderSkipped==='true');const mapView=JSON.parse((await stat()).view),garden=projectWorldPoint(mapView,rect,[0,0,65]);await page.touchscreen.tap(...garden);await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3')).places.length===202);
  const mapState=await stat();assert.equal(Number(mapState.changedOwners),0);assert.equal(Number(mapState.drawCalls),0);
  const back=await pinchTo(.24,40);await page.waitForFunction(()=>document.querySelector('#town').dataset.renderSkipped==='false'&&Number(document.querySelector('#town').dataset.drawCalls)>0);const result=loadDirectPlan(await page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3'))));assert.equal(result.places.length,202);
  if(reference)assert.deepEqual(result,reference);else reference=result;
  console.log(JSON.stringify({cache,partial,partialPan:{drawMedian:med(frames.map(f=>f.draw)),mapMedian:med(frames.map(f=>f.map)),callsMedian:med(frames.map(f=>f.calls))},full,back,places:result.places.length}));assert.deepEqual(errors,[]);await page.close()
 }
}finally{await browser.close();server.close()}
