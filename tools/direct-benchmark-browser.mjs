import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,acceptDownloads:true}),errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.log('pageerror:',e.message)});page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.addInitScript(()=>localStorage.setItem('sadies-direct-cage-v3','untouched sentinel'));
 await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/benchmark.html'+(process.env.FULL_BENCH?'':'?quick=1'),{waitUntil:'load'});
 await page.locator('#bench-start').tap();let last='';const started=Date.now();
 while(await page.locator('#bench-download').isDisabled()){assert.ok(Date.now()-started<360000,'benchmark exceeded six minutes');let s=await page.locator('#bench-status').textContent();if(s!==last){console.log(s);last=s}await page.waitForTimeout(1000)}
 const download=page.waitForEvent('download');await page.locator('#bench-download').tap();const file=await download, p=await file.path(),raw=await readFile(p,'utf8'),report=JSON.parse(raw);if(process.env.REPORT_PATH)await writeFile(process.env.REPORT_PATH,raw);
 console.log(JSON.stringify({complete:report.complete,seconds:report.seconds,quick:report.quick,town:report.town,warnings:report.warnings,stages:report.stages.map(s=>({name:s.name,frames:s.frames,seconds:s.seconds,modelMs:s.modelMs,io:s.io,median:s.metrics.cpuMs?.median,p95:s.metrics.cpuMs?.p95,triangles:s.metrics.triangles?.median}))}));
 assert.equal(report.complete,true,raw);assert.equal(report.stages.length,19);assert.equal(report.town.houses,43);assert.equal(report.town.rooms,490);assert.ok(report.stages[1].io.afterFirstDraw.uniqueTypedArrayBytes<5_000_000,'offscreen giant must not compile on cold neighborhood');assert.ok(report.stages[7].io.hitCount>0,'deferred tower remains pickable');assert.ok(report.stages[8].io.accepted>0,'bend changed plan');assert.ok(report.stages[9].io.accepted>0,'extrusion changed plan');assert.ok(report.stages[10].io.accepted>0,'height changed plan');assert.equal(report.stages[15].io.exactRoundTrip,true);assert.equal(report.stages[12].io.ready,true);
 assert.deepEqual(report.warnings,[]);assert.deepEqual(errors,[]);assert.equal(await page.evaluate(()=>localStorage.getItem('sadies-direct-cage-v3')),'untouched sentinel');assert.ok(!raw.includes('"anchor"')&&!raw.includes('"places"')&&!raw.includes('"cells"'));await page.close()
}finally{await browser.close();server.close()}
