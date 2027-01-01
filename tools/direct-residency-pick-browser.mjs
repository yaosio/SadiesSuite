import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
const root=resolve(fileURLToPath(new URL('../',import.meta.url))),{version}=JSON.parse(await readFile(resolve(root,'runtime-version.json'),'utf8')),mime={'.js':'text/javascript','.jpg':'image/jpeg','.json':'application/json'};
const server=createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/test'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><style>body{margin:0}canvas{width:378px;height:673px;display:block}</style><canvas></canvas>');return}
 const p=resolve(root,'.'+url.pathname);if(!p.startsWith(root+'/'))throw Error('bad path');let body=await readFile(p);
 // Independent replay of the original narrow-phase picker: disable only
 // the new optional mathematical rejection in this local test response.
 if(url.pathname==='/packages/view3d/direct-view.js'&&url.searchParams.has('oracle')){const old=body.toString(),marker='if(o.record===p){const b=o.bounds;pickBox.min';assert.ok(old.includes(marker));body=old.replace(marker,'if(false){const b=o.bounds;pickBox.min')}
 res.writeHead(200,{'Content-Type':mime[extname(p)]??'application/octet-stream'});res.end(body)
}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({...process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{},args:process.env.CHROMIUM_ARGS?JSON.parse(process.env.CHROMIUM_ARGS):[],headless:true});
const results=[];
try{
 for(const oracle of process.argv.includes('--residency-only')?[]:[true,false]){
  const page=await browser.newPage({viewport:{width:378,height:673},deviceScaleFactor:1,isMobile:true,hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port+'/test');
  const result=await page.evaluate(async({oracle,version})=>{
   const v='?v='+version,api=await import('/packages/model/index.js'+v),camera=await import('/packages/camera/index.js'+v),{straightJoints}=await import('/packages/model/direct-joints.js'+v),{createDirectView}=await import('/packages/view3d/direct-view.js'+v+(oracle?'&oracle=1':''));
   const canvas=document.querySelector('canvas'),r={left:0,top:0,width:378,height:673},opt={allowInterior:false,animateEdits:false},base=api.emptyDirectPlan(8);
   let invalidations=0;
   const adapter=createDirectView(canvas,{animations:false,lazyTemplates:true,clayMesh:true,gpuBackbone:true,cacheOverview:false,coarseLive:false,profiling:true,invalidate:()=>invalidations++}),doc=ps=>api.loadDirectPlan({...base,nextPlace:ps.length,places:ps}),house=(i,anchor,extra={})=>({id:'p'+i,kind:'house',anchor,yaw:.27,style:'villa',color:'cream',variant:0,cells:[[0,0]],...extra}),view=(x,z,height=0,zoom=1)=>camera.viewCommand(camera.initialView(),{type:'focus',x,z,height,zoom,range:'direct'}),hit=(f,x,y,p,at)=>{const h=f(x,y,p,at);return h?{id:h.place.id,point:h.point,local:h.local,cell:h.cell,level:h.level,hitLevel:h.hitLevel,part:h.part,roof:h.roof}:null};
   let timer=(ms)=>new Promise(r=>setTimeout(r,ms)),testPlan=doc(Array.from({length:900},(_,i)=>house(i,[-100+(i%30)*6,-100+Math.floor(i/30)*6],{yaw:i%3*.3}))),at=view(0,0,0,3);
   adapter.draw(at,testPlan,opt);for(let i=0;i<500&&adapter.stats().texturesPending;i++)await timer(20);if(adapter.stats().texturesPending||adapter.stats().texturesFailed)throw Error("textures did not settle");
   const rays=Array.from({length:80},(_,i)=>[17+i%8*47,100+Math.floor(i/8)*52]),times=[],picks=[];
   for(let pass=0;pass<3;pass++){const start=performance.now(),h=rays.map(([x,y])=>hit(adapter.pickHouseHit,x,y,testPlan,at));times.push(performance.now()-start);picks.push(h)}
   const ordinary=house(0,[0,0]),tall=house(1,[20,0],{upper:Array.from({length:12},(_,i)=>[0,0,i+1])}),cage=api.cageRecord(house(2,[-20,0],{cells:[[0,0],[1,0],[2,0],[2,1]]})),flex=house(3,[0,25],{cells:[[0,0],[1,0],[2,0]],flexNodes:api.pullFlex(undefined,[2.5,0],[.25,.7],5.5)}),joint=house(4,[0,-25],{cells:[[0,0],[1,0],[2,0],[3,0],[4,0]]});
   joint.joints=straightJoints(joint,0,0,.12);const garden={id:'p5',kind:'garden',anchor:[-30,25],yaw:.7,asset:'garden-bench',scale:1};
   const special=doc([ordinary,tall,cage,flex,joint,garden]),specialPicks=[];
   for(const p of special.places){const [x,z]=p.anchor,h=p.kind==='house'?api.directLevels(p)*2:1,at=view(x,z,h,1.5);adapter.draw(at,special,opt);
    for(const y of [.6,h,h+1])for(const c of p.cells??[[0,0]]){const pt= p.kind==='house'?api.directWorld(p,c[0]*2.5,c[1]*2.5):p.anchor,[sx,sy]=camera.projectWorldPoint(at,r,[pt[0],y,pt[1]]);
     for(const [dx,dy] of [[0,0],[15,3],[-15,-3],[30,10]])if(p.kind==='house')specialPicks.push(hit(adapter.pickHouseHit,sx+dx,sy+dy,special,at));else{const q=adapter.pickPlaceHit(sx+dx,sy+dy,special,true,false,at);specialPicks.push(q?.place.id??null)}
    }
   }
   // Exercise the actual furnished visible picker rather than just roof
   // rays. Both modes are compared after the progressive worker settles.
   at=view(20,0,12*2+.8,3);const inside={...opt,allowInterior:true,focusOwner:'p1',focusHint:[20,0],focusLevel:12,focusLevelOwner:'p1'};
   for(let i=0;i<120;i++){adapter.draw(at,special,inside);if(adapter.stats().interiorReady&&adapter.stats().interiorProgress===1&&adapter.stats().interiorFade>.99)break;await timer(25)}
   const focus=adapter.stats();if(!focus.interiorReady||focus.focus!=='p1')throw Error('cutaway did not finish');
   const insidePicks=[];for(const y of [250,300,335,370,410])for(const x of [145,189,230])insidePicks.push(hit(adapter.pickShapeHit,x,y,special,at));
   if(!picks.flat().some(Boolean)||!specialPicks.some(h=>h?.id==='p1')||!specialPicks.some(h=>h?.id==='p2')||!insidePicks.some(h=>h?.id==='p1'&&h.part?.startsWith('furniture-')))throw Error('fixture did not exercise expected hits');
   adapter.dispose();
   return {times,picks,specialPicks,insidePicks,focus:focus.focus};
  },{oracle,version});
  assert.deepEqual(errors,[]);results.push(result);await page.close();
 }
 if(results.length){assert.deepEqual(results[0].picks,results[1].picks);assert.deepEqual(results[0].specialPicks,results[1].specialPicks);assert.deepEqual(results[0].insidePicks,results[1].insidePicks);
 console.log(JSON.stringify({picking:{houses:900,rays:80,oldMs:results[0].times,newMs:results[1].times,exactResults:results[0].picks[0].length+results[0].specialPicks.length+results[0].insidePicks.length,special:results[1].focus,interiorHits:results[1].insidePicks.filter(h=>h?.id==='p1'&&h.part!=='roof').length}}))}
 const page=await browser.newPage({viewport:{width:378,height:673},deviceScaleFactor:1}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port+'/test');
 const result=await page.evaluate(async version=>{
  const v='?v='+version,api=await import('/packages/model/index.js'+v),camera=await import('/packages/camera/index.js'+v),{createDirectView}=await import('/packages/view3d/direct-view.js'+v);
  const canvas=document.querySelector('canvas'),opt={allowInterior:false,animateEdits:false},base=api.emptyDirectPlan(8),pause=ms=>new Promise(r=>setTimeout(r,ms));let invalidations=0;
  const a=createDirectView(canvas,{animations:false,lazyTemplates:true,clayMesh:true,gpuBackbone:true,cacheOverview:false,coarseLive:false,profiling:true,invalidate:()=>invalidations++});
  const houses=Array.from({length:6},(_,i)=>({id:'p'+i,kind:'house',style:'villa',color:['cream','sage','azure','coral','plum','ochre'][i],variant:i,anchor:[-100+i*40,0],yaw:0,cells:Array.from({length:20},(_,j)=>[j%4,Math.floor(j/4)])})),plan=api.loadDirectPlan({...base,nextPlace:6,places:houses}),view=(x,z=0)=>camera.viewCommand(camera.initialView(),{type:'focus',x,z,height:0,zoom:1,range:'direct'}),stat=()=>({templates:a.stats().templates,bytes:a.memoryStats().uniqueTypedArrayBytes,residentFine:a.stats().residentFine,invalidations});
  for(let i=0;i<6;i++)a.draw(view(-100+i*40),plan,{...opt,allowCapture:false});
  for(let i=0;i<500&&a.stats().texturesPending;i++)await pause(20);if(a.stats().texturesPending||a.stats().texturesFailed)throw Error("textures did not settle");
  const last=view(100);a.draw(view(0,150),plan,{...opt,allowCapture:false});a.draw(last,plan,{...opt,allowCapture:false});const beforeRevisit=canvas.toDataURL();
  a.draw(view(0,150),plan,opt);const before=stat();await pause(2700);const after=stat();
  if(before.templates<1||after.templates!==0||after.bytes!==0||before.invalidations!==after.invalidations)throw Error('idle eviction failed: '+JSON.stringify({before,after}));
  a.draw(last,plan,opt);const sameRevisit=canvas.toDataURL()===beforeRevisit;
  // Enter the full 2D atlas. Camera culling must not pin old 3D owners.
  a.draw(last,plan,{...opt,skipRender:true});const atlasBefore=stat();await pause(2700);const atlasAfter=stat();
  if(!atlasBefore.templates||atlasAfter.templates!==0||atlasAfter.bytes!==0||atlasBefore.invalidations!==atlasAfter.invalidations)throw Error('atlas eviction failed: '+JSON.stringify({atlasBefore,atlasAfter}));
  a.draw(last,plan,opt);const sameAtlas=canvas.toDataURL()===beforeRevisit;
  a.dispose();if(!sameRevisit||!sameAtlas)throw Error('return to exact 3D changed rendered image');
  return {before,after,atlasBefore,atlasAfter,sameRevisit,sameAtlas};
 },version);
 console.log(JSON.stringify({residency:result}));assert.deepEqual(errors,[]);await page.close();
}finally{await browser.close();server.close()}
