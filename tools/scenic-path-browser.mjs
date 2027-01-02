import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import {createServer} from 'node:http';import {readFile,mkdir} from 'node:fs/promises';import {fileURLToPath} from 'node:url';import {resolve,extname} from 'node:path';
import {emptyDirectPlan,loadDirectPlan,unpackDirectSave,directDoor} from '../packages/model/index.js';import {projectWorldPoint} from '../packages/camera/index.js';import {dist} from '../packages/model/continuous-space.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.json':'application/json'},server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],headless:true});
try{
 await mkdir(resolve(root,'test-results'),{recursive:true});
 for(const [width,height] of [[1180,800],[390,824]]){
  const touch=width<500,page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  const key='sadies-direct-nature-discover-curious-v3',normal='sadies-direct-nature-discover-pull-v3';await page.addInitScript(({key,normal,p})=>{localStorage.setItem(key,JSON.stringify(p));localStorage.setItem(normal,'untouched')},{key,normal,p:emptyDirectPlan(12)});
  await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/nature-town.html?curious=1&discover=1&residents=1&direct-test=1&nature-test=1&storybook=1&storybook-nature=1');await page.waitForFunction(()=>document.querySelector('#town').dataset.view);
  await page.mouse.move(width/2,height/2);await page.mouse.wheel(0,740);await page.waitForTimeout(300);await page.locator('[data-brush=path]')[touch?'tap':'click']();
  const cdp=touch?await page.context().newCDPSession(page):null,rect={left:0,top:0,width,height},view=JSON.parse(await page.locator('#town').getAttribute('data-view')),project=p=>projectWorldPoint(view,rect,[p[0],0,p[1]]);
  const point=async(type,p)=>{let xy=p?project(p):null;if(touch)await cdp.send('Input.dispatchTouchEvent',{type:({down:'touchStart',move:'touchMove',up:'touchEnd'})[type],touchPoints:xy?[{x:xy[0],y:xy[1],id:1}]:[]});else{if(xy)await page.mouse.move(...xy);if(type==='down')await page.mouse.down();if(type==='up')await page.mouse.up()}};
  const saved=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key).then(unpackDirectSave).then(loadDirectPlan);
  await point('down',[-7,-3]);await point('move',[-5,-3]);await point('move',[7,-3]);await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.roads)>=5);assert.equal((await saved()).roads.length,0);assert.equal((await saved()).places.length,0);
  await page.screenshot({path:resolve(root,'test-results/scenic-preview-'+width+'.png'),timeout:60000});
  await point('up');await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.houses)>=1,{},{timeout:30000});await page.waitForTimeout(1500);
  const p=await saved(),h=p.places.find(p=>p.kind==='house');assert.ok(h?.link);assert.ok(p.places.length<=2);assert.ok(p.roads.some(r=>Math.abs(r.b[1]+3)>.30));assert.ok(p.roads.some(r=>dist(r.b,[7,-3])<.15));
  await page.waitForFunction(()=>{const d=document.querySelector('#town').dataset;return Number(d.residentOrigins)===1&&Number(d.spriteVisible)>0},{},{timeout:60000});assert.ok(JSON.parse(await page.locator('#town').getAttribute('data-sprite-resident-ids')).includes(h.id));await page.evaluate(()=>window.spriteLabPause=true);await page.waitForTimeout(450);await page.screenshot({path:resolve(root,'test-results/scenic-planted-'+width+'.png'),timeout:60000});
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),normal),'untouched');assert.deepEqual(errors,[]);
  console.log(JSON.stringify({width,roads:p.roads.length,gifts:p.places.map(p=>p.kind),linked:h.link,errors}));await page.close()
 }
}finally{await browser.close();server.close()}
