"""Bind the continuous Sadie body using BoneDry v0.2.0.
Usage: python make-sadie-rig.py /path/to/bonedry body.glb bound.glb
Writes the generated readable .bd beside the bound output.
"""
import json,subprocess,sys
from pathlib import Path
binary,body,bound=map(Path,sys.argv[1:])
body=body.resolve();bound=bound.resolve()
bones=json.loads(body.with_suffix('.bones.json').read_text())
def vec(a):return '('+','.join(f'{v:.6f}' for v in a)+')'
s=f'body = load("{body.as_posix()}")\nrig = skeleton("Sadie")'
for name,parts in bones.items():
 parent=f', parent="{parts["parent"]}"' if parts['parent'] else ''
 s+=f'\n | bone("{name}"{parent}, head={vec(parts["head"])}, tail={vec(parts["tail"])})'
s+='\n | bind_skin(mesh="body", res=64, mode="lbs")\n'
out=bound.with_suffix('.bd');out.write_text(s)
subprocess.run([str(binary.resolve()),'eval','--strict','--json','--out',str(bound),str(out)],check=True)
