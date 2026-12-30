// The editable document and commands are independent of browser and renderer.
// Numeric values are world units. Position is the center of each piece.
export const SHAPES=Object.freeze({block:Object.freeze([1,1,1]),slab:Object.freeze([2,.25,1]),cylinder:Object.freeze([1,1,1]),sphere:Object.freeze([1,1,1]),wedge:Object.freeze([1.5,1,1])});
export const PALETTE=Object.freeze(['wood','cream','sage','coral','azure','plum','stone','ochre']);
export const MATERIALS=Object.freeze(['timber','plaster','stone','paint']);
const defaultMaterial=color=>color==='wood'?'timber':color==='cream'?'plaster':color==='stone'?'stone':'paint';
function finishFor(color,material,tint){
 if(!PALETTE.includes(color))throw Error('Unknown color');
 const surface=material??defaultMaterial(color);
 if(!MATERIALS.includes(surface))throw Error('Unknown material');
 if(tint!=null&&(typeof tint!=='string'||!/^#[0-9a-f]{6}$/i.test(tint)))throw Error('Invalid custom color');
 return Object.freeze({color,material:surface,tint:tint==null?null:tint.toLowerCase()});
}
const minSize=.125,maxSize=20,maxPosition=100,maxPieces=1500;
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
const vec=(v,min,max,name)=>{if(!Array.isArray(v)||v.length!==3||!v.every(x=>finite(x)&&x>=min&&x<=max))throw Error('Invalid '+name);return Object.freeze([...v])};
const rot=r=>{if(!Number.isInteger(r))throw Error('Rotation must be a whole turn step');return ((r%4)+4)%4};
const validId=id=>typeof id==='string'&&/^p[1-9][0-9]*$/.test(id);
function validatedPiece(p){
 if(!p||!validId(p.id)||!Object.hasOwn(SHAPES,p.shape)||!PALETTE.includes(p.color))throw Error('Invalid piece');
 return Object.freeze({id:p.id,shape:p.shape,...finishFor(p.color,p.material,p.tint),position:vec(p.position,-maxPosition,maxPosition,'position'),size:vec(p.size,minSize,maxSize,'size'),rotation:rot(p.rotation),tilt:rot(p.tilt??0)});
}
function buildDocument(pieces,nextId){
 if(!Number.isSafeInteger(nextId)||nextId<1||pieces.length>maxPieces)throw Error('Invalid document');
 const valid=pieces.map(validatedPiece);
 if(new Set(valid.map(p=>p.id)).size!==valid.length||valid.some(p=>Number(p.id.slice(1))>=nextId))throw Error('Duplicate or invalid piece ID');
 return Object.freeze({version:1,nextId,pieces:Object.freeze(valid)});
}
export function emptyDocument(){return buildDocument([],1)}
export function loadDocument(input){
 if(!input||input.version!==1||!Array.isArray(input.pieces)||input.pieces.length>maxPieces)throw Error('Unsupported or invalid document');
 return buildDocument(input.pieces,input.nextId);
}
export function makePiece(shape,color='wood',material,tint=null){if(!Object.hasOwn(SHAPES,shape))throw Error('Unknown shape');return Object.freeze({shape,...finishFor(color,material,tint),size:SHAPES[shape],rotation:0,tilt:0})}
export function applyCommand(doc,c){
 if(!doc||!c||typeof c.type!=='string')throw Error('Edit command required');
 const ps=doc.pieces;
 if(c.type==='add'){
  const p=validatedPiece({id:'p'+doc.nextId,...makePiece(c.shape,c.color,c.material,c.tint),position:c.position,size:c.size??SHAPES[c.shape],rotation:c.rotation??0,tilt:c.tilt??0});
  preventEnclosure(p,ps);
  return buildDocument([...ps,p],doc.nextId+1);
 }
 if(c.type==='paint-many'){
  if(!Array.isArray(c.ids)||c.ids.length===0||c.ids.length>maxPieces)throw Error('Invalid brush targets');
  const ids=new Set(c.ids);if(ids.size!==c.ids.length||[...ids].some(id=>!validId(id)))throw Error('Duplicate or invalid brush targets');
  if(ps.filter(p=>ids.has(p.id)).length!==ids.size)throw Error('Unknown brush target');
  return buildDocument(ps.map(p=>ids.has(p.id)?validatedPiece({...p,color:c.color??p.color,tint:c.tint??null}):p),doc.nextId);
 }
 const at=ps.findIndex(p=>p.id===c.id);if(at<0)throw Error('Unknown piece');
 const p=ps[at];
 if(c.type==='delete')return buildDocument(ps.filter(x=>x.id!==c.id),doc.nextId);
 let patch;
 switch(c.type){
  case 'move':patch={position:c.position};break;
  case 'resize':patch={size:c.size,position:c.position??p.position};break;
  case 'rotate':patch={rotation:c.rotation??p.rotation,tilt:c.tilt??p.tilt,position:c.position??p.position};break;
  case 'paint':patch={color:c.color??p.color,tint:c.tint??null};break;
  case 'finish':patch={material:c.material};break;
  default:throw Error('Unknown edit command: '+c.type);
 }
 const q=validatedPiece({...p,...patch});
 if(['move','resize','rotate'].includes(c.type))preventEnclosure(q,ps);
 const next=[...ps];next[at]=q;
 return buildDocument(next,doc.nextId);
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
// Logical, quarter-turn-aligned bounds—not renderer triangles. Contact and
// partial overlap remain valid, but completely hiding a piece is not a normal
// construction operation. Legacy documents can still load and be repaired.
export function boundsContain(outer,inner){
 const a=halfExtents(outer),b=halfExtents(inner);
 return a.every((h,i)=>Math.abs(outer.position[i]-inner.position[i])+b[i]<=h+1e-8);
}
function preventEnclosure(candidate,pieces){
 for(const other of pieces){
  if(other.id===candidate.id)continue;
  if(boundsContain(candidate,other)||boundsContain(other,candidate))throw Error('A piece cannot completely enclose another piece.');
 }
}
export function snapPlacement(piece,hit,snap=true,step=.25){
 const point=vec(hit.point,-maxPosition,maxPosition,'hit point');
 const n=vec(hit.normal,-1.001,1.001,'hit normal'),length=Math.hypot(...n);
 if(length<.0001||!finite(step)||step<=0)throw Error('Invalid placement');
 let normal=n.map(x=>x/length);
 const axes=normal.map(Math.abs),axis=axes.indexOf(Math.max(...axes));
 if(snap&&axes[axis]>.92)normal=normal.map((v,i)=>i===axis?Math.sign(v):0);
 const half=halfExtents(piece);
 let support=normal.reduce((s,v,i)=>s+Math.abs(v)*half[i],0);
 if(piece.shape==='sphere')support=Math.hypot(...normal.map((v,i)=>v*half[i]));
 if(piece.shape==='cylinder'){const axial=(piece.tilt??0)%2?(piece.rotation%2?0:2):1;const radial=[0,1,2].filter(i=>i!==axial);support=Math.hypot(...radial.map(i=>normal[i]*half[i]))+Math.abs(normal[axial])*half[axial]}
 const pos=point.map((v,i)=>{
  // Only snap tangential coordinates; the normal contact stays flush.
  let tangent=snap&&axes[axis]>.92&&i!==axis?Math.round(v/step)*step:v;
  return clamp(tangent+support*normal[i],-maxPosition,maxPosition);
 });
 return Object.freeze(pos);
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
 const hi=Math.min(maxSize,oldSize+2*(maxPosition-signedPosition));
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
