import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
try{
 await mkdir(resolve(root,'test-results'),{recursive:true});
 for(const [width,height] of [[1280,800],[412,824]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,deviceScaleFactor:1}),errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(()=>localStorage.setItem('sadies-direct-town-v3','do-not-read-or-change'));
  await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/race-lab.html?test',{waitUntil:'load'});
  await page.waitForFunction(()=>window.raceLab?.().frames>2,{},{timeout:60000});
  const a=await page.evaluate(()=>raceLab());await page.waitForTimeout(750);const b=await page.evaluate(()=>raceLab());
  assert.equal(a.cars.length,6);assert.ok(b.time>a.time);assert.notDeepEqual(a.cars,b.cars);assert.equal(a.geometry,b.geometry);
  await page.locator('#pause').tap();await page.waitForTimeout(250);const c=await page.evaluate(()=>raceLab());await page.waitForTimeout(150);const d=await page.evaluate(()=>raceLab());assert.equal(c.time,d.time);
  await page.screenshot({path:resolve(root,'test-results/race-lab-'+width+'.png')});
  await page.locator('#turn').tap();assert.notEqual((await page.evaluate(()=>raceLab())).view.yaw,c.view.yaw);
  await page.locator('#home').tap();
  const before=await page.evaluate(()=>raceLab().view.zoom),cdp=await page.context().newCDPSession(page),cx=width/2,cy=height/2;
  const dispatch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))});
  await dispatch('touchStart',[[cx-26,cy],[cx+26,cy]]);await dispatch('touchMove',[[cx-44,cy],[cx+44,cy]]);await dispatch('touchEnd',[]);
  await page.waitForFunction(z=>raceLab().view.zoom>z,before);
  assert.equal(await page.evaluate(()=>localStorage.getItem('sadies-direct-town-v3')),'do-not-read-or-change');
  assert.ok(b.triangles<130000&&b.movingBatches<=12,'compact race representation');
  assert.deepEqual(errors,[]);console.log(JSON.stringify({width,height,...b,paused:c.paused,errors}));
  await page.close();
 }
}finally{await browser.close();server.close()}
