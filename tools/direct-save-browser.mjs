import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {createDirectEditor,emptyDirectPlan,loadDirectPlan,unpackDirectSave} from '../packages/model/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
try{
 const e=createDirectEditor(emptyDirectPlan(55));e.begin('building',[12,12]);e.end({tap:true});const fixture=e.snapshot(),page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1}),errors=[],key='sadies-direct-town-v3';page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(({key,fixture})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(fixture))},{key,fixture});
 await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html',{waitUntil:'load'});
 await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
 await page.locator('#new-town').tap();await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='0');await page.locator('#undo').tap();
 await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
 const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);assert.equal(saved[0],'DT3-packed-1');assert.deepEqual(loadDirectPlan(unpackDirectSave(saved)),fixture);
 await page.reload({waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
 assert.deepEqual(loadDirectPlan(unpackDirectSave(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key))),fixture);assert.deepEqual(errors,[]);
 await page.locator('#town-files-menu').tap();const downloading=page.waitForEvent('download');await page.locator('#town-save').tap();const download=await downloading;assert.match(download.suggestedFilename(),/^little-town-.*\.json$/);const bytes=await readFile(await download.path());assert.deepEqual(loadDirectPlan(JSON.parse(bytes)),fixture);
 await page.locator('#new-town').tap();await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='0');
 await page.locator('#town-open-file').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:bytes});await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='1');
 assert.deepEqual(loadDirectPlan(unpackDirectSave(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key))),fixture);
 await page.locator('#town-open-file').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"type":"bad"}')});await page.waitForFunction(()=>document.querySelector('#growth-note').textContent.includes('unchanged'));assert.deepEqual(loadDirectPlan(unpackDirectSave(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key))),fixture);
 await page.locator('#undo').tap();await page.waitForFunction(()=>document.querySelector('#town').dataset.houses==='0');assert.deepEqual(errors,[]);
 console.log('Actual production phone-sized browser: packed autosave, downloaded exact portable town, validated reopen, invalid file retained current town, exact Undo.');
}finally{await browser.close();server.close()}
