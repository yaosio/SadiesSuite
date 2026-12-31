export function touchAction(button,action,{maxTravel=Infinity}={}){
 let active=null,handled=null,press=null;
 // The path-anchor button lives near the toy. A stroke that begins on
 // it is not an intentional click, even if the pointer returns.
 if(Number.isFinite(maxTravel)){
  button.addEventListener('pointerdown',e=>{press={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};button.setPointerCapture?.(e.pointerId)});
  button.addEventListener('pointermove',e=>{if(press?.id===e.pointerId&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>maxTravel)press.moved=true});
  button.addEventListener('pointerup',e=>{if(press?.id===e.pointerId&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>maxTravel)press.moved=true});
  button.addEventListener('pointercancel',e=>{if(press?.id===e.pointerId)press.moved=true})
 }
 button.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&!button.disabled){active=e.pointerId;handled=null}});
 button.addEventListener('pointercancel',e=>{if(active===e.pointerId)active=null});
 button.addEventListener('pointerup',e=>{
  if(e.pointerType!=='touch'||active!==e.pointerId)return;active=null;
  const r=button.getBoundingClientRect();
  if(press?.moved||button.disabled||e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return;
  handled={id:e.pointerId,until:performance.now()+700};action();
 });
 button.addEventListener('click',e=>{
  if(handled&&performance.now()<handled.until&&(e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents||!e.pointerType&&e.detail>0)){handled=null;return}
  if(!button.disabled&&(!press?.moved||e.detail===0))action()
 });
}
