"""Derive a small, periodic forelimb reference from measured data.
Source: Rahmati et al., Journal of Physiology (2025), doi:10.1113/JP287448.
MotionData.mat from BorisPrilutskyLab/CatForelimbNeuromechanics, BSD-3-Clause.
The article example's full-body XLSX was not available to us; these are
measured averaged sagittal forelimb angles & shoulder coordinates, not full
body capture. Retargeted art uses separate hindlimb IK and stylized body.
Usage: python extract-cat-motion.py MotionData.mat references/forelimb-cycle.json
"""
import json,sys,hashlib
import numpy as np
from scipy.io import loadmat
from pathlib import Path
path,out=map(Path,sys.argv[1:])
g=loadmat(path,simplify_cells=True)['MotionData']['GenericCat']
ang=lambda k:np.deg2rad(g['Angles'][k]['Total'])
q1=ang('AngScap')+np.pi;q2=ang('AngShou')+q1-np.pi;q3=-ang('AngElbow')+q2+np.pi;q4=-ang('AngWrist')+q3+np.pi;q5=-ang('AngMc')+q4+np.pi
x=g['Coordinates']['xSho']['Total'];z=g['Coordinates']['ySho']['Total'];stride=x[-1]-x[0];t=np.linspace(0,1,len(x))
# Remove net translational motion and close the small measured endpoint
# discrepancy continuously (not a last-frame snap).
periodic=lambda a:a-t*(a[-1]-a[0])
xrel=periodic(x-t*stride)
rows=np.stack([xrel,periodic(z),*[periodic(a) for a in [q1,q2,q3,q4,q5]]],axis=1)
data={'source':'Rahmati et al. 2025, doi:10.1113/JP287448; https://github.com/BorisPrilutskyLab/CatForelimbNeuromechanics (BSD-3-Clause)', 'matSha256':hashlib.sha256(path.read_bytes()).hexdigest(),'measuredPeriod':float(g['CycleTime']['Average']),'measuredDuty':float(g['DutyFactor']['Average']),'measuredStride':float(stride),'lengths':{k:float(g['MLW'][k]) for k in ['ScapulaLength','UpperArmLength','ForeArmLength','CarpalsLength','ForeDigitsLength','ThighLength','ShankLength','TarsalsLength','HindDigitsLength']},'columns':['shoulderXMinusRoot','shoulderZ','scapulaAngle','humerusAngle','forearmAngle','carpalAngle','digitAngle'],'notes':'Measured average cycle begins at forelimb swing onset, radians/metres; net root motion removed, small endpoint mismatch periodically closed, actual forelimb angles retained. Retargeted to stylized scale and floor contact.', 'samples':np.round(rows,7).tolist()}
out.write_text(json.dumps(data,separators=(',',':'))+'\n')
print('Wrote',len(rows),'measured samples; period',data['measuredPeriod'],'duty',data['measuredDuty'],'stride',data['measuredStride'])
