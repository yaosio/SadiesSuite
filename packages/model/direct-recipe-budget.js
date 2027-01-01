// Pure generated recipe budget policy, independent of model construction.
// The caller supplies the authoritative Workshop limits. No model state or
// renderer state is touched. Player-authored geometry is never slimmed.
export function createRecipeBudget({maxPieces,MAX_ART_SEGMENTS,MAX_ART_SAMPLES}){
function townUsage(recipe){
 let pieces=0,segments=0,samples=0;
 for(const cmd of recipe.commands){
  if(cmd.type==='add')pieces++;
  if(cmd.type==='draw-stroke')for(const stroke of cmd.segments){segments++;samples+=stroke.points.length}
 }
 return {pieces,segments,samples};
}
function fitsTownBudget(usage){return usage.pieces<=maxPieces&&usage.segments<=MAX_ART_SEGMENTS&&usage.samples<=MAX_ART_SAMPLES}
function checkedRecipeBudget(recipe,usage=townUsage(recipe)){
 const {pieces,segments,samples}=usage;
 if(pieces>maxPieces)throw Error('This town is very detailed: '+pieces+' pieces (limit '+maxPieces+').');
 if(segments>MAX_ART_SEGMENTS)throw Error('This town is very detailed: '+segments+' paint strokes (limit '+MAX_ART_SEGMENTS+').');
 if(samples>MAX_ART_SAMPLES)throw Error('This town is very detailed: '+samples+' paint points (limit '+MAX_ART_SAMPLES+').');
 return recipe;
}
// Generated decoration is expendable detail, not player-authored paint.
// Keep every checked solid and distribute the ordinary stroke allowance
// across facade targets before spending it on additional mullions.
// The checked Workshop piece cap is not a reason to replace an entire
// styled building with a different recipe. Drop only independent,
// nonstructural decoration at the margin, with stable spatial ordering.
// Never delete supports of other objects, windows, roofs or furniture.
// Fragment commands/owners are canonical frozen records. Hash only on
// first use, and only build paint priorities if they actually run out.
const detailHash=new WeakMap(),paintHash=new WeakMap();
function spatialHash(cache,cmd,owner,parts){
 const prior=cache.get(cmd);if(prior&&prior.owner===owner)return prior.hash;
 let h=2166136261;for(const c of JSON.stringify(parts()))h=Math.imul(h^c.charCodeAt(0),16777619);
 const hash=h>>>0;if(Object.isFrozen(cmd)&&Object.isFrozen(owner))cache.set(cmd,{owner,hash});return hash
}
const optionalDirectDetail=new Map([['pilaster',0],['shutter',1],['window-cap',2],['arched-transom',3],['base-trim',4]]);
function slimDirectRecipe(recipe,excess){
 const candidates=[];let ordinal=0;
 for(const cmd of recipe.commands)if(cmd.type==='add'){const id=++ordinal,o=recipe.owners['p'+id],priority=optionalDirectDetail.get(o?.part);if(priority===undefined)continue;const hash=spatialHash(detailHash,cmd,o,()=>[o,cmd.position,cmd.size]);candidates.push({id,priority,hash})}
 if(candidates.length<excess)return recipe;
 candidates.sort((a,b)=>a.priority-b.priority||a.hash-b.hash);
 // IDs are exactly the sequential generated additions; a compact
 // numeric table replaces thousands of string Map/Set operations.
 const remap=new Int32Array(ordinal+1);remap.fill(-1);for(let i=0;i<excess;i++)remap[candidates[i].id]=0;
 const owners={},commands=[];let before=0,after=0;
 for(const cmd of recipe.commands){
  if(cmd.type==='add'){const old=++before;if(remap[old]===0)continue;const next=++after;remap[old]=next;owners['p'+next]=recipe.owners['p'+old];commands.push(cmd)}
  else if(cmd.type==='draw-stroke'){const segments=[];for(const segment of cmd.segments){const n=remap[Number(segment.id.slice(1))];if(n>0)segments.push(n===Number(segment.id.slice(1))?segment:{...segment,id:'p'+n})}if(segments.length)commands.push({...cmd,segments})}
  else if(cmd.type==='create-group'){const ids=[];for(const id of cmd.ids){const n=remap[Number(id.slice(1))];if(n>0)ids.push('p'+n)}if(ids.length>1)commands.push({...cmd,ids})}
  else throw Error('Unexpected generated town command while fitting decoration')
 }
 return {...recipe,commands,owners}
}
function checkedDirectRecipe(recipe){
 let usage=townUsage(recipe);
 if(usage.pieces>maxPieces){recipe=slimDirectRecipe(recipe,usage.pieces-maxPieces);usage=townUsage(recipe)}
 if(fitsTownBudget(usage)||usage.pieces>maxPieces)return checkedRecipeBudget(recipe,usage);
 const by=new Map(),names=[];
 for(const cmd of recipe.commands){if(cmd.type==='add')names.push(cmd);
 if(cmd.type==='draw-stroke')for(const st of cmd.segments){
  const list=by.get(st.id)??[];list.push(st);by.set(st.id,list)
 }}
 const keep=new Set();let segments=0,samples=0;
 const targets=[...by.values()];
 for(let layer=0;layer<Math.max(...targets.map(a=>a.length));layer++){
  const candidates=targets.flatMap(a=>a[layer]?[a[layer]]:[]);
  const count=Math.min(candidates.length,MAX_ART_SEGMENTS-segments);
  // Stable spatial priority, not a changing stride through piece IDs.
  // Adding one room to a huge facade should only change a few marginal
  // window details, not invalidate thousands of unchanged paint meshes.
  if(count<candidates.length){
   const score=st=>{const cmd=names[Number(st.id.slice(1))-1],owner=recipe.owners[st.id];if(cmd)return spatialHash(paintHash,cmd,owner,()=>[cmd.position,cmd.size,cmd.shape,owner]);let h=2166136261;for(const c of st.id)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0};
   const ranked=candidates.map(st=>({st,score:score(st)})).sort((a,b)=>a.score-b.score);
   candidates.splice(0,candidates.length,...ranked.map(v=>v.st))
  }
  for(let i=0;i<count;i++){
   const st=candidates[i];
   if(samples+st.points.length>MAX_ART_SAMPLES)continue;
   keep.add(st);segments++;samples+=st.points.length;
  }
  if(segments>=MAX_ART_SEGMENTS||samples>=MAX_ART_SAMPLES)break;
 }
 const commands=recipe.commands.flatMap(c=>{if(c.type!=='draw-stroke')return [c];const segments=c.segments.filter(st=>keep.has(st));return segments.length?[{...c,segments}]:[]});
 return checkedRecipeBudget({...recipe,commands});
}
 return Object.freeze({townUsage,fitsTownBudget,checkedRecipeBudget,checkedDirectRecipe})
}
