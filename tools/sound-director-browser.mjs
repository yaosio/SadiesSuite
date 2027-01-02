import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';import {resolve,extname} from 'node:path';import {loadDirectPlan,emptyDirectPlan,createDirectEditor} from '../packages/model/index.js';import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.json':'application/json','.ogg':'audio/ogg','.wav':'audio/wav'},server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],headless:true});
const places=[[-4,-3],[4,-3]].map((anchor,i)=>({id:'p'+i,kind:'house',anchor,yaw:0,style:'cottage',color:'cream',variant:i,cells:[[0,0]]})),p=loadDirectPlan({...emptyDirectPlan(13),places,nextPlace:2}),e=createDirectEditor(p,{natureMode:true,pathPull:true,ribbonPath:true});e.begin('path',[-7,0]);e.extend([7,0]);const plan=e.end();
const key='sadies-direct-nature-discover-curious-v4';
try{
 for(const [width,height] of [[1180,800],[390,824]]){
  const touch=width<500,page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:1}),errors=[],requests=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('request',r=>{if(r.url().includes('/content/sounds/'))requests.push(r.url())});
  await page.addInitScript(({key,plan})=>localStorage.setItem(key,JSON.stringify(plan)),{key,plan});
  await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/nature-town.html?discover=1&curious=1&residents=1&herd=1&sound=1&direct-test=1&nature-test=1&storybook=1');
  await page.waitForFunction(()=>window.soundLab&&document.querySelector('#town').dataset.view,{},{timeout:60000});
  assert.equal(requests.length,0,'no audio downloads before a user gesture');await page.locator('#home').click();await page.waitForFunction(()=>soundLab().sound.ready,{},{timeout:60000});const initial=await page.evaluate(()=>soundLab().sound);assert.equal(initial.clips,20);assert.ok(initial.decodedBytes<5e6);assert.equal(requests.filter(u=>u.includes('.ogg')).length,1);
  await page.mouse.move(width/2,height/2);await page.mouse.wheel(0,650);await page.waitForTimeout(300);
  const view=JSON.parse(await page.locator('#town').getAttribute('data-view')),rect={left:0,top:0,width,height},project=p=>projectWorldPoint(view,rect,[p[0],0,p[1]]),cdp=touch?await page.context().newCDPSession(page):null;
  const point=async(type,p)=>{let xy=p?project(p):null;if(touch)await cdp.send('Input.dispatchTouchEvent',{type:({down:'touchStart',move:'touchMove',up:'touchEnd'})[type],touchPoints:xy?[{x:xy[0],y:xy[1],id:1}]:[]});else{if(xy)await page.mouse.move(...xy);if(type==='down')await page.mouse.down();if(type==='up')await page.mouse.up()}};
  const choose=id=>page.locator('[data-brush='+id+']')[touch?'tap':'click'](),tap=async p=>{const xy=project(p);if(touch)await page.touchscreen.tap(...xy);else await page.mouse.click(...xy)};
  await choose('path');await point('down',[7,0]);await point('move',[8,0]);await point('move',[9,0]);await point('up');
  await page.waitForFunction(n=>natureLab().plan.roads.length>n,plan.roads.length,{timeout:30000});
  await page.waitForFunction(()=>soundLab().herd.events>=1&&document.querySelector('#town').dataset.committedPathGrowth==='0',{},{timeout:30000});console.log('first event',width,await page.evaluate(()=>soundLab().herd));
  await choose('garden');await tap([5,1.8]);
  await page.waitForFunction(()=>soundLab().herd.starts===1,{},{timeout:30000});
  await page.waitForFunction(()=>soundLab().view.herdDraws===1&&soundLab().sound.groups.actor>=1,{},{timeout:60000});
  const during=await page.evaluate(()=>soundLab()),p0=during.pose;assert.equal(during.view.herdDraws,1);assert.equal(p0.count,12);assert.equal(p0.source.kind,'door');console.log('herd route',width,p0.source,p0.sink);assert.ok(['garden','door'].includes(p0.sink.kind)&&p0.sink.id!==p0.source.id);assert.ok(during.sound.voices<=8&&during.sound.peakGain<=.800001);
  await page.locator('#town-sound-toggle').click();await page.waitForFunction(()=>soundLab().sound.voices===0);assert.equal(await page.evaluate(()=>soundLab().sound.muted),true);
  await page.locator('#town-sound-toggle').click();await page.waitForFunction(()=>soundLab().sound.muted===false);
  await page.waitForFunction(()=>soundLab().herd.exits===1&&soundLab().view.herdVisible===0,{},{timeout:90000});assert.equal(await page.evaluate(()=>soundLab().sound.scenes),0);assert.deepEqual(errors,[]);
  console.log(JSON.stringify({width,bankRequests:requests.length,decodedBytes:initial.decodedBytes,herdDraws:during.view.herdDraws,source:p0.source,sink:p0.sink,peak:during.sound.peakGain,errors}));await page.close();
 }
}finally{await browser.close();server.close()}
