"""Retarget measured feline forelimb cycle to the storybook model.

The study supplies average sagittal forelimb kinematics. No full-body mocap
is claimed. Reconstruct the original joint centres with the authors' angle
conventions, scale uniformly, preserve the measured shoulder/scapula/wrist
motion, and correct only the toe contact translation. Hind legs use measured
segment lengths plus analytically constrained direct-register stepping.
"""
import json,math
from pathlib import Path
from math import sin,cos,pi
reference=json.loads((Path(__file__).parent/'references/forelimb-cycle.json').read_text())
scale=1.85;period=.90;duty=reference['measuredDuty'];swing=1-duty;stride=reference['measuredStride']*scale;speed=stride/period
lengths={k:v*scale for k,v in reference['lengths'].items()}
samples=reference['samples'][:-1];N=len(samples)
phases={'BR':0.,'FR':.205,'BL':.5,'FL':.705}
def curve(t):
    f=(t%1)*N;i=int(f);u=f-i
    a,b,c,d=(samples[(i+j)%N] for j in [-1,0,1,2])
    return [.5*(2*b[k]+(-a[k]+c[k])*u+(2*a[k]-5*b[k]+4*c[k]-d[k])*u*u+(-a[k]+3*b[k]-3*c[k]+d[k])*u*u*u) for k in range(len(b))]
def raw(t):
    x,z,q1,q2,q3,q4,q5=curve(t);p=(x,z)
    plus=lambda p,l,q:(p[0]+l*cos(q),p[1]+l*sin(q))
    # The source's angles use their documented anatomical convention.
    scap=plus(p,reference['lengths']['ScapulaLength'],q1-pi)
    e=plus(p,reference['lengths']['UpperArmLength'],q2)
    w=plus(e,reference['lengths']['ForeArmLength'],q3)
    k=plus(w,reference['lengths']['CarpalsLength'],q4)
    toe=plus(k,reference['lengths']['ForeDigitsLength'],q5)
    return [scap,p,e,w,k,toe]
xOrigin=.285-scale*sum(raw(i/N)[0][0] for i in range(N))/N
floorToe=.026
frontX=xOrigin+scale*raw(swing)[-1][0]
rearX=frontX-(1-phases['FR'])*stride-.012
def contact_phase(u,tag):return (u-phases[tag])%1
def toe_curve(p,front=True):
    """Measured low-lifting swing arc and exact in-place ground velocity."""
    start=frontX if front else rearX
    if p<duty:return start-stride*p,floorToe,True
    s=(p-duty)/swing;t=s*swing
    toe=raw(t)[-1];a=raw(0)[-1];b=raw(swing)[-1]
    # Smooth endpoint correction maps the measured swing to the new
    # footfall interval; measured height is relative to its endpoints.
    x=start-stride*duty + (toe[0]-a[0])*scale + s*(stride*duty-(b[0]-a[0])*scale)
    z=floorToe+max(0,scale*(toe[1]-((1-s)*a[1]+s*b[1])))
    return x,z,False
def fore_points(p,side):
    t=(swing+p)%1;r=raw(t);tx,tz,_=toe_curve(p)
    dx=tx-(xOrigin+scale*r[-1][0]);dz=tz-(scale*r[-1][1]+floorToe)
    # The measured motion is sagittal, tiny lateral shift during swing.
    widen=0 if p<duty else .008*sin(pi*(p-duty)/swing)**2
    out=[(xOrigin+scale*x+dx,side*(.102+widen*i/5),scale*z+floorToe+dz) for i,(x,z) in enumerate(r)]
    return out
def toe_angle(p):return curve((swing+p)%1)[6]
def neutral_front(side):return fore_points(duty*.51,side)

def hind_points(p,side,hip=None):
    """Constrained digitigrade hind-leg solve, using measured segment lengths."""
    if hip is None:hip=(-.35,.106*side,.427)
    tx,tz,_=toe_curve(p,False);toe=(tx,side*.106,tz)
    a=toe_angle(p);digits=lengths['HindDigitsLength'];tarsal=lengths['TarsalsLength'];femur=lengths['ThighLength'];tibia=lengths['ShankLength']
    kn=(tx-digits*cos(a),toe[1],tz-digits*sin(a))
    # Hock flexes on swing, extends through weight support. Choose the
    # closest physically reachable ankle angle in its normal bending plane.
    if p<duty:
        s=p/duty;preferred=math.radians(-73+23*(.5-.5*cos(pi*s)))
    else:
        s=(p-duty)/swing;preferred=math.radians(-50-40*sin(pi*s)**2-23*s)
    vx=kn[0]-hip[0];vz=kn[2]-hip[2];d=math.hypot(vx,vz);theta=math.atan2(vz,vx)
    maxReach=femur+tibia-.0015
    bound=(d*d+tarsal*tarsal-maxReach*maxReach)/(2*d*tarsal)
    # Exact constrained reach; if an extreme exceeds anatomical length,
    # report the residual (never silently let a paw teleport).
    lim=math.acos(max(-1,min(1,bound)));diff=math.atan2(sin(preferred-theta),cos(preferred-theta))
    q=theta+max(-lim,min(lim,diff))
    ankle=(kn[0]-tarsal*cos(q),toe[1],kn[2]-tarsal*sin(q))
    x=ankle[0]-hip[0];z=ankle[2]-hip[2];dist=math.hypot(x,z);clamped=min(maxReach,max(abs(femur-tibia)+.001,dist));u=(x/dist,z/dist)
    near=(femur*femur-tibia*tibia+clamped*clamped)/(2*clamped);h=math.sqrt(max(0,femur*femur-near*near))
    # The fore-facing bend of the stifle gives the feline Z-shaped hind leg.
    k=(hip[0]+u[0]*near-u[1]*h, (hip[1]+ankle[1])*.5,hip[2]+u[1]*near+u[0]*h)
    return [hip,k,ankle,kn,toe],abs(clamped-dist)
def neutral_hind(side):return hind_points(duty*.49,side)[0]
