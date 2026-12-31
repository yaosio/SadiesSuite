import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {createDirectEditor,emptyDirectPlan,packDirectSave,unpackDirectSave,loadDirectPlan} from '../packages/model/index.js';
const root=resolve(process.env.SUITE_ROOT??fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
try{
 for(const n of JSON.parse(process.env.MEMORY_COUNTS??'[0,200,1000]')){
 const e=createDirectEditor(emptyDirectPlan(12345));for(let i=0;i<n;i++){e.begin('building',[-220+(i%20)*23,-220+Math.floor(i/20)*9]);e.end({tap:true})}
 const plan=e.snapshot(),packed=packDirectSave(plan);assert.deepEqual(loadDirectPlan(unpackDirectSave(packed)),plan);
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(p=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(p)),plan);
 await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test&no-atlas',{waitUntil:'load'});
 await page.waitForFunction(n=>document.querySelector('#town').dataset.houses===String(n),n,{timeout:60000});
 if(n){await page.locator('#home').tap();await page.waitForFunction(()=>document.querySelector('#town').dataset.cachedOverview==='true',{},{timeout:60000});}
 await page.waitForTimeout(800);
 const cdp=await ctx.newCDPSession(page);await cdp.send('Performance.enable');await cdp.send('HeapProfiler.collectGarbage');const res=await cdp.send('Performance.getMetrics');
 const stats=await page.locator('#town').evaluate(e=>({...e.dataset}));
 assert.deepEqual(errors,[]);console.log(JSON.stringify({n,bytes:Buffer.byteLength(JSON.stringify(plan)),packedBytes:Buffer.byteLength(JSON.stringify(packed)),heap:res.metrics.filter(x=>x.name.startsWith('JSHeap')),draws:stats.drawCalls,chunks:stats.chunks,templates:stats.templates,geometry:stats.geometryCache,interior:stats.interiorBusy}));
 await ctx.close();
 }
}finally{await browser.close();server.close()}
