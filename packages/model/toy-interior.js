import {householdSpecs} from './household-objects.js?v=0.17.33';
import {floorSpace,footprintOnFloor,footprintBlocksDoor,createFloorSpaceReader} from './floor-space.js?v=0.17.33';
// Room accents are small, reusable semantic assets. All coordinates are
// continuous in the same entrance-relative frame as the furnished room.
export const accentSpecs=Object.freeze({
 plant:Object.freeze({...householdSpecs.plant,surfaces:['floor','floor-space']}),
 stool:Object.freeze({...householdSpecs.stool,surfaces:['floor','floor-space']}),
 cup:Object.freeze({...householdSpecs.cup,surfaces:['table-top','counter','nightstand']}),
 book:Object.freeze({...householdSpecs.book,surfaces:['table-top','counter','nightstand']}),
 cushion:Object.freeze({...householdSpecs.cushion,surfaces:['sofa-seat']})
});
export function roomFrame(entrance){
 const rotation=entrance?.axis===0?(entrance.sign===1?1:3):entrance?.sign===-1?2:0;
 return {rotation,cos:[1,0,-1,0][rotation],sin:[0,1,0,-1][rotation],mirror:rotation===1||rotation===2?-1:1};
}
const clip=(x,a,b)=>Math.max(a,Math.min(b,x));
// Nearest feasible center of an axis-aligned footprint in continuous space.
// Forbidden rectangles are obstacle projections already expanded by the
// required footprint and clearance. Candidate coordinates are the actual
// boundaries and the touch location, not grid cells.
export function nearestClearPoint(touch,limits,obstacles,maxDistance=1,{support=()=>true,edgesX=[],edgesZ=[]}={}){
 const [xmin,xmax,zmin,zmax]=limits;if(xmin>xmax||zmin>zmax)return null;
 const xs=new Set([clip(touch[0],xmin,xmax),xmin,xmax]),zs=new Set([clip(touch[1],zmin,zmax),zmin,zmax]);
 for(const [a,b,c,d] of obstacles){if(a>=xmin&&a<=xmax)xs.add(a);if(b>=xmin&&b<=xmax)xs.add(b);if(c>=zmin&&c<=zmax)zs.add(c);if(d>=zmin&&d<=zmax)zs.add(d)}
 for(const x of edgesX)if(x>=xmin&&x<=xmax)xs.add(x);for(const z of edgesZ)if(z>=zmin&&z<=zmax)zs.add(z);
 let best=null,dist=maxDistance*maxDistance;
 // One coordinate alone cannot consume more than the full squared-distance
 // budget. Apply this after portable rounding, preserving candidate order.
 // This removes remote floor edges before taking the Cartesian product.
 const round=n=>Math.round(n*1000)/1000;
 const localX=[...xs].map(round).filter(x=>x>=xmin-.001&&x<=xmax+.001&&(x-touch[0])**2<=dist);
 const localZ=[...zs].map(round).filter(z=>z>=zmin-.001&&z<=zmax+.001&&(z-touch[1])**2<=dist);
 for(const x of localX)for(const z of localZ){
  const delta=(x-touch[0])**2+(z-touch[1])**2;
  if(delta>dist||obstacles.some(([a,b,c,d])=>x>a+.001&&x<b-.001&&z>c+.001&&z<d-.001))continue;
  if(support(x,z)&&(best===null||delta<dist)){best=[x,z];dist=delta}
 }
 return best;
}
const same=(a,b)=>a&&b&&a.x===b.x&&a.y===b.y&&a.z===b.z;
function floorAccent(town,cell,hit,seed,halfExtents,themeSeed){
 const space=floorSpace(town.cells,cell);if(!space.rects.length)return null;
 const touch=[hit.point[0],hit.point[2]],base=cell.y*2+.16,margin=.015;
 const xmin=Math.min(...space.rects.map(r=>r[0])),xmax=Math.max(...space.rects.map(r=>r[1])),zmin=Math.min(...space.rects.map(r=>r[2])),zmax=Math.max(...space.rects.map(r=>r[3]));
 const wallSide=Math.min(touch[0]-xmin,xmax-touch[0],touch[1]-zmin,zmax-touch[1])<.4;
 const kinds=themeSeed%3===0||wallSide?['plant','stool']:['stool','plant'],candidates=[],pieces=town.model.pieces.map(p=>({q:p.position,h:halfExtents(p)}));
 for(const kind of kinds){
  const spec=accentSpecs[kind],hx=spec.foot[0]/2+margin,hz=spec.foot[1]/2+margin,obstacles=[],edgesX=[],edgesZ=[];
  for(const [a,b,c,d] of space.rects){edgesX.push(a-hx,a+hx,b-hx,b+hx);edgesZ.push(c-hz,c+hz,d-hz,d+hz)}
  for(const {q,h} of pieces){
   if(q[1]+h[1]<=base+1e-6||q[1]-h[1]>=base+spec.height-1e-6||Math.abs(q[0]-touch[0])>h[0]+1.4||Math.abs(q[2]-touch[1])>h[2]+1.4)continue;
   obstacles.push([q[0]-h[0]-hx,q[0]+h[0]+hx,q[2]-h[2]-hz,q[2]+h[2]+hz]);
  }
  for(const [a,b,c,d] of space.doors)obstacles.push([a-hx,b+hx,c-hz,d+hz]);
  const near=nearestClearPoint(touch,[xmin+hx,xmax-hx,zmin+hz,zmax-hz],obstacles,.85,{edgesX,edgesZ,support:(x,z)=>footprintOnFloor(space.rects,x,z,hx-.002,hz-.002)&&!footprintBlocksDoor(space.doors,x,z,hx-.002,hz-.002)});
  if(near)candidates.push({kind,anchor:'floor-space',x:Math.round((near[0]-cell.x*2.5)*1000)/1000,z:Math.round((near[1]-cell.z*2.5)*1000)/1000,seed});
 }
 const existing=space.rooms.flatMap(c=>c.accents??[]),score=a=>(a.x+cell.x*2.5-touch[0])**2+(a.z+cell.z*2.5-touch[1])**2+.10*kinds.indexOf(a.kind)+.06*existing.filter(e=>e.kind===a.kind).length;
 return candidates.sort((a,b)=>score(a)-score(b))[0]??null;
}
export function planInteriorAccent(town,cell,hit,seed,halfExtents,themeSeed=cell?.furnishSeed){
 if(!cell||cell.kind||themeSeed===undefined||!hit?.point)return null;
 const own=Object.entries(town.owners).filter(([,o])=>same(o,cell)),byId=new Map(town.model.pieces.map(p=>[p.id,p]));
 const door=own.find(([,o])=>o.part==='door')?.[1]?.face,frame=roomFrame(door),{rotation,cos,sin,mirror}=frame,origin=[cell.x*2.5,cell.y*2+.16,cell.z*2.5];
 const local=([x,y,z])=>{x-=origin[0];z-=origin[2];return [mirror*(x*cos-z*sin),y-origin[1],x*sin+z*cos]};
 const box=p=>{const center=local(p.position),h=halfExtents(p);return {center,half:rotation%2?[h[2],h[1],h[0]]:h}};
 const parts=new Map(own.map(([id,o])=>[o.part,byId.get(id)])),hitPart=town.owners[hit.id]?.part?.replace(/^furniture-/,'')??'floor',click=local(hit.point);
 let anchor=hitPart;
 if(hitPart==='book')anchor='table-top';
 if(hitPart==='sink'||hitPart==='tap')anchor='counter';
 const suitable=Object.entries(accentSpecs).filter(([,s])=>s.surfaces.includes(anchor)).map(([kind])=>kind);
 if(!suitable.length||anchor==='floor'||cell.furnishSeed===undefined)return floorAccent(town,cell,hit,seed,halfExtents,themeSeed);
 // Surface accents only on a real support, not in the air or on an
 // unrelated object's side. Floor accents are placed near the touch.
 const parent=anchor==='floor'?null:parts.get('furniture-'+anchor);if(anchor!=='floor'&&!parent)return null;
 const parentBox=parent?box(parent):{center:[0,-.08,0],half:[1.09,.08,1.09]},base=parentBox.center[1]+parentBox.half[1];
 const candidates=[];
 for(const kind of suitable){
  const spec=accentSpecs[kind],hx=spec.foot[0]/2,hz=spec.foot[1]/2,margin=.015,pc=parentBox.center,ph=parentBox.half;
  const limits=[pc[0]-ph[0]+hx+margin,pc[0]+ph[0]-hx-margin,pc[2]-ph[2]+hz+margin,pc[2]+ph[2]-hz-margin],obstacles=[];
  for(const p of town.model.pieces){
   const {center:q,half:h}=box(p);
   if(q[1]+h[1]<=base+1e-6||q[1]-h[1]>=base+spec.height-1e-6)continue;
   if(Math.abs(q[0])>3||Math.abs(q[2])>3)continue;
   obstacles.push([q[0]-h[0]-hx-margin,q[0]+h[0]+hx+margin,q[2]-h[2]-hz-margin,q[2]+h[2]+hz+margin]);
  }
  if(door&&anchor==='floor')obstacles.push([-.45-hx-margin,.45+hx+margin,.40-hz-margin,2+hz+margin]);
  const near=nearestClearPoint([click[0],click[2]],limits,obstacles,anchor==='floor'?.85:1.5);
  if(near)candidates.push({kind,anchor,x:near[0],z:near[1],seed});
 }
 if(!candidates.length)return null;
 const score=a=>(a.x-click[0])**2+(a.z-click[2])**2+.10*suitable.indexOf(a.kind)+.06*(cell.accents??[]).filter(e=>e.kind===a.kind).length;
 candidates.sort((a,b)=>score(a)-score(b));
 // Equivalent choices are determined by seed without wandering far.
 return candidates[0];
}

// Portable accents reference a semantic support from the same room recipe.
// Their positions are continuous and rotate with the entrance-relative room.
export function validatedAccents(room){
 if(room.accents===undefined)return [];
 if(room.kind&&room.kind!=='room'||!Array.isArray(room.accents)||room.accents.length>3000)throw Error('Invalid room accents.');
 return room.accents.map(a=>{
  const spec=Object.hasOwn(accentSpecs,a?.kind)?accentSpecs[a.kind]:null;
  if(!spec||!spec.surfaces.includes(a.anchor)||(a.anchor!=='floor-space'&&room.furnishSeed===undefined)||![a.x,a.z].every(n=>Number.isFinite(n)&&Math.abs(n)<=(a.anchor==='floor-space'?64:1.25))||!Number.isSafeInteger(a.seed)||a.seed<0||a.seed>4294967295)throw Error('Invalid room accent.');
  return {kind:a.kind,anchor:a.anchor,x:a.x,z:a.z,seed:a.seed};
 });
}

export function floorAccentSupported(cells,cell,a,space=floorSpace(cells,cell)){
 if(a.anchor!=='floor-space')return true;const spec=accentSpecs[a.kind],x=cell.x*2.5+a.x,z=cell.z*2.5+a.z,hx=spec.foot[0]/2,hz=spec.foot[1]/2;
 return footprintOnFloor(space.rects,x,z,hx,hz)&&!footprintBlocksDoor(space.doors,x,z,hx,hz);
}
export function removeUnsupportedFloorAccents(cells){
 const read=createFloorSpaceReader(cells);return cells.map(c=>c.accents?{...c,accents:c.accents.filter(a=>a.anchor!=='floor-space'||floorAccentSupported(cells,c,a,read(c)))}:c);
}
