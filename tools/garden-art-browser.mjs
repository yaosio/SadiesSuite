import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],headless:true});
try{
 await mkdir(resolve(root,'test-results'),{recursive:true});
 for(const [width,height,full] of [[1280,800,false],[412,824,false],[1280,800,true]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,deviceScaleFactor:1}),errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(()=>localStorage.setItem('sadies-direct-town-v3','untouched'));
  await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/garden-art.html?test'+(full?'&full':''),{waitUntil:'load'});
  await page.waitForFunction(()=>window.gardenArt?.().frames>0&&window.gardenArt().pendingTextures===0,{},{timeout:60000});
  await page.waitForTimeout(350);
  const a=await page.evaluate(()=>gardenArt());assert.equal(a.selection,'garden');assert.ok(a.triangles>10000);if(!full)assert.equal(a.loadedClose,0);
  await page.screenshot({path:resolve(root,'test-results/garden-art-'+width+(full?'-full':'')+'.png')});
  if(!full){
   for(const id of ['orchard-apple','daisy-meadow','lavender-bunch','hydrangea-shrub','garden-trellis','lily-pond','garden-birdhouse','woodland-fern','creeping-thyme','garden-stepping-stones']){
    const frame=(await page.evaluate(()=>gardenArt())).frames;await page.locator('#asset').selectOption(id);await page.waitForFunction(([id,frame])=>gardenArt().selection===id&&gardenArt().detailReady&&gardenArt().frames>frame,[id,frame]);if(width===1280)await page.screenshot({path:resolve(root,'test-results/garden-art-'+id+'.png')});
   }
   await page.locator('#asset').selectOption('garden');const before=await page.evaluate(()=>gardenArt().view.yaw);await page.locator('#turn').tap();assert.notEqual((await page.evaluate(()=>gardenArt())).view.yaw,before);
   const z=await page.evaluate(()=>gardenArt().view.zoom),cdp=await page.context().newCDPSession(page),cx=width/2,cy=height/2,dispatch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))});
   await dispatch('touchStart',[[cx-26,cy],[cx+26,cy]]);await dispatch('touchMove',[[cx-44,cy],[cx+44,cy]]);await dispatch('touchEnd',[]);await page.waitForFunction(z=>gardenArt().view.zoom>z,z);
  }
  assert.equal(await page.evaluate(()=>localStorage.getItem('sadies-direct-town-v3')),'untouched');assert.deepEqual(errors,[]);console.log(JSON.stringify({width,height,full,...a,errors}));await page.close()
 }
}finally{await browser.close();server.close()}
