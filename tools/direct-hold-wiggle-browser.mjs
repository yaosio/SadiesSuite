import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {loadDirectPlan,directWorld,createDirectEditor,emptyDirectPlan} from '../packages/model/index.js';
import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
try{
 const plain=loadDirectPlan({...emptyDirectPlan(41),nextPlace:1,places:[{id:'p0',kind:'house',anchor:[0,0],yaw:0,style:'cottage',color:'cream',variant:0,cells:[[0,0]]}]});
 const e=createDirectEditor(emptyDirectPlan(41));e.begin('path',[-8,0]);e.extend([0,0]);e.extend([8,0]);e.end();e.begin('building',[-2,3]);e.end({tap:true});const linked=e.snapshot();assert.ok(linked.places[0].link);
 for(const [width,height,town,reducedMotion] of [[1180,800,plain,'no-preference'],[390,844,linked,'no-preference'],[390,844,linked,'reduce']]){
 const page=await browser.newPage({viewport:{width,height},isMobile:width<500,hasTouch:width<500,deviceScaleFactor:1,reducedMotion}),errors=[],touching=width<500;
 page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(t=>localStorage.setItem('sadies-direct-test-v3',JSON.stringify(t)),town);
 await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test&clay=1&realShadow=1',{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
 const canvas=page.locator('#town'),read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-direct-test-v3'))),cdp=touching?await page.context().newCDPSession(page):null;
 await page.locator('#home').click();await page.locator('[data-brush=shape]').click();await page.waitForTimeout(300);
 const initial=JSON.parse(await canvas.getAttribute('data-view')),h=town.places[0],q=directWorld(h,0,0),at=projectWorldPoint(initial,{left:0,top:0,width,height},[q[0],2.45,q[1]]);
 const down=async()=>{if(touching)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:at[0],y:at[1],id:1}]});else{await page.mouse.move(...at);await page.mouse.down()}},up=async()=>{if(touching)await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});else await page.mouse.up()};
 const saved=await read();await page.evaluate(()=>{const c=document.querySelector('#town');window.pulses=[];new MutationObserver(()=>{const value=Number(c.dataset.shapePulse);if(Number.isFinite(value))window.pulses.push([performance.now(),value,c.dataset.shapeGrip])}).observe(c,{attributeFilter:['data-shape-pulse']})});
 await down();await page.waitForFunction(()=>document.querySelector('#town').dataset.shapeGrip==='clay');await page.waitForTimeout(650);assert.deepEqual(await read(),saved);
 const pulses=await page.evaluate(()=>window.pulses);if(reducedMotion==='reduce')assert.ok(pulses.every(p=>p[1]===0));else{assert.ok(pulses.some(p=>p[1]<-.04),JSON.stringify(pulses));assert.equal(Number(await canvas.getAttribute('data-shape-pulse')),0);console.log('hold pulse',width,!!h.link,pulses.length,Math.min(...pulses.map(p=>p[1])),Math.max(...pulses.map(p=>p[1])))}
 await up();await page.waitForTimeout(100);assert.deepEqual(await read(),saved);
 assert.deepEqual(errors,[]);console.log('native hold, unchanged save',width,reducedMotion);await page.close()
 }
}finally{await browser.close();server.close()}
