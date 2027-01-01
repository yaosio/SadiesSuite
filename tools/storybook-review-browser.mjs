import {chromium} from 'playwright-core';import {readFile,mkdir} from 'node:fs/promises';import {createServer} from 'node:http';import {resolve,extname} from 'node:path';import {fileURLToPath} from 'node:url';import assert from 'node:assert/strict';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]??'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/apps/workshop/';
const registry=JSON.parse(await readFile(resolve(root,'content/storybook-assets/review-scenes.json'))),key=process.argv.find(q=>q.startsWith('--scene='))?.split('=')[1]??'reading',spec=registry[key];assert.ok(spec,'unknown review scene');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],headless:true});
const capture=(p,n)=>p.screenshot({path:resolve(root,'test-results/'+key+'-'+n+'.png')});
try{await mkdir(resolve(root,'test-results'),{recursive:true});const p=await browser.newPage({viewport:{width:1000,height:760},deviceScaleFactor:1}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error'||m.text().includes('INVALID_'))errors.push(m.text())});
 async function gallery(id){await p.goto(base+'greenhouse-lab.html?asset='+id+'&batch='+spec.revision);await p.waitForFunction(q=>window.greenhouseStats?.().asset===q,id);await p.waitForTimeout(120);let s=await p.evaluate(()=>greenhouseStats());assert.ok(s.triangleCount>0);return s}
 let s=await gallery(spec.scene);console.log('Gallery',JSON.stringify(s));await capture(p,'gallery');const b=await p.locator('canvas').boundingBox();await p.mouse.move(b.x+b.width/2,b.y+b.height/2);await p.mouse.down();await p.mouse.move(b.x+b.width/2+425,b.y+b.height/2+15,{steps:10});await p.mouse.up();await p.waitForTimeout(150);await capture(p,'gallery-back');
 await p.setViewportSize({width:412,height:824});
 for(const id of spec.assets){await gallery(spec.assetAliases?.[id]??id);await capture(p,id)}
 // Catalog versions of approved hero objects use aliases, leaving original hero and plaza URLs intact.
 for(const id of Object.keys(spec.assetAliases??{})){const hero=await gallery(id);assert.equal(hero.finish,'original');assert.ok(hero.triangleCount>0)}
 assert.deepEqual(errors,[]);await p.close();
 if(process.argv.includes('--gallery-only'))console.log('PASS gallery + '+spec.assets.length+' individual model views');else {
 const results=[];
 for(const [name,flags] of [['exact',''],['parts','&parts=1']]){
  const q=await browser.newPage({viewport:{width:412,height:824},deviceScaleFactor:1}),err=[];q.on('pageerror',e=>err.push(e.message));q.on('console',m=>{if(m.type()==='error'||m.text().includes('INVALID_'))err.push(m.text())});
  await q.goto(base+'hierarchy-lab.html?room='+key+'&test&fixed&span=3&codec=1&spatial=1&single-shadow=1'+flags);
  await q.waitForFunction(()=>window.hierarchyLab?.().settled&&!hierarchyLab().pending,{},{timeout:90000});await q.addStyleTag({content:'header,footer{display:none!important}'});
  for(const [span,mode] of [[3,'full'],[17,'adaptive'],[130,'adaptive']]){
   const s=await q.evaluate(v=>hierarchyTest.set(v),{span,mode,yaw:.65,pitch:.64,shadows:true});
   assert.equal(s.assetTypes,spec.types);assert.equal(s.objectsPerPlacement,spec.objects);assert.ok(s.settled);assert.equal(s.fineRepresentation,name==='exact'?'exact-leaves':'reusable-parts');assert.ok(s.codecActive);
   const row={name,span,mode,triangles:s.triangles,calls:s.calls,bytes:s.residentBytes,streamed:s.streamedBytes,visible:s.visible,fullEquivalent:s.fullEquivalent,selection:s.selectionMs,submit:s.submitMs};results.push(row);console.log(JSON.stringify(row));await capture(q,name+'-'+span);
  }assert.deepEqual(err,[]);await q.close();
 }
 for(let i=0;i<3;i++)assert.equal(results[i].triangles,results[i+3].triangles);
 // Vertex-colored masters need the ordinary exact fallback when the
 // experimental shared fine-source representation assumes one color.
 if(spec.vertexColored){const q=await browser.newPage({viewport:{width:412,height:824},deviceScaleFactor:1}),err=[];q.on('pageerror',e=>err.push(e.message));
  await q.goto(base+'hierarchy-lab.html?room='+key+'&test&fixed&span=3&codec=1&spatial=1&single-shadow=1&portable=1&multi=1');
  await q.waitForFunction(()=>window.hierarchyLab?.().settled&&!hierarchyLab().pending,{},{timeout:90000});
  const s=await q.evaluate(()=>hierarchyTest.set({span:3,mode:'full',yaw:.65,pitch:.64,shadows:true}));assert.equal(s.fineRepresentation,'exact-leaves');assert.ok(s.portableError?.includes('vertex-colored'));assert.ok(s.multiDrawError?.includes('vertex-colored'));assert.equal(s.triangles,results[0].triangles);assert.deepEqual(err,[]);await q.close();
 }
 console.log('PASS '+spec.assets.length+' art masters, actual gallery and '+(spec.side**2*spec.objects)+'-object stress fixture')}
}finally{await browser.close();server.close()}
