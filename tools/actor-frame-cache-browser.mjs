import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.js':'text/javascript','.webp':'image/webp'};
const html=`<!doctype html><canvas></canvas><script type=module>
import * as T from '/vendor/three.module.min.js';
import {createDirectSprites} from '/packages/view3d/direct-sprites.js';
import {createActorFrameCache} from '/packages/view3d/actor-frame-cache.js';
const canvas=document.querySelector('canvas'),renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setSize(480,360);renderer.setClearColor(0xbfcfbb);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
const scene=new T.Scene(),camera=new T.OrthographicCamera(-3.5,3.5,2.625,-2.625,.1,50);camera.position.set(0,4,8);camera.lookAt(0,.45,0);camera.updateMatrixWorld();
const floor=new T.Mesh(new T.PlaneGeometry(22,22),new T.MeshBasicMaterial({color:'#b9d28a'}));floor.rotation.x=-Math.PI/2;scene.add(floor);
const box=new T.Mesh(new T.BoxGeometry(1.6,1.7,1),new T.MeshBasicMaterial({color:'#e4a77c'}));box.position.set(-1.65,.85,-.6);scene.add(box);
const plan={seed:1,roads:[{id:'r0',a:[-4,-2],b:[-1,-2]},{id:'r1',a:[-1,-2],b:[2,-2]},{id:'r2',a:[2,-2],b:[4,-2]},{id:'r3',a:[-4,1],b:[-1,1]},{id:'r4',a:[-1,1],b:[2,1]},{id:'r5',a:[2,1],b:[4,1]}]};
const sprites=createDirectSprites(scene,{diagnostic:true}),cache=createActorFrameCache(renderer),view={};
sprites.update(plan,0,camera,()=>true,true,65);
window.ready=()=>sprites.stats().spriteReady;
window.tick=async(t)=>{sprites.update(plan,t,camera,()=>true,true,65);renderer.render(scene,camera);const direct=canvas.toDataURL(),s=sprites.stats();const result=cache.render(scene,camera,sprites.root,{plan,view,material:0,shadows:0},canvas.width,canvas.height);const cached=canvas.toDataURL();sprites.root.visible=false;renderer.render(scene,camera);const staticOnly=canvas.toDataURL();sprites.root.visible=true;
 const pix=async data=>{const im=new Image();im.src=data;await im.decode();const c=new OffscreenCanvas(canvas.width,canvas.height),ctx=c.getContext('2d');ctx.drawImage(im,0,0);return ctx.getImageData(0,0,c.width,c.height).data};
 const [a,b,base]=await Promise.all([pix(direct),pix(cached),pix(staticOnly)]);let both=0,either=0,count=0,err=0;
 for(let i=0;i<a.length;i+=4){const aa=Math.max(Math.abs(a[i]-base[i]),Math.abs(a[i+1]-base[i+1]),Math.abs(a[i+2]-base[i+2]))>20,bb=Math.max(Math.abs(b[i]-base[i]),Math.abs(b[i+1]-base[i+1]),Math.abs(b[i+2]-base[i+2]))>20;both+=aa&&bb;either+=aa||bb;count+=aa;err+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])}
 return {direct,cached,staticOnly,result,count:s.spriteVisible,positions:s.spritePositions,stats:cache.stats(),agreement:both/Math.max(1,either),actorPixels:count,meanError:err/(3*a.length/4)}}
</script>`;
const server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://localhost').pathname;if(path==='/test.html'){res.writeHead(200,{'Content-Type':'text/html'});res.end(html);return}const p=resolve(root,'.'+path);if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],headless:true});
try{
 const page=await browser.newPage({viewport:{width:480,height:360},deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port+'/test.html');await page.waitForFunction(()=>window.ready?.(),{},{timeout:30000});
 await mkdir(resolve(root,'test-results'),{recursive:true});let last;
 for(let i=0;i<32;i++){last=await page.evaluate(t=>tick(t),i*100);assert.ok(last.count>=2);assert.ok(last.result);assert.ok(last.agreement>.97,JSON.stringify({i,agreement:last.agreement}));if(i===0||i===31){console.log({i,actorPixels:last.actorPixels,agreement:last.agreement,meanError:last.meanError});for(const key of ['direct','cached','staticOnly'])await writeFile(resolve(root,'test-results/depth-'+key+'-'+i+'.png'),Buffer.from(last[key].split(',')[1],'base64'))}}
 assert.ok(last.stats.actorCacheHits>=30);assert.equal(last.result.calls,3);assert.deepEqual(errors,[]);console.log(JSON.stringify({stats:last.stats,calls:last.result.calls,positions:last.positions,errors}));
}finally{await browser.close();server.close()}
