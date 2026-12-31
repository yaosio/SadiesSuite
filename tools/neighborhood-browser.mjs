import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {floorFrame,cameraFrame,initialView,viewCommand} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{let p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+'/'))throw Error('bad');if(req.url.endsWith('/'))p=resolve(p,'index.html');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
const url='http://127.0.0.1:'+server.address().port+'/apps/workshop/',errors=[];

try{
 const page=await browser.newPage({viewport:{width:1100,height:750},isMobile:false,deviceScaleFactor:1});
 page.on('pageerror',e=>errors.push(e.message));await page.goto(url+'toy-legacy.html',{waitUntil:'load'});
 await page.locator('#reroll').click();
 await page.mouse.click(550,375);
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-toy-town-v1')??'[]').filter(c=>c.kind==='path').length===3&&document.querySelector('#town').getAttribute('aria-busy')==='false');
 const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('sadies-toy-town-v1')));
 const street=await save();assert.equal(street.filter(c=>!c.kind&&c.y===0).length,2);assert.equal(street.filter(c=>c.kind==='garden').length,2);
 await page.mouse.move(550,375);await page.mouse.wheel(0,160);await page.waitForTimeout(350);
 await page.screenshot({path:resolve(root,'test-results/coherent-street.png')});
 await page.locator('#undo').click();await page.waitForFunction(()=>JSON.parse(localStorage.getItem('sadies-toy-town-v1')).length===0&&document.querySelector('#town').getAttribute('aria-busy')==='false');
 assert.deepEqual(errors,[]);console.log('Surprise on clear ground generates coherent street and one Undo removes it.');
}finally{await browser.close();server.close()}
