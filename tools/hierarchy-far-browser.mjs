import {chromium} from 'playwright-core';import {readFile,mkdir} from 'node:fs/promises';import {createServer} from 'node:http';import {resolve,extname} from 'node:path';import {fileURLToPath} from 'node:url';import assert from 'node:assert/strict';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]??'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],headless:true});
try{
 await mkdir(resolve(root,'test-results'),{recursive:true});const rows=[];
 for(const far of [false,true]){const p=await browser.newPage({viewport:{width:412,height:824},deviceScaleFactor:1}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await p.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/hierarchy-lab.html?test&room=park&fixed&codec=1&spatial=1&single-shadow=1&far='+Number(far));
 await p.waitForFunction(()=>window.hierarchyLab?.().settled&&!hierarchyLab().pending,{},{timeout:90000});await p.addStyleTag({content:'header,footer{display:none!important}'});
 for(const [span,mode] of [[130,'adaptive'],[45,'adaptive'],[3,'full'],[130,'adaptive']]){const s=await p.evaluate(q=>hierarchyTest.set(q),{span,mode,shadows:true,yaw:.65,pitch:.64});assert.ok(s.settled);await p.screenshot({path:resolve(root,'test-results/far-'+far+'-'+span+'.png')});const row={far,span,mode,active:s.farProxyActive,triangles:s.triangles,calls:s.calls,bytes:s.residentBytes};console.log(JSON.stringify(row));rows.push(row)}
 assert.deepEqual(errors,[]);await p.close()}
 assert.equal(rows[4].active,true);assert.ok(rows[4].triangles<rows[0].triangles*.3);assert.equal(rows[4].calls,rows[0].calls);assert.equal(rows[5].triangles,rows[1].triangles);assert.equal(rows[6].triangles,rows[2].triangles);assert.equal(rows[6].calls,rows[2].calls);assert.equal(rows[7].triangles,rows[4].triangles);
 // Real mobile-sized game, no low hard cap; keep old explicit fallback.
 const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2.75,isMobile:true,hasTouch:true});for(const [flag,cap] of [['',1.35],['&pixels=1',1]]){await p.goto('http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test'+flag);await p.waitForFunction(()=>Number(document.querySelector('#town').dataset.frame)>0);const size=await p.locator('#town').evaluate(c=>({cap:Number(c.dataset.pixelRatioCap),ratio:c.width/c.clientWidth}));assert.equal(size.cap,cap);assert.ok(Math.abs(size.ratio-cap)<.005);console.log('mobile framebuffer',size)}await p.close();
 console.log('PASS far proxy, close geometry parity, full detail fallback, sharper mobile canvas')
}finally{await browser.close();server.close()}
