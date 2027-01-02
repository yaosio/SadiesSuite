"""One rotating group sprite made from the approved reusable Sadie art.
No new cat model, no per-cat simulation, no user photo or external media."""
import argparse, hashlib, io, json, math
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps, ImageFilter
p=argparse.ArgumentParser();p.add_argument('--out',default='content/character-sprites');p.add_argument('--check',action='store_true');args=p.parse_args()
root=Path(__file__).resolve().parents[1]
source=root/'content/character-sprites/town-character-master.webp'
src=Image.open(source).convert('RGBA');base=384;cell=256;cols=4;rows=2;frames=cols*rows
cats=[]
for idx in range(18):
 im=src.crop((idx%6*base,idx//6*base,(idx%6+1)*base,(idx//6+1)*base))
 box=im.getbbox();cats.append(im.crop(box))
atlas=Image.new('RGBA',(cell*cols,cell*rows))
def puff(im,x,y,r,alpha):
 layer=Image.new('RGBA',(cell,cell));d=ImageDraw.Draw(layer)
 for k in range(3):
  rr=r*(1-k*.16);d.ellipse((x-rr,y-rr*.62,x+rr,y+rr*.62),fill=(231,216,186,max(8,alpha//3)))
 im.alpha_composite(layer.filter(ImageFilter.GaussianBlur(1.1)))
for frame in range(frames):
 im=Image.new('RGBA',(cell,cell))
 turn=2*math.pi*frame/frames
 # Low, soft dust behind the cats. Ellipse keeps the ground contact.
 for k in range(8):
  a=k*math.pi/4+turn
  puff(im,128+76*math.cos(a),177+24*math.sin(a),20+4*math.sin(k+turn),110)
 entries=[]
 for i in range(12):
  ring=1 if i<8 else .56;n=8 if i<8 else 4
  a=turn+2*math.pi*(i if i<8 else i-8)/n+(0 if i<8 else .45)
  x=128+ring*78*math.cos(a);y=185+ring*42*math.sin(a)
  # Tangent to the swirl. Select existing orientation and pose.
  dx=-math.sin(a);dy=math.cos(a)
  if abs(dx)<.40:inds=list(range(12,15)) if dy>0 else list(range(15,18))
  elif dy<-.25:inds=list(range(6,12))
  else:inds=list(range(0,6))
  pic=cats[inds[(frame*2+i)%len(inds)]]
  if dx<0 and abs(dx)>=.4:pic=ImageOps.mirror(pic)
  size=83+int(12*math.sin(a))+((i*7)%9)
  scale=size/max(pic.size);pic=pic.resize((max(1,round(pic.width*scale)),max(1,round(pic.height*scale))),Image.Resampling.LANCZOS)
  # A slight tilt and raised paw suggest continuous motion without a new
  # expensive animation rig. Keep bottoms aligned when sorting front/back.
  pic=pic.rotate(5*math.sin(turn*2+i),Image.Resampling.BICUBIC,expand=True)
  entries.append((y,x,pic))
 for y,x,pic in sorted(entries,key=lambda q:q[0]):im.alpha_composite(pic,(round(x-pic.width/2),round(y-pic.height)))
 for k in range(5):
  a=turn+math.pi*.2*k
  puff(im,128+76*math.cos(a),194+22*math.sin(a),13+3*math.sin(k),90)
 atlas.alpha_composite(im,(frame%cols*cell,frame//cols*cell))
out=Path(args.out);out=out if out.is_absolute() else root/out
buf=io.BytesIO();atlas.save(buf,format='WEBP',quality=90,method=6,exact=True);blob=buf.getvalue()
meta={'cell':cell,'cols':cols,'rows':rows,'frames':frames,'sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'atlasSha256':hashlib.sha256(blob).hexdigest()}
encoded=json.dumps(meta,separators=(',',':'))+'\n'
fn=out/'sadie-herd-atlas.webp';info=out/'sadie-herd-atlas.json'
if args.check:
 assert fn.read_bytes()==blob and info.read_text()==encoded
else:
 out.mkdir(parents=True,exist_ok=True);fn.write_bytes(blob);info.write_text(encoded)
print(json.dumps({'frames':frames,'bytes':len(blob),'decodedBytes':atlas.width*atlas.height*4}))
