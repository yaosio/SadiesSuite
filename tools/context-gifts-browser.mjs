import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {emptyDirectPlan,loadDirectPlan,unpackDirectSave} from '../packages/model/index.js';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.json':'application/json'},server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],headless:true});
const url='http://127.0.0.1:'+server.address().port+'/apps/workshop/nature-town.html';
try{
 for(const [width,height] of process.env.PORTRAIT_ONLY?[[390,824]]:process.env.DESKTOP_ONLY?[[1180,800]]:[[1180,800],[390,824]]){
  const touch=width<500,rect={left:0,top:0,width,height};
  async function launch(key,plan,query){
   const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
   await page.addInitScript(({key,plan})=>{if(!sessionStorage.getItem('seeded:'+key)){localStorage.setItem(key,JSON.stringify(plan));sessionStorage.setItem('seeded:'+key,'1')}},{key,plan});
   await page.goto(url+'?nature-test=1&'+(process.env.PRODUCTION_SAVE==='1'?'':'direct-test=1&')+'discover=1&storybook=1&storybook-nature=1&'+query);await page.waitForFunction(()=>window.natureLab?.()&&document.querySelector('#town').dataset.artReady==='true'&&document.querySelector('#town').dataset.houses!==undefined);
   const cdp=touch?await page.context().newCDPSession(page):null;
   const project=async p=>projectWorldPoint((await page.evaluate(()=>natureLab().view)),rect,[p[0],0,p[1]]);
   const point=async(type,p)=>{let xy=p?await project(p):null;if(xy)assert.ok(xy[0]>0&&xy[0]<width&&xy[1]>0&&xy[1]<height,JSON.stringify({p,xy,width,height}));if(touch)await cdp.send('Input.dispatchTouchEvent',{type:({down:'touchStart',move:'touchMove',up:'touchEnd'})[type],touchPoints:xy?[{x:xy[0],y:xy[1],id:1}]:[]});else{if(xy)await page.mouse.move(...xy);if(type==='down')await page.mouse.down();if(type==='up')await page.mouse.up()}};
   const tap=async p=>{const xy=await project(p);if(touch)await page.touchscreen.tap(...xy);else await page.mouse.click(...xy)};
   return {page,errors,project,point,tap,choose:id=>page.locator('[data-brush='+id+']')[touch?'tap':'click'](),saved:()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key).then(unpackDirectSave).then(loadDirectPlan)};
  }
  if(!process.env.RACE_ONLY){
   const key='sadies-direct-nature-discover-curious-v4',a=await launch(key,emptyDirectPlan(12),'curious=1'),{page,point,choose,saved}=a;
   await page.mouse.move(width/2,height/2);await page.mouse.wheel(0,1450);await page.waitForTimeout(350);await choose('path');
   await point('down',[-26,0]);for(const x of [-18,-9,0,9,18,26])await point('move',[x,0]);assert.equal((await saved()).places.length,0);await point('up');
   await page.waitForFunction(()=>natureLab().plan.places.filter(p=>p.kind==='house').length>=3,{},{timeout:60000});
   const p=await saved(),hs=p.places.filter(v=>v.kind==='house'),gs=p.places.filter(v=>v.kind==='garden');
   assert.equal(hs.length,4);assert.equal(gs.length,2);assert.ok(hs.every(h=>h.cells.length>=2&&p.roads.some(r=>r.id===h.link&&r.autoFor.includes(h.id))));
   await page.waitForFunction(()=>Number(document.querySelector('#town').dataset.committedPathGrowth)===0&&Number(document.querySelector('#town').dataset.houses)===4,{},{timeout:60000});
   await page.locator('#undo')[touch?'tap':'click']();await page.waitForFunction(()=>natureLab().plan.roads.length===0);assert.deepEqual(await saved(),emptyDirectPlan(12));assert.deepEqual(a.errors,[]);
   console.log('NATIVE_GIFTS',JSON.stringify({width,houses:hs.map(p=>p.cells.length),gardens:gs.length,roads:p.roads.length,undo:true}));await page.close();
  }
  if(!process.env.GIFTS_ONLY){
   const key='sadies-direct-nature-race-discover-pull-v3',plan=JSON.parse(await readFile(resolve(root,'content/examples/nature-race-v1.json'),'utf8')),a=await launch(key,plan,'example=nature-race&pull=1&sprites=1'),{page,point,choose,tap}=a;
   await choose('path');await point('down',[-6,-.3]);await point('move',[-6,-1]);await point('move',[-6,-2]);await point('up');await page.waitForFunction(()=>natureLab().ambient.ambientCars===4,{},{timeout:60000});
   await choose('garden');for(const [i,p] of [[-2,0],[2,0],[0,6],[2.1,6]].entries()){await tap(p);await page.waitForFunction(n=>natureLab().plan.places.length===n,plan.places.length+i+1,{timeout:30000})}
   await page.waitForFunction(n=>{const d=natureLab();return d.context.pending===0&&d.ambient.ambientCars===4&&d.display.slice(n).length===4&&d.display.slice(n).every(p=>p.asset!=='nature-patch')},plan.places.length,{timeout:60000});const d=await page.evaluate(()=>natureLab()),props=d.display.slice(plan.places.length).map(p=>p.asset),assets=new Set(['race-barrier','race-start-totem','spectator-stand','ticket-kiosk']);
   assert.ok(props.every(p=>assets.has(p)),JSON.stringify({props,authored:d.plan.places.slice(plan.places.length),activities:d.context.activityTypes}));assert.ok(props.slice(0,2).every(p=>['race-barrier','race-start-totem'].includes(p)));assert.deepEqual(d.context.activityTypes,['race']);assert.deepEqual(a.errors,[]);console.log('NATIVE_VENUE',JSON.stringify({width,props,cars:d.ambient.ambientCars,activities:d.context.activityTypes}));
   if(process.env.RELOAD==='1'){
    if(process.env.PRODUCTION_SAVE==='1'){const packed=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);assert.ok(Array.isArray(packed)&&packed.length===7&&packed[6].version===1,'actual packed production autosave contains paired checkpoint')};const before=await a.saved(),projection=d.roads.map(r=>[r.id,r.surface,r.activityId??null]);await page.reload();
    await page.waitForFunction(()=>window.natureLab?.()&&document.querySelector('#town').dataset.artReady==='true'&&document.querySelector('#town').dataset.houses!==undefined&&natureLab().context.pending===0,{},{timeout:60000});
    const reloaded=await page.evaluate(()=>natureLab());assert.deepEqual(await a.saved(),before,'authored save survives reload exactly');
    console.log('RELOADED_VENUE',JSON.stringify({width,before:d.context.activityTypes,after:reloaded.context.activityTypes,cars:reloaded.ambient.ambientCars,roadCount:reloaded.roads.length}));
    assert.deepEqual(reloaded.context.activityTypes,['race'],'a previously established venue must not change on reload');
    assert.deepEqual(reloaded.roads.map(r=>[r.id,r.surface,r.activityId??null]),projection,'settled road projection survives reopening');
    assert.deepEqual(reloaded.display.slice(plan.places.length).map(p=>p.asset),props);
    if(process.env.PRODUCTION_SAVE==='1'){
     await page.locator('#new-town')[touch?'tap':'click']();await page.waitForFunction(()=>natureLab().plan.roads.length===0);
     await page.locator('#undo')[touch?'tap':'click']();await page.waitForFunction(()=>natureLab().context.pending===0&&natureLab().ambient.ambientCars===4,{},{timeout:60000});
     const undone=await page.evaluate(()=>natureLab());assert.deepEqual(await a.saved(),before);assert.deepEqual(undone.roads.map(r=>[r.id,r.surface,r.activityId??null]),projection);assert.deepEqual(undone.context.activityTypes,['race']);console.log('NATIVE_DISCOVERY_UNDO',JSON.stringify({width,exact:true,cars:undone.ambient.ambientCars}));
    }assert.deepEqual(a.errors,[]);
   }await page.close();
  }
 }
}finally{await browser.close();server.close()}
