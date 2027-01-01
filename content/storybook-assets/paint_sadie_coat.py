"""Paint material regions onto Sadie's closed sculpted head.

The original triangulated surface is partitioned, never overlaid. Polygons
are clipped at shared boundary points; normals are interpolated exactly at
new vertices so color seams do not make a separate raised shape. Export
single-material meshes to match the hierarchy compiler's source contract.
Usage: python paint_sadie_coat.py raw.glb painted.glb
"""
import math,json,struct,sys
from pathlib import Path

def load(path):
 b=Path(path).read_bytes();magic,ver,n=struct.unpack_from('<4sII',b);assert magic==b'glTF' and ver==2 and n==len(b)
 size,kind=struct.unpack_from('<I4s',b,12);assert kind==b'JSON'
 g=json.loads(b[20:20+size]);n2,kind2=struct.unpack_from('<I4s',b,20+size);assert kind2==b'BIN\0'
 return g,b[28+size:28+size+n2]
def pack(g,buf,path):
 g['buffers']=[{'byteLength':len(buf)}]
 b=json.dumps(g,separators=(',',':'),ensure_ascii=False).encode();b+=b' '*(-len(b)%4)
 buf+=b'\0'*(-len(buf)%4)
 Path(path).write_bytes(struct.pack('<4sII',b'glTF',2,28+len(b)+len(buf))+struct.pack('<I4s',len(b),b'JSON')+b+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
def values(g,buf,i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);t={5126:'f',5123:'H',5125:'I'}[a['componentType']];n={'SCALAR':1,'VEC3':3}[a['type']]
 return [struct.unpack_from('<'+t*n,buf,o+k*struct.calcsize(t)*n) for k in range(a['count'])]
def norm(x):
 d=math.sqrt(sum(t*t for t in x)) or 1
 return tuple(t/d for t in x)
def f32(x):return struct.unpack('<f',struct.pack('<f',x))[0]
def mix(a,b,t):
 # Canonical orientation means both sides of a clipped edge use identical
 # float32 coordinates even if the triangles visit that edge in reverse.
 if a>b:a,b,t=b,a,1-t
 p=tuple(f32(x+(y-x)*t) for x,y in zip(a[:3],b[:3]))
 n=tuple(f32(x) for x in norm(tuple(x+(y-x)*t for x,y in zip(a[3:],b[3:]))))
 return p+n
def partition(poly,field):
 if not poly:return [],[]
 pos=[];neg=[];a=poly[-1];fa=field(a)
 for b in poly:
  fb=field(b)
  if (fa>=0)!=(fb>=0):
   q=mix(a,b,fa/(fa-fb));pos.append(q);neg.append(q)
  (pos if fb>=0 else neg).append(b)
  a,fa=b,fb
 return pos,neg
def triangulate(poly):
 for i in range(1,len(poly)-1):
  a,b,c=poly[0],poly[i],poly[i+1]
  u=[b[j]-a[j] for j in range(3)];v=[c[j]-a[j] for j in range(3)]
  area2=sum((u[(k+1)%3]*v[(k+2)%3]-u[(k+2)%3]*v[(k+1)%3])**2 for k in range(3))
  if area2>1e-18:yield a,b,c
def crown(p):
 x,y,z=p[:3];theta=math.atan2(z,x)
 # Asymmetric irregular cap: low on one side of the head and high on
 # the other, continuing naturally into the charcoal ear.
 return y-(.630+.110*x/.242+.022*math.sin(3*theta)+.010*math.cos(5*theta))
def cheek(p):
 x,y,z=p[:3]
 return 1-((x-.111)/.094)**2-((y-.479)/.079)**2-((z-.158)/.098)**2
def linear(x):return x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4
def add_material(g,name,rgb):
 for i,m in enumerate(g['materials']):
  if m.get('name')==name:return i
 g['materials'].append({'name':name,'pbrMetallicRoughness':{'baseColorFactor':[*map(linear,rgb),1],'metallicFactor':0,'roughnessFactor':.68}})
 return len(g['materials'])-1
def add_accessor(g,buf,arr,component,typ,code):
 b=struct.pack('<'+code*len(arr),*arr);buf.extend(b'\0'*(-len(buf)%4));o=len(buf);buf.extend(b);v=len(g['bufferViews']);g['bufferViews'].append({'buffer':0,'byteOffset':o,'byteLength':len(b),'target':34963 if typ=='SCALAR' else 34962})
 n=1 if typ=='SCALAR' else 3;a={'bufferView':v,'componentType':component,'count':len(arr)//n,'type':typ}
 if typ=='VEC3':a.update(min=[min(arr[i::n]) for i in range(n)],max=[max(arr[i::n]) for i in range(n)])
 i=len(g['accessors']);g['accessors'].append(a);return i
def color_mesh(g,buf,tris,name,mat):
 vertices=[];ix=[];index={}
 for tri in tris:
  for v in tri:
   if v not in index:index[v]=len(vertices);vertices.append(v)
   ix.append(index[v])
 assert vertices and len(vertices)<65536
 pos=add_accessor(g,buf,[f for v in vertices for f in v[:3]],5126,'VEC3','f')
 normal=add_accessor(g,buf,[f for v in vertices for f in v[3:]],5126,'VEC3','f')
 inds=add_accessor(g,buf,ix,5123,'SCALAR','H')
 return {'name':name,'primitives':[{'attributes':{'POSITION':pos,'NORMAL':normal},'indices':inds,'material':mat,'mode':4}]}
def compact(g,buf):
 # Remove orphaned raw-head streams. Only static single-primitive source
 # meshes are permitted; retain all other original bytes with remapped views.
 used=set()
 for m in g['meshes']:
  for p in m['primitives']:used.add(p['indices']);used.update(p['attributes'].values())
 old_access=g['accessors'];old_views=g['bufferViews'];g['accessors']=[];g['bufferViews']=[];out=bytearray();am={};vm={}
 for i in sorted(used):
  a=dict(old_access[i]);v=a['bufferView']
  if v not in vm:
   view=dict(old_views[v]);out.extend(b'\0'*(-len(out)%4));start=len(out);off=view.get('byteOffset',0);out.extend(buf[off:off+view['byteLength']]);view['byteOffset']=start;vm[v]=len(g['bufferViews']);g['bufferViews'].append(view)
  a['bufferView']=vm[v];am[i]=len(g['accessors']);g['accessors'].append(a)
 for m in g['meshes']:
  for p in m['primitives']:
   p['indices']=am[p['indices']];p['attributes']={n:am[i] for n,i in p['attributes'].items()}
 return out
def measure(triangles):
 area=volume=0.0
 for a,b,c in triangles:
  u=[b[i]-a[i] for i in range(3)];v=[c[i]-a[i] for i in range(3)]
  cr=[u[(i+1)%3]*v[(i+2)%3]-u[(i+2)%3]*v[(i+1)%3] for i in range(3)]
  area+=math.sqrt(sum(x*x for x in cr))/2
  volume+=sum(a[i]*(b[(i+1)%3]*c[(i+2)%3]-b[(i+2)%3]*c[(i+1)%3]) for i in range(3))/6
 return area,volume
def main(src,dst):
 g,raw=load(src);buf=bytearray(raw);head=next(n for n in g['nodes'] if n.get('name')=='spectator_head_001');assert set(head)=={'mesh','name'},head
 m=g['meshes'][head['mesh']];p=m['primitives'][0];pos=values(g,buf,p['attributes']['POSITION']);normal=values(g,buf,p['attributes']['NORMAL']);ix=[x[0] for x in values(g,buf,p['indices'])]
 vs=[x+n for x,n in zip(pos,normal)];regions={'white':[],'gray':[],'cream':[]}
 for i in range(0,len(ix),3):
  a,b=partition([vs[j] for j in ix[i:i+3]],crown);regions['gray'].extend(triangulate(a));a,b=partition(b,cheek);regions['cream'].extend(triangulate(a));regions['white'].extend(triangulate(b))
 before=measure([tuple(vs[j] for j in ix[i:i+3]) for i in range(0,len(ix),3)])
 after=measure([tri for reg in regions.values() for tri in reg]);assert all(abs(a-b)<1e-7 for a,b in zip(before,after)),(before,after)
 mats={'white':p['material'],'gray':add_material(g,'fur-gray',(.34,.36,.39)),'cream':add_material(g,'fur-cream',(.91,.77,.59))}
 for kind,tris in regions.items():
  name='spectator_head_001' if kind=='white' else 'sadie_coat_'+kind
  data=color_mesh(g,buf,tris,name,mats[kind])
  if kind=='white':g['meshes'][head['mesh']]=data
  else:
   index=len(g['meshes']);g['meshes'].append(data)
   g['scenes'][g.get('scene',0)]['nodes'].append(len(g['nodes']));g['nodes'].append({'name':name,'mesh':index})
 pack(g,compact(g,buf),dst)
 print('Coat triangles', {k:len(v) for k,v in regions.items()},'from',len(ix)//3)
if __name__=='__main__':main(*sys.argv[1:])
