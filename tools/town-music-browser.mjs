import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';import {resolve,extname} from 'node:path';import {loadDirectPlan,emptyDirectPlan,createDirectEditor} from '../packages/model/index.js';import {projectWorldPoint} from '../packages/camera/index.js';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp','.json':'application/json','.ogg':'audio/ogg','.wav':'audio/wav'},server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'],headless:true});
try{
 const base='http://127.0.0.1:'+server.address().port+'/apps/workshop/toy.html?direct-test=1';
 for(const [width,height] of [[1180,800],[390,824]]){
 const page=await browser.newPage({viewport:{width,height},isMobile:width<500,hasTouch:width<500,deviceScaleFactor:1}),requests=[],errors=[];
 page.on('request',r=>{if(/\/(content\/sounds|music-director|music-player|clubhouse-theme)/.test(r.url()))requests.push(r.url())});page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{const C=window.AudioContext;window.contexts=0;window.AudioContext=class extends C{constructor(...args){super(...args);window.contexts++}}});
 await page.goto(base+'&music=1&music-seed=2027');await page.waitForFunction(()=>window.soundLab&&document.querySelector('#town').dataset.view);
 assert.equal(requests.length,0);assert.equal(await page.evaluate(()=>window.contexts),0);
 await page.locator('#home').click();await page.waitForFunction(()=>soundLab().sound.ready&&soundLab().sound.musicReady&&soundLab().sound.music.scheduledNotes>0);
 const initial=await page.evaluate(()=>soundLab().sound);assert.equal(initial.music.gain,.2);assert.equal(initial.uiFeedback,false);
 await page.waitForTimeout(1600);assert.equal(await page.evaluate(()=>soundLab().sound.context),'running');
 const accepted=await page.evaluate(()=>soundLab().sound.accepted);
 await page.locator('[data-brush=path]').click();await page.locator('[data-brush=building]').click();assert.equal(await page.evaluate(()=>soundLab().sound.accepted),accepted);
 const view=JSON.parse(await page.locator('#town').getAttribute('data-view')),xy=projectWorldPoint(view,{left:0,top:0,width,height},[0,0,0]);
 if(width<500)await page.touchscreen.tap(...xy);else await page.mouse.click(...xy);
 await page.waitForFunction(()=>soundLab().sound.groups.construction>0&&soundLab().sound.music.gain<.2,{}, {timeout:10000});
 await page.waitForFunction(()=>soundLab().sound.music.gain===.2&&soundLab().sound.voices===0);const acceptedAfterBuild=await page.evaluate(()=>soundLab().sound.accepted);await page.locator('#undo').click();assert.equal(await page.evaluate(()=>soundLab().sound.accepted),acceptedAfterBuild);
 await page.locator('#town-sound-toggle').click();await page.waitForFunction(()=>soundLab().sound.music.physicalVoices===0&&!soundLab().sound.music.timer);assert.equal(await page.evaluate(()=>soundLab().sound.music.gain),0);
 await page.waitForFunction(()=>soundLab().sound.context==='suspended');await page.locator('#town-sound-toggle').click();await page.waitForFunction(()=>soundLab().sound.music.running&&soundLab().sound.music.restarts===2);
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))});
 await page.waitForFunction(()=>soundLab().sound.music.physicalVoices===0&&!soundLab().sound.music.timer);
 await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});
 await page.waitForFunction(()=>soundLab().sound.music.running&&soundLab().sound.music.restarts===3);
 assert.equal(await page.evaluate(()=>window.contexts),1);assert.equal(requests.filter(u=>u.includes('.ogg')).length,1);assert.deepEqual(errors,[]);
 console.log('real music lifecycle',width,JSON.stringify(await page.evaluate(()=>soundLab().sound.music)));await page.close();
 }
 for(const mode of ['default','sound','music-failure','bank-failure','hidden-loading']){
 const page=await browser.newPage({viewport:{width:800,height:600}}),requests=[];page.on('request',r=>{if(/music-player|music-director|clubhouse-theme|content\/sounds/.test(r.url()))requests.push(r.url())});
 if(mode==='music-failure')await page.route('**/music-player.js?*',r=>r.abort());if(mode==='bank-failure')await page.route('**/content/sounds/town-sfx.json',r=>r.abort());
 if(mode==='hidden-loading')await page.route('**/music-player.js?*',async r=>{await new Promise(q=>setTimeout(q,600));await r.continue()});
 await page.goto(base+(mode==='default'?'':mode==='sound'?'&sound=1':'&music=1'));await page.waitForFunction(()=>document.querySelector('#town').dataset.view);assert.equal(requests.length,0);await page.locator('#home').click();
 if(mode==='default'){await page.waitForTimeout(500);assert.equal(requests.length,0)}
 if(mode==='sound'){await page.waitForFunction(()=>soundLab().sound.ready);assert.ok(!requests.some(u=>/music-player|music-director|clubhouse-theme/.test(u)))}
 if(mode==='music-failure')await page.waitForFunction(()=>soundLab().sound.ready&&soundLab().sound.musicFailed&&!soundLab().sound.failed);
 if(mode==='bank-failure')await page.waitForFunction(()=>soundLab().sound.musicReady&&soundLab().sound.music.running&&soundLab().sound.failed);
 if(mode==='hidden-loading'){await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))});await page.waitForFunction(()=>soundLab().sound.musicReady);const s=await page.evaluate(()=>soundLab().sound.music);assert.equal(s.physicalVoices,0);assert.equal(s.timer,false);assert.equal(s.scheduledNotes,0)}
 console.log('mode',mode,'pass');await page.close();
 }
}finally{await browser.close();server.close()}
