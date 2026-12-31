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
 const page=await browser.newPage({viewport:{width:1280,height:850},isMobile:false,deviceScaleFactor:1});page.on('pageerror',e=>errors.push(e.message));
 const normal=[{x:0,y:0,z:0,color:'cream',house:'personal',seed:1}];
 await page.addInitScript(cells=>{if(!localStorage.getItem('sadies-toy-town-v1'))localStorage.setItem('sadies-toy-town-v1',JSON.stringify(cells))},normal);
 await page.goto(url+'toy.html?example=storybook',{waitUntil:'load'});
 await page.waitForFunction(()=>document.querySelector('#town').dataset.totalPieces==='1164'&&document.querySelector('#town').getAttribute('aria-busy')==='false',null,{timeout:90000});
 assert.equal(await page.locator('#brand-name').textContent(),'Storybook');
 const saved=await page.evaluate(()=>({normal:JSON.parse(localStorage.getItem('sadies-toy-town-v1')),example:JSON.parse(localStorage.getItem('sadies-toy-town-storybook-v1'))}));
 assert.deepEqual(saved.normal,normal);assert.equal(saved.example.length,71);
 await page.waitForTimeout(500);
 await page.screenshot({path:resolve(root,'test-results/storybook-village.png')});
 await page.goto(url+'toy-legacy.html',{waitUntil:'load'});await page.waitForFunction(()=>document.querySelector('#town').getAttribute('aria-label')==='Toy town, 1 rooms'&&document.querySelector('#town').getAttribute('aria-busy')==='false');
 assert.equal(await page.locator('#brand-name').textContent(),'Toy Town');
 assert.deepEqual(errors,[]);console.log('Storybook 71-plot sample loads in actual browser, independent of normal save.');
}finally{await browser.close();server.close()}
