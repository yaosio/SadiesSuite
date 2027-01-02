import {createRecipeBudget} from './direct-recipe-budget.js?v=0.17.38';
import {createWeightedCache} from './derived-cache.js?v=0.17.38';
export {createWeightedCache} from './derived-cache.js?v=0.17.38';
export {packDirectSave,unpackDirectSave} from './direct-save.js?v=0.17.38';
import {potentialNeighbors,curvedCandidates} from './join-neighbors.js?v=0.17.38';
import {SHAPE_HULLS} from './shape-hulls.js?v=0.17.38';
import {hull2,intersect2,dynamicJoinHull} from './partial-join.js?v=0.17.38';
import {contactPlane,collar} from './curved-join.js?v=0.17.38';
import {aabbGridSeparated,visitGridPairs} from './aabb-certificate.js?v=0.17.38';
import {convexSolidOverlap,CONTACT_EPS,verticalOverlapInterval,separatingContactHint} from './solid-overlap.js?v=0.17.38';
import {planZone,zoneAtPoint,pruneUnsupportedZones,zoneBlueprint,zoneHouseholds} from './toy-zones.js?v=0.17.38';
import {planInteriorAccent as planAccent,removeUnsupportedFloorAccents} from './toy-interior.js?v=0.17.38';
import {townRecipe,createTownRecipeCache,MAX_TOWN_CELLS} from './toy-town.js?v=0.17.38';
export {TOWN_CELL,TOWN_STORY,MAX_TOWN_CELLS,toyAssembly,toyDrop} from './toy-town.js?v=0.17.38';
// The editable document and commands are independent of browser and renderer.
// Numeric values are world units. Position is the center of each piece.
export const SHAPES=Object.freeze({block:Object.freeze([1,1,1]),slab:Object.freeze([2,.25,1]),panel:Object.freeze([2,.16,2]),cylinder:Object.freeze([1,1,1]),sphere:Object.freeze([1,1,1]),wedge:Object.freeze([1.5,1,1]),cone:Object.freeze([1,1.4,1]),dome:Object.freeze([1,.65,1]),pyramid:Object.freeze([1,1,1])});
export const PALETTE=Object.freeze(['wood','cream','sage','coral','azure','plum','stone','ochre']);
export const MATERIALS=Object.freeze(['timber','plaster','stone','paint','ceramic','fabric','grass','paving','tile','mosaic']);
const defaultMaterial=color=>color==='wood'?'timber':color==='cream'?'plaster':color==='stone'?'stone':'paint';
function finishFor(color,material,tint){
 if(!PALETTE.includes(color))throw Error('Unknown color');
 const surface=material??defaultMaterial(color);
 if(!MATERIALS.includes(surface))throw Error('Unknown material');
 if(tint!=null&&(typeof tint!=='string'||!/^#[0-9a-f]{6}$/i.test(tint)))throw Error('Invalid custom color');
 return Object.freeze({color,material:surface,tint:tint==null?null:tint.toLowerCase()});
}
import {MODEL_LIMITS} from './model-limits.js?v=0.17.38';
export {MODEL_LIMITS} from './model-limits.js?v=0.17.38';
const {minSize,maxSize,maxPosition,maxPieces}=MODEL_LIMITS;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
const vec=(v,min,max,name)=>{if(!Array.isArray(v)||v.length!==3||!v.every(x=>finite(x)&&x>=min&&x<=max))throw Error('Invalid '+name);return Object.freeze([...v])};
const rot=r=>{if(!Number.isInteger(r))throw Error('Rotation must be a whole turn step');return ((r%4)+4)%4};
const validId=id=>typeof id==='string'&&/^p[1-9][0-9]*$/.test(id);
// Surface doodles are independent of pigment/texture and remain normalized
// to the original primitive as it is moved, rotated or resized. Document-wide
// limits keep art replay and portable/cloud snapshots bounded.
export const MAX_ART_SAMPLES=24000,MAX_ART_SEGMENTS=2400,MAX_ART_POINTS_PER_SEGMENT=2048;
export const ART_COORD_MAX=1024,ART_WIDTH_MAX=256;
const EMPTY_ART=Object.freeze([]),knownSegments=new WeakMap(),knownPointPayloads=new WeakMap(),knownArtwork=new WeakMap(),knownPieces=new WeakMap(),knownDocuments=new WeakMap();
function chargeArt(budget,count){
 budget.segments+=count.segments;budget.samples+=count.samples;
 if(budget.segments>MAX_ART_SEGMENTS||budget.samples>MAX_ART_SAMPLES)throw Error('Surface painting limit reached. Clear some artwork first.');
}
function validatedArtSegment(segment,budget){
 const known=knownSegments.get(segment);
 if(known){chargeArt(budget,known);return segment}
 const {face,color,width,points:rawPoints}=segment??{};
 const cached=rawPoints&&knownPointPayloads.get(rawPoints);
 if(cached&&cached.face===face&&cached.color===color&&cached.width===width){chargeArt(budget,knownSegments.get(cached.value));return cached.value}

 if(!Number.isInteger(face)||face<0||face>5||
    typeof color!=='string'||!/^#[0-9a-f]{6}$/i.test(color)||
    !Number.isInteger(width)||width<1||width>ART_WIDTH_MAX||
    !Array.isArray(rawPoints)||rawPoints.length<1||rawPoints.length>MAX_ART_POINTS_PER_SEGMENT)
  throw Error('Invalid surface paint stroke.');
 const points=Array.from(rawPoints,p=>{
  if(!Array.isArray(p)||p.length!==2)throw Error('Invalid surface paint point.');
  const [x,y]=p;if(![x,y].every(v=>Number.isInteger(v)&&v>=0&&v<=ART_COORD_MAX))throw Error('Invalid surface paint point.');
  return Object.freeze([x,y]);
 });
 const count={segments:1,samples:points.length};chargeArt(budget,count);
 const result=Object.freeze({face,color:color.toLowerCase(),width,points:Object.freeze(points)});
 knownSegments.set(result,count);if(Object.isFrozen(rawPoints)&&rawPoints.every(Object.isFrozen))knownPointPayloads.set(rawPoints,{face,color,width,value:result});return result;
}
function validatedArt(art,budget){
 if(art===undefined)return EMPTY_ART;
 if(!Array.isArray(art)||art.length>MAX_ART_SEGMENTS)throw Error('Invalid surface artwork.');
 if(!art.length)return EMPTY_ART;
 const known=knownArtwork.get(art);if(known){chargeArt(budget,known);return art}
 const before={...budget},result=Object.freeze(Array.from(art,segment=>validatedArtSegment(segment,budget)));
 knownArtwork.set(result,{segments:budget.segments-before.segments,samples:budget.samples-before.samples});return result;
}
// Only our own canonical deeply frozen results are trusted by identity.
// Never accept arbitrary caller-frozen objects. Budget charges are repeated
// each time a piece appears in a rebuilt document, even on a cache hit.
function validatedPiece(p,budget={segments:0,samples:0}){
 const known=knownPieces.get(p);if(known){chargeArt(budget,known);return p}
 const {id,shape,color,material,tint,position,size,rotation,tilt,art}=p??{};
 if(!validId(id)||!Object.hasOwn(SHAPES,shape)||!PALETTE.includes(color))throw Error('Invalid piece');
 const before={...budget},result=Object.freeze({id,shape,...finishFor(color,material,tint),position:vec(position,-maxPosition,maxPosition,'position'),size:vec(size,minSize,maxSize,'size'),rotation:rot(rotation),tilt:rot(tilt??0),art:validatedArt(art,budget)});
 knownPieces.set(result,{segments:budget.segments-before.segments,samples:budget.samples-before.samples});return result;
}
// Repainting a canonical piece cannot change its checked shape or pose.
function checkedArtPiece(piece,art){
 const known=knownPieces.get(piece);if(!known)return validatedPiece({...piece,art});
 const budget={segments:0,samples:0},value=Object.freeze({...piece,art:validatedArt(art,budget)});
 knownPieces.set(value,{...budget,...(known.half?{half:known.half}:{})});return value
}
// Map a real local surface hit onto one of six normalized atlas islands.
// Dominant normal ties are resolved in X,Y,Z order, and tangent coordinates
// are in ascending axis order on both signs of each face.
export function surfaceProjection(point,normal){
 if(!Array.isArray(point)||point.length!==3||![point[0],point[1],point[2]].every(finite)||!Array.isArray(normal)||normal.length!==3||![normal[0],normal[1],normal[2]].every(finite)||Math.hypot(...normal)<1e-9)
  throw Error('Invalid surface projection.');
 const absolute=normal.map(Math.abs),axis=absolute.indexOf(Math.max(...absolute));
 const tangents=[0,1,2].filter(i=>i!==axis);
 const quantize=value=>Math.round(clamp(value+.5,0,1)*ART_COORD_MAX);
 return Object.freeze({face:axis*2+(normal[axis]>0?1:0),u:quantize(point[tangents[0]]),v:quantize(point[tangents[1]])});
}
const validGroupId=id=>typeof id==='string'&&/^g[1-9][0-9]*$/.test(id);
function validatedGroups(groups,nextGroupId,pieceIds){
 if(!Number.isSafeInteger(nextGroupId)||nextGroupId<1||!Array.isArray(groups)||groups.length>Math.floor(maxPieces/2))throw Error('Invalid groups');
 const groupIds=new Set(),members=new Set();
 return Object.freeze(groups.map(group=>{
  if(!group||!validGroupId(group.id)||groupIds.has(group.id)||Number(group.id.slice(1))>=nextGroupId||
     !Array.isArray(group.ids)||group.ids.length<2||group.ids.length>maxPieces)throw Error('Invalid group');
  groupIds.add(group.id);
  for(const id of group.ids){
   if(!pieceIds.has(id)||members.has(id))throw Error('Missing or overlapping group member');
   members.add(id);
  }
  return Object.freeze({id:group.id,ids:Object.freeze([...group.ids])});
 }));
}
// The only entry to this private canonical identity cache is validated
// construction below or an invariant-preserving edit from a known document.
function canonicalDocument(pieces,nextId,groups,nextGroupId,budget){
 const result=Object.freeze({version:3,nextId,nextGroupId,pieces:Object.freeze(pieces),groups});
 knownDocuments.set(result,{segments:budget.segments,samples:budget.samples});return result;
}
function buildDocument(pieces,nextId,groups=[],nextGroupId=1){
 if(!Number.isSafeInteger(nextId)||nextId<1||!Array.isArray(pieces)||pieces.length>maxPieces)throw Error('Invalid document');
 const budget={segments:0,samples:0};
 const valid=pieces.map(p=>validatedPiece(p,budget)),ids=new Set(valid.map(p=>p.id));
 if(ids.size!==valid.length||valid.some(p=>Number(p.id.slice(1))>=nextId))throw Error('Duplicate or invalid piece ID');
 return canonicalDocument(valid,nextId,validatedGroups(groups,nextGroupId,ids),nextGroupId,budget);
}
export function emptyDocument(){return buildDocument([],1)}
export function loadDocument(input){
 if(!input||![1,2,3].includes(input.version)||!Array.isArray(input.pieces)||input.pieces.length>maxPieces)throw Error('Unsupported or invalid document');
 if(input.version<3&&input.pieces.some(p=>p?.art!==undefined&&(!Array.isArray(p.art)||p.art.length!==0)))
  throw Error('Artwork requires a version 3 document.');
 if(input.version===3&&input.pieces.some(p=>!Array.isArray(p?.art)))throw Error('Invalid painted document.');
 if(input.version===1)return buildDocument(input.pieces,input.nextId);
 if(!Array.isArray(input.groups)||!Number.isSafeInteger(input.nextGroupId))throw Error('Invalid grouped document');
 return buildDocument(input.pieces,input.nextId,input.groups,input.nextGroupId);
}
function membersFor(doc,id){
 const group=doc.groups?.find(g=>g.id===id);
 if(!group)throw Error('Unknown group');
 const ids=new Set(group.ids);
 return doc.pieces.filter(p=>ids.has(p.id));
}
function boundsForMembers(members){
 if(!Array.isArray(members)||members.length===0)throw Error('Object has no pieces');
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(const p of members){
  const half=halfExtents(p);
  for(let i=0;i<3;i++){min[i]=Math.min(min[i],p.position[i]-half[i]);max[i]=Math.max(max[i],p.position[i]+half[i]);}
 }
 return {min,max};
}
function anchorForMembers(members){
 const {min,max}=boundsForMembers(members);
 return Object.freeze(min.map((v,i)=>(v+max[i])/2));
}
// A group is a flat relation among editable pieces, not a new merged mesh.
// Its anchor is the center of the union's world-axis extent.
export function groupAnchor(doc,id){
 return anchorForMembers(membersFor(doc,id));
}
// A portable object has the same validated model format as a full project.
export function objectAnchor(model){
 return anchorForMembers(model?.pieces);
}
export function extractGroupDocument(doc,groupId){
 const members=membersFor(doc,groupId);
 const anchor=anchorForMembers(members);
 // At the extreme edges of the world, a very asymmetric group can have a
 // bounding midpoint that would push one recentered piece past +/-100.
 // Clamp the origin to a feasible interval; the source's actual union
 // anchor will still be used when it is inserted into another build.
 const origin=anchor.map((v,i)=>clamp(v,
  Math.max(...members.map(p=>p.position[i]))-maxPosition,
  Math.min(...members.map(p=>p.position[i]))+maxPosition));
 const pieces=members.map((p,i)=>({...p,id:'p'+(i+1),position:p.position.map((v,j)=>v-origin[j])}));
 return buildDocument(pieces,pieces.length+1,[{id:'g1',ids:pieces.map(p=>p.id)}],2);
}
export function makePiece(shape,color='wood',material,tint=null){if(!Object.hasOwn(SHAPES,shape))throw Error('Unknown shape');return Object.freeze({shape,...finishFor(color,material,tint),size:SHAPES[shape],rotation:0,tilt:0,art:EMPTY_ART})}
export function applyCommand(doc,c){
 if(!doc||!c||typeof c.type!=='string')throw Error('Edit command required');
 if(doc.version!==3)doc=loadDocument(doc);
 const ps=doc.pieces,groups=doc.groups;
 const rebuild=(pieces=ps,nextId=doc.nextId,updatedGroups=groups,nextGroupId=doc.nextGroupId)=>buildDocument(pieces,nextId,updatedGroups,nextGroupId);
 if(c.type==='create-group'){
  if(!Array.isArray(c.ids)||c.ids.length<2||c.ids.length>maxPieces)throw Error('Choose at least two pieces to group');
  // Full validation enforces real piece IDs, no duplicates or preexisting
  // membership, and stable monotonically allocated group IDs.
  return rebuild(ps,doc.nextId,[...groups,{id:'g'+doc.nextGroupId,ids:c.ids}],doc.nextGroupId+1);
 }
 if(c.type==='ungroup'){
  if(!groups.some(group=>group.id===c.id))throw Error('Unknown group');
  return rebuild(ps,doc.nextId,groups.filter(group=>group.id!==c.id));
 }
 if(c.type==='move-group'){
  const members=membersFor(doc,c.id),anchor=anchorForMembers(members);
  if((c.delta==null)===(c.position==null))throw Error('Choose a group delta or target position');
  const delta=c.delta!=null?vec(c.delta,-2*maxPosition,2*maxPosition,'group delta'):
   vec(c.position,-maxPosition,maxPosition,'group position').map((v,i)=>v-anchor[i]);
  const ids=new Set(members.map(p=>p.id));
  const outside=ps.filter(p=>!ids.has(p.id));
  // Validate every candidate before constructing a new immutable document.
  // Internal relative geometry is identical, including legacy contacts;
  // only collisions with outsiders and world-center bounds need checking.
  const moved=new Map(members.map(p=>{
   const q=validatedPiece({...p,position:p.position.map((v,i)=>v+delta[i])});
   requireAboveFloor(q);
   return [q.id,q];
  }));
  preventAssemblyOverlap([...moved.values()],outside);
  return rebuild(ps.map(p=>moved.get(p.id)??p));
 }
 if(c.type==='insert-object'){
  const source=loadDocument(c.model),members=source.pieces;
  const anchor=anchorForMembers(members);
  const target=vec(c.position,-maxPosition,maxPosition,'object position');
  if(ps.length+members.length>maxPieces||!Number.isSafeInteger(doc.nextId+members.length))throw Error('Too many pieces');
  const inserted=members.map((p,i)=>validatedPiece({...p,id:'p'+(doc.nextId+i),
   position:p.position.map((v,j)=>target[j]+(v-anchor[j]))}));
  // Unlike transporting an already-authored group, importing creates new
  // pieces. Reject a legacy file that would introduce hidden members.
  for(const p of inserted)requireAboveFloor(p);
  preventInternalEnclosure(inserted);
  preventAssemblyOverlap(inserted,ps);
  const grouped=inserted.length>1;
  const updatedGroups=grouped?[...groups,{id:'g'+doc.nextGroupId,ids:inserted.map(p=>p.id)}]:groups;
  return rebuild([...ps,...inserted],doc.nextId+inserted.length,updatedGroups,doc.nextGroupId+(grouped?1:0));
 }
 if(c.type==='add'){
  const p=validatedPiece({id:'p'+doc.nextId,...makePiece(c.shape,c.color,c.material,c.tint),position:c.position,size:c.size??SHAPES[c.shape],rotation:c.rotation??0,tilt:c.tilt??0,art:c.art===undefined?EMPTY_ART:c.art});
  requireAboveFloor(p);preventSolidOverlap(p,ps);
  const prior=knownDocuments.get(doc);
  if(prior){
   // Existing IDs are strictly below nextId. Appending exactly that ID
   // cannot duplicate a piece or invalidate any existing group membership.
   if(ps.length>=maxPieces||!Number.isSafeInteger(doc.nextId+1))throw Error('Invalid document');
   const budget={...prior};chargeArt(budget,knownPieces.get(p));
   return canonicalDocument([...ps,p],doc.nextId+1,groups,doc.nextGroupId,budget);
  }
  return rebuild([...ps,p],doc.nextId+1);
 }
 if(c.type==='paint-many'){
  if(!Array.isArray(c.ids)||c.ids.length===0||c.ids.length>maxPieces)throw Error('Invalid brush targets');
  const ids=new Set(c.ids);if(ids.size!==c.ids.length||[...ids].some(id=>!validId(id)))throw Error('Duplicate or invalid brush targets');
  if(ps.filter(p=>ids.has(p.id)).length!==ids.size)throw Error('Unknown brush target');
  return rebuild(ps.map(p=>ids.has(p.id)?validatedPiece({...p,color:c.color??p.color,tint:c.tint??null}):p));
 }
 if(c.type==='draw-stroke'){
  if(!Array.isArray(c.segments)||c.segments.length<1||c.segments.length>MAX_ART_SEGMENTS)throw Error('Invalid surface paint stroke.');
  const pieceIds=new Set(ps.map(p=>p.id)),additions=new Map(),budget={segments:0,samples:0};
  for(const segment of c.segments){
   if(!segment||!pieceIds.has(segment.id))throw Error('Unknown surface paint target.');
   const art=validatedArtSegment(segment,budget);
   if(!additions.has(segment.id))additions.set(segment.id,[]);
   additions.get(segment.id).push(art);
  }
  // A single command commits all islands/objects traversed by the gesture.
  // buildDocument validates the entire combined art budget before returning.
  const prior=knownDocuments.get(doc);
  if(prior){
   const budget={...prior};
   const edited=ps.map(p=>{
    if(!additions.has(p.id))return p;
    const old=knownPieces.get(p);budget.segments-=old.segments;budget.samples-=old.samples;
    // All changed records keep their IDs, and adding segments is monotone
    // in both budget counts. The final total is precisely the old total plus
    // the new gesture, without charging every untouched piece again.
    return validatedPiece({...p,art:[...p.art,...additions.get(p.id)]},budget);
   });
   return canonicalDocument(edited,doc.nextId,groups,doc.nextGroupId,budget);
  }
  return rebuild(ps.map(p=>additions.has(p.id)?{...p,art:[...p.art,...additions.get(p.id)]}:p));
 }
 const at=ps.findIndex(p=>p.id===c.id);if(at<0)throw Error('Unknown piece');
 const p=ps[at];
 // A smart door converts one unpainted stand-alone block into an
 // editable room. The geometry is entirely existing convex primitives,
 // not a visual cutout: walls, floor and ceiling are actual solids.
 // The transformation is one validated command/undo and retains v3 files.
 if(c.type==='hollow-room'){
  if(p.shape!=='block')throw Error('Choose a solid block for the door.');
  if(p.art.length)throw Error('Use an unpainted block so your drawing is not lost.');
  if(groups.some(g=>g.ids.includes(p.id)))throw Error('Separate this block from its group first.');
  if(![0,2].includes(c.axis)||![-1,1].includes(c.sign))throw Error('Choose a side for the door.');
  const n=c.axis,u=2-n,sign=c.sign,half=halfExtents(p),width=2*half[u],depth=2*half[n],height=2*half[1];
  if(Math.min(width,depth,height)<.875)throw Error('Stretch the block a little bigger for a room.');
  const t=Math.max(minSize,Math.min(.25,Math.min(width,depth,height)*.1)),
   ih=height-2*t,id=depth-2*t,doorW=Math.min(width*.5,width-2*minSize,id-minSize),
   doorH=Math.min(height*.75,ih-minSize),jamb=(width-doorW)/2;
  if([t,ih,id,doorW,doorH,jamb,ih-doorH].some(x=>x<minSize-1e-9))throw Error('Stretch the block a little bigger for a room.');
  const walls=[],baseY=-half[1]+t;
  function part(w,h,d,x,y,z,door=false){
   const size=[0,h,0],position=[...p.position];
   size[u]=w;size[n]=d;position[u]+=x;position[1]+=y;position[n]+=z;
   const finish=door?{color:'azure',material:'paint',tint:'#438c90'}:{color:p.color,material:p.material,tint:p.tint};
   walls.push(validatedPiece({id:'p'+(doc.nextId+walls.length),shape:'block',...finish,size,position,rotation:0,tilt:0,art:EMPTY_ART}))
  }
  part(width,t,depth,0,-half[1]+t/2,0); // floor
  part(width,t,depth,0,half[1]-t/2,0); // removable ceiling
  part(width,ih,t,0,0,-sign*(half[n]-t/2)); // back
  for(const side of [-1,1])part(t,ih,id,side*(half[u]-t/2),0,0);
  for(const side of [-1,1])part(jamb,ih,t,side*(doorW/2+jamb/2),0,sign*(half[n]-t/2));
  part(doorW,ih-doorH,t,0,baseY+doorH+(ih-doorH)/2,sign*(half[n]-t/2));
  // Open leaf sits in the room, beside (not across) the doorway.
  part(minSize,doorH,doorW,-doorW/2+minSize/2,baseY+doorH/2,sign*(half[n]-t-doorW/2),true);
  if(ps.length-1+walls.length>maxPieces||!Number.isSafeInteger(doc.nextId+walls.length))throw Error('Too many pieces');
  const outside=ps.filter(x=>x.id!==p.id);
  for(const q of walls)requireAboveFloor(q);
  const roomState=deriveJoinState(walls);
  for(let i=0;i<walls.length;i++)for(let j=i+1;j<walls.length;j++)
   if(piecesOverlap(joinGeometry(walls[i],roomState),joinGeometry(walls[j],roomState)))throw Error('Room parts overlap.');
  preventAssemblyOverlap(walls,outside);
  return rebuild([...outside,...walls],doc.nextId+walls.length,[...groups,{id:'g'+doc.nextGroupId,ids:walls.map(q=>q.id)}],doc.nextGroupId+1)
 }
 if(c.type==='delete'){
  const remaining=groups.map(group=>({id:group.id,ids:group.ids.filter(id=>id!==c.id)})).filter(group=>group.ids.length>=2);
  return rebuild(ps.filter(x=>x.id!==c.id),doc.nextId,remaining);
 }
 let patch;
 switch(c.type){
  case 'move':patch={position:c.position};break;
  case 'resize':patch={size:c.size,position:c.position??p.position};break;
  case 'rotate':patch={rotation:c.rotation??p.rotation,tilt:c.tilt??p.tilt,position:c.position??p.position};break;
  case 'paint':patch={color:c.color??p.color,tint:c.tint??null};break;
  case 'finish':patch={material:c.material};break;
  case 'clear-art':patch={art:EMPTY_ART};break;
  default:throw Error('Unknown edit command: '+c.type);
 }
 const q=validatedPiece({...p,...patch});
 if(['move','resize','rotate'].includes(c.type)){requireAboveFloor(q);preventSolidOverlap(q,ps)}
 const next=[...ps];next[at]=q;
 return rebuild(next);
}
export function createEditor(initial=emptyDocument()){
 let current=loadDocument(initial),past=[],future=[];
 const push=()=>{past.push(current);if(past.length>100)past.shift()};
 return Object.freeze({
  snapshot:()=>current,
  dispatch(c){const next=applyCommand(current,c);push();current=next;future=[];return current},
  undo(){if(past.length){future.push(current);current=past.pop()}return current},
  redo(){if(future.length){push();current=future.pop()}return current},
  canUndo:()=>past.length>0,canRedo:()=>future.length>0
 });
}
export function halfExtents(piece){
 let [x,y,z]=piece.size.map(x=>x/2);
 if((piece.tilt??0)%2)[y,z]=[z,y];
 return piece.rotation%2?[z,y,x]:[x,y,z];
}
// The canonical primitive boundaries are shared with the renderer for
// triangulation and verified against every rendered face in regression tests.
// A broad AABB is only an inexpensive rejection, never the final decision.
export function primitiveHull(shape,joinMask=0){
 const key=hullKey(shape,joinMask);
 if(!Object.hasOwn(SHAPE_HULLS,key))throw Error('Unknown shape');
 return SHAPE_HULLS[key];
}
export function pieceHull(piece){return piece.joinHull??primitiveHull(piece.shape,piece.joinMask)}
export function joinGeometry(piece,state){return {...piece,joinMask:state.masks[piece.id]??0,joinHull:state.hulls[piece.id]??null}}
function boundsContain(outer,inner){
 const a=halfExtents(outer),b=halfExtents(inner);
 return a.every((h,i)=>Math.abs(outer.position[i]-inner.position[i])+b[i]<=h+1e-6);
}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// Flat numeric arrays avoid per-plane array iteration inside an interactive
// containment check, without changing the canonical inspectable source data.
const FLAT_PLANES=Object.fromEntries(Object.entries(SHAPE_HULLS).map(([key,h])=>[key,new Float64Array(h.planes.flat())]));
const FLAT_VERTICES=Object.fromEntries(Object.entries(SHAPE_HULLS).map(([key,h])=>[key,new Float64Array(h.vertices.flat())]));
const dynamicFlat=new WeakMap();
const flats=h=>{if(!dynamicFlat.has(h))dynamicFlat.set(h,{planes:new Float64Array(h.planes.flat()),vertices:new Float64Array(h.vertices.flat())});return dynamicFlat.get(h)};
const hullKey=(shape,joinMask=0)=>shape==='block'||shape==='slab'?'block'+(joinMask||''):shape;
export function pieceContains(outer,inner){
 if(!boundsContain(outer,inner))return false;
 const outerAxes=localAxes(outer),innerAxes=localAxes(inner);
 const relative=inner.position.map((v,i)=>v-outer.position[i]);
 // Map inner hull vertices into the outer primitive's normalized coordinates.
 const offset=outerAxes.map((axis,i)=>dot(axis,relative)/outer.size[i]);
 const matrix=outerAxes.map((axis,i)=>innerAxes.map((other,j)=>dot(axis,other)*inner.size[j]/outer.size[i]));
 const planes=outer.joinHull?flats(outer.joinHull).planes:FLAT_PLANES[hullKey(outer.shape,outer.joinMask)],epsilon=2e-6;
 // Fast sufficient acceptance: if the whole inner bounding box is inside
 // every *actual surface plane* then the inner geometry is certainly inside.
 // A failed bound is not a rejection; check the exact vertices below.
 const extent=matrix.map(row=>(Math.abs(row[0])+Math.abs(row[1])+Math.abs(row[2]))/2);
 let boxFits=true;
 for(let p=0;p<planes.length;p+=4){
  const a=planes[p],b=planes[p+1],c=planes[p+2];
  const support=a*offset[0]+b*offset[1]+c*offset[2]+Math.abs(a)*extent[0]+Math.abs(b)*extent[1]+Math.abs(c)*extent[2];
  if(support>planes[p+3]+epsilon){boxFits=false;break}
 }
 if(boxFits)return true;
 const vertices=inner.joinHull?flats(inner.joinHull).vertices:FLAT_VERTICES[hullKey(inner.shape,inner.joinMask)];
 const [m0,m1,m2]=matrix;
 for(let i=0;i<vertices.length;i+=3){
  const a=vertices[i],b=vertices[i+1],c=vertices[i+2];
  const x=offset[0]+m0[0]*a+m0[1]*b+m0[2]*c,y=offset[1]+m1[0]*a+m1[1]*b+m1[2]*c,z=offset[2]+m2[0]*a+m2[1]*b+m2[2]*c;
  for(let p=0;p<planes.length;p+=4)if(planes[p]*x+planes[p+1]*y+planes[p+2]*z>planes[p+3]+epsilon)return false;
 }
 return true;
}
// The broad phase also makes ordinary axis-aligned flush contact exact and
// inexpensive. The final decision for any overlapping broad bounds uses the
// true convex rendered hulls, including all bevels and tilted shapes.
function cachedHalfExtents(piece){
 const known=knownPieces.get(piece);
 if(!known)return halfExtents(piece);
 return known.half??=(Object.freeze(halfExtents(piece)));
}
function broadOverlap(a,b,ah=cachedHalfExtents(a)){
 const bh=cachedHalfExtents(b),ap=a.position,bp=b.position;
 return !(ah[0]+bh[0]-Math.abs(ap[0]-bp[0])<=CONTACT_EPS||
          ah[1]+bh[1]-Math.abs(ap[1]-bp[1])<=CONTACT_EPS||
          ah[2]+bh[2]-Math.abs(ap[2]-bp[2])<=CONTACT_EPS);
}
export function piecesOverlap(a,b){
 if(!broadOverlap(a,b))return false;
 return convexSolidOverlap(a,b,localAxes(a),localAxes(b));
}
// Derive flush same-finish joins from positions, never persist hidden mesh
// state. Initial scope is a single local join axis per block/slab (straight
// chains), fully matching tangential dimensions, and unpainted faces.
const JOIN_EPS=1e-6,joinCache=new WeakMap();
const eligibleJoin=p=>(p.shape==='block'||p.shape==='slab')&&!(p.art?.length);
const axisBits=mask=>mask&3?0:mask&12?1:mask&48?2:-1;
const faceBit=(p,worldAxis,worldSign)=>{
 const axes=localAxes(p),local=axes.findIndex(a=>a[worldAxis]!==0);
 return 1<<(2*local+(axes[local][worldAxis]*worldSign>0?1:0));
};
const joinFinish=p=>[p.color,p.material??defaultMaterial(p.color),p.tint??null].join('|');
// The flat part of an original rounded block's face is the central
// rectangle with normalized tangential coordinates in [-.425,.425].
// A smaller cap that fits wholly inside it can meet that surface without
// changing the host's exposed perimeter or creating a nonconvex solid.
const footprintFits=(small,host,axes)=>axes.every(i=>Math.abs(small.p.position[i]-host.p.position[i])+small.h[i]<=.85*host.h[i]+JOIN_EPS);
// Substantial actual flat support overlap, not merely overlapping AABBs.
// Keep very narrow shoulders as clean contact rather than creating a spike.
function partialFaceAllowed(a,b,tangents){
 const widths=tangents.map(i=>Math.min(a.p.position[i]+.85*a.h[i],b.p.position[i]+.85*b.h[i])-Math.max(a.p.position[i]-.85*a.h[i],b.p.position[i]-.85*b.h[i]));
 const area=e=>tangents.reduce((v,i)=>v*1.7*e.h[i],1);
 return widths.every((w,k)=>w>=.15*Math.min(a.h[tangents[k]],b.h[tangents[k]]))&&widths[0]*widths[1]>=.05*Math.min(area(a),area(b));
}
function projectedSilhouette(piece,tangents,mask=0){
 const axes=localAxes(piece),size=piece.size,base=primitiveHull(piece.shape,mask);
 return hull2(base.vertices.map(v=>tangents.map(i=>piece.position[i]+axes.reduce((sum,axis,j)=>sum+axis[i]*size[j]*v[j],0))));
}
const polygonArea=p=>Math.abs(p.reduce((sum,v,i)=>{const q=p[(i+1)%p.length];return sum+v[0]*q[1]-v[1]*q[0]},0))/2;
function commonPatch(a,b,axis,plane,maskA=0,maskB=0){
 const tangents=[0,1,2].filter(i=>i!==axis),A=projectedSilhouette(a,tangents,maskA),B=projectedSilhouette(b,tangents,maskB),shared=intersect2(A,B);
 if(shared.length<3)return null;
 const width=(poly,k)=>Math.max(...poly.map(v=>v[k]))-Math.min(...poly.map(v=>v[k]));
 return {world:shared.map(v=>[0,1,2].map(i=>i===axis?plane:v[tangents.indexOf(i)])),ratio:polygonArea(shared)/Math.min(polygonArea(A),polygonArea(B)),wide:[0,1].every(k=>width(shared,k)>=.075*Math.min(width(A,k),width(B,k)))};
}
function localPatch(piece,points){const axes=localAxes(piece);return points.map(v=>axes.map((a,i)=>dot(a,v.map((x,j)=>x-piece.position[j]))/piece.size[i]))}
const patchCache=new Map(),patchCacheLimit=1800;
function normalizedPairPatch(a,b,axis,plane,maskA=0,maskB=0){
 const relative=b.position.map((v,i)=>Math.round((v-a.position[i])*1e7)/1e7),relativePlane=Math.round((plane-a.position[axis])*1e7)/1e7;
 const key=[...a.size,a.rotation,a.tilt,...b.size,b.rotation,b.tilt,axis,relativePlane,...relative,maskA,maskB].join('|');
 if(patchCache.has(key)){const p=patchCache.get(key);patchCache.delete(key);patchCache.set(key,p);return p}
 const first={...a,position:[0,0,0]},second={...b,position:relative},patch=commonPatch(first,second,axis,relativePlane,maskA,maskB);
 // A sub-micron snapped gap can put the common visual plane just
 // outside one normalized box. Use each actual supporting face for its
 // own cap; the tiny authored separation is never enlarged or hidden.
 const facePatch=(piece,points,sign)=>{
  const axes=localAxes(piece),i=axes.findIndex(a=>a[axis]!==0),p=localPatch(piece,points);
  for(const v of p)v[i]=.5*sign*axes[i][axis];
  return p;
 };
 const sign=relative[axis]>0?1:-1;
 const result=patch?{pa:facePatch(first,patch.world,sign),pb:facePatch(second,patch.world,-sign),ratio:patch.ratio,wide:patch.wide}:null;
 patchCache.set(key,result);if(patchCache.size>patchCacheLimit)patchCache.delete(patchCache.keys().next().value);
 return result;
}
const eligibleCurved=p=>(p.shape==='sphere'||p.shape==='block'||p.shape==='slab')&&!(p.art?.length);
function contactDescriptor(p){
 const h=primitiveHull(p.shape),axes=localAxes(p);
 const map=(v,normal)=>[0,1,2].map(i=>axes.reduce((s,a,j)=>s+a[i]*v[j]*(normal?1/p.size[j]:p.size[j]),normal?0:p.position[i]));
 return {...p,half:halfExtents(p),vertices:h.vertices.map(v=>map(v,false)),normals:h.planes.map(v=>map(v,true))};
}
function localContactPlane(piece,normal,point){
 const n=localAxes(piece).map((axis,i)=>dot(axis,normal)*piece.size[i]),len=Math.hypot(...n),unit=n.map(x=>x/len);
 return [...unit,dot(unit,point)];
}
const curvedPatchCache=new Map();
function normalizedCurvedPatch(a,b){
 const relative=b.position.map((v,i)=>Math.round((v-a.position[i])*1e7)/1e7);
 const key=[a.shape,...a.size,a.rotation,a.tilt,b.shape,...b.size,b.rotation,b.tilt,...relative].join('|');
 if(curvedPatchCache.has(key)){const p=curvedPatchCache.get(key);curvedPatchCache.delete(key);curvedPatchCache.set(key,p);return p}
 const first={...a,position:[0,0,0]},second={...b,position:relative},hint=separatingContactHint(first,second,localAxes(first),localAxes(second));
 let result=null;
 if(!hint||hint.gap<=CONTACT_EPS){
  const A=contactDescriptor(first),B=contactDescriptor(second),contact=contactPlane(A,B,hint?[hint.normal]:[]);
  const patch=contact&&collar(A,B,contact);
  if(patch){
   const pa=localPatch(first,patch.points),pb=localPatch(second,patch.points);
   result={pa,pb,normal:patch.normal,planeA:localContactPlane(first,patch.normal,pa[0]),planeB:localContactPlane(second,patch.normal.map(x=>-x),pb[0])};
  }
 }
 curvedPatchCache.set(key,result);if(curvedPatchCache.size>1800)curvedPatchCache.delete(curvedPatchCache.keys().next().value);
 return result;
}
const patchAdds=(h,points)=>points.some(v=>h.planes.some(([x,y,z,d])=>x*v[0]+y*v[1]+z*v[2]>d+2e-7));
export function deriveJoinState(input,eligibleIds=null){
 const pieces=Array.isArray(input)?input:input.pieces;
 if(!eligibleIds&&Object.isFrozen(pieces)&&joinCache.has(pieces))return joinCache.get(pieces);
 const allowed=p=>!eligibleIds||eligibleIds.has(p.id),eligible=pieces.filter(p=>allowed(p)&&eligibleJoin(p)),masks={},hulls={},patches={},curvedPlanes={},components={},parents=new Map();
 const result=()=>{const value=Object.freeze({masks:Object.freeze(masks),hulls:Object.freeze(hulls),components:Object.freeze(components)});if(!eligibleIds&&Object.isFrozen(pieces))joinCache.set(pieces,value);return value};
 if(pieces.length<2||eligibleIds&&!eligibleIds.size)return result();
 const root=id=>{let p=id;while(parents.has(p)&&parents.get(p)!==p)p=parents.get(p);return p};
 const connect=(a,b)=>{const x=root(a),y=root(b);parents.set(x,x);parents.set(y,y);if(x!==y)parents.set(x<y?y:x,x<y?x:y)};
 const faces=new Map(),pairs=[];
 const q=v=>Math.round(v/JOIN_EPS);
 for(const p of eligible){
  const h=halfExtents(p),finish=joinFinish(p);
  for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
   const plane=p.position[axis]+sign*h[axis],entry={p,h,plane,sign};
   const bin=q(plane),key=[finish,axis,bin].join(':'),bucket=faces.get(key)??{axis,finish,bin,neg:[],pos:[]};
   (sign>0?bucket.pos:bucket.neg).push(entry);faces.set(key,bucket);
  }
 }
 // Sweep the first tangential interval per plane. Ordinary large tiled
 // builds compare only nearby opposing faces, not every face pair.
 for(const {axis,finish,bin,pos} of faces.values()){
  if(!pos.length)continue;
  const neg=[-1,0,1].flatMap(d=>faces.get([finish,axis,bin+d].join(':'))?.neg??[]);if(!neg.length)continue;
  const tangents=[0,1,2].filter(i=>i!==axis),i=tangents[0],j=tangents[1];
  const entries=[...neg,...pos].map(f=>({...f,min:f.p.position[i]-f.h[i],max:f.p.position[i]+f.h[i]})).sort((a,b)=>a.min-b.min);
  let activeNeg=[],activePos=[];
  for(const entry of entries){
   activeNeg=activeNeg.filter(f=>f.max-entry.min>JOIN_EPS);activePos=activePos.filter(f=>f.max-entry.min>JOIN_EPS);
   for(const f of entry.sign>0?activeNeg:activePos){
    if(Math.abs(f.plane-entry.plane)>JOIN_EPS||Math.abs(f.p.position[j]-entry.p.position[j])>=f.h[j]+entry.h[j]-JOIN_EPS)continue;
    const same=tangents.every(k=>Math.abs(f.p.position[k]-entry.p.position[k])<=JOIN_EPS&&Math.abs(f.h[k]-entry.h[k])<=JOIN_EPS);
    const fitsA=!same&&footprintFits(f,entry,tangents),fitsB=!same&&footprintFits(entry,f,tangents);
    const partial=!same&&!fitsA&&!fitsB;
    if(partial&&!partialFaceAllowed(f,entry,tangents)){
     // When nonuniform resizing stretches the old bevel out of its flat
     // contact, retain substantial actual silhouette overlap. A tiny
     // edge contact still cannot create a broad arbitrary weld.
     const wide=tangents.map(k=>Math.min(f.p.position[k]+f.h[k],entry.p.position[k]+entry.h[k])-Math.max(f.p.position[k]-f.h[k],entry.p.position[k]-entry.h[k]));
     const area=e=>tangents.reduce((v,k)=>v*2*e.h[k],1);
     if(wide[0]*wide[1]<.45*Math.min(area(f),area(entry)))continue;
     const patch=normalizedPairPatch(f.p,entry.p,axis,entry.plane);
     if(!patch||patch.ratio<.5||!patch.wide)continue;
    }
    pairs.push({a:f.p,b:entry.p,bitA:same||fitsA||partial?faceBit(f.p,axis,f.sign):0,bitB:same||fitsB||partial?faceBit(entry.p,axis,entry.sign):0,full:same,partial,axis,plane:entry.plane});
   }
   (entry.sign>0?activePos:activeNeg).push(entry);
  }
 }
 const curved=pieces.some(p=>allowed(p)&&p.shape==='sphere'&&eligibleCurved(p))?curvedCandidates(pieces,halfExtents,p=>allowed(p)&&eligibleCurved(p),joinFinish,CONTACT_EPS):[];
 if(!pairs.length&&!curved.length)return result();
 // Keep complete straight joins first, then compatible one-sided joins.
 pairs.sort((x,y)=>Number(x.partial)-Number(y.partial)||Number(y.full)-Number(x.full)||x.a.id.localeCompare(y.a.id)||x.b.id.localeCompare(y.b.id)||x.bitA-y.bitA);
 const neighbors=potentialNeighbors(pieces,halfExtents,CONTACT_EPS),state={masks,hulls},dynamic=[];
 const compatible=(old,bit)=>!bit||!old||axisBits(old)===axisBits(bit);
 const collides=p=>neighbors.get(p.id).some(other=>piecesOverlap(p,joinGeometry(other,state)));
 // Static straight chains remain cheap. Contacts on a second local axis
 // are queued as true local convex patches, not silently discarded.
 for(const pair of pairs){
  const {a,b,bitA,bitB,partial}=pair,oldA=masks[a.id]??0,oldB=masks[b.id]??0;
  if(partial||!compatible(oldA,bitA)||!compatible(oldB,bitB)){dynamic.push(pair);continue}
  const maskA=oldA|bitA,maskB=oldB|bitB;
  if((maskA!==oldA&&collides({...a,joinMask:maskA}))||(maskB!==oldB&&collides({...b,joinMask:maskB})))continue;
  if(maskA)masks[a.id]=maskA;if(maskB)masks[b.id]=maskB;connect(a.id,b.id);
 }
 function flatExtend(p,points,bit){
  const old=masks[p.id]??0,pa=[...(patches[p.id]??[]),...points],mask=old|(hulls[p.id]?.joinMask??0)|bit;
  return {p,pa,mask,hull:dynamicJoinHull(primitiveHull(p.shape,old),pa,mask,old)};
 }
 function acceptFlat(e){patches[e.p.id]=e.pa;hulls[e.p.id]=e.hull}
 const safeFlat=[],otherFlat=[];
 for(const pair of dynamic){
  const {a,b,axis,plane}=pair,patch=normalizedPairPatch(a,b,axis,plane,masks[a.id]??0,masks[b.id]??0);if(!patch)continue;
  const entry={...pair,patch};
  if(!neighbors.get(a.id).length&&!neighbors.get(b.id).length)safeFlat.push(entry);else otherFlat.push(entry);
 }
 // Within-box growth cannot collide in a regular flush grid. Combine
 // every patch once per piece, retaining all older static face geometry.
 if(safeFlat.length){
  const combined=new Map(),links=[];
  function gather(p,points,bit,full){
   if(full&&((masks[p.id]??0)&bit))return;
   if(!full&&!patchAdds(pieceHull(joinGeometry(p,state)),points))return;
   let e=combined.get(p.id);if(!e){e={p,pa:[...(patches[p.id]??[])],mask:(masks[p.id]??0)|(hulls[p.id]?.joinMask??0)};combined.set(p.id,e)}
   e.pa.push(...points);e.mask|=bit;
  }
  for(const {a,b,bitA,bitB,patch,full} of safeFlat){gather(a,patch.pa,bitA,full);gather(b,patch.pb,bitB,full);links.push([a,b])}
  let valid=true;
  for(const e of combined.values()){const old=masks[e.p.id]??0;e.hull=dynamicJoinHull(primitiveHull(e.p.shape,old),e.pa,e.mask,old);if(!e.hull){valid=false;break}}
  if(valid){for(const e of combined.values())acceptFlat(e);for(const [a,b] of links)connect(a.id,b.id)}else otherFlat.push(...safeFlat);
 }
 for(const {a,b,bitA,bitB,patch} of otherFlat){
  const actualA=joinGeometry(a,state),actualB=joinGeometry(b,state);
  const addA=patchAdds(pieceHull(actualA),patch.pa),addB=patchAdds(pieceHull(actualB),patch.pb);
  const ea=addA?flatExtend(a,patch.pa,bitA):null,eb=addB?flatExtend(b,patch.pb,bitB):null;
  if(ea&&!ea.hull||eb&&!eb.hull)continue;
  if(ea&&collides({...actualA,joinHull:ea.hull})||eb&&collides({...actualB,joinHull:eb.hull}))continue;
  if(ea)acceptFlat(ea);if(eb)acceptFlat(eb);connect(a.id,b.id);
 }
 // Curved contacts must share an actual support point/edge/face.
 // Convex collars stay within the original bounds, with a common plane.
 const safe=[],remaining=[];
 for(const [a,b] of curved){
  const patch=normalizedCurvedPatch(a,b);if(!patch)continue;
  const n=patch.normal,negative=n.map(v=>-v),axis=n.findIndex(v=>Math.abs(v)>1-1e-10);
  const gap=(x,y)=>axis>=0?Math.abs(y.position[axis]-x.position[axis])-halfExtents(x)[axis]-halfExtents(y)[axis]:dot(y.position.map((v,i)=>v-x.position[i]),n)-pieceSupport(x,n)-pieceSupport(y,negative);
  if(Math.abs(gap(a,b))>CONTACT_EPS)continue;
  const pair={a,b,patch,gap};
  // AABB-plane neighbors with no positive-volume broad-phase neighbors
  // cannot collide regardless of how their within-box convex caps combine.
  // Batch their patches to avoid rebuilding dense sphere grids per edge.
  if(axis>=0&&!neighbors.get(a.id).length&&!neighbors.get(b.id).length)safe.push(pair);else remaining.push(pair);
 }
 function extend(p,points,plane){
  const old=masks[p.id]??0,pa=[...(patches[p.id]??[]),...points],planes=[...(curvedPlanes[p.id]??[]),plane];
  const hull=dynamicJoinHull(primitiveHull(p.shape,old),pa,hulls[p.id]?.joinMask??old,old,p.shape==='sphere'?'sphere':'block',planes);
  return {p,pa,planes,hull};
 }
 function accept(e){patches[e.p.id]=e.pa;curvedPlanes[e.p.id]=e.planes;hulls[e.p.id]=e.hull}
 if(safe.length){
  const combined=new Map(),links=[];
  function gather(p,points,plane){
   if(!patchAdds(pieceHull(joinGeometry(p,state)),points))return false;
   let e=combined.get(p.id);if(!e){e={p,pa:[...(patches[p.id]??[])],planes:[...(curvedPlanes[p.id]??[])]};combined.set(p.id,e)}
   e.pa.push(...points);e.planes.push(plane);return true;
  }
  for(const {a,b,patch} of safe){const x=gather(a,patch.pa,patch.planeA),y=gather(b,patch.pb,patch.planeB);if(x||y)links.push([a,b])}
  let valid=true;
  for(const e of combined.values()){
   const old=masks[e.p.id]??0;e.hull=dynamicJoinHull(primitiveHull(e.p.shape,old),e.pa,hulls[e.p.id]?.joinMask??old,old,e.p.shape==='sphere'?'sphere':'block',e.planes);
   if(!e.hull){valid=false;break}
  }
  if(valid){for(const e of combined.values())accept(e);for(const [a,b] of links)connect(a.id,b.id)}
  else remaining.push(...safe);
 }
 for(const {a,b,patch,gap} of remaining){
  const actualA=joinGeometry(a,state),actualB=joinGeometry(b,state);
  const addA=patchAdds(pieceHull(actualA),patch.pa),addB=patchAdds(pieceHull(actualB),patch.pb);
  if(!addA&&!addB)continue;
  const ea=addA?extend(a,patch.pa,patch.planeA):null,eb=addB?extend(b,patch.pb,patch.planeB):null;
  if(addA&&!ea.hull||addB&&!eb.hull)continue;
  const expandedA={...actualA,joinHull:ea?.hull??actualA.joinHull},expandedB={...actualB,joinHull:eb?.hull??actualB.joinHull};
  if(gap(expandedA,expandedB)<-CONTACT_EPS&&piecesOverlap(expandedA,expandedB))continue;
  const collides=(p,mate)=>neighbors.get(p.id).some(other=>other.id!==mate.id&&piecesOverlap(p,joinGeometry(other,state)));
  if(addA&&collides(expandedA,b)||addB&&collides(expandedB,a))continue;
  if(ea)accept(ea);if(eb)accept(eb);
  connect(a.id,b.id);
 }
 for(const id of parents.keys())components[id]=root(id);
 return result();
}
export function deriveJoinMasks(input){return deriveJoinState(input).masks}

// Repeated pointer previews use the same authored snapshot and ignore
// the same moving piece. Cache that precise outside-state once, bounded
// to the most recent exclusion per snapshot, without retaining old docs.
const excludedJoinCache=new WeakMap();
function outsideJoin(pieces,ignored){
 if(!ignored||!pieces.some(p=>p.id===ignored))return {outside:pieces,state:deriveJoinState(pieces)};
 const cached=Object.isFrozen(pieces)?excludedJoinCache.get(pieces):null;
 if(cached?.ignored===ignored)return cached;
 const outside=pieces.filter(p=>p.id!==ignored),result={ignored,outside,state:deriveJoinState(outside)};
 if(Object.isFrozen(pieces))excludedJoinCache.set(pieces,result);return result;
}
function preventSolidOverlap(candidate,pieces,derivedState=null){
 let state=derivedState;const half=cachedHalfExtents(candidate);
 // Joins only alter hulls within the same world-aligned bounds. Reuse the
 // exact broad rejection from piecesOverlap before deriving any joins.
 // Derive over ALL outsiders on the first survivor, never a local subset.
 for(const source of pieces){
  if(!derivedState&&source.id===candidate.id)continue;
  if(!broadOverlap(candidate,source,half))continue;
  if(!state)state=outsideJoin(pieces,candidate.id).state;
  const other=joinGeometry(source,state);
  if(!piecesOverlap(candidate,other))continue;
  if(pieceContains(candidate,other)||pieceContains(other,candidate))throw Error('A piece cannot completely enclose another piece.');
  throw Error('Pieces cannot overlap. Choose a clear spot.');
 }
}
function preventEnclosure(candidate,pieces){
 for(const other of pieces){
  if(other.id===candidate.id)continue;
  if(pieceContains(candidate,other)||pieceContains(other,candidate))throw Error('A piece cannot completely enclose another piece.');
 }
}
// Group and object insertion share the same broad cull, followed by the
// real primitive solid test for every potentially touching outsider.
function preventAssemblyOverlap(members,outside){
 const {min,max}=boundsForMembers(members);
 const nearby=outside.filter(p=>{
  const half=halfExtents(p);
  return half.every((h,i)=>p.position[i]+h>=min[i]-1e-6&&p.position[i]-h<=max[i]+1e-6);
 });
 const memberState=deriveJoinState(members),outsideState=deriveJoinState(outside);
 for(const q of members)preventSolidOverlap(joinGeometry(q,memberState),nearby,outsideState);
}
// Sweep the source pieces along world X before exact pairwise checks. A
// hundred disconnected details do not require a quadratic full comparison.
function preventInternalEnclosure(members){
 const ordered=members.map(piece=>{
  const half=halfExtents(piece)[0];
  return {piece,min:piece.position[0]-half,max:piece.position[0]+half};
 }).sort((a,b)=>a.min-b.min);
 let active=[];
 for(const entry of ordered){
  active=active.filter(other=>other.max>=entry.min-1e-6);
  for(const other of active)preventEnclosure(entry.piece,[other.piece]);
  active.push(entry);
 }
}
// Directional support of the actual rendered polytope, including the
// asymmetric wedge and softened corners. The origin is the editor pivot.
export function pieceSupport(piece,direction){
 const axes=localAxes(piece);
 const local=axes.map((axis,i)=>dot(axis,direction)*piece.size[i]);
 let max=-Infinity;
 for(const v of pieceHull(piece).vertices)max=Math.max(max,dot(local,v));
 return max;
}
// Floor checks use support of the visible, rotated primitive, not a
// selection rectangle. Imports of older documents remain readable; only
// authored geometry commands are subject to this invariant.
export function minimumY(piece){
 return piece.position[1]-pieceSupport(piece,[0,-1,0]);
}
export function clampPositionToFloor(piece,position){
 if(!Array.isArray(position)||position.length!==3||!position.every(finite))throw Error('Invalid position');
 return Object.freeze([position[0],Math.max(position[1],pieceSupport(piece,[0,-1,0])),position[2]]);
}
function requireAboveFloor(piece){
 // One microunit tolerates floating-point normalization of real mesh
 // vertices; any meaningful negative floor crossing is rejected.
 if(minimumY(piece)<-1e-6)throw Error('A piece cannot go below the floor.');
}
export function snapPlacement(piece,hit,snap=true,step=.25){
 const point=vec(hit.point,-maxPosition,maxPosition,'hit point');
 const n=vec(hit.normal,-1.001,1.001,'hit normal'),length=Math.hypot(...n);
 if(length<.0001||!finite(step)||step<=0)throw Error('Invalid placement');
 let normal=n.map(x=>x/length);
 const axes=normal.map(Math.abs),axis=axes.indexOf(Math.max(...axes));
 if(snap&&axes[axis]>.92)normal=normal.map((v,i)=>i===axis?Math.sign(v):0);
 const support=pieceSupport(piece,normal.map(v=>-v));
 const pos=point.map((v,i)=>{
  // Only snap tangential coordinates; the normal contact stays flush.
  let tangent=snap&&axes[axis]>.92&&i!==axis?Math.round(v/step)*step:v;
  return clamp(tangent+support*normal[i],-maxPosition,maxPosition);
 });
 return clampPositionToFloor(piece,pos);
}

// Surface placement of a group uses the union support, not a box that
// could cause a wedge or an assembly to float above its real contact point.
export function snapGroupPlacement(doc,id,hit,snap=true,step=.25){
 return snapAssemblyPlacement(membersFor(doc,id),hit,snap,step);
}
export function snapObjectPlacement(model,hit,snap=true,step=.25){
 return snapAssemblyPlacement(model?.pieces,hit,snap,step);
}
function snapAssemblyPlacement(members,hit,snap,step){
 const anchor=anchorForMembers(members);
 const point=vec(hit.point,-maxPosition,maxPosition,'hit point');
 const n=vec(hit.normal,-1.001,1.001,'hit normal'),length=Math.hypot(...n);
 if(length<.0001||!finite(step)||step<=0)throw Error('Invalid placement');
 let normal=n.map(x=>x/length);
 const axes=normal.map(Math.abs),axis=axes.indexOf(Math.max(...axes));
 if(snap&&axes[axis]>.92)normal=normal.map((v,i)=>i===axis?Math.sign(v):0);
 const opposite=normal.map(v=>-v);
 let support=-Infinity;
 const state=deriveJoinState(members);
 const min=[-Infinity,-Infinity,-Infinity],max=[Infinity,Infinity,Infinity];
 for(const p of members){
  const offset=p.position.map((v,i)=>v-anchor[i]);
  support=Math.max(support,pieceSupport(joinGeometry(p,state),opposite)+dot(offset,opposite));
  for(let i=0;i<3;i++){
   min[i]=Math.max(min[i],-maxPosition-offset[i]);
   max[i]=Math.min(max[i],maxPosition-offset[i]);
  }
  min[1]=Math.max(min[1],pieceSupport(p,[0,-1,0])-offset[1]);
 }
 if(min.some((v,i)=>v>max[i]+1e-6))throw Error('This object cannot fit above the floor within the workbench bounds.');
 return Object.freeze(point.map((v,i)=>{
  const tangent=snap&&axes[axis]>.92&&i!==axis?Math.round(v/step)*step:v;
  return clamp(tangent+support*normal[i],min[i],max[i]);
 }));
}

// Renderer Euler order YXZ: a local X tilt is followed by world Y yaw.
// Using integer quarter-turn sine/cosine avoids drift and negative-zero axes.
export function localAxes(piece){
 const yaw=rot(piece.rotation??0),tilt=rot(piece.tilt??0);
 const cos=[1,0,-1,0],sin=[0,1,0,-1];
 const c=cos[yaw],s=sin[yaw],ct=cos[tilt],st=sin[tilt];
 return Object.freeze([
  [c,0,-s],
  [s*st,ct,c*st],
  [s*ct,-st,c*ct],
 ].map(axis=>Object.freeze(axis.map(v=>v||0))));
}

// Moving a positive local face by delta must move the center by half the
// effective change, after snapping and clamping, so its opposite face stays
// exactly where it was. Center bounds also constrain the change rather than
// being clamped independently (which would break that anchor).
export function resizeFromFace(piece,axisIndex,delta,snap=true){
 if(!Number.isInteger(axisIndex)||axisIndex<0||axisIndex>2||!finite(delta))throw Error('Invalid resize axis or delta');
 const axis=localAxes(piece)[axisIndex],worldIndex=axis.findIndex(x=>x!==0);
 const oldSize=piece.size[axisIndex],signedPosition=piece.position[worldIndex]*axis[worldIndex];
 const lo=Math.max(minSize,oldSize-2*(maxPosition+signedPosition));
 let hi=Math.min(maxSize,oldSize+2*(maxPosition-signedPosition));
 // When a positive local face points downward, growth consumes exactly
 // its current floor clearance. Stop that face without moving its anchor.
 const floorGap=minimumY(piece);
 if(axis[1]===-1&&floorGap>=-1e-6)hi=Math.min(hi,oldSize+Math.max(0,floorGap));
 let nextSize=clamp(oldSize+delta,lo,hi);
 if(snap){
  const step=.125;
  const lowGrid=Math.ceil(lo/step)*step,highGrid=Math.floor(hi/step)*step;
  if(lowGrid<=highGrid)nextSize=clamp(Math.round(nextSize/step)*step,lowGrid,highGrid);
 }
 const size=[...piece.size];size[axisIndex]=nextSize;
 const position=piece.position.map((x,i)=>x+axis[i]*(nextSize-oldSize)/2);
 return Object.freeze({size:Object.freeze(size),position:Object.freeze(position)});
}

// A portable project is a named, versioned envelope around the validated
// document. The document format itself stays independent of file transport.
export const MAX_PROJECT_FILE_BYTES=1024*1024;
export function normalizeProjectName(value){
 if(typeof value!=='string')throw Error('A project needs a name.');
 const name=value.trim().normalize('NFC');
 if(!name||[...name].length>80||/[\u0000-\u001f\u007f-\u009f/\\]/u.test(name)||name==='.'||name==='..')
  throw Error('Use a project name of 1–80 characters without slashes or control characters.');
 return name;
}
export function encodeProjectFile(name,documentModel){
 const data={format:'sadies-workshop-project',version:1,name:normalizeProjectName(name),model:loadDocument(documentModel)};
 const text=JSON.stringify(data);
 if(new TextEncoder().encode(text).byteLength>MAX_PROJECT_FILE_BYTES)throw Error('Project file is too large.');
 return text;
}
export function decodeProjectFile(text,legacyName='Untitled project'){
 if(typeof text!=='string'||text.length>MAX_PROJECT_FILE_BYTES||new TextEncoder().encode(text).byteLength>MAX_PROJECT_FILE_BYTES)
  throw Error('Project file is too large or invalid.');
 let input;
 try{input=JSON.parse(text)}catch{throw Error('That file is not a valid Workshop project.')}
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('That file is not a valid Workshop project.');
 if(Object.hasOwn(input,'format')){
  if(input.format!=='sadies-workshop-project'||input.version!==1)throw Error('Unsupported Workshop project format.');
  return Object.freeze({name:normalizeProjectName(input.name),model:loadDocument(input.model)});
 }
 // Early Workshop versions stored raw model JSON. Import it losslessly into
 // the envelope scheme, taking a safe display name from the selected file.
 return Object.freeze({name:normalizeProjectName(legacyName),model:loadDocument(input)});
}

// Small, reversible magnetic placement suggestions. The ordinary placement
// remains available if no nearby actual face can accept the suggestion.
export const MAGNETIC_RANGE=.34;
const unitAxis=(axis,sign)=>[0,1,2].map(i=>i===axis?sign:0);
const cross2=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
function convexFootprint(points){
 const sorted=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const unique=sorted.filter((p,i)=>i===0||Math.abs(p[0]-sorted[i-1][0])>1e-8||Math.abs(p[1]-sorted[i-1][1])>1e-8);
 if(unique.length<=2)return unique;
 const lower=[],upper=[];
 for(const p of unique){while(lower.length>=2&&cross2(lower.at(-2),lower.at(-1),p)<=1e-10)lower.pop();lower.push(p)}
 for(const p of unique.slice().reverse()){while(upper.length>=2&&cross2(upper.at(-2),upper.at(-1),p)<=1e-10)upper.pop();upper.push(p)}
 lower.pop();upper.pop();return [...lower,...upper];
}
function supportFootprint(piece,axis,sign){
 const tangents=[0,1,2].filter(i=>i!==axis),axes=localAxes(piece);
 const points=pieceHull(piece).vertices.map(v=>[0,1,2].map(i=>
  axes[0][i]*piece.size[0]*v[0]+axes[1][i]*piece.size[1]*v[1]+axes[2][i]*piece.size[2]*v[2]));
 const support=Math.max(...points.map(p=>sign*p[axis]));
 const polygon=convexFootprint(points.filter(p=>Math.abs(sign*p[axis]-support)<=3e-6).map(p=>tangents.map(i=>p[i])));
 const area=Math.abs(polygon.reduce((sum,p,i)=>sum+p[0]*polygon[(i+1)%polygon.length][1]-p[1]*polygon[(i+1)%polygon.length][0],0))/2;
 return {axis,tangents,support,polygon,area};
}
function footprintsTouch(targetFace,targetPosition,movingFace,movingPosition){
 const axes=targetFace.tangents;
 const translate=(face,position)=>face.polygon.map(p=>p.map((v,i)=>v+position[axes[i]]));
 const a=translate(targetFace,targetPosition),b=translate(movingFace,movingPosition);
 const tests=[[1,0],[0,1]];
 for(const polygon of [a,b])for(let i=0;i<polygon.length;i++){
  const p=polygon[i],q=polygon[(i+1)%polygon.length],x=q[0]-p[0],y=q[1]-p[1],length=Math.hypot(x,y);
  if(length>1e-9)tests.push([-y/length,x/length]);
 }
 // Separating-axis check for the two actual convex contact footprints;
 // a source footprint may be a face, edge or single support vertex.
 for(const direction of tests){
  const project=p=>p[0]*direction[0]+p[1]*direction[1];
  const pa=a.map(project),pb=b.map(project);
  if(Math.max(...pa)<Math.min(...pb)-1e-6||Math.max(...pb)<Math.min(...pa)-1e-6)return false;
 }
 return true;
}
// Compute a representative point in the actual shared contact footprint,
// not the cursor's potentially distant ground ray. Clip the moving support
// polygon against the target's convex flat face, including point/edge cases.
function contactLocation(targetFace,targetPosition,movingFace,movingPosition,sign){
 const axes=targetFace.tangents,axis=targetFace.axis;
 const translate=(face,position)=>face.polygon.map(p=>p.map((v,i)=>v+position[axes[i]]));
 const boundary=translate(targetFace,targetPosition);
 let polygon=translate(movingFace,movingPosition);
 for(let i=0;i<boundary.length&&polygon.length;i++){
  const a=boundary[i],b=boundary[(i+1)%boundary.length],out=[];
  for(let j=0;j<polygon.length;j++){
   const p=polygon[j],q=polygon[(j+1)%polygon.length],dp=cross2(a,b,p),dq=cross2(a,b,q);
   const insideP=dp>=-1e-7,insideQ=dq>=-1e-7;
   if(insideP)out.push(p);
   if(insideP!==insideQ&&Math.abs(dp-dq)>1e-12){
    const t=clamp(dp/(dp-dq),0,1);out.push(p.map((v,k)=>v+t*(q[k]-v)));
   }
  }
  polygon=out;
 }
 if(!polygon.length)return null;
 const position=[0,0,0];
 position[axis]=targetPosition[axis]+sign*targetFace.support;
 for(let i=0;i<2;i++)position[axes[i]]=polygon.reduce((sum,p)=>sum+p[i],0)/polygon.length;
 return position;
}
function nearbyAlignments(piece,target,axis,raw,ordinary){
 const positive=unitAxis(axis,1),negative=unitAxis(axis,-1);
 const values=[
  target.position[axis],
  target.position[axis]-pieceSupport(target,negative)+pieceSupport(piece,negative),
  target.position[axis]+pieceSupport(target,positive)-pieceSupport(piece,positive),
 ];
 return values.filter((v,i)=>Math.abs(v-ordinary)>1e-7&&Math.abs(v-ordinary)<=MAGNETIC_RANGE&&
  Math.abs(v-raw)<=MAGNETIC_RANGE&&values.indexOf(v)===i);
}
export function assistPlacement(doc,piece,hit,snap=true,excludeId=null){
 const ordinary=snapPlacement(piece,hit,snap);
 const ignored=excludeId??piece.id;
 const {outside,state:outsideState}=outsideJoin(doc?.pieces??[],ignored);
 const validPosition=position=>{
  if(!position.every(v=>finite(v)&&Math.abs(v)<=maxPosition))return false;
  const candidate={...piece,id:ignored,position};
  try{requireAboveFloor(candidate);preventSolidOverlap(candidate,outside,outsideState);return true}catch{return false}
 };
 const result=(position=ordinary,kind=null,targetId=null,contact=false,valid=validPosition(position),contactPoint=null,contactNormal=null)=>Object.freeze({position:Object.freeze([...position]),ordinary,
  assisted:position.some((v,i)=>Math.abs(v-ordinary[i])>1e-7),kind,targetId,contact:contact&&valid,valid,
  contactPoint:contactPoint?Object.freeze(contactPoint):null,contactNormal:contactNormal?Object.freeze(contactNormal):null});
 if(!snap||!Array.isArray(doc?.pieces))return result();
 const raw=snapPlacement(piece,hit,false);
 const normalLength=Math.hypot(...hit.normal),normal=hit.normal.map(v=>v/normalLength);
 const absolute=normal.map(Math.abs),axis=absolute.indexOf(Math.max(...absolute)),sign=Math.sign(normal[axis]);
 // Tangential magnetism only on an actual, axis-aligned flat face. Curved
 // facets and bevels cannot be mistaken for an entire bounding-box face.
 if(hit.id!=null&&hit.id!==ignored&&absolute[axis]>.99999){
  const targetRaw=outside.find(p=>p.id===hit.id),target=targetRaw?joinGeometry(targetRaw,outsideState):null;
  if(target){
   const targetFace=supportFootprint(target,axis,sign),movingFace=supportFootprint(piece,axis,-sign);
   const plane=target.position[axis]+sign*targetFace.support;
   if(targetFace.area>1e-8&&Math.abs(hit.point[axis]-plane)<1e-4){
    const [u,v]=targetFace.tangents;
    const optionsU=[ordinary[u],...nearbyAlignments(piece,target,u,raw[u],ordinary[u])];
    const optionsV=[ordinary[v],...nearbyAlignments(piece,target,v,raw[v],ordinary[v])];
    const candidates=[];
    for(const x of optionsU)for(const y of optionsV){
     const aligned=Number(Math.abs(x-ordinary[u])>1e-7)+Number(Math.abs(y-ordinary[v])>1e-7);
     if(!aligned)continue;
     const position=[...ordinary];position[axis]=plane+sign*movingFace.support;position[u]=x;position[v]=y;
     candidates.push({position,aligned,distance:Math.hypot(x-raw[u],y-raw[v])});
    }
    candidates.sort((a,b)=>b.aligned-a.aligned||a.distance-b.distance||a.position[u]-b.position[u]||a.position[v]-b.position[v]);
    for(const candidate of candidates)if(footprintsTouch(targetFace,target.position,movingFace,candidate.position)&&validPosition(candidate.position))
     return result(candidate.position,'face',target.id,true,true,contactLocation(targetFace,target.position,movingFace,candidate.position,sign),unitAxis(axis,sign));
    // A flush unadjusted attachment deserves the same visible contact cue.
    if(Math.abs(ordinary[axis]-(plane+sign*movingFace.support))<=CONTACT_EPS&&
       footprintsTouch(targetFace,target.position,movingFace,ordinary)&&validPosition(ordinary))
     return result(ordinary,'face',target.id,true,true,contactLocation(targetFace,target.position,movingFace,ordinary,sign),unitAxis(axis,sign));
   }
  }
 }
 // A piece resting on the ground can settle onto a neighboring flat side
 // when the gap or shallow overlap is small. Keep every other coordinate,
 // including the exact floor support, unchanged.
 if(hit.id==null&&axis===1&&sign===1&&absolute[axis]>.99999){
  const movingHalf=halfExtents(piece),candidates=[],movingFaces=new Map();
  for(const rawTarget of outside){
   const target=joinGeometry(rawTarget,outsideState);
   const targetHalf=halfExtents(target);
   for(const sideAxis of [0,2])for(const sideSign of [-1,1]){
    const approximate=target.position[sideAxis]+sideSign*(targetHalf[sideAxis]+movingHalf[sideAxis]);
    const gap=Math.abs(approximate-ordinary[sideAxis]);
    // Actual primitives have normalized +/- .5 extents; this AABB check
    // is only a cheap broad-phase test, not the final contact decision.
    if(gap>MAGNETIC_RANGE+1e-6||Math.abs(approximate-raw[sideAxis])>MAGNETIC_RANGE)continue;
    if([0,1,2].some(i=>i!==sideAxis&&Math.abs(target.position[i]-ordinary[i])>targetHalf[i]+movingHalf[i]+1e-6))continue;
    const targetFace=supportFootprint(target,sideAxis,sideSign);
    if(targetFace.area<=1e-8)continue;
    const key=sideAxis+':'+sideSign;
    if(!movingFaces.has(key))movingFaces.set(key,supportFootprint(piece,sideAxis,-sideSign));
    const movingFace=movingFaces.get(key),position=[...ordinary];
    position[sideAxis]=target.position[sideAxis]+sideSign*(targetFace.support+movingFace.support);
    if(Math.abs(position[sideAxis]-ordinary[sideAxis])<=MAGNETIC_RANGE&&footprintsTouch(targetFace,target.position,movingFace,position))
     candidates.push({position,targetId:target.id,distance:Math.abs(position[sideAxis]-ordinary[sideAxis]),axis:sideAxis,sign:sideSign,point:contactLocation(targetFace,target.position,movingFace,position,sideSign)});
   }
  }
  candidates.sort((a,b)=>a.distance-b.distance||a.targetId.localeCompare(b.targetId)||a.axis-b.axis||a.sign-b.sign);
  for(const candidate of candidates)if(validPosition(candidate.position))return result(candidate.position,'side',candidate.targetId,true,true,candidate.point,unitAxis(candidate.axis,candidate.sign));
 }
 return result();
}


// Calculate a contiguous lift/lower range only once at the beginning of a
// gesture. Even a large finger movement cannot skip through a solid wall.
export function verticalMoveRange(doc,ids){
 const selected=new Set(Array.isArray(ids)?ids:[ids]),members=doc.pieces.filter(p=>selected.has(p.id)),outside=doc.pieces.filter(p=>!selected.has(p.id));
 if(!members.length)throw Error('Choose a piece to move');
 const ownState=deriveJoinState(members),outsideState=deriveJoinState(outside);
 let min=-Math.min(...members.map(minimumY)),max=Math.min(...members.map(p=>maxPosition-p.position[1]));
 min=Math.min(0,min); // Old below-floor documents can still be recovered.
 for(const raw of members){
  const a=joinGeometry(raw,ownState),ah=halfExtents(a),axesA=localAxes(a);
  for(const other of outside){
   const b=joinGeometry(other,outsideState),bh=halfExtents(b);
   if([0,2].some(i=>ah[i]+bh[i]-Math.abs(a.position[i]-b.position[i])<=CONTACT_EPS))continue;
   const broadLow=b.position[1]-bh[1]-a.position[1]-ah[1],broadHigh=b.position[1]+bh[1]-a.position[1]+ah[1];
   if(broadLow>=max||broadHigh<=min)continue;
   const interval=verticalOverlapInterval(a,b,axesA,localAxes(b));if(!interval)continue;
   // Existing legacy overlap may be escaped, but final edits still use
   // the ordinary model's solid collision validation.
   if(interval.low< -CONTACT_EPS&&interval.high>CONTACT_EPS)continue;
   if(interval.low>=-CONTACT_EPS)max=Math.min(max,Math.max(0,interval.low));
   if(interval.high<=CONTACT_EPS)min=Math.max(min,Math.min(0,interval.high));
  }
 }
 return Object.freeze({min,max});
}
export function verticalMoveDelta(range,delta,snap=true,step=.125){
 if(!finite(delta))throw Error('Invalid displacement');
 // Quantize the requested displacement, then clamp to true off-grid
 // contact when reaching a support or ceiling.
 return clamp(snap?Math.round(delta/step)*step:delta,range.min,range.max);
}

// The same validated commands used by ordinary Workshop author every part
// of the smart town. Budget preflight is only a quick rejection.
const {townUsage,fitsTownBudget,checkedRecipeBudget,checkedDirectRecipe}=createRecipeBudget({maxPieces,MAX_ART_SEGMENTS,MAX_ART_SAMPLES});
function checkedTownRecipe(cells){return checkedRecipeBudget(townRecipe(cells))}
function buildDirectTown(cells){return buildRecipeModel(checkedDirectRecipe(townRecipe(cells)),true,true)}
// A deterministic development fixture, not a hidden bypass. Fit the same
// ordinary limits using recipe counts, then the caller builds normally.
export function makeToyStressPlan(){
 const spots=[];for(let x=-12;x<=12;x++)for(let z=-12;z<=12;z++)spots.push({x,z});
 spots.sort((a,b)=>Math.abs(a.x)+Math.abs(a.z)-Math.abs(b.x)-Math.abs(b.z)||a.z-b.z||a.x-b.x);
 const cells=[];
 for(let i=0;i<spots.length&&cells.length<MAX_TOWN_CELLS;i++){
  const {x,z}=spots[i],room=(x+z)%2===0,seed=(i*137+17)>>>0;
  const primary=room?undefined:['garden','fence','path'][i%3];
  const base={x,y:0,z,color:['cream','sage','coral','azure','plum','ochre'][i%6],seed,house:'stress'+i,kit:2};
  for(const kind of [primary,'fence','path']){
   const c={...base,...(kind?{kind}:{})},candidate=[...cells,c];
   const usage=townUsage(townRecipe(candidate));
   if(fitsTownBudget(usage)){cells.push(c);if(usage.pieces===maxPieces)return cells;break}
  }
 }
 return cells;
}
function townResult(recipe,model){
 return Object.freeze({model,owners:Object.freeze(recipe.owners),cells:Object.freeze(recipe.cells)});
}
// A sufficient global certificate: the exact existing broad phase rejects
// every pair. Any joined hull is contained in its canonical world AABB,
// so no possible insertion order or join state can contain a solid overlap.
function allAabbsSeparated(pieces){
 return aabbGridSeparated(pieces,cachedHalfExtents,broadOverlap,CONTACT_EPS);
}
// Bulk generation is not a succession of document edits. Enumerate
// the exact broad-phase pairs once for the complete immutable recipe,
// then check each surviving add against the same *prefix* join state
// ordinary edits use, including artwork already applied at that point.
// A potential overlap still falls back to ordinary replay for its exact
// error. No final join state is used as a substitute for an earlier one.
function prefixRecipeSeparated(pieces,paintEvents,report){
 if(allAabbsSeparated(pieces))return true;
 const halves=pieces.map(cachedHalfExtents),boxes=pieces.map((p,i)=>[p.position.map((v,a)=>v-halves[i][a]),p.position.map((v,a)=>v+halves[i][a])]),candidates=pieces.map(()=>[]),joinNeighbors=pieces.map(()=>[]);
 // A possible flush or curved join requires the same finish and
 // touching AABBs. Pad generously: extras are checked, never removed.
 const pad=.001;
 visitGridPairs(boxes,pad,(i,j)=>{
  const a=pieces[i],b=pieces[j];if(broadOverlap(a,b,halves[i]))candidates[i].push(j);
  if(eligibleCurved(a)&&eligibleCurved(b)&&joinFinish(a)===joinFinish(b)&&[0,1,2].every(k=>Math.abs(a.position[k]-b.position[k])<=halves[i][k]+halves[j][k]+pad)){joinNeighbors[i].push(j);joinNeighbors[j].push(i)}
  return true
 });
 const prefix=[];let paintAt=0;
 for(let i=0;i<pieces.length;i++){
  while(paintAt<paintEvents.length&&paintEvents[paintAt].at===i){
   const event=paintEvents[paintAt++],p=prefix[event.index];
   prefix[event.index]=checkedArtPiece(p,[...p.art,event.segment])
  }
  const candidate=pieces[i];let state=null;
  for(const j of candidates[i]){
   const other=prefix[j];
   // Ineligible shapes or pieces with no possible prior matching join
   // retain their original exact hull. Otherwise derive over the whole
   // prefix, never an incomplete local subset.
   const canJoin=eligibleCurved(other)&&joinNeighbors[j].some(k=>k<i);
   if(canJoin&&!state)state=deriveJoinState(prefix);
   if(piecesOverlap(candidate,canJoin?joinGeometry(other,state):other)){
    if(report){
     report.conflict=[candidate.id,other.id];
     // Generated furnishing candidates often really collide. The
     // certificate has already checked the exact earlier prefix and
     // paint events; confirm this candidate through the ordinary
     // overlap guard on that same prefix before rejecting. Do not rebuild
     // every previous immutable document merely to find that error.
     if(report.verifyReject)try{preventSolidOverlap(candidate,prefix,deriveJoinState(prefix))}catch(e){if(/overlap|enclose/i.test(e.message))report.verifiedError=e;else throw e}
    }
    return false
   }
  }
  prefix.push(candidate)
 }
 return true
}
const exactRecipeAdds=new WeakMap();
function checkedRecipePiece(c,id){
 const known=exactRecipeAdds.get(c);if(known){if(known.id===id)return known;const p=Object.freeze({...known,id});knownPieces.set(p,knownPieces.get(known));exactRecipeAdds.set(c,p);return p}
 const p=validatedPiece({id,...makePiece(c.shape,c.color,c.material,c.tint),position:c.position,size:c.size??SHAPES[c.shape],rotation:c.rotation??0,tilt:c.tilt??0,art:c.art===undefined?EMPTY_ART:c.art});requireAboveFloor(p);
 if(Object.isFrozen(c)&&Object.isFrozen(c.position)&&(!c.size||Object.isFrozen(c.size))&&c.art===undefined)exactRecipeAdds.set(c,p);return p
}
function certifiedTownModel(recipe,report=null){
 const pieces=[],art=[],groups=[],paintEvents=[];
 let groupsStarted=false;
 for(const c of recipe.commands){
  if(c.type==='add'&&!groupsStarted){
   const id='p'+(pieces.length+1),p=checkedRecipePiece(c,id);pieces.push(p);
  }else if(c.type==='draw-stroke'&&!groupsStarted){
   if(!Array.isArray(c.segments)||c.segments.length<1||c.segments.length>MAX_ART_SEGMENTS)return null;
   const budget={segments:0,samples:0};
   for(const segment of c.segments){
    if(typeof segment?.id!=='string')return null;const index=Number(segment.id.slice(1))-1;if(!Number.isInteger(index)||pieces[index]?.id!==segment.id)return null;
    const validated=validatedArtSegment(segment,budget);(art[index]??=[]).push(validated);paintEvents.push({at:pieces.length,index,segment:validated})
   }
  }else if(c.type==='create-group'){
   groupsStarted=true;groups.push({id:'g'+(groups.length+1),ids:c.ids});
  }else return null;
 }
 if(!prefixRecipeSeparated(pieces,paintEvents,report))return null;
 // All additions and paint charges are monotone, groups refer to existing
 // IDs only, and the complete document validator still checks exact budgets.
 return buildDocument(pieces.map((p,i)=>art[i]?.length?checkedArtPiece(p,[...p.art,...art[i]]):p),pieces.length+1,groups,groups.length+1);
}
function buildRecipeModel(recipe,certificate=true,fastReject=false){
 const report={verifyReject:fastReject},certified=certificate?certifiedTownModel(recipe,report):null;if(certified)return townResult(recipe,certified);if(report.verifiedError){report.verifiedError.townConflict=report.conflict.map(id=>({id,...recipe.owners[id]}));throw report.verifiedError}let model=emptyDocument();
 try{for(const command of recipe.commands)model=applyCommand(model,command)}catch(e){if(report.conflict)e.townConflict=report.conflict.map(id=>({id,...recipe.owners[id]}));throw e}
 return townResult(recipe,model);
}
export function buildToyTown(cells,{certificate=true}={}){return buildRecipeModel(checkedTownRecipe(cells),certificate)}
// Retain bounded, immutable checkpoints from ONLY the previous successful
// deterministic recipe. An exact matching command prefix has the exact
// same intermediate model. All changed commands replay normally, with
// all ordinary validation; failures never overwrite the last good cache.
export function createToyTownBuilder({certificate=true,generatedDecoration=false}={}){
 const stride=32;
 let previousKeys=[],previousCheckpoints=[{index:0,model:emptyDocument()}],lastStats=Object.freeze({total:0,replayed:0});
 return Object.freeze({
  build(cells){
   const recipe=generatedDecoration?checkedDirectRecipe(townRecipe(cells)):checkedTownRecipe(cells),keys=recipe.commands.map(c=>JSON.stringify(c));
   let prefix=0;while(prefix<keys.length&&prefix<previousKeys.length&&keys[prefix]===previousKeys[prefix])prefix++;
   if(certificate&&!(prefix===keys.length&&prefix===previousKeys.length)){
    const report=generatedDecoration?{verifyReject:true}:null,model=certifiedTownModel(recipe,report);
    if(report?.verifiedError){report.verifiedError.townConflict=report.conflict.map(id=>({id,...recipe.owners[id]}));throw report.verifiedError}
    if(model){previousKeys=keys;previousCheckpoints=[{index:0,model:emptyDocument()},{index:keys.length,model}];lastStats=Object.freeze({total:keys.length,replayed:0,certified:true});return townResult(recipe,model)}
   }
   let cp=previousCheckpoints.length-1;while(previousCheckpoints[cp].index>prefix)cp--;const checkpoint=previousCheckpoints[cp];
   let model=checkpoint.model;
   const checkpoints=previousCheckpoints.filter(c=>c.index<=checkpoint.index);
   for(let i=checkpoint.index;i<recipe.commands.length;i++){
    model=applyCommand(model,recipe.commands[i]);
    if((i+1)%stride===0||i+1===recipe.commands.length)checkpoints.push({index:i+1,model});
   }
   previousKeys=keys;previousCheckpoints=checkpoints;
   lastStats=Object.freeze({total:keys.length,replayed:keys.length-checkpoint.index});
   return townResult(recipe,model);
  },
  stats:()=>lastStats
 });
}

export function planInteriorAccent(town,cell,hit,seed,themeSeed=cell?.furnishSeed){return planAccent(town,cell,hit,seed,halfExtents,themeSeed)}
export {removeUnsupportedFloorAccents};

export {floorRoomCells,interiorRoomCells} from './floor-space.js?v=0.17.38';

export function planInteriorZone(town,cell,hit,seed,options){return planZone(town,cell,hit,seed,halfExtents,options)}
export {zoneAtPoint,pruneUnsupportedZones};

export {DECOR_THEMES,floorDecorTheme,decorThemeFromSeed} from './toy-themes.js?v=0.17.38';

export {HOUSE_STYLES,houseStyleFromSeed,houseFootprint} from './house-styles.js?v=0.17.38';

export {householdSpecs,householdSurface,assetOnSurface,emitHousehold} from './household-objects.js?v=0.17.38';

// A future app or the advanced Workshop can instantiate the very same
// independently authored object, with ordinary checked editable primitives.
import {emitHousehold as emitCatalogObject,householdTints} from './household-objects.js?v=0.17.38';
const householdDefaults=Object.freeze({
 wood:{color:'wood',material:'timber',tint:'#b79067'},light:{color:'cream',material:'paint',tint:'#f5e6ce'},
 hue:{color:'sage',material:'paint',tint:'#a7bd92'},metal:{color:'ochre',material:'paint',tint:'#e6c17b'},
 glaze:{color:'cream',material:'ceramic',tint:'#f5e6ce'},textile:{color:'azure',material:'fabric',tint:'#8abfca'},blue:{color:'azure',material:'paint',tint:'#8abfca'},coral:{color:'coral',material:'paint',tint:'#d99b8e'},sage:{color:'sage',material:'paint',tint:'#a7bd92'}
});
const householdModelCache=createWeightedCache({maxWeight:4000,maxEntries:96,weight:v=>v.model.pieces.length+v.model.pieces.reduce((n,p)=>n+p.art.length,0)});
export function buildHouseholdObject(kind,finishes={}){
 const cacheable=Object.keys(finishes).length===0,prior=cacheable?householdModelCache.get(kind):undefined;if(prior)return prior;
 let model=emptyDocument(),commands=[],ids=[];
 const defaults={...householdDefaults};for(const [role,tint] of Object.entries(householdTints(kind)))defaults[role]={...defaults[role],tint};
 const surfaces=emitCatalogObject(kind,[0,0,0],(_part,shape,size,x,y,z,finish)=>{
  const material=finishFor(finish?.color,finish?.material,finish?.tint);
  commands.push({type:'add',shape,size,position:[x,y,z],...material});const id='p'+(ids.length+1);ids.push(id);return id;
 },(id,face,points,color,width)=>{
  commands.push({type:'draw-stroke',segments:[{id,face,points,color,width}]});
 },{...defaults,...finishes});
 if(ids.length>1)commands.push({type:'create-group',ids});
 // The same ordinary collision/paint certificate used for generated
 // towns also applies to a static catalog recipe. Replay exact commands
 // if the conservative certificate cannot prove the sequence.
 const certified=commands.length>=12?certifiedTownModel({commands}):null;
 if(certified)model=certified;else for(const cmd of commands)model=applyCommand(model,cmd);
 const result=Object.freeze({model,surfaces});if(cacheable)householdModelCache.set(kind,result);return result;
}

export {PRIMITIVE_PROFILES} from './primitive-profiles.js?v=0.17.38';

export {planNewHome,pruneInteriorDividers,ROOM_USES} from './room-layout.js?v=0.17.38';


// A whole planned storey can be furnished as one undoable transaction. Plan
// only on the selected connected house assembly, not the entire town. Each
// candidate is still validated by the normal local builder; the caller must
// validate the complete resulting town once before publishing it.
import {toyAssembly as houseAssembly,TOWN_CELL as HOME_CELL,TOWN_STORY as HOME_STORY} from './toy-town.js?v=0.17.38';
import {floorRoomCells as structuralFloor,interiorRoomCells as logicalRoom,createFloorSpaceReader} from './floor-space.js?v=0.17.38';
import {decorThemeFromSeed as themeFromSeed} from './toy-themes.js?v=0.17.38';
export function furnishPlannedFloor(cells,target,seed,{purpose='home',spread=false}={}){
 if(!['home','cafe','school'].includes(purpose))throw Error('Invalid room furnishing purpose.');
 if(!target||![target.x,target.y,target.z].every(Number.isInteger))throw Error('Choose a valid floor.');
 if(!Number.isSafeInteger(seed)||seed<0||seed>4294967295)throw Error('Invalid furnishing seed.');
 const key=c=>[c.x,c.y,c.z].join(','),selected=cells.find(c=>key(c)===key(target));
 if(!selected?.roomUse||selected.kind)return cells;
 const assembly=houseAssembly(cells,selected),builder=createToyTownBuilder();
 let local=builder.build(assembly),rng=seed>>>0;
 const nextSeed=()=>rng=(Math.imul(rng,1664525)+1013904223)>>>0;
 const floor=structuralFloor(local.cells,selected),visited=new Set(),changed=new Map();let commonIndex=0;
 for(const initial of floor){
  if(visited.has(key(initial)))continue;
  const room=logicalRoom(local.cells,initial),roomKeys=new Set(room.map(key));for(const k of roomKeys)visited.add(k);
  // Existing user work is never replaced by the automatic pass.
  if(!room.length||!room.every(c=>c.roomUse)||room.some(c=>c.furnishSeed!==undefined||c.zones?.length||c.accents?.length))continue;
  const theme=themeFromSeed(nextSeed()),privateRoom=initial.roomUse==='bedroom',bathroom=initial.roomUse==='bathroom';
  // A small private bedroom needs a bed; a common area gets complementary
  // living/dining/kitchen uses. Larger rooms may accept a study as well.
  const commonOrder=spread&&!privateRoom&&!bathroom?commonIndex++:0;
  const directCommon=commonOrder%3===0?['living','dining','kitchen','reading-nook']:commonOrder%3===1?['kitchen','dining','living','reading-nook']:['study','play-nook','living','reading-nook'];
  const desired=purpose==='school'?['study','reading-nook','play-nook']:purpose==='cafe'?['kitchen','dining','living','reading-nook']:bathroom?['bathroom','washroom']:privateRoom?['bedroom',...(room.length>1?(theme%2?['play-nook','study']:['study','play-nook']):[])]:spread?directCommon:['living','kitchen','dining',...(room.length>3?(theme%2?['play-nook','study']:['study','play-nook']):[]),'reading-nook'];
  const maxGroups=bathroom?1:Math.min(privateRoom?2:4,room.length+1);let placed=0;
  // Sample actual room-cell centers. The shared planner finds continuous
  // positions near them, respecting furniture, doors and partition walls.
  for(const kind of desired){
   if(placed>=maxGroups)break;
   if(kind==='reading-nook'&&placed>0)continue;
   const s=nextSeed();let accepted=false;
   const hints=spread?[...room].sort((a,b)=>{
    const distance=c=>{const occupied=local.cells.filter(k=>roomKeys.has(key(k))).flatMap(k=>(k.zones??[]).map(z=>[k.x*HOME_CELL+z.x,k.z*HOME_CELL+z.z]));return occupied.length?Math.min(...occupied.map(v=>Math.hypot(v[0]-c.x*HOME_CELL,v[1]-c.z*HOME_CELL))):0};
    const count=c=>local.cells.find(v=>key(v)===key(c))?.zones?.length??0;
    return count(a)-count(b)||distance(b)-distance(a)
   }):room;
   for(const hint of hints){
    const c=local.cells.find(v=>key(v)===key(hint));
    const zone=planZone(local,c,{point:[c.x*HOME_CELL,c.y*HOME_STORY+.16,c.z*HOME_CELL]},s,halfExtents,{kinds:[kind]});
    if(!zone)continue;
    const proposed=local.cells.map(v=>key(v)===key(c)?{...v,decorTheme:theme,zones:[...(v.zones??[]),zone]}:v);
    try{
     local=builder.build(proposed);const updated=local.cells.find(v=>key(v)===key(c));changed.set(key(c),updated);placed++;accepted=true;
    }catch(error){
     // An exact collision/geometry failure is a rejected proposal, not a
     // bypass. Try a different location or leave that kind unplaced.
     if(!/overlap|enclose|supported floor|detailed|budget|bounds/i.test(error.message))throw error;
    }
    if(accepted)break;
   }
  }
 }
 if(!changed.size&&floor.every(c=>!c.zones?.length&&c.furnishSeed===undefined))throw Error('No clear place to furnish here.');
 return cells.map(c=>changed.get(key(c))??c);
}

export {planToyNeighborhood} from './neighborhood.js?v=0.17.38';

export {GROWTH_LIMITS,GROWTH_STYLES,GROWTH_COLORS,GROWTH_ASSETS,GROWTH_GARDEN_HALF,GROWTH_LAYOUTS,GROWTH_SITE_ASSETS,emptyGrowthPlan,loadGrowthPlan,createGrowthEditor,growthPlacement,growthCanAppend,growthAssetHeight,growthHalf,growthLayout,makeGrowthBlueprint} from './growth-plan.js?v=0.17.38';
import {GROWTH_STYLES,GROWTH_COLORS,GROWTH_ASSETS,GROWTH_LAYOUTS,GROWTH_SITE_ASSETS,growthLayout,growthHalf,growthAssetHeight} from './growth-plan.js?v=0.17.38';
import {planNewHome as planGrowthRooms} from './room-layout.js?v=0.17.38';
import {GROWTH_SITE_RECIPES} from './growth-site-recipes.js?v=0.17.38';
// Ordinary checked Workshop assets, transformed as rigid assemblies.
// World footprints and door alignments account for every actual room.
const growthAssetCache=new Map(),growthInteriorCache=new Map();
export function growthAssetKey(p){return p.kind==='house'?[p.style,p.color,p.variant,p.layout??'single',p.use??'home'].join(':'):p.asset}
function buildGrowthSite(kind){
 const recipe=GROWTH_SITE_RECIPES[kind],surface=recipe.surface;
 let model=applyCommand(emptyDocument(),{type:'add',shape:'slab',...surface,position:[0,surface.size[1]/2,0]});
 for(const [x,z,w,d] of recipe.paths)model=applyCommand(model,{type:'add',shape:'slab',size:[w,.125,d],position:[x,.1875,z],material:'paving',color:'cream',tint:'#d9c6a0'});
 for(const [asset,x,z,scale=1,y=surface.size[1]] of recipe.parts)emitCatalogObject(asset,[0,0,0],(_part,shape,size,px,py,pz,finish)=>{
  model=applyCommand(model,{type:'add',shape,size:size.map(v=>v*scale),position:[x+px*scale,y+py*scale,z+pz*scale],...finish});return model.pieces.at(-1).id;
 },(id,face,points,color,width)=>{model=applyCommand(model,{type:'draw-stroke',segments:[{id,face,points,color,width}]})},householdDefaults);
 model=applyCommand(model,{type:'create-group',ids:model.pieces.map(p=>p.id)});
 return {model,cells:[],owners:{}};
}
function decorateGrowthPublic(result,purpose){
 if(!['cafe','school'].includes(purpose))return result;
 const entry=result.cells.find(c=>c.y===0&&c.entry==='2:1');if(!entry)return result;
 let model=result.model;const owners={...result.owners};
 for(const g of model.groups)model=applyCommand(model,{type:'ungroup',id:g.id});
 emitCatalogObject(purpose+'-sign',[entry.x*HOME_CELL,1.70,entry.z*HOME_CELL+1.3125],(_part,shape,size,x,y,z,finish)=>{
  model=applyCommand(model,{type:'add',shape,size,position:[x,y,z],...finish});
  const id=model.pieces.at(-1).id;owners[id]={x:entry.x,y:entry.y,z:entry.z,house:entry.house,part:'public-sign',face:{axis:2,sign:1}};return id;
 },(id,face,points,color,width)=>{model=applyCommand(model,{type:'draw-stroke',segments:[{id,face,points,color,width}]})},householdDefaults);
 model=applyCommand(model,{type:'create-group',ids:model.pieces.map(x=>x.id)});
 return Object.freeze({...result,model,owners:Object.freeze(owners)});
}
export function buildGrowthAssetDetails(place,{furnished=false}={}){
 const house=place?.kind==='house';
 if(house&&(!GROWTH_STYLES.includes(place.style)||!GROWTH_COLORS.includes(place.color)||!Number.isInteger(place.variant)||place.variant<0||place.variant>5||place.layout!==undefined&&!GROWTH_LAYOUTS.includes(place.layout)||place.use!==undefined&&!['home','cafe','school'].includes(place.use))||!house&&(![...GROWTH_ASSETS,...GROWTH_SITE_ASSETS].includes(place?.asset)||place.kind!=='garden'))throw Error('Invalid growth asset.');
 const key=growthAssetKey(place),cache=furnished&&house?growthInteriorCache:growthAssetCache;
 if(!cache.has(key)){
  let result;
  if(house){
   const n=place.style==='townhouse'&&place.variant>=4?2:1,layout=growthLayout(place),seed=(place.layout?[0,2,4,6,32,35]:[0,3,32,35,64,67])[place.variant];
   let cells=Array.from({length:n},(_,y)=>layout.cells.map(([x,z])=>({x,y,z,kit:5,style:place.style,seed,color:place.color,house:'growth-asset'}))).flat();
   if(place.layout){
    cells=planGrowthRooms(cells);
    if(place.use==='cafe')cells=cells.map(({dividers,roomUse,...c})=>({...c,roomUse:'common',...(c.y===0?{entry:c.x===0&&c.z===0?'2:1':null}:{})}));
    if(place.use==='school')cells=cells.map(c=>({...c,roomUse:'common'}));
   }else cells=cells.map(c=>({...c,roomUse:c.y?'bedroom':'common',...(c.y?{}:{entry:'2:1'})}));
   if(furnished){
    for(let y=0;y<n;y++){
     const target=cells.find(c=>c.y===y);
     try{cells=furnishPlannedFloor(cells,target,seed+347+y,{purpose:place.use??'home'})}catch(e){if(!/No clear place to furnish/.test(e.message))throw e}
    }
   }
   result=decorateGrowthPublic(buildToyTown(cells),place.use);
  }else result=GROWTH_SITE_RECIPES[place.asset]?buildGrowthSite(place.asset):buildHouseholdObject(place.asset,{sage:{color:'sage',material:'paint',tint:'#78a969'}});
  const half=growthHalf(place),center=house?growthLayout(place).center:[0,0];
  for(const piece of result.model.pieces){const h=halfExtents(piece);if(Math.abs(piece.position[0]-center[0])+h[0]>half[0]+1e-6||Math.abs(piece.position[2]-center[1])+h[2]>half[1]+1e-6||piece.position[1]+h[1]>growthAssetHeight(place)+1e-6)throw Error('Growth asset exceeds its checked placement envelope: '+key)}
  cache.set(key,Object.freeze(result));
 }
 return cache.get(key);
}
export function buildGrowthAsset(place){return buildGrowthAssetDetails(place).model}

// Player-directed continuous world. Its local house cells are the same
// ordinary room recipe already used in Workshop and storybook growth.
export {validFlex,flexField,flexSample,flexPoint,flexInverse,flexBounds,flexAffects,pullFlex} from './direct-flex.js?v=0.17.38';
export {BEND_LIMIT,bendOf,arcPoint,arcInverse,arcBounds,arcSafe,maxBend} from './direct-arc.js?v=0.17.38';
export {jointField,jointSample,jointPoint,jointInverse,jointBounds,jointClosureExact,jointOpenings} from './direct-joints.js?v=0.17.38';
export {DIRECT_LIMITS,DIRECT_BRUSHES,emptyDirectPlan,directLocal,directWorld,directCellYaw,directPlacement,directRoomRect,directDoor,directClayAxis,directRoofCellAt,directTop,directLevels} from './direct-plan.js?v=0.17.38';
import {emptyDirectPlan as emptyDirect,loadDirectPlanInternal,createDirectEditorInternal,directPlacement as directTransform} from './direct-plan.js?v=0.17.38';
import {subdivideDirectRooms,directHomeRooms,legacyDirectHomeRooms,directExteriorRooms} from './direct-room-layout.js?v=0.17.38';
import {furnishDirectRooms} from './direct-furnishing.js?v=0.17.38';
const directModelWeight=v=>v.model.pieces.length+(v.cells?.length??0);
const directCache=(limit,maxEntries)=>createWeightedCache({maxWeight:limit,maxEntries,weight:directModelWeight});
const directAssetModels=directCache(12000,128),directFurnishedModels=directCache(12000,32),directExteriorModels=directCache(18000,128),directShellFragments=createTownRecipeCache();
const directArrayKeys=new WeakMap();
function directArrayKey(a){if(!a)return '[]';if(directArrayKeys.has(a))return directArrayKeys.get(a);const value=JSON.stringify(a);if(Object.isFrozen(a)&&a.every(Object.isFrozen))directArrayKeys.set(a,value);return value}
// Only fully immutable key components qualify for identity caching.
const directRecordKeys=new WeakMap();
export function directAssetKey(p){
 if(p.kind!=='house')return p.asset;const prior=directRecordKeys.get(p);if(prior!==undefined)return prior;
 const key='['+[JSON.stringify(p.style??null),JSON.stringify(p.color??null),JSON.stringify(p.variant??null),directArrayKey(p.cells),directArrayKey(p.upper),JSON.stringify(p.entry??null),JSON.stringify(p.joints?.closed?p.joints.axis:null)].join(',')+']';
 if(Object.isFrozen(p)&&directArrayKeys.has(p.cells)&&(!p.upper||directArrayKeys.has(p.upper))&&(!p.entry||Object.isFrozen(p.entry)&&Object.isFrozen(p.entry.cell))&&(!p.joints||Object.isFrozen(p.joints)))directRecordKeys.set(p,key);
 return key
}
// The checked topology result is much smaller than its generated geometry.
// Keep successful certificates independently of the evictable model cache;
// reloading or releasing a large town must not reconstruct a cold shell just
// to answer an already proven topology predicate. World checks still run.
const directValidGeometry=createWeightedCache({maxWeight:800000,maxEntries:4096,weight:key=>key.length*2});
export function buildDirectAssetDetails(p,{furnished=false,exterior=false,cacheResult=true}={}){
 if(p.kind!=='house')return buildGrowthAssetDetails({kind:'garden',asset:p.asset});
 const cache=exterior?directExteriorModels:furnished?directFurnishedModels:directAssetModels,key=directAssetKey(p);
 if(cacheResult&&cache.has(key)){if(exterior)directValidGeometry.set(key,key);return cache.get(key)}
 let cells,result,alreadyFurnished=false,rootFailed=false,rootBudgeted=false,modern=null,rootProposal=null;
 const geometryFailure=e=>/overlap|enclose|budget|bounds|detailed|supported floor/i.test(e.message);
 function checkedShell(basic){
  const proposed=basic===modern&&rootProposal?rootProposal:basic.length>6?subdivideDirectRooms(basic):basic;
  try{result=buildDirectTown(proposed);cells=proposed}
  catch(e){if(proposed===basic||!geometryFailure(e))throw e;result=buildDirectTown(basic);cells=basic}
 }
 if(exterior){
  const shell=directExteriorRooms(p);
  try{result=buildRecipeModel(checkedDirectRecipe(townRecipe(shell,directShellFragments)));cells=shell}
  catch(e){if(!geometryFailure(e))throw e;cells=shell.map(({appearance,...cell})=>cell);result=buildRecipeModel(checkedDirectRecipe(townRecipe(cells,directShellFragments)))}
 }else{
  modern=directHomeRooms(p);rootProposal=modern.length>6?subdivideDirectRooms(modern):modern;
  // The modern room program is a pure proposal, not a partial authored
  // document. Normal interiors can validate their structural and ruled
  // furnishings together in one complete batch. If that proposal fails,
  // keep the exact checked-shell and per-candidate fallback below.
  if(furnished){
   const seed=393+p.variant*31,theme=themeFromSeed(seed);
   try{let full=furnishDirectRooms(rootProposal,seed,theme),recipe=townRecipe(full);if(townUsage(recipe).pieces>maxPieces){rootBudgeted=true;const budget=Math.max(0,maxPieces-townUsage(townRecipe(rootProposal)).pieces);full=furnishDirectRooms(rootProposal,seed,theme,undefined,{pieceBudget:budget});recipe=townRecipe(full)}result=buildRecipeModel(checkedDirectRecipe(recipe),true,true);cells=full;alreadyFurnished=true}
   catch(e){if(!geometryFailure(e))throw e;rootFailed=true}
  }
  if(!alreadyFurnished)try{checkedShell(modern)}catch(e){
   if(!geometryFailure(e))throw e;
   try{checkedShell(modern.map(({appearance,...cell})=>cell))}
   catch(plain){
    if(!geometryFailure(plain))throw plain;
    try{checkedShell(legacyDirectHomeRooms(p))}
    catch(old){if(!geometryFailure(old))throw old;result=buildDirectAssetDetails(p,{exterior:true});cells=result.cells}
   }
  }
 }
 if(furnished&&!exterior&&!alreadyFurnished){
  const seed=393+p.variant*31,theme=themeFromSeed(seed),shell=cells;
  // A whole geometric proposal is ordinarily valid; validate the complete
  // checked model once, then use the slower per-candidate exact replay only
  // if a particular footprint's details reject that proposal.
  const budget=Math.max(0,maxPieces-result.model.pieces.length);
  function checkedFurnishing(budgeted=false){
   // Try another complete deterministic room program before individual
   // fallback. Essential-first ordering can resolve layout conflicts
   // while remaining within the exact ordinary piece budget.
   if(!budgeted)try{const full=furnishDirectRooms(shell,seed,theme,undefined,{pieceBudget:budget});result=buildDirectTown(full);cells=full;return}catch(e){if(!geometryFailure(e))throw e}
   const builder=createToyTownBuilder({generatedDecoration:true});cells=furnishDirectRooms(shell,seed,theme,proposed=>builder.build(proposed),budgeted?{pieceBudget:budget}:{});result=builder.build(cells)
  }
  if(rootFailed&&shell===rootProposal)checkedFurnishing(rootBudgeted);
  else{let budgeted=false;
   try{let full=furnishDirectRooms(shell,seed,theme),recipe=townRecipe(full);if(townUsage(recipe).pieces>maxPieces){budgeted=true;full=furnishDirectRooms(shell,seed,theme,undefined,{pieceBudget:budget});recipe=townRecipe(full)}result=buildRecipeModel(checkedDirectRecipe(recipe),true,true);cells=full}
   catch(e){if(!/overlap|enclose|supported floor|detailed|budget|bounds/i.test(e.message))throw e;checkedFurnishing(budgeted)}
  }

 }
 checkDirectEnvelope(p,result);
 if(exterior)directValidGeometry.set(key,key);
 if(cacheResult)cache.set(key,result);return result;
}
function checkDirectEnvelope(p,result){
 const t=directTransform({...p,bend:0,flexNodes:undefined,joints:undefined,cage:undefined});
 for(const piece of result.model.pieces){const h=halfExtents(piece);if(Math.abs(piece.position[0]-t.localCenter[0])+h[0]>t.half[0]+1e-6||Math.abs(piece.position[2]-t.localCenter[1])+h[2]>t.half[1]+1e-6||piece.position[1]+h[1]>t.height+1e-6)throw Error('Direct house exceeds its reserved envelope.')}
}
// Furniture group ownership is a recipe identifier, not a physical
// cell. A logical room can span many cells and its groups may be far
// from the first one. Use the actual checked part extents and supported
// floor rectangles, including wall/divider insets, once per recipe.
const directFurnitureSupportCache=new WeakMap();
export function directFurnitureSupports(details){
 if(directFurnitureSupportCache.has(details))return directFurnitureSupportCache.get(details);
 const groups=new Map(),cells=new Map(details.cells.map(c=>[[c.x,c.y,c.z].join(','),c])),read=createFloorSpaceReader(details.cells),out=new Map();
 for(const piece of details.model.pieces){const o=details.owners[piece.id];if(!o?.part.startsWith('furniture-'))continue;
  const cell=[o.x,o.y,o.z].join(','),zone=o.part.match(/^furniture-zone-(\d+)-/)?.[1]??'legacy',key=cell+':'+zone,h=halfExtents(piece),q=piece.position;
  let g=groups.get(key);if(!g){g={key,cell:cells.get(cell),ids:[],bounds:[Infinity,-Infinity,Infinity,-Infinity]};groups.set(key,g)}
  g.ids.push(piece.id);g.bounds[0]=Math.min(g.bounds[0],q[0]-h[0]);g.bounds[1]=Math.max(g.bounds[1],q[0]+h[0]);g.bounds[2]=Math.min(g.bounds[2],q[2]-h[2]);g.bounds[3]=Math.max(g.bounds[3],q[2]+h[2])
 }
 for(const g of groups.values()){if(!g.cell)continue;const [a,b,c,d]=g.bounds,x=(a+b)/2,z=(c+d)/2,half=[(b-a)/2,(d-c)/2],rects=read(g.cell).rects.filter(r=>r[0]<=b+2.5&&r[1]>=a-2.5&&r[2]<=d+2.5&&r[3]>=c-2.5),support=Object.freeze({key:g.key,x,z,y:g.cell.y*2+.16,half:Object.freeze(half),rects:Object.freeze(rects)});
  for(const id of g.ids)out.set(id,support)
 }
 directFurnitureSupportCache.set(details,out);return out
}
// A visual household is only a derived view of already checked primitives.
// Match the immutable zone blueprint against actual emitted records before
// allowing any replacement. No new world objects, physics or save fields.
import {HOUSEHOLD_CATALOG} from './household-catalog.js?v=0.17.38';
const directStorybookCache=new WeakMap();
export function directStorybookPlacements(details){
 if(directStorybookCache.has(details))return directStorybookCache.get(details);
 const zones=new Map(),out=[],same=(a,b)=>Math.abs(a-b)<1e-6;
 for(const piece of details.model.pieces){const o=details.owners[piece.id],match=o?.part.match(/^furniture-zone-(\d+)-/);if(!match)continue;
  const key=[o.x,o.y,o.z,match[1]].join(':');let list=zones.get(key);if(!list){list=[];zones.set(key,list)}list.push(piece);
 }
 for(const cell of details.cells)for(const [index,z] of (cell.zones??[]).entries()){
  const b=zoneBlueprint(z.kind,z.seed,z.version),list=zones.get([cell.x,cell.y,cell.z,index].join(':'));
  if(!list||list.length!==b.pieces.length)continue;
  const c=[1,0,-1,0][z.turn],s=[0,1,0,-1][z.turn],at=[cell.x*2.5+z.x,cell.y*2+.16,cell.z*2.5+z.z];
  // Identity proof includes coordinates, shapes, local size, rotation and
  // original semantic part names (duplicate names within a zone are valid).
  if(!list.every((piece,i)=>{const p=b.pieces[i],q=p.position;
   return details.owners[piece.id].part==='furniture-zone-'+index+'-'+p.part&&piece.shape===p.shape&&piece.size.every((v,j)=>same(v,p.size[j]))&&piece.rotation===(p.rotation+z.turn)%4&&[at[0]+q[0]*c+q[2]*s,at[1]+q[1],at[2]-q[0]*s+q[2]*c].every((v,j)=>same(v,piece.position[j]))
  }))continue;
  for(const h of zoneHouseholds(b)){
   const parts=h.ids.map(id=>list[Number(id.slice(1))]),spec=HOUSEHOLD_CATALOG[h.kind];
   if(!spec||parts.length!==spec.parts.length||parts.some(p=>!p))continue;
   const first=parts[0],turn=first.rotation,cos=[1,0,-1,0][turn],sin=[0,1,0,-1][turn],q=spec.parts[0].position,origin=[first.position[0]-q[0]*cos-q[2]*sin,first.position[1]-q[1],first.position[2]+q[0]*sin-q[2]*cos];
   if(!parts.every((p,i)=>{const a=spec.parts[i],q=a.position;return p.shape===a.shape&&p.rotation===turn&&p.size.every((v,j)=>same(v,a.size[j]))&&[origin[0]+q[0]*cos+q[2]*sin,origin[1]+q[1],origin[2]-q[0]*sin+q[2]*cos].every((v,j)=>same(v,p.position[j]))}))continue;
   const bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
   for(const p of parts){const h=halfExtents(p);for(let i=0;i<3;i++){bounds[i]=Math.min(bounds[i],p.position[i]-h[i]);bounds[i+3]=Math.max(bounds[i+3],p.position[i]+h[i])}}
   out.push(Object.freeze({kind:h.kind,...h.kind==='dining-rug'?{fitMode:'rug'}:{},hasSpots:Object.keys(spec.spots).length>0,origin:Object.freeze(origin),turn,ids:Object.freeze(parts.map(p=>p.id)),bounds:Object.freeze(bounds)}));
  }
  // The two original free-size bedroom/living mats predate the household
  // catalog. Their exact zone identity was proved above, so use the
  // approved rug master over the checked slab envelope. No saved solids,
  // recipe versions, support spots or IDs are changed.
  for(const [i,source] of b.pieces.entries()){
   if(source.part!=='furniture-rug'||source.shape!=='slab')continue;
   const p=list[i],h=halfExtents(p),origin=[p.position[0],p.position[1]-h[1],p.position[2]],bounds=[...p.position.map((v,j)=>v-h[j]),...p.position.map((v,j)=>v+h[j])];
   out.push(Object.freeze({kind:'dining-rug',fitMode:'rug',hasSpots:false,origin:Object.freeze(origin),turn:p.rotation,ids:Object.freeze([p.id]),bounds:Object.freeze(bounds)}));
  }
 }
 const frozen=Object.freeze(out);directStorybookCache.set(details,frozen);return frozen;
}
export function buildDirectAsset(p){return buildDirectAssetDetails(p).model}
// A live cutaway retains checked old partitions and furnishings wherever
// their room and support still exist. No new program is generated while
// the player is pulling. Final furnishing is a separate on-demand build.
export function buildDirectPreviewDetails(p,previous){
 const shell=buildDirectAssetDetails(p,{exterior:true});if(!previous?.cells?.length)return shell;
 const key=c=>[c.x,c.y,c.z].join(','),old=new Map(previous.cells.map(c=>[key(c),c])),slots=new Set(shell.cells.map(key)),cells=shell.cells.map(c=>{
  const prior=old.get(key(c));if(!prior)return c;
  const dividers={};for(const [axis,type] of Object.entries(prior.dividers??{}))if(slots.has(key({x:c.x+(axis==='x'?1:0),y:c.y,z:c.z+(axis==='z'?1:0)})))dividers[axis]=type;
  return {...c,roomUse:prior.roomUse??c.roomUse,...(prior.decorTheme!==undefined?{decorTheme:prior.decorTheme}:{}),...(Object.keys(dividers).length?{dividers}:{}),...(prior.zones?.length?{zones:prior.zones}:{})}
 });
 const trial=pruneUnsupportedZones(cells),safe=e=>/overlap|enclose|budget|bounds|detailed|supported floor|envelope|interior partition|furniture group/i.test(e.message);
 try{const result=buildDirectTown(trial);checkDirectEnvelope(p,result);return result}
 catch(e){if(!safe(e))throw e;try{const result=buildDirectTown(trial.map(({zones,...c})=>c));checkDirectEnvelope(p,result);return result}catch(plain){if(!safe(plain))throw plain;return shell}}
}
// Failed checked topology recipes are deterministic too. Retrying an
// impossible 120-room addition on every finger sample used to rebuild
// the same rejected recipe over and over. Retain bounded negative
// certificates, keyed by the exact same pose-independent topology.
const directRejectedGeometry=new Map();
function geometryFailureKind(message){
 if(/budget|too many|detailed/i.test(message))return 'geometry-budget';
 if(/envelope|bounds|enclose/i.test(message))return 'geometry-bounds';
 if(/supported floor/i.test(message))return 'floor-support';
 if(/overlap/i.test(message))return 'geometry-overlap';
 return 'geometry-invalid'
}
function validDirectHouse(p,detail=null){
 const key=directAssetKey(p),prior=directRejectedGeometry.get(key);
 if(directValidGeometry.get(key)!==undefined){if(detail)detail.cached=true;return true}
 if(prior){directRejectedGeometry.delete(key);directRejectedGeometry.set(key,prior);if(detail){detail.reason=prior;detail.cached=true}return false}
 try{buildDirectAssetDetails(p,{exterior:true});return true}catch(e){
  if(!/overlap|enclose|budget|bounds|detailed|envelope|supported floor/i.test(e.message))throw e;
  const reason=geometryFailureKind(e.message);directRejectedGeometry.set(key,reason);if(directRejectedGeometry.size>256)directRejectedGeometry.delete(directRejectedGeometry.keys().next().value);
  if(detail)detail.reason=reason;return false
 }
}
export function loadDirectPlan(input){return loadDirectPlanInternal(input,validDirectHouse)}
export function createDirectEditor(initial=emptyDirect(),{measure=null,freeString=false,clayMesh=false,natureMode=false,ribbonPath=false,pathPull=false,pathCurious=false}={}){return createDirectEditorInternal(initial,validDirectHouse,measure,freeString,clayMesh,natureMode,ribbonPath,pathPull,pathCurious)}

// Isolated experiment: no ordinary town record or save schema changes.
export {makeBuildingCage,cageGrip,cagePoint,beginCagePull,advanceCagePull,validCage} from './direct-graph-lab.js?v=0.17.38';

export {cageRecord,cageField,cageSample,cageFacadeSample,cageBounds,cageFootprintBounds,cageLocalPoint,cageGripAt,cageStructure,validProductionCage,resizeProductionCage} from './direct-cage.js?v=0.17.38';

export {createRaceLoop,racePose,raceCarPose,RACE_LOOP_POINTS,RACE_CARS} from './race-loop.js?v=0.17.38';

export {createApartmentRecognizer,apartmentConfidence,towerFacts,towerKey,TOWER_RECIPES} from './apartment-recipe.js?v=0.17.38';

export {compileRecipes} from './recipe-matcher.js?v=0.17.38';
export {NATURE_RECIPES,NATURE_ROAD_STYLES,NATURE_GROUND_COLORS} from './nature-recipes.js?v=0.17.38';
export {createNatureContext} from './nature-context.js?v=0.17.38';
export {roadLoopFacts} from './road-loop-facts.js?v=0.17.38';

export {GARDEN_ART_ASSETS,GARDEN_ART_LAYOUT} from './garden-art.js?v=0.17.38';

export const loadTownWalkers=()=>import('./direct-walkers.js?v=0.17.38').then(m=>m.createTownWalkers);
export const loadResidentWalkers=()=>import('./direct-residents.js?v=0.17.38').then(m=>m.createResidentWalkers);

export const loadPathWishes=()=>import('./patient-wishes.js?v=0.17.38').then(m=>m.createPathWishes);

export const loadSoundDirector=()=>import('./sound-director.js?v=0.17.38');
export const loadHerdController=()=>import('./herd-controller.js?v=0.17.38').then(m=>m.createHerdController);
export const loadMusicDirector=()=>import('./music-director.js?v=0.17.38');
