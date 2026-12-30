import {initialView,viewCommand,cameraFrame} from '../../packages/camera/index.js';
import {createWorkbench} from '../../packages/view3d/index.js?v=0.2.1';
import {createEditor,emptyDocument,loadDocument,makePiece,PALETTE,halfExtents,snapPlacement} from '../../packages/model/index.js?v=0.2.1';
const $=id=>document.getElementById(id),canvas=$('workbench');
let view=initialView(),adapter,pan=false,scheduled=false;
const storageKey='sadies-suite-workshop-document-v1';
let saved=emptyDocument();try{const raw=localStorage.getItem(storageKey);if(raw)saved=loadDocument(JSON.parse(raw))}catch{}
const editor=createEditor(saved);
let selected=null,placing=null,color='wood',material='timber',tint=null,snapping=true,ghost=null;
try{adapter=createWorkbench(canvas,{invalidate:repaint})}catch(error){$('notice').hidden=false;console.error(error)}
function repaint(){
 if(scheduled||!adapter)return;scheduled=true;
 requestAnimationFrame(()=>{scheduled=false;adapter.draw(view,editor.snapshot(),selected,ghost)});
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
 canvas.style.cursor=pan?'move':placing?'crosshair':'grab';repaint();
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
const swatches={wood:'#b37e50',cream:'#f0dbb7',sage:'#92a671',coral:'#d57f6b',azure:'#609caf',plum:'#9d7797',stone:'#aaa09c',ochre:'#e6b757'};
const selectedPiece=()=>editor.snapshot().pieces.find(p=>p.id===selected);
function persist(){try{localStorage.setItem(storageKey,JSON.stringify(editor.snapshot()))}catch{}}
function updateEditor(){
 const piece=selectedPiece();if(!piece)selected=null;
 $('edit-panel').hidden=!piece||!$('finish-panel').hidden;
 if(piece){
  $('piece-name').textContent=piece.shape[0].toUpperCase()+piece.shape.slice(1);
  for(const [i,id] of ['width','height','depth'].entries())$(id).value=String(piece.size[i]);
 }
 $('undo').disabled=!editor.canUndo();$('redo').disabled=!editor.canRedo();
 $('snap').setAttribute('aria-pressed',String(snapping));
 for(const button of document.querySelectorAll('[data-shape]'))button.setAttribute('aria-pressed',String(button.dataset.shape===placing));
 for(const button of document.querySelectorAll('[data-color]'))button.setAttribute('aria-pressed',String((piece?piece.tint:tint)==null&&button.dataset.color===(piece?.color??color)));
 for(const button of document.querySelectorAll('[data-material]'))button.setAttribute('aria-pressed',String(button.dataset.material===(piece?.material??material)));
 $('custom-color').value=(piece?piece.tint:tint)??swatches[piece?.color??color];
 canvas.setAttribute('aria-label','3D workbench, '+editor.snapshot().pieces.length+' pieces');
 refresh();
}
function edit(command){
 try{editor.dispatch(command);persist();updateEditor();return true}catch(error){console.warn(error.message);return false}
}
function choose(id){selected=id;placing=null;ghost=null;updateEditor()}
function positionFrom(piece,x,y,exclude=null){
 const hit=adapter?.hitTest(x,y,exclude);
 return hit?snapPlacement(piece,hit,snapping):null;
}
function preview(piece,x,y,exclude=null){
 const position=positionFrom(piece,x,y,exclude);
 ghost=position?{...piece,position}:null;repaint();
}
$('pieces-toggle').onclick=()=>{
 const open=$('piece-tray').hidden;$('piece-tray').hidden=!open;$('colors').hidden=!open&&!selected;
 $('pieces-toggle').setAttribute('aria-expanded',String(open));
};
for(const b of document.querySelectorAll('[data-shape]'))b.onclick=()=>{
 placing=placing===b.dataset.shape?null:b.dataset.shape;selected=null;ghost=null;pan=false;
 if(placing)$('intro').hidden=true;updateEditor();
};
for(const key of PALETTE){
 const b=document.createElement('button');b.dataset.color=key;b.title=key[0].toUpperCase()+key.slice(1);
 b.setAttribute('aria-label','Paint '+key);b.style.setProperty('--swatch',swatches[key]);$('colors').appendChild(b);
 b.onclick=()=>{color=key;tint=null;if(selectedPiece())edit({type:'paint',id:selected,color:key});else{if(ghost)ghost={...ghost,color,tint};updateEditor()}};
}
$('finish-toggle').onclick=()=>{const opening=$('finish-panel').hidden;$('finish-panel').hidden=!opening;$('finish-toggle').setAttribute('aria-expanded',String(opening));updateEditor()};
for(const b of document.querySelectorAll('[data-material]'))b.onclick=()=>{
 material=b.dataset.material;if(selectedPiece())edit({type:'finish',id:selected,material});else{if(ghost)ghost={...ghost,material};updateEditor()}
};
$('custom-color').addEventListener('change',()=>{
 tint=$('custom-color').value;if(selectedPiece())edit({type:'paint',id:selected,tint});else{if(ghost)ghost={...ghost,tint};updateEditor()}
});
$('snap').onclick=()=>{snapping=!snapping;ghost=null;updateEditor()};
$('undo').onclick=()=>{editor.undo();persist();ghost=null;updateEditor()};
$('redo').onclick=()=>{editor.redo();persist();ghost=null;updateEditor()};
$('deselect').onclick=()=>choose(null);
$('rotate-piece').onclick=()=>{const p=selectedPiece();if(p)edit({type:'rotate',id:p.id,rotation:p.rotation+1})};
$('flip-piece').onclick=()=>{const p=selectedPiece();if(p){const tilt=(p.tilt+1)%4,position=[...p.position];position[1]+=halfExtents({...p,tilt})[1]-halfExtents(p)[1];edit({type:'rotate',id:p.id,tilt,position})}};
for(const [id,dy] of [['lift-piece',.25],['lower-piece',-.25]])$(id).onclick=()=>{const p=selectedPiece();if(p){let position=[...p.position];position[1]+=dy;edit({type:'move',id:p.id,position})}};
$('copy-piece').onclick=()=>{const p=selectedPiece();if(p){
 const position=[p.position[0]+2*halfExtents(p)[0],p.position[1],p.position[2]];
 if(edit({type:'add',shape:p.shape,color:p.color,material:p.material,tint:p.tint,size:p.size,rotation:p.rotation,tilt:p.tilt,position}))choose(editor.snapshot().pieces.at(-1).id)
}};
$('delete-piece').onclick=()=>{if(selected&&edit({type:'delete',id:selected}))choose(null)};
for(let [i,id] of ['width','height','depth'].entries()){
 const slider=$(id);
 slider.addEventListener('input',()=>{const p=selectedPiece();if(!p)return;let size=[...p.size];size[i]=Number(slider.value);let position=[...p.position];position[1]+=halfExtents({...p,size})[1]-halfExtents(p)[1];ghost={...p,size,position};repaint()});
 slider.addEventListener('change',()=>{const p=selectedPiece();if(p&&ghost){const target=ghost;ghost=null;edit({type:'resize',id:p.id,size:target.size,position:target.position})}});
 slider.addEventListener('pointercancel',()=>{ghost=null;updateEditor()});
}
const pointers=new Map();let dragTotal=0,multi=false;
function dimensions(){return {w:Math.max(1,canvas.clientWidth),h:Math.max(1,canvas.clientHeight)}}
function translate(dx,dy){const {w,h}=dimensions();let u=cameraFrame(view,w/h).verticalSpan/h;apply({type:'pan',right:-dx*u,back:-dy*u/Math.max(.35,Math.sin(view.pitch))})}
function measure(){const [a,b]=pointers.values();return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)}}
canvas.addEventListener('pointerdown',e=>{
 if(e.pointerType==='mouse'&&e.button!==0&&e.button!==1&&e.button!==2)return;
 canvas.setPointerCapture(e.pointerId);
 let hit=placing||pan||e.shiftKey||e.button!==0?null:adapter?.hitTest(e.clientX,e.clientY);
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,button:e.button,hitId:hit?.id??null,move:false});
 if(pointers.size===1){dragTotal=0;multi=false;
  if(placing)preview(makePiece(placing,color,material,tint),e.clientX,e.clientY);
  else if(hit?.id)choose(hit.id);
 }else{multi=true;ghost=null;repaint()}
});
canvas.addEventListener('pointermove',e=>{
 let old=pointers.get(e.pointerId);
 if(!old){if(placing&&e.pointerType==='mouse')preview(makePiece(placing,color,material,tint),e.clientX,e.clientY);return}
 const pt={...old,x:e.clientX,y:e.clientY},dx=pt.x-old.x,dy=pt.y-old.y;
 if(pointers.size===2){const before=measure();pointers.set(e.pointerId,pt);const after=measure();translate(after.x-before.x,after.y-before.y);if(before.d>2&&after.d>2)apply({type:'zoom',factor:after.d/before.d});return}
 pointers.set(e.pointerId,pt);if(pointers.size!==1||multi)return;
 if(placing&&!pan){preview(makePiece(placing,color,material,tint),e.clientX,e.clientY);return}
 if(old.hitId&&!pan&&!e.shiftKey&&old.button===0){
  if(Math.hypot(pt.x-pt.startX,pt.y-pt.startY)>5||old.move){pt.move=true;const p=selectedPiece();if(p)preview(p,pt.x,pt.y,p.id)}
  return;
 }
 if(pan||e.shiftKey||old.button!==0)translate(dx,dy);
 else if(view.mode==='free')apply({type:'orbit',yaw:-dx*.008,pitch:dy*.006});
 else dragTotal+=dx;
});
function end(e,cancelled=false){
 if(!pointers.has(e.pointerId))return;
 const p=pointers.get(e.pointerId);
 if(!cancelled&&pointers.size===1&&!multi&&!pan&&p.button===0){
  if(placing){let piece=makePiece(placing,color,material,tint),position=positionFrom(piece,e.clientX,e.clientY);
   ghost=null;if(position&&edit({type:'add',shape:piece.shape,color:piece.color,material:piece.material,tint:piece.tint,position,size:piece.size,rotation:piece.rotation}))choose(editor.snapshot().pieces.at(-1).id);
  }else if(p.hitId&&p.move){let target=ghost;ghost=null;if(target)edit({type:'move',id:p.hitId,position:target.position});}
  else if(!p.hitId&&view.mode==='restricted'&&Math.abs(dragTotal)>36)apply({type:'turn',steps:dragTotal>0?-1:1});
  else if(!p.hitId&&Math.hypot(p.x-p.startX,p.y-p.startY)<6)choose(null);
 }
 pointers.delete(e.pointerId);
 if(!pointers.size){dragTotal=0;multi=false;if(cancelled){ghost=null;repaint()}}
}
canvas.addEventListener('pointerup',e=>end(e));canvas.addEventListener('pointercancel',e=>end(e,true));canvas.addEventListener('lostpointercapture',e=>end(e,true));
canvas.addEventListener('wheel',e=>{e.preventDefault();apply({type:'zoom',factor:Math.exp(-e.deltaY*.0015)})},{passive:false});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('keydown',e=>{
 if(e.target instanceof HTMLButtonElement)return;
 const commands={ArrowLeft:{type:'turn',steps:-1},ArrowRight:{type:'turn',steps:1},ArrowUp:{type:'pan',right:0,back:-.5},ArrowDown:{type:'pan',right:0,back:.5},'+':{type:'zoom',factor:1.22},'=':{type:'zoom',factor:1.22},'-':{type:'zoom',factor:1/1.22},Home:{type:'reset'}};
 let c=commands[e.key];if(c){e.preventDefault();apply(c)}
 if(e.key==='Escape'){help(false);choose(null)}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();if(e.shiftKey)editor.redo();else editor.undo();persist();ghost=null;updateEditor()}
});
new ResizeObserver(repaint).observe(canvas);
updateEditor();
