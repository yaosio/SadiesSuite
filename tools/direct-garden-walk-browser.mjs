import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
try{
 const fair=process.env.FAIR==='1',example=fair?'village-fair':'garden-walk',expected=fair?'23':'16';
 const page=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true,deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?example='+example,{waitUntil:'load'});
 await page.waitForFunction((n)=>document.querySelector('#town').dataset.places===n,expected);
 await page.waitForTimeout(1000);assert.deepEqual(errors,[]);
 await page.screenshot({path:resolve(root,'test-results/'+example+'.png')});
 console.log(example+': '+await page.locator('#town').getAttribute('data-places')+' directly editable assets');
}finally{await browser.close();server.close()}
