import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import {createServer} from 'node:http';import {readFile,mkdir} from 'node:fs/promises';import {fileURLToPath} from 'node:url';import {resolve,extname} from 'node:path';import {projectWorldPoint} from '../packages/camera/index.js';import {runtimeBrowserVersion} from './direct-browser-version.mjs';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'},server=createServer(async(req,res)=>{try{if(req.url==='/fixture'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas/></body>');return}const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true}),url='http://127.0.0.1:'+server.address().port,version=await runtimeBrowserVersion(root);
await mkdir(resolve(root,'test-results'),{recursive:true});
try{
 // Real editable Nature demonstration, same authored and discovered
 // recipes; close the loop, grow a new patch and undo it. Actual art
 // is resident before each screenshot, not a diagnostic-only gallery.
 for(const enabled of process.argv.includes('--stress-only')?[]:process.argv.includes('--enabled-only')?[true]:[false,true]){
  const width=412,height=824,page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1}),errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});page.on('request',r=>{if(r.url().includes('/object-cover-study/'))requests.push(r.url())});
  await page.addInitScript(()=>localStorage.setItem('sadies-direct-town-v3','ordinary-town-untouched'));
  await page.goto(url+'/apps/workshop/nature-town.html?example=nature-walk&nature-test=1&storybook=1'+(enabled?'&storybook-nature=1':''),{waitUntil:'load'});
  await page.waitForFunction(()=>window.natureLab?.().plan.places.length===21,{},{timeout:60000});
  if(enabled)await page.waitForFunction(()=>natureLab().ambient.natureMasterOwners>=10&&!natureLab().ambient.natureMasterPending&&natureLab().context.pending===0,{},{timeout:60000});
  else await page.waitForFunction(()=>natureLab().context.pending===0&&natureLab().ambient.texturesPending===0,{},{timeout:60000});
  await page.waitForTimeout(300);const a=await page.evaluate(()=>natureLab());assert.equal(a.plan.places.filter(p=>p.asset==='nature-patch').length,19);assert.ok(requests.length>0===enabled);if(enabled)assert.equal(a.ambient.natureMasterFailures,0);
  await page.screenshot({path:resolve(root,'test-results/storybook-nature-before-'+enabled+'.png')});
  console.log(JSON.stringify({enabled,before:{owners:a.ambient.natureMasterOwners,triangles:a.ambient.triangles,calls:a.ambient.drawCalls,source:a.ambient.natureMasterSourceBytes,cover:a.ambient.natureMasterCoverBytes,streamed:a.ambient.natureMasterStreamedBytes,assets:a.display.filter(p=>p.kind==='garden').map(p=>p.asset)}}));
  const cdp=await page.context().newCDPSession(page),rect={left:0,top:0,width,height},project=([x,z])=>projectWorldPoint(a.view,rect,[x,0,z]),touch=(type,pt)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pt?[{x:pt[0],y:pt[1],id:1}]:[]});
  await page.locator('[data-brush="path"]').tap();const s=project([-6,-1.5]),t=project([-6,-4]);await touch('touchStart',s);for(let i=1;i<=12;i++){await touch('touchMove',[s[0]+(t[0]-s[0])*i/12,s[1]+(t[1]-s[1])*i/12]);await page.waitForTimeout(30)}await touch('touchEnd');
  await page.waitForFunction(()=>natureLab().roads.some(r=>r.surface==='promenade')&&natureLab().context.pending===0,{},{timeout:60000});
  if(enabled)await page.waitForFunction(()=>!natureLab().ambient.natureMasterPending&&natureLab().ambient.natureMasterOwners>=10,{},{timeout:60000});
  const b=await page.evaluate(()=>natureLab());assert.ok(b.plan.roads.length>a.plan.roads.length);assert.ok(b.roads.filter(r=>r.surface==='promenade').length>=10);assert.equal(b.ambient.ambientSurfaces,1);assert.equal(b.display.filter(p=>p.natureGround==='park'&&['garden-fountain','birdbath'].includes(p.asset)).length,1);
  await page.waitForTimeout(350);await page.screenshot({path:resolve(root,'test-results/storybook-nature-after-'+enabled+'.png')});
  await page.locator('[data-brush="garden"]').tap();const open=project([1,7.4]);await page.touchscreen.tap(...open);await page.waitForFunction(()=>natureLab().plan.places.length===22&&natureLab().display.at(-1).asset!=='nature-patch',{},{timeout:15000});
  const c=await page.evaluate(()=>natureLab());assert.equal(c.plan.places.at(-1).asset,'nature-patch');await page.locator('#undo').tap();await page.waitForFunction(()=>natureLab().plan.places.length===21,{},{timeout:15000});assert.equal(await page.evaluate(()=>localStorage.getItem('sadies-direct-town-v3')),'ordinary-town-untouched');assert.deepEqual(errors,[]);if(enabled)assert.ok(b.ambient.natureMasterSourceBytes+b.ambient.natureMasterCoverBytes<=3*1024*1024);
  const v=await page.evaluate(()=>natureLab().view);await page.mouse.move(width/2,height*.52);await page.mouse.wheel(0,-Math.log(2.8/v.zoom)/.0015);await page.waitForFunction(()=>natureLab().view.zoom>=2.6,{},{timeout:20000});if(enabled)await page.waitForFunction(()=>!natureLab().ambient.natureMasterPending,{},{timeout:60000});await page.waitForTimeout(400);const close=await page.evaluate(()=>natureLab().ambient);await page.screenshot({path:resolve(root,'test-results/storybook-nature-close-'+enabled+'.png')});
  console.log(JSON.stringify({enabled,after:{owners:b.ambient.natureMasterOwners,triangles:b.ambient.triangles,calls:b.ambient.drawCalls,streamed:b.ambient.natureMasterStreamedBytes,assets:b.display.filter(p=>p.kind==='garden').map(p=>p.asset)},close:{calls:close.drawCalls,triangles:close.triangles,levels:close.natureMasterLevels,streamed:close.natureMasterStreamedBytes},requests:requests.length,errors}));await page.close()
 }
 if(!process.argv.includes('--walk-only')){
  // Real ordinary renderer with 217 independently checked placements,
  // all 31 legal assets, repeated masters, actual projected-error levels.
  // Simulated delay is only for this regression, not a physical FPS test.
  const page=await browser.newPage({viewport:{width:390,height:824},deviceScaleFactor:1,hasTouch:true,isMobile:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.route('**/object-cover-study/**/*.gz',async route=>{await new Promise(r=>setTimeout(r,110));try{await route.continue()}catch{}});
  await page.goto(url+'/fixture');
  const initialized=await page.evaluate(async(version)=>{
   const api=await import('/packages/model/index.js?v='+version),cam=await import('/packages/camera/index.js?v='+version),{createDirectView}=await import('/packages/view3d/direct-view.js?v='+version);
   const places=Array.from({length:217},(_,i)=>({id:'p'+i,kind:'garden',asset:api.GROWTH_ASSETS[i%31],anchor:[(i%15-7)*2.4,(Math.floor(i/15)-7)*2.4],scale:1,yaw:[0,Math.PI/2,Math.PI,-Math.PI/2][i%4]}));
   const plan=api.loadDirectPlan({...api.emptyDirectPlan(14),nextPlace:places.length,places}),render={...plan,places:plan.places.map((p,i)=>({...p,natureGround:['garden','wood','meadow','park'][i%4]}))};
   const views=[.32,.65,1.4,8].map(zoom=>cam.viewCommand(cam.initialView(),{type:'focus',x:0,z:0,height:.7,zoom,range:'direct'})),opts={allowInterior:false,allowOverview:false,allowCapture:true,animateEdits:false};
   const make=enabled=>createDirectView(document.querySelector('canvas'),{pixelRatioCap:1,animations:false,cacheOverview:false,coarseLive:false,lazyTemplates:true,natureMode:true,storybook:true,storybookNature:enabled});
   window.X={make,render,views,opts,away:cam.viewCommand(views[0],{type:'focus',x:200,z:200,height:.7,zoom:3.2,range:'direct'})};const rect=document.querySelector('canvas').getBoundingClientRect();return {places:plan.places.length,types:new Set(places.map(p=>p.asset)).size,width:rect.width,height:rect.height}
  },version);assert.deepEqual(initialized,{places:217,types:31,width:390,height:824});
  const rows=[];
  for(const enabled of process.argv.includes('--enabled-only')?[true]:[false,true]){
   await page.evaluate(async enabled=>{const x=X;x.a= x.make(enabled);await x.a.ready();x.a.draw(x.views[0],x.render,x.opts)},enabled);
   for(const i of process.argv.includes('--idle-only')?[0]:[0,1,2,3]){
    const row=await page.evaluate(async({i,enabled})=>{const {a,views,render,opts}=X;const v=views[i];a.draw(v,render,opts);const first=a.stats();const end=performance.now()+35000;let s;do{a.draw(v,render,opts);s=a.stats();if(!enabled&&s.texturesPending===0||enabled&&s.natureMasterOwners>0&&!s.natureMasterPending&&s.texturesPending===0)break;await new Promise(r=>setTimeout(r,35))}while(performance.now()<end);a.draw(v,render,opts);s=a.stats();const m=a.memoryStats();return {firstCalls:first.drawCalls,firstTriangles:first.triangles,calls:s.drawCalls,triangles:s.triangles,owners:s.natureMasterOwners,assets:s.natureMasterAssets,levels:s.natureMasterLevels,source:s.natureMasterSourceBytes,cover:s.natureMasterCoverBytes,streamed:s.natureMasterStreamedBytes,pending:s.natureMasterPending,failures:s.natureMasterFailures,memory:m.uniqueTypedArrayBytes}}, {i,enabled});
    assert.ok(row.calls>0&&row.triangles>0);if(enabled){assert.ok(row.owners>0);assert.equal(row.pending,0);assert.equal(row.failures,0);assert.ok(row.source+row.cover<=3*1024*1024);if(i===0)assert.equal(row.levels[0],31);if(i===3)assert.ok(row.levels[2]>20)}
    rows.push({enabled,i,...row});console.log(JSON.stringify({stage:{enabled,i,...row}}));await page.screenshot({path:resolve(root,'test-results/storybook-nature-stress-'+enabled+'-'+i+'.png')});
   }
   if(enabled&&!process.argv.includes('--idle-only')){
    // Immediately zoom out and back in, including newly exposed edges.
    // Complete old owner representation or resident coarse cover remains
    // while requests change; no empty district/canvas.
    const zoom=await page.evaluate(async()=>{const {a,render,views,opts}=X,rows=[],captures=[],canvas=document.querySelector('canvas');a.draw(views[0],render,opts);const before=canvas.toDataURL();for(const i of [2,1,0,3,0,2,0]){a.draw(views[i],render,opts);const screenshot=canvas.toDataURL(),s=a.stats();if(i===0)captures.push(screenshot);rows.push({i,calls:s.drawCalls,triangles:s.triangles,owners:s.natureMasterOwners,bytes:s.natureMasterSourceBytes+s.natureMasterCoverBytes});await new Promise(r=>setTimeout(r,25))}const pixels=async src=>{const i=new Image();i.src=src;await i.decode();const c=document.createElement('canvas');c.width=i.naturalWidth;c.height=i.naturalHeight;const ctx=c.getContext('2d');ctx.drawImage(i,0,0);return ctx.getImageData(0,0,c.width,c.height).data},ref=await pixels(before),color=new Set();for(let p=0;p<ref.length;p+=4*113)if(ref[p+3])color.add(ref[p]+','+ref[p+1]+','+ref[p+2]);if(color.size<8)throw Error('blank actual draw readback');const diffs=[];for(const src of captures){const p=await pixels(src);let sum=0,diff=0;for(let i=0;i<ref.length;i+=4){let delta=0;for(let k=0;k<4;k++)delta+=Math.abs(ref[i+k]-p[i+k]);sum+=delta;if(delta)diff++}diffs.push({fraction:diff/(ref.length/4),mean:sum/ref.length})}return {rows,diffs}});assert.ok(zoom.rows.every(r=>r.calls>0&&r.triangles>0&&r.owners>0&&r.bytes<=3*1024*1024));assert.ok(zoom.diffs.every(d=>d.fraction<.001&&d.mean<.01),JSON.stringify(zoom.diffs));console.log(JSON.stringify({rapidZoom:zoom}));
   }
   if(enabled){await page.evaluate(()=>{const {a,render,away,opts}=X;a.draw(away,render,opts)});await page.waitForTimeout(13200);const idle=await page.evaluate(()=>X.a.stats());assert.equal(idle.natureMasterOwners,0);assert.equal(idle.natureMasterSourceBytes,idle.natureMasterPermanentBytes);assert.equal(idle.natureMasterCoverBytes,0);assert.equal(idle.natureMasterPending,0);console.log(JSON.stringify({idle:{owners:idle.natureMasterOwners,source:idle.natureMasterSourceBytes,cover:idle.natureMasterCoverBytes,pending:idle.natureMasterPending}}))}
   await page.evaluate(()=>X.a.dispose());
  }
  assert.deepEqual(errors,[]);console.log(JSON.stringify({stress:initialized,rows,errors}));await page.close()
 }
}finally{await browser.close();server.close()}
