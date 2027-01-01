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
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,deviceScaleFactor:1}),errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(()=>localStorage.setItem('sadies-direct-town-v3','ordinary-town-untouched'));
  await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/nature-town.html?example=nature-walk&nature-test=1',{waitUntil:'load'});
  await page.waitForFunction(()=>window.natureLab?.().plan.places.length===21,{},{timeout:60000});
  await page.waitForTimeout(700);const a=await page.evaluate(()=>natureLab());console.log('initial',width,a.plan.places.length,a.roads.map(r=>r.surface??'trail'),a.display.filter(p=>p.kind==='garden').map(p=>p.asset));
  await page.screenshot({path:resolve(root,'test-results/nature-before-'+width+'.png')});
  const cdp=await page.context().newCDPSession(page),rect={left:0,top:0,width,height},project=([x,z])=>projectWorldPoint(a.view,rect,[x,0,z]),touch=(type,pt)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pt?[{x:pt[0],y:pt[1],id:1}]:[]});
  await page.locator('[data-brush="path"]').tap();const s=project([-6,-1.5]),t=project([-6,-4]);await touch('touchStart',s);for(let i=1;i<=12;i++){await touch('touchMove',[s[0]+(t[0]-s[0])*i/12,s[1]+(t[1]-s[1])*i/12]);await page.waitForTimeout(35)}await touch('touchEnd');
  await page.waitForFunction(()=>natureLab().roads.some(r=>r.surface==='promenade')&&natureLab().context.pending===0,{},{timeout:60000});
  const b=await page.evaluate(()=>natureLab());assert.ok(b.plan.roads.length>a.plan.roads.length);assert.ok(b.roads.filter(r=>r.surface==='promenade').length>=10);assert.equal(b.ambient.ambientSurfaces,1);assert.equal(b.display.filter(p=>p.natureGround==='park'&&['garden-fountain','birdbath'].includes(p.asset)).length,1);assert.equal(b.plan.places.filter(r=>r.asset==='nature-patch').length,19);
  await page.waitForTimeout(500);await page.screenshot({path:resolve(root,'test-results/nature-after-'+width+'.png')});
  // Paint new Nature in an open area, then undo it. The underlying save
  // is still an authored patch, not the output of a recipe.
  await page.locator('[data-brush="garden"]').tap();const open=project([1,7.4]);await page.touchscreen.tap(...open);await page.waitForFunction(()=>natureLab().plan.places.length===22&&natureLab().display.at(-1).asset!=='nature-patch',{},{timeout:15000});
  const c=await page.evaluate(()=>natureLab());assert.equal(c.plan.places.at(-1).asset,'nature-patch');assert.notEqual(c.display.at(-1).asset,'nature-patch');
  await page.locator('#undo').tap();await page.waitForFunction(()=>natureLab().plan.places.length===21,{},{timeout:15000});
  assert.equal(await page.evaluate(()=>localStorage.getItem('sadies-direct-town-v3')),'ordinary-town-untouched');assert.deepEqual(errors,[]);
  console.log(JSON.stringify({width,roads:a.plan.roads.length+'→'+b.plan.roads.length,promenades:b.roads.filter(r=>r.surface==='promenade').length,nature:c.display.at(-1).asset,context:b.context,errors}));await page.close()
 }
}finally{await browser.close();server.close()}
