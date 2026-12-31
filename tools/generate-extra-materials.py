#!/usr/bin/env python3
"""Deterministic seamless ceramic and woven fabric texture maps."""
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
for name,data in [('ceramic',ceramic),('fabric',fabric)]:
 im=Image.fromarray(np.repeat(np.clip(data,0,255).astype('uint8')[...,None],3,axis=2),'RGB')
 im.save(out/(name+'.jpg'),quality=92,subsampling=0,optimize=True)
