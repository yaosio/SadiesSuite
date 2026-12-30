import {initialView,viewCommand,cameraFrame} from '../../packages/camera/index.js';
import {createWorkbench} from '../../packages/view3d/index.js?v=0.1.1';
const $=id=>document.getElementById(id),canvas=$('workbench');
let view=initialView(),adapter,pan=false,scheduled=false;
try{adapter=createWorkbench(canvas)}catch(error){$('notice').hidden=false;console.error(error)}
function repaint(){
 if(scheduled||!adapter)return;scheduled=true;
 requestAnimationFrame(()=>{scheduled=false;adapter.draw(view)});
}
function refresh(){
 $('restricted').setAttribute('aria-pressed',String(view.mode==='restricted'));
 $('free').setAttribute('aria-pressed',String(view.mode==='free'));
 $('pan').setAttribute('aria-pressed',String(pan));
 const label=view.mode==='restricted'?'Isometric':'Free view';
 const directions=['N','NE','E','SE','S','SW','W','NW'];
 $('heading').textContent=directions[(Math.round(view.yaw/(Math.PI/4))+8)%8];
 $('projection').textContent=label.toUpperCase();
 $('camera-status').textContent=label+' · '+Math.round(view.zoom*100)+'% zoom';
 canvas.style.cursor=pan?'move':'grab';repaint();
}
function apply(command,hideIntro=true){view=viewCommand(view,command);if(hideIntro)$('intro').hidden=true;refresh();}
$('restricted').onclick=()=>apply({type:'mode',mode:'restricted'});
$('free').onclick=()=>apply({type:'mode',mode:'free'});
$('turn-left').onclick=()=>apply({type:'turn',steps:-1});$('turn-right').onclick=()=>apply({type:'turn',steps:1});
$('zoom-in').onclick=()=>apply({type:'zoom',factor:1.22});$('zoom-out').onclick=()=>apply({type:'zoom',factor:1/1.22});
$('home').onclick=()=>{pan=false;apply({type:'reset'});};
$('pan').onclick=()=>{pan=!pan;$('intro').hidden=true;refresh()};
function help(open){$('help-card').hidden=!open;$('help').setAttribute('aria-expanded',String(open))}
$('help').onclick=()=>help($('help-card').hidden);$('close-help').onclick=()=>help(false);
const full=$('fullscreen');
function updateFullscreen(){
 const active=Boolean(document.fullscreenElement||document.webkitFullscreenElement);
 full.setAttribute('aria-pressed',String(active));
 full.setAttribute('aria-label',active?'Exit fullscreen':'Enter fullscreen');
 full.title=active?'Exit fullscreen':'Fullscreen';repaint();
}
full.onclick=async()=>{
 try{
  if(document.fullscreenElement||document.webkitFullscreenElement){
   const exit=document.exitFullscreen||document.webkitExitFullscreen;if(exit)await exit.call(document);
  }else{
   const enter=document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen;
   if(!enter)throw Error('Fullscreen is unavailable in this browser');
   await enter.call(document.documentElement);
  }
 }catch{
  const notice=$('notice');notice.textContent='Fullscreen is not available in this browser.';notice.hidden=false;
  setTimeout(()=>{if(notice.textContent.startsWith('Fullscreen'))notice.hidden=true},2500);
 }finally{updateFullscreen()}
};
document.addEventListener('fullscreenchange',updateFullscreen);
document.addEventListener('webkitfullscreenchange',updateFullscreen);
const pointers=new Map();let dragTotal=0,multi=false;
function dimensions(){return {w:Math.max(1,canvas.clientWidth),h:Math.max(1,canvas.clientHeight)}}
function translate(dx,dy){const {w,h}=dimensions();let u=cameraFrame(view,w/h).verticalSpan/h;apply({type:'pan',right:-dx*u,back:-dy*u/Math.max(.35,Math.sin(view.pitch))})}
function measure(){const [a,b]=pointers.values();return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}}
canvas.addEventListener('pointerdown',e=>{
 if(e.pointerType==='mouse'&&e.button!==0&&e.button!==1&&e.button!==2)return;
 canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,button:e.button});
 if(pointers.size===1){dragTotal=0;multi=false}else multi=true;
});
canvas.addEventListener('pointermove',e=>{
 let old=pointers.get(e.pointerId);if(!old)return;
 const pt={x:e.clientX,y:e.clientY,button:old.button},dx=pt.x-old.x,dy=pt.y-old.y;
 if(pointers.size===2){const before=measure();pointers.set(e.pointerId,pt);const after=measure();translate(after.x-before.x,after.y-before.y);if(before.d>2&&after.d>2)apply({type:'zoom',factor:after.d/before.d});return}
 pointers.set(e.pointerId,pt);if(pointers.size!==1||multi)return;
 if(pan||e.shiftKey||old.button!==0)translate(dx,dy);
 else if(view.mode==='free')apply({type:'orbit',yaw:-dx*.008,pitch:dy*.006});
 else dragTotal+=dx;
});
function end(e,cancelled=false){
 if(!pointers.has(e.pointerId))return;
 const p=pointers.get(e.pointerId);
 if(!cancelled&&pointers.size===1&&!multi&&!pan&&p.button===0&&view.mode==='restricted'&&Math.abs(dragTotal)>36)apply({type:'turn',steps:dragTotal>0?-1:1});
 pointers.delete(e.pointerId);
 if(!pointers.size){dragTotal=0;multi=false}
}
canvas.addEventListener('pointerup',e=>end(e));canvas.addEventListener('pointercancel',e=>end(e,true));canvas.addEventListener('lostpointercapture',e=>end(e,true));
canvas.addEventListener('wheel',e=>{e.preventDefault();apply({type:'zoom',factor:Math.exp(-e.deltaY*.0015)})},{passive:false});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('keydown',e=>{
 if(e.target instanceof HTMLButtonElement)return;
 const commands={ArrowLeft:{type:'turn',steps:-1},ArrowRight:{type:'turn',steps:1},ArrowUp:{type:'pan',right:0,back:-.5},ArrowDown:{type:'pan',right:0,back:.5},'+':{type:'zoom',factor:1.22},'=':{type:'zoom',factor:1.22},'-':{type:'zoom',factor:1/1.22},Home:{type:'reset'}};
 let c=commands[e.key];if(c){e.preventDefault();apply(c)}
 if(e.key==='Escape')help(false);
});
new ResizeObserver(repaint).observe(canvas);
refresh();
