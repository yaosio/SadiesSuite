// Pure hierarchy frontier. Error is a proxy score in object-space units,
// projected into CSS pixels; not a certified Hausdorff bound.
// One cut per projected instance scale, independent of world population.
// A missing child never punches a hole: render its nearest resident parent.
export function hierarchyCut(nodes,root,pixelsPerUnit,{threshold=2.4,previous=null}={}){
 const out=[],desired=new Set(),split=new Set();
 function visit(id){const n=nodes[id],t=threshold*(previous?.has(id)?.85:1.15);
  if(n.error*pixelsPerUnit<=t){out.push({id,kind:'proxy'});desired.add(n.geometry.pack);return}
  split.add(id);
  if(n.children.length){for(const c of n.children)visit(c)}else{out.push({id,kind:'full'});desired.add('master')}
 }
 visit(root);return {out,desired,split};
}
export function residentHierarchyCut(nodes,root,target,has,{preferFiner=false,visible=()=>true}={}){
 const chosen=new Map(target.map(n=>[n.id,n.kind]));
 // Coarsening does not require discarding geometry already available.
 // Find a complete finer cut, never a partially populated subtree.
 function finer(id){
  const n=nodes[id];
  if(!visible(id)||has(n.geometry.pack,id))return [{id,kind:'proxy'}];
  if(!n.children.length)return has('master',id)?[{id,kind:'full'}]:null;
  const arr=[];for(const c of n.children){const r=finer(c);if(!r)return null;arr.push(...r)}return arr
 }
 function visit(id){const n=nodes[id],kind=chosen.get(id);
  if(kind==='proxy'&&has(n.geometry.pack,id))return [{id,kind}];
  if(kind==='full'&&has('master',id))return [{id,kind}];
  if(preferFiner&&kind==='proxy'){const r=finer(id);if(r)return r}
  if(!kind&&n.children.length){const arr=[];let complete=true;for(const c of n.children){const r=visit(c);if(!r){complete=false;break}arr.push(...r)}if(complete)return arr}
  return has(n.geometry.pack,id)?[{id,kind:'proxy'}]:null;
 }
 return visit(root)??[];
}
// AABB translated by an instance and tested against six inward world planes.
export function translatedBoundsVisible(b,x,y,z,planes){
 for(const [a,c,d,e] of planes){if(a*(x+(a>=0?b[3]:b[0]))+c*(y+(c>=0?b[4]:b[1]))+d*(z+(d>=0?b[5]:b[2]))+e<0)return false}return true;
}
// 0 outside, 1 intersects, 2 completely inside. A contained root certifies
// every descendant, so broad views need no per-cluster plane tests.
export function translatedBoundsClass(b,x,y,z,planes){
 let inside=true;
 for(const [a,c,d,e] of planes){
  if(a*(x+(a>=0?b[3]:b[0]))+c*(y+(c>=0?b[4]:b[1]))+d*(z+(d>=0?b[5]:b[2]))+e<0)return 0;
  if(a*(x+(a>=0?b[0]:b[3]))+c*(y+(c>=0?b[1]:b[4]))+d*(z+(d>=0?b[2]:b[5]))+e<0)inside=false
 }return inside?2:1
}
