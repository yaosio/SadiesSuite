import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],headless:true});
try{
 await mkdir(resolve(root,'test-results'),{recursive:true});
 const baseline=await browser.newPage({viewport:{width:390,height:844},hasTouch:true}),optional=[];
 baseline.on('request',r=>{if(/direct-sprites|direct-walkers|character-sprite-atlas|actor-frame-cache|character-sprites/.test(r.url()))optional.push(r.url())});
 await baseline.goto(base+'?clay=1&direct-test',{waitUntil:'load'});await baseline.waitForFunction(()=>document.querySelector('#town').dataset.houses==='0');
 assert.deepEqual(optional,[],'normal town must not load any optional sprite resource');await baseline.close();

 for(const [width,height] of process.env.DESKTOP_ONLY?[[1280,800]]:process.env.PORTRAIT_ONLY?[[390,844]]:[[1280,800],[390,844]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<500,deviceScaleFactor:width<500?2:1}),errors=[],requests=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}});
  page.on('request',r=>{if(r.url().includes('character-sprites'))requests.push(r.url())});
  await page.goto(base+'?example=little-town&sprites=1&clay=1&ribbon=1&direct-test&storybook=1&storybook-nature=1'+(process.env.CACHE?'&sprite-cache=1':'&sprite-cache=0'),{waitUntil:'load'});
  await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.roads)>20,{},{timeout:90000});
  console.log('initial',await page.locator('#town').evaluate(e=>JSON.stringify({roads:e.dataset.roads,walkers:e.dataset.walkers,visible:e.dataset.spriteVisible,frames:e.dataset.spriteFrames})));
  const c=page.locator('#town');if(width<500){await page.mouse.move(width*.52,height*.5);await page.mouse.wheel(0,-400);await page.waitForTimeout(700);}
  await page.waitForFunction(()=>document.querySelector('#town').dataset.spriteReady==='true',{},{timeout:120000});
  await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.spriteVisible)>0,{},{timeout:120000});
  if(process.env.CACHE)await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.actorCacheHits)>=2,{},{timeout:120000});
  const a=await c.evaluate(e=>({...e.dataset}));
  await page.waitForTimeout(700);const b=await c.evaluate(e=>({...e.dataset}));
  assert.ok(Number(b.spriteFrames)>Number(a.spriteFrames));assert.notEqual(a.spritePositions,b.spritePositions);assert.notEqual(a.spriteFrameIds,b.spriteFrameIds);assert.equal(b.spriteDraws,'2');if(process.env.CACHE){assert.equal(b.actorCacheHit,'true');assert.equal(b.drawCalls,'3');assert.ok(Number(b.actorCacheBytes)<=24*1024*1024)}assert.equal(requests.length,1);assert.ok(Number(b.spriteCats)+Number(b.spritePeople)===Number(b.spriteVisible));
  await page.evaluate(()=>window.spriteLabPause=true);const capture=async name=>writeFile(resolve(root,'test-results/'+name+'-'+width+'.png'),Buffer.from((await page.evaluate(()=>spriteLabCapture())).split(',')[1],'base64'));await capture(process.env.CACHE?'sprite-cache':'sprite-town');
  console.log(JSON.stringify({width,height,cats:b.spriteCats,people:b.spritePeople,walkers:b.walkers,visible:b.spriteVisible,draws:b.spriteDraws,frameIds:b.spriteFrameIds,triangles:b.triangles,normalDraws:b.drawCalls,requests:requests.length,builds:b.walkNetworkBuilds,cacheHits:b.actorCacheHits,cacheBytes:b.actorCacheBytes,errors}));
  // Camera turning changes the view, not the topology, or saved authored paths.
  const oldBuilds=b.walkNetworkBuilds;await page.locator('#turn').click();await page.waitForTimeout(500);
  const turned=await c.evaluate(e=>({...e.dataset}));assert.equal(turned.walkNetworkBuilds,oldBuilds);
  await capture(process.env.CACHE?'sprite-cache-turned':'sprite-turned');if(width>=500){await page.mouse.move(width*.47,height*.57);await page.mouse.wheel(0,-650);await page.waitForTimeout(700);await capture('sprite-close')}assert.deepEqual(errors,[]);await page.close()
 }
}finally{await browser.close();server.close()}
