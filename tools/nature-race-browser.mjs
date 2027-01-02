import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
try{
 await mkdir(resolve(root,'test-results'),{recursive:true});
 for(const [width,height] of [[1280,800],[412,824]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,deviceScaleFactor:1,isMobile:width<600}),errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(()=>localStorage.setItem('sadies-direct-town-v3','ordinary-town-untouched'));
  await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/nature-town.html?example=nature-race&nature-test=1'+(process.argv.includes('--masters')?'&storybook-nature=1&storybook=1':''),{waitUntil:'load'});
  await page.waitForFunction(()=>window.natureLab?.().plan.places.length===9,{},{timeout:60000});await page.waitForTimeout(500);
  const a=await page.evaluate(()=>natureLab());assert.equal(a.ambient.ambientCars,0);assert.equal(a.context.activities,0);
  const rect={left:0,top:0,width,height},project=([x,z])=>projectWorldPoint(a.view,rect,[x,0,z]),cdp=await page.context().newCDPSession(page),touch=(type,pt)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pt?[{x:pt[0],y:pt[1],id:1}]:[]});
  await page.locator('[data-brush="path"]').tap();const s=project([-6,-.3]),t=project([-6,-2]);await touch('touchStart',s);for(let i=1;i<=12;i++){await touch('touchMove',[s[0]+(t[0]-s[0])*i/12,s[1]+(t[1]-s[1])*i/12]);await page.waitForTimeout(35)}await touch('touchEnd');
  await page.waitForFunction(()=>natureLab().ambient.ambientCars===4,{},{timeout:60000});if(process.argv.includes('--masters'))await page.waitForFunction(()=>natureLab().ambient.ambientMasterCars===4&&natureLab().ambient.natureMasterCompanions>=3,{},{timeout:60000});const b=await page.evaluate(()=>natureLab());await page.waitForTimeout(350);const c=await page.evaluate(()=>natureLab());assert.equal(c.context.activities,1);assert.ok(c.ambient.ambientFrames>b.ambient.ambientFrames);assert.notDeepEqual(c.ambient.ambientPositions,b.ambient.ambientPositions);
  await page.screenshot({path:resolve(root,'test-results/nature-race-'+width+(process.argv.includes('--masters')?'-masters':'')+'.png')});console.log('race',width,c.ambient.ambientCars,c.ambient.ambientFrames,c.roads.filter(r=>r.surface==='raceway').length,JSON.stringify({master:c.ambient.ambientMasterCars,calls:c.ambient.drawCalls,triangles:c.ambient.triangles,source:c.ambient.natureMasterSourceBytes,companions:c.ambient.natureMasterCompanions}));
  await page.locator('[data-brush="garden"]').tap();await page.touchscreen.tap(...project([-2,0]));await page.waitForFunction(()=>natureLab().plan.places.length===10,{},{timeout:15000});await page.touchscreen.tap(...project([2,0]));await page.waitForFunction(()=>natureLab().plan.places.length===11&&natureLab().ambient.ambientCars===0&&natureLab().context.pending===0,{},{timeout:60000});
  const d=await page.evaluate(()=>natureLab());assert.ok(d.roads.some(r=>r.surface==='promenade'));assert.ok(!d.context.activityTypes.includes('race'));assert.equal(d.ambient.ambientSurfaces,1);assert.equal(d.ambient.ambientActive,false);assert.equal(d.ambient.ambientMasterCars,0);if(process.argv.includes('--masters'))assert.equal(d.ambient.natureMasterCompanions,0);
  assert.equal(await page.evaluate(()=>localStorage.getItem('sadies-direct-town-v3')),'ordinary-town-untouched');assert.deepEqual(errors,[]);console.log(JSON.stringify({width,ambient:b.ambient.ambientCars,raceway:b.roads.filter(r=>r.surface==='raceway').length,changedToPark:d.roads.filter(r=>r.surface==='promenade').length,errors}));await page.close()
 }
}finally{await browser.close();server.close()}
