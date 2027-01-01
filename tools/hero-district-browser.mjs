import {chromium} from 'playwright-core';
import {readFile,writeFile,mkdir} from 'node:fs/promises';import {createServer} from 'node:http';import {resolve,extname} from 'node:path';import {fileURLToPath} from 'node:url';import assert from 'node:assert/strict';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]??'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/apps/workshop/';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],headless:true});
try{
 await mkdir(resolve(root,'test-results'),{recursive:true});const results=[];
 const page=await browser.newPage({viewport:{width:1000,height:700},deviceScaleFactor:1}),errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
 for(const asset of ['park-gazebo','garden-fountain','flower-stall','storybook-cottage','storybook-shop','garden-bench']){await page.goto(base+'greenhouse-lab.html?asset='+asset);await page.waitForFunction(()=>window.greenhouseStats?.().triangleCount>0);const s=await page.evaluate(()=>greenhouseStats());assert.ok(s.sourceParts>5);await page.waitForTimeout(100);await page.screenshot({path:resolve(root,'test-results/hero-'+asset+'.png')});console.log(asset,s)}
 for(const [width,height] of [[1000,700],[378,673]]){
  await page.setViewportSize({width,height});await page.goto(base+'hierarchy-lab.html?mixed&test&fixed');await page.waitForFunction(()=>window.hierarchyLab?.().settled&&!hierarchyLab().pending,{},{timeout:90000});const start=await page.evaluate(()=>hierarchyLab());assert.equal(start.objects,25);assert.equal(start.objectsPerPlacement,10);assert.equal(start.assetTypes,7);assert.ok(start.triangles<start.fullEquivalent*.7);await page.addStyleTag({content:'header,footer{display:none!important}'});
  for(const [span,mode] of [[130,'adaptive'],[45,'adaptive'],[17,'adaptive'],[8,'adaptive'],[8,'full'],[3,'full'],[130,'full'],[130,'adaptive']]){
   const s=await page.evaluate(q=>hierarchyTest.set(q),{span,mode,shadows:false});assert.ok(s.settled);const summary={width,span,mode,triangles:s.triangles,calls:s.calls,resident:s.residentBytes,visible:s.visible,actual:s.frontier.length,visibleTarget:s.visibleTargetNodes,fine:s.fineLoaded,fineTotal:s.fineTotal,selection:s.selectionMs,cpu:s.cpuMs,streamed:s.streamedBytes};results.push(summary);console.log(JSON.stringify(summary));if(mode==='adaptive'&&[130,17,8].includes(span))await page.screenshot({path:resolve(root,'test-results/district-'+width+'-'+span+'.png')});
  }
  assert.ok(results.filter(s=>s.width===width&&s.span===8&&s.mode==='full').every(s=>s.fine<s.fineTotal));
 }
 const close=[];
 for(const eager of [true,false]){await page.setViewportSize({width:378,height:673});await page.goto(base+'hierarchy-lab.html?mixed&test&fixed&span=3'+(eager?'&eager':''));await page.waitForFunction(()=>window.hierarchyLab?.().settled&&!hierarchyLab().pending,{},{timeout:90000});const s=await page.evaluate(()=>hierarchyTest.set({mode:'full',shadows:false}));close.push(s);await page.addStyleTag({content:'header,footer{display:none!important}'});await page.screenshot({path:resolve(root,'test-results/district-cold-'+eager+'.png')});console.log('COLD CLOSE',JSON.stringify({eager,fine:s.fineLoaded,triangles:s.triangles,calls:s.calls,resident:s.residentBytes,streamed:s.streamedBytes}))}
 assert.equal(close[0].triangles,close[1].triangles);assert.equal(close[0].calls,close[1].calls);assert.ok(close[1].residentBytes<close[0].residentBytes);assert.ok(close[1].fineLoaded<close[0].fineLoaded);
 assert.deepEqual(errs,[]);await writeFile(resolve(root,'test-results/hero-district.json'),JSON.stringify(results,null,2));console.log('PASS 6 heroes, 2 district viewports');
}finally{await browser.close();server.close()}
