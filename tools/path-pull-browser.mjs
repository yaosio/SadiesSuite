import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import {createServer} from 'node:http';import {readFile,mkdir} from 'node:fs/promises';import {fileURLToPath} from 'node:url';import {resolve,extname} from 'node:path';
import {emptyDirectPlan,loadDirectPlan,unpackDirectSave} from '../packages/model/index.js';import {projectWorldPoint} from '../packages/camera/index.js';import {dist} from '../packages/model/continuous-space.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.json':'application/json'},server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],headless:true});
try{
 await mkdir(resolve(root,'test-results'),{recursive:true});
 for(const [width,height] of [[1180,800],[390,824]]){
  const touch=width<500,page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  const key='sadies-direct-test-pull-v3',normal='sadies-direct-test-v3';await page.addInitScript(({key,normal,p})=>{localStorage.setItem(key,JSON.stringify(p));localStorage.setItem(normal,'untouched')},{key,normal,p:emptyDirectPlan(9)});
  await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?pull=1&clay=1&direct-test=1');await page.waitForFunction(()=>document.querySelector('#town').dataset.view);
  await page.mouse.move(width/2,height/2);await page.mouse.wheel(0,580);await page.waitForTimeout(300);await page.locator('[data-brush=path]')[touch?'tap':'click']();
  const cdp=touch?await page.context().newCDPSession(page):null,rect={left:0,top:0,width,height},view=JSON.parse(await page.locator('#town').getAttribute('data-view')),project=p=>projectWorldPoint(view,rect,[p[0],0,p[1]]);
  const point=async(type,p)=>{let xy=p?project(p):null;if(touch)await cdp.send('Input.dispatchTouchEvent',{type:({down:'touchStart',move:'touchMove',up:'touchEnd'})[type],touchPoints:xy?[{x:xy[0],y:xy[1],id:1}]:[]});else{if(xy)await page.mouse.move(...xy);if(type==='down')await page.mouse.down();if(type==='up')await page.mouse.up()}};
  const saved=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key).then(unpackDirectSave).then(loadDirectPlan);
  await point('down',[-5,-3]);await point('move',[-3,-3]);await point('move',[5,-3]);await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.roads)>=3);assert.equal((await saved()).roads.length,0,'nothing authored during pull');
  assert.ok(await page.locator('.path-pull-dot.tip').isVisible());await page.screenshot({path:resolve(root,'test-results/pull-long-'+width+'.png'),timeout:30000});
  // Reverse the held touch toward the anchor: old path is not left behind.
  await point('move',[-1,0]);await page.waitForTimeout(300);assert.equal((await saved()).roads.length,0);await page.screenshot({path:resolve(root,'test-results/pull-curve-'+width+'.png'),timeout:30000});
  await point('up');await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k))?.roads?.length>0||document.querySelector('#town').dataset.roads!=='0',key);await page.waitForTimeout(200);
  const p=await saved(),last=p.roads.at(-1);assert.ok(p.roads.length&&p.roads.every(r=>r.a[0]<1&&r.b[0]<1),'old long trail must not persist');assert.ok(dist(last.b,[-1,0])<.5);assert.equal(await page.evaluate(k=>localStorage.getItem(k),normal),'untouched');
  // Extend by grabbing the actual committed endpoint; the old path is fixed.
  await point('down',last.b);await point('move',[last.b[0],last.b[1]+1]);await point('move',[last.b[0],last.b[1]+4]);await page.waitForTimeout(220);
  assert.deepEqual(await saved(),p,'extension preview still is not saved');
  await point('up');await page.waitForTimeout(300);const extended=await saved();
  assert.ok(extended.roads.length>p.roads.length);assert.deepEqual(extended.roads.slice(0,p.roads.length),p.roads);
  assert.ok(dist(extended.roads[p.roads.length].a,last.b)<.001);
  await page.locator('#undo')[touch?'tap':'click']();await page.waitForTimeout(300);assert.deepEqual(await saved(),p);
  console.log(JSON.stringify({width,roads:p.roads.length,end:last.b,extension:extended.roads.length-p.roads.length,undo:true,errors}));assert.deepEqual(errors,[]);await page.close()
 }
}finally{await browser.close();server.close()}
