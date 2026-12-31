// Exact visual identity excludes transient authored IDs. Including art,
// material origin and joined geometry prevents sharing a stale appearance.
export function pieceVisualKey(p,joins,byId){
 return JSON.stringify([p.shape,p.position,p.size,p.rotation,p.tilt,p.color,p.material,p.tint,p.art,joins.masks[p.id]??0,joins.hulls[p.id]?.key??null,byId.get(joins.components[p.id])?.position??null]);
}
// Claim exact same-ID matches first, then unchanged visuals whose IDs were
// renumbered by a local procedural edit. Only then reuse changed same-shape
// IDs or allocate. No one old mesh may be claimed twice.
export function reconcileVisualRecords(oldRecords,nextRecords){
 const old=new Map(oldRecords.map(r=>[r.id,r])),used=new Set(),assigned=new Map();
 const claim=(next,previous,unchanged)=>{used.add(previous.id);assigned.set(next.id,{nextId:next.id,previousId:previous.id,unchanged})};
 for(const n of nextRecords){const p=old.get(n.id);if(p&&p.key!==undefined&&p.key===n.key)claim(n,p,true)}
 const buckets=new Map();
 for(const p of oldRecords)if(!used.has(p.id)&&p.key!==undefined){const list=buckets.get(p.key)??[];list.push(p);buckets.set(p.key,list)}
 // Buckets are small in ordinary geometry; a cursor avoids shift() costs
 // even if a legacy scene contains many equal visual signatures.
 const cursors=new Map();
 for(const n of nextRecords)if(!assigned.has(n.id)){
  const list=buckets.get(n.key)??[],i=cursors.get(n.key)??0;
  if(i<list.length){claim(n,list[i],true);cursors.set(n.key,i+1)}
 }
 for(const n of nextRecords)if(!assigned.has(n.id)){
  const p=old.get(n.id);if(p&&!used.has(p.id)&&p.shape===n.shape)claim(n,p,false);
  else assigned.set(n.id,{nextId:n.id,previousId:null,unchanged:false});
 }
 const assignments=nextRecords.map(n=>assigned.get(n.id)),removed=oldRecords.filter(p=>!used.has(p.id)).map(p=>p.id);
 const stats={same:0,remapped:0,changed:0,created:0,removed:removed.length};
 for(const a of assignments){if(a.previousId===null)stats.created++;else if(!a.unchanged)stats.changed++;else if(a.nextId===a.previousId)stats.same++;else stats.remapped++}
 return {assignments,removed,stats};
}
