#!/usr/bin/env python3
"""Deterministic seamless ceramic, woven fabric, grass, paving roof tile and porcelain mosaic texture maps."""
from pathlib import Path
import numpy as np
from PIL import Image
n=512
y,x=np.mgrid[0:n,0:n]/n
rng=np.random.default_rng(421)
out=Path(__file__).resolve().parents[1]/'content'/'materials'
grain=rng.normal(0,1.15,(n,n))
ceramic=244+1.7*np.cos(2*np.pi*(x+2*y))+1.3*np.sin(2*np.pi*(3*x-y))+grain
# alternating over-under threads, subtly irregular yarn shading;
# neutral gray allows the separate paint pigment to remain authoritative.
warp=np.cos(2*np.pi*64*x);weft=np.cos(2*np.pi*64*y)
cross=np.sign(np.cos(2*np.pi*32*x)*np.cos(2*np.pi*32*y))
fabric=219+5.5*warp+5.5*weft+7.5*cross*(warp-weft)/2+2*np.sin(2*np.pi*(2*x+y))+grain
# Subtle clay-like grass, broad flecks and fine mottling, no green baked in.
grass=232+3.8*np.cos(2*np.pi*(5*x+3*y))+2.8*np.sin(2*np.pi*(11*x-7*y))+1.8*np.cos(2*np.pi*(27*x+23*y))+1.7*grain
# Rounded, staggered stone pavers, periodic in both directions. Soft grout
# and tiny irregularities rather than hard black lines at phone zoom.
row=np.floor(y*6)
px=(x*4+(row%2)*.5)%1
py=(y*6)%1
dx=np.abs(px-.5);dy=np.abs(py-.5)
edge=np.sqrt(np.maximum(dx-.35,0)**2+np.maximum(dy-.35,0)**2)
mortar=np.clip((edge-.102)/.048,0,1)
paving=241-27*mortar+2.5*np.sin(2*np.pi*(x*13+y*9))+grain
# Tiny rounded rows of hand-laid clay tiles. Alternate staggered rows,
# soft curved lower lip, shallow rib and some broad variation.
row=np.floor(y*10); u=(x*5+(row%2)*.5)%1; v=(y*10)%1
lip=.10+.14*(1-(2*u-1)**2)
seam=np.exp(-((v-lip)/.04)**2)
side=np.exp(-(np.minimum(u,1-u)/.035)**2)
tile=244-20*seam-13*side+3*np.cos(2*np.pi*(u-.5))+1.7*np.cos(2*np.pi*(3*x+2*y))+grain
# Square porcelain floor tiles with very soft bevels and contrasting
# grout; a neutral periodic checker that accepts any palette pigment.
mx=(x*4)%1; my=(y*4)%1
medge=np.minimum.reduce([mx,1-mx,my,1-my])
checker=(np.floor(x*4)+np.floor(y*4))%2
mosaic=246-12*checker-31*np.exp(-(medge/.035)**2)-3*np.exp(-((medge-.055)/.027)**2)+grain
for name,data in [('mosaic',mosaic),('ceramic',ceramic),('fabric',fabric),('grass',grass),('paving',paving),('tile',tile)]:
 im=Image.fromarray(np.repeat(np.clip(data,0,255).astype('uint8')[...,None],3,axis=2),'RGB')
 im.save(out/(name+'.jpg'),quality=92,subsampling=0,optimize=True)
