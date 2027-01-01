import {chromium} from 'playwright-core';
import {readFile} from 'node:fs/promises';import {createServer} from 'node:http';import {resolve,extname} from 'node:path';import {fileURLToPath} from 'node:url';import assert from 'node:assert/strict';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),base=process.env.BASELINE_ROOT;
const roots=base?[['base',resolve(base)],['optimized',root]]:[['optimized',root]],mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const [,key,...names]=new URL(req.url,'http://localhost').pathname.split('/'),dir=roots.find(([k])=>k===key)?.[1],p=resolve(dir,names.join('/'));if(!p.startsWith(dir+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]??'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],headless:true});
try{
 const rows={};for(const [variant] of roots){const page=await browser.newPage({viewport:{width:412,height:824},deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('http://127.0.0.1:'+server.address().port+'/'+variant+'/apps/workshop/hierarchy-lab.html?test&fixed&room=park&codec=1&spatial=1&single-shadow=1&span=130');
 await page.waitForFunction(()=>window.hierarchyLab?.().settled&&hierarchyLab().pending===0,{},{timeout:90000});
 const samples=await page.evaluate(async()=>{const out=[];for(const [span,mode] of [[130,'adaptive'],[45,'adaptive'],[17,'adaptive'],[8,'adaptive'],[3,'full'],[8,'adaptive'],[130,'adaptive']]){
  await hierarchyTest.set({span,mode,yaw:.65,pitch:.64,shadows:true});
  const a=[];for(const yaw of [.65,.73,.81,.89,.97,1.05,.97,.89,.81,.73,.65]){const s=await hierarchyTest.set({yaw});a.push({triangles:s.triangles,calls:s.calls,bytes:s.residentBytes,selection:s.selectionMs,submit:s.submitMs,cpu:s.cpuMs,queued:s.instanceUploadBytes,range:s.instanceUploadRanges,newBatches:s.instanceNewBatches,reactivated:s.instanceReactivatedBatches})}out.push({span,mode,a})}return out});
 assert.deepEqual(errors,[]);rows[variant]=samples;
 for(const {span,mode,a} of samples){const med=k=>a.map(s=>s[k]).sort((a,b)=>a-b)[5];console.log(JSON.stringify({variant,span,mode,triangles:a[0].triangles,calls:a[0].calls,peakBytes:Math.max(...a.map(s=>s.bytes)),cpu:med('cpu'),selection:med('selection'),submit:med('submit'),queued:a.reduce((s,v)=>s+(v.queued??0),0),reactivated:a.reduce((s,v)=>s+(v.reactivated??0),0),newBatches:a.reduce((s,v)=>s+(v.newBatches??0),0)}))}
 await page.close()}
 if(base)for(let i=0;i<rows.base.length;i++){assert.deepEqual(rows.base[i].a.map(s=>[s.triangles,s.calls]),rows.optimized[i].a.map(s=>[s.triangles,s.calls]))}
 console.log('PASS matched camera path; triangles and calls unchanged')
}finally{await browser.close();server.close()}
