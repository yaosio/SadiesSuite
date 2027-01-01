// General owner BVH. Plane masks certify that descendants need not repeat
// accepted tests; previous rejecting plane is tested first, never trusted alone.
const union=(a,b)=>[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.min(a[2],b[2]),Math.max(a[3],b[3]),Math.max(a[4],b[4]),Math.max(a[5],b[5])];
function classify(b,planes,mask,first,count){
 for(let k=-1;k<planes.length;k++){const i=k<0?first:k;if(i<0||k>=0&&i===first||!(mask&(1<<i)))continue;
  const [x,y,z,w]=planes[i];count.planes++;
  if(x*b[x>=0?3:0]+y*b[y>=0?4:1]+z*b[z>=0?5:2]+w<0)return {mask:-1,plane:i};
  if(x*b[x>=0?0:3]+y*b[y>=0?1:4]+z*b[z>=0?2:5]+w>=0)mask&=~(1<<i)
 }return {mask,plane:-1}
}
export function createOwnerBVH(records){
 const leaves=new Map();
 function build(items,parent=null){if(!items.length)return null;
  let b=items[0].bounds;for(let i=1;i<items.length;i++)b=union(b,items[i].bounds);
  const node={b,parent,first:-1,children:null,record:null};
  if(items.length===1){node.record=items[0];leaves.set(node.record.index,node);return node}
  const span=b.slice(3).map((v,i)=>v-b[i]),axis=span.indexOf(Math.max(...span));items.sort((a,c)=>a.bounds[axis]+a.bounds[axis+3]-c.bounds[axis]-c.bounds[axis+3]||a.index-c.index);const mid=items.length>>1;node.children=[build(items.slice(0,mid),node),build(items.slice(mid),node)];return node
 }
 const root=build(records.slice());
 function query(planes){const visible=[],count={nodes:0,planes:0,leaves:0};
  function visit(n,mask){count.nodes++;if(mask){const q=classify(n.b,planes,mask,n.first,count);n.first=q.plane;if(q.mask<0)return;mask=q.mask}
   if(n.record){count.leaves++;visible.push({...n.record,cls:mask?1:2});return}
   for(const child of n.children)visit(child,mask);
  }if(root)visit(root,(1<<planes.length)-1);visible.sort((a,b)=>a.index-b.index);return {visible,...count}
 }
 function update(index,bounds){const n=leaves.get(index);if(!n)throw Error('Unknown spatial owner');n.record={...n.record,bounds};n.b=bounds;let p=n.parent;while(p){p.b=union(p.children[0].b,p.children[1].b);p=p.parent}}
 return {query,update,size:leaves.size}
}
