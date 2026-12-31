export function touchAction(button,action){
 let active=null,handled=null;
 button.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&!button.disabled){active=e.pointerId;handled=null}});
 button.addEventListener('pointercancel',e=>{if(active===e.pointerId)active=null});
 button.addEventListener('pointerup',e=>{
  if(e.pointerType!=='touch'||active!==e.pointerId)return;active=null;
  const r=button.getBoundingClientRect();
  if(button.disabled||e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return;
  handled={id:e.pointerId,until:performance.now()+700};action();
 });
 button.addEventListener('click',e=>{
  if(handled&&performance.now()<handled.until&&(e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents||!e.pointerType&&e.detail>0)){handled=null;return}
  if(!button.disabled)action()
 });
}
