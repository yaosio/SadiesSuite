import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';import {resolve,extname} from 'node:path';
import {emptyDirectPlan,loadDirectPlan} from '../packages/model/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'},server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true}),base='http://127.0.0.1:'+server.address().port+'/apps/workshop/';
try{
 for(const enabled of [false,true]){
  const page=await browser.newPage({viewport:{width:390,height:824},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('request',r=>{if(r.url().includes('/object-cover-study/'))requests.push(r.url())});
  const plan=loadDirectPlan({...emptyDirectPlan(42),nextPlace:2,places:[{id:'p0',kind:'house',anchor:[-2.5,-1.25],yaw:0,cells:Array.from({length:6},(_,i)=>[i%3,Math.floor(i/3)]),style:'villa',color:'cream',variant:0},{id:'p1',kind:'garden',asset:'oak-tree',anchor:[5.4,0],yaw:0,scale:1}]});
  await page.addInitScript(p=>localStorage.setItem('sadies-direct-cage-v3',JSON.stringify(p)),plan);
  if(enabled)await page.route('**/object-cover-study/**/*.gz*',async route=>{await new Promise(r=>setTimeout(r,route.request().url().includes('page-0.bin.gz')?350:1200));try{await route.continue()}catch{}});
  await page.goto(base+'toy.html?clay=1'+(enabled?'':'&storybook=0&storybook-interiors=0&storybook-nature=0'));
  await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
  if(enabled){const first=await page.locator('#town').evaluate(c=>({owners:c.dataset.natureMasterOwners,ready:c.dataset.artReady,geo:c.dataset.natureMasterSourceBytes}));assert.equal(first.owners,'1','first visible startup frame uses authored mesh');assert.equal(first.ready,'true')}
  const modes=await page.locator('#app-version').getAttribute('data-profile-version');
  if(enabled){assert.ok(modes.includes('Fondant')&&modes.includes('Interiors')&&modes.includes('Nature art'));await page.waitForFunction(()=>document.querySelector('#town').dataset.natureMasterOwners==='1'&&document.querySelector('#town').dataset.natureMasterPending==='0')}else assert.ok(!modes.includes('Fondant')&&!modes.includes('Interiors')&&!modes.includes('Nature art'));
  await page.mouse.move(195,412);await page.mouse.wheel(0,-650);await page.locator('#roof-view').tap();
  await page.waitForFunction(()=>document.querySelector('#town').dataset.interiorReady==='true'&&Number(document.querySelector('#town').dataset.interiorFade)>.95,{},{timeout:60000});
  if(enabled){await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.storybookObjects)>8&&document.querySelector('#town').dataset.storybookPending==='0',{},{timeout:60000});}
  const stats=await page.locator('#town').evaluate(c=>Object.fromEntries(['natureMasterOwners','natureMasterSourceBytes','natureMasterCoverBytes','storybookObjects','storybookSourceBytes','drawCalls','triangles','interiorPieces'].map(k=>[k,c.dataset[k]])));console.log(JSON.stringify({enabled,modes,stats,requests:requests.length,manifests:requests.filter(u=>u.includes('manifest.json')).length}));
  if(enabled){assert.equal(requests.filter(u=>u.includes('manifest.json')).length,1);assert.ok(+stats.natureMasterSourceBytes + +stats.natureMasterCoverBytes<=3*1024*1024)}else assert.equal(requests.length,0);
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-cage-v3'))),plan);
  await page.screenshot({path:resolve(root,'test-results/storybook-default-'+enabled+'.png')});assert.deepEqual(errors,[]);await page.close()
 }
}finally{await browser.close();server.close()}
