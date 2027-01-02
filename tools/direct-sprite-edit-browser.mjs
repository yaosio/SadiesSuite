import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';import {resolve,extname} from 'node:path';
import {emptyDirectPlan,loadDirectPlan,unpackDirectSave} from '../packages/model/index.js';
import {projectWorldPoint} from '../packages/camera/index.js';import {closest} from '../packages/model/continuous-space.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],headless:true});
try{
 for(const [width,height] of [[1180,800],[390,824]]){
  const touch=width<500,page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}});
  const roads=Array.from({length:6},(_,i)=>({id:'r'+i,a:[-9+3*i,0],b:[-6+3*i,0]}));
  const plan=loadDirectPlan({...emptyDirectPlan(8),roads,nextRoad:roads.length}),key='sadies-direct-test-pull-v3';
  await page.addInitScript(({key,plan})=>localStorage.setItem(key,JSON.stringify(plan)),{key,plan});
  await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?clay=1&pull=1&sprites=1&direct-test=1');
  await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.roads)===6,{},{timeout:30000});await page.locator('#home').click();await page.waitForTimeout(500);console.log('initial',width,await page.locator('#town').evaluate(e=>({view:e.dataset.view,walkers:e.dataset.walkers,visible:e.dataset.spriteVisible,ready:e.dataset.spriteReady})));await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.spriteFrames)>3,{},{timeout:60000});
  await page.locator('[data-brush=path]')[touch?'tap':'click']();
  const rect={left:0,top:0,width,height},canvas=page.locator('#town'),state=()=>canvas.evaluate(e=>({...e.dataset})),saved=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key).then(unpackDirectSave).then(loadDirectPlan);
  const initial=await state(),view=JSON.parse(initial.view),project=p=>projectWorldPoint(view,rect,[p[0],0,p[1]]),cdp=touch?await page.context().newCDPSession(page):null;
  // Add a branch off the middle of the existing lane. While held,
  // the saved road graph is unchanged and every resident keeps walking.
  async function move(type,p){const xy=p?project(p):null;if(touch)await cdp.send('Input.dispatchTouchEvent',{type:({down:'touchStart',move:'touchMove',up:'touchEnd'})[type],touchPoints:xy?[{x:xy[0],y:xy[1],id:1}]:[]});else{if(xy)await page.mouse.move(...xy);if(type==='down')await page.mouse.down();if(type==='up')await page.mouse.up()}}
  await move('down',[1.5,0]);await move('move',[1.5,2]);await move('move',[1.5,5]);await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.roads)>6);
  const before=await state();await page.waitForFunction(n=>Number(document.querySelector('#town').dataset.spriteFrames)>n+1,+before.spriteFrames,{timeout:10000});
  const during=await state();assert.equal(during.walkNetworkBuilds,initial.walkNetworkBuilds,'never rebuild graph during an uncommitted edit');assert.equal(during.walkers,initial.walkers);assert.notEqual(before.spritePositions,during.spritePositions,'existing residents do not freeze');
  assert.deepEqual(await saved(),plan);for(const p of JSON.parse(during.spritePositions))assert.ok(roads.some(r=>closest(p,r.a,r.b).distance<=.21),'resident only on previously committed walkway');
  await move('up');await page.waitForFunction(n=>Number(document.querySelector('#town').dataset.walkNetworkBuilds)>n,+initial.walkNetworkBuilds,{timeout:30000});const after=await state();
  assert.equal(after.animations,'0','new path must settle before new network is adopted');assert.equal(+after.walkNetworkBuilds,+initial.walkNetworkBuilds+1);
  const committed=await saved();assert.ok(committed.roads.length>roads.length);for(const p of JSON.parse(after.spritePositions))assert.ok(committed.roads.some(r=>closest(p,r.a,r.b).distance<=.21));
  assert.deepEqual(errors,[]);console.log(JSON.stringify({width,initial:initial.walkers,during:during.walkers,framesAdvanced:+during.spriteFrames-+before.spriteFrames,graphRebuilds:+after.walkNetworkBuilds-+initial.walkNetworkBuilds,after:after.walkers,roads:committed.roads.length}));await page.close()
 }
}finally{await browser.close();server.close()}
