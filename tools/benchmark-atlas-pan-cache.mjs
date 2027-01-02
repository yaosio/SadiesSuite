import {chromium} from 'playwright-core';import assert from 'node:assert/strict';import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {fileURLToPath} from 'node:url';import {resolve,extname} from 'node:path';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),mime={'.html':'text/html','.js':'text/javascript','.json':'application/json'},server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');if(url.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0"></body>');return}const p=resolve(root,'.'+url.pathname);if(!p.startsWith(root+'/'))throw Error('bad');res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream'});res.end(await readFile(p))}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage'],headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1.5}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port);
 for(const n of [4000,16000].filter(n=>n>=Number(process.env.MIN_MAP_RECORDS??4000))){
  const r=await page.evaluate(async n=>{
   const [{createDirectAtlas},{makeScaleTown},{initialView,viewCommand}]=await Promise.all([import('/packages/view3d/direct-atlas.js'),import('/apps/workshop/scale-fixture.js'),import('/packages/camera/index.js')]);let plan=makeScaleTown(n).plan;
   const canvases=[0,1].map(()=>{const c=document.createElement('canvas');Object.assign(c.style,{position:'absolute',inset:'0',width:'390px',height:'844px'});document.body.append(c);return c}),a=createDirectAtlas(canvases[0]),b=createDirectAtlas(canvases[1],{panCache:true}),results=[];
   const focus=(x,z,zoom=.018)=>viewCommand(initialView(),{type:'focus',x,z,height:0,zoom,range:'direct'}),pack=s=>s?{id:s.place.id,cell:s.cell,point:s.point,level:s.level,part:s.part}:null;
   const moves=Array.from({length:15},(_,j)=>[focus(Math.sin(j*.4)*15,Math.cos(j*.4)*15),null]);
   // Pan beyond the guard, rotate, change scale, select and edit. Every
   // invalidation must recapture, then reuse only the current plan.
   moves.push([focus(240,-240,.035),null],[focus(-240,240,.035),null],[viewCommand(focus(0,0),{type:'turn',steps:1}),null],[focus(0,0,.03),plan.places[0].id],[focus(0,0,.03),null],[focus(0,0,.03),null]);
   const cmp=()=>{const [x,y]=canvases.map(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data);let sum=0,large=0,nonblank=0;for(let i=0;i<x.length;i+=4){let max=0;for(let j=0;j<3;j++){const d=Math.abs(x[i+j]-y[i+j]);sum+=d;max=Math.max(max,d)}if(max>32)large++;if(y[i]!==y[0]||y[i+1]!==y[1]||y[i+2]!==y[2])nonblank++}return {mean:sum/(x.length*.75),large:large/(x.length/4),nonblank}};
   for(let j=0;j<moves.length;j++){
    if(j===moves.length-1){plan={...plan,places:plan.places.map((p,i)=>i===0?{...p,color:p.color==='coral'?'azure':'coral'}:p)}}
    const [view,selected]=moves[j],r0=a.draw(view,plan,selected),r1=b.draw(view,plan,selected);
    if(r0.visibleHouses!==r1.visibleHouses)throw Error('Visible house count mismatch '+j);
    for(let k=0;k<30;k++){const x=25+(k*71)%340,y=30+(k*97)%780;if(JSON.stringify(pack(a.hit(view,plan,x,y,k%2===0)))!==JSON.stringify(pack(b.hit(view,plan,x,y,k%2===0))))throw Error('Exact hit mismatch '+j+'/'+k)}
    const diff=cmp();if(diff.nonblank<300||diff.mean>2.2||diff.large>.06)throw Error('Unexpected map image '+j+' '+JSON.stringify(diff));results.push({j,old:r0.ms,new:r1.ms,cached:r1.cachedPan,bytes:r1.cacheBytes,diff});
   }
   canvases.forEach(c=>c.remove());const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)],warm=results.slice(1,15);return {records:n,oldMedian:median(warm.map(r=>r.old)),cacheMedian:median(warm.map(r=>r.new)),warmHits:warm.filter(r=>r.cached).length,maxBytes:Math.max(...results.map(r=>r.bytes)),maxMeanDiff:Math.max(...results.map(r=>r.diff.mean)),maxLargeDiff:Math.max(...results.map(r=>r.diff.large)),results}
  },n);assert.equal(r.warmHits,14);assert.ok(r.results.slice(15).every(x=>!x.cached));assert.ok(r.maxBytes<=8*1024*1024);console.log(JSON.stringify(r))
 }assert.deepEqual(errors,[])
}finally{await browser.close();server.close()}
