"""Small reusable texture library for the generated fondant facade study.
No geometry or separate stone objects.  Tileable grayscale color/height
textures use the existing world-space material and mipmapping.
"""
from pathlib import Path
from PIL import Image
import math
OUT=Path(__file__).resolve().parents[1]/'content/materials'
N=256
def texture(name,fn):
    data=bytearray()
    for y in range(N):
        for x in range(N):
            c=max(0,min(255,round(fn((x+.5)/N,(y+.5)/N))))
            data += bytes((c,c,c))
    Image.frombytes('RGB',(N,N),bytes(data)).save(OUT/(name+'.jpg'),quality=92,subsampling=0,optimize=True)
def noise(u,v):
    return (math.sin(2*math.pi*(11*u+7*v))+.55*math.sin(2*math.pi*(19*u-13*v))+.4*math.cos(2*math.pi*(31*u+23*v)))
def mortar(x,y,r=.07):
    # Soft rounded rectangular tile boundaries, no high contrast black cuts.
    return 1-math.exp(-((min(x,1-x,y,1-y))/r)**2)
def roof(u,v):
    row=math.floor(v*6)
    x=(u*5+(row%2)*.5)%1
    y=(v*6)%1
    # shallow overlapping ceramic shingles, irregular but seamless stripe.
    return 235-30*math.exp(-((y-.03)/.075)**2)-20*math.exp(-(min(x,1-x)/.045)**2)+5*math.sin(math.pi*x)*math.sin(math.pi*y)+noise(u,v)*1.15
def cobble(u,v):
    row=math.floor(v*6); y=(v*6)%1;x=(u*4+(row%2)*.5)%1
    # rounded biscuit pavers with gentle convex shading and creamy grout.
    sd=((abs(x-.5)/.47)**4+(abs(y-.5)/.46)**4)**.25
    stone=1/(1+math.exp(25*(sd-1)))
    return 206+stone*(28+15*(.5-y)+4*math.sin(2*math.pi*(row/6+x)))+noise(u,v)*.8
def paving(u,v):
    x=(u*3)%1;y=(v*3)%1
    return 210+34*mortar(x,y,.055)+noise(u,v)*1.0
texture('storybook-roof',roof)
texture('storybook-plaster',lambda u,v:250+noise(u,v)*1.3)
texture('storybook-biscuit',lambda u,v:246+noise(u,v)*2.2+2*math.sin(2*math.pi*(5*u+3*v)))
texture('storybook-cobble',cobble)
texture('storybook-paving',paving)
