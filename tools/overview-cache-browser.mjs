import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
const url='http://127.0.0.1:'+server.address().port+'/apps/workshop/',errors=[];
try{
 const cells=Array.from({length:128},(_,i)=>({x:i%12-5,z:Math.floor(i/12)-5,y:0,color:'cream',seed:i*17731,kit:2,house:'h'+i,kind:[undefined,'garden','fence','path'][i%4]}));
 for(const cached of [false,true]){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(data=>localStorage.setItem('sadies-toy-town-test-v1',JSON.stringify(data)),cells);
  await page.goto(url+'toy.html?test=1'+(cached?'':'&live3d=1'),{waitUntil:'load'});
  await page.waitForFunction(()=>document.querySelector('#town').getAttribute('aria-busy')==='false'&&document.querySelector('#town').dataset.totalPieces==='1043');
  const touch=await page.context().newCDPSession(page),points=r=>[{x:195-r,y:380,id:1},{x:195+r,y:380,id:2}];
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points(130)});
  await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points(25)});
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForFunction(()=>document.querySelector('#town').dataset.realizedPieces==='1043');
  await page.waitForFunction(expected=>document.querySelector('#town').dataset.cachedOverview===String(expected),cached);
  await page.waitForTimeout(200);
  console.log(cached?'cached':'live',await page.locator('#town').evaluate(c=>({calls:c.dataset.drawCalls,cache:c.dataset.cachedOverview})));
  const before=await page.locator('#town').screenshot({path:resolve(root,'test-results/overview-'+(cached?'cached':'live')+'.png')});
  const calls=Number(await page.locator('#town').getAttribute('data-draw-calls'));assert.ok(cached?calls===1:calls>700);
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:160,y:380,id:1}]});
  await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:200,y:410,id:1}]});
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.waitForTimeout(200);
  const panned=await page.locator('#town').screenshot({path:resolve(root,'test-results/overview-'+(cached?'cached':'live')+'-pan.png')});
  assert.notDeepEqual(panned,before);
  const saved=await page.evaluate(()=>localStorage.getItem('sadies-toy-town-test-v1'));
  if(cached){
   await page.locator('#turn').click();await page.waitForTimeout(300);
   assert.equal(await page.locator('#town').getAttribute('data-draw-calls'),'1');
   assert.notDeepEqual(await page.locator('#town').screenshot(),panned);
   for(let i=0;i<3;i++)await page.locator('#turn').click();
   await page.waitForTimeout(300);
   await page.locator('#erase').click();
   // Same exact world hit as live: the roof center at (-2.5,2.6,0)
   // is translated 40/30 pixels by the preceding deliberate pan.
   const u=844/(13/(1.65*25/130)*Math.max(1,1.05/(390/844))),a=Math.PI/4,e=Math.asin(1/Math.sqrt(3));
   await page.touchscreen.tap(195-2.5*Math.cos(a)*u+40,422-(2.5*Math.sin(a)*Math.sin(e)+2.6*Math.cos(e))*u+30);
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-toy-town-test-v1')).length<128&&document.querySelector('#town').getAttribute('aria-busy')==='false');
   assert.equal(await page.locator('#town').getAttribute('data-cached-overview'),'true');
   await page.locator('#undo').click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-toy-town-test-v1')).length===128&&document.querySelector('#town').getAttribute('aria-busy')==='false');
   assert.deepEqual(JSON.parse(await page.evaluate(()=>localStorage.getItem('sadies-toy-town-test-v1'))),JSON.parse(saved),'exact edit and undo in cached overview');
   await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points(25)});
   await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:points(130)});
   await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   await page.waitForFunction(()=>document.querySelector('#town').dataset.cachedOverview==='false');
   assert.ok(Number(await page.locator('#town').getAttribute('data-realized-pieces'))<1043);
  }
  await page.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();server.close()}
