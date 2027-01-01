// Offline generator of static, reusable mesh companions for garden assets.
// All recipes are data; no per-asset code runs in the game. The checked
// catalog defines the independent editable proxy and conservative envelope.
// Quantized index/position/color streams are portable, no vendor dependency.
import {readFile,writeFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url),base=new URL('content/nature-meshes/',root);
const recipes=JSON.parse(await readFile(new URL('recipes.json',base),'utf8'));
const V=(x=0,y=0,z=0)=>[x,y,z],add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(Math.hypot(...a)||1)),lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const up=V(0,1,0),tau=Math.PI*2,clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
const color=h=>h.slice(1).match(/../g).map(x=>{let s=parseInt(x,16)/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4});
const tint=(c,f)=>c.map(x=>clamp(x*f,0,1)),palette=c=>c.map(color);
const rand=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const choose=(a,r)=>a[Math.floor(r()*a.length)];
function frame(d,normal=up){d=unit(d);let side=unit(cross(d,normal));if(Math.hypot(...side)<.1)side=unit(cross(d,V(1,0,0)));return [d,side,unit(cross(side,d))]}
class Mesh{
 constructor(seed,low){this.p=[];this.c=[];this.i=[];this.r=rand(seed);this.low=low}
 vert(p,c){let i=this.p.length/3;this.p.push(...p);this.c.push(...c);return i}
 tri(a,b,c){this.i.push(a,b,c)}
 quad(a,b,c,d){this.tri(a,b,c);this.tri(a,c,d)}
 // Smooth capped curved tube, with tapered radii. Rotating cross-sections
 // around arbitrary path directions allows actual branches and flower stems.
 tube(points,radii,c,sides=this.low?7:10){
  const start=this.p.length/3;let previousSide=null;
  for(let i=0;i<points.length;i++){
   const d=unit(sub(points[Math.min(points.length-1,i+1)],points[Math.max(0,i-1)])),projected=previousSide?sub(previousSide,mul(d,dot(previousSide,d))):null,s=projected&&Math.hypot(...projected)>.001?unit(projected):frame(d)[1],n=unit(cross(s,d));previousSide=s;
   for(let j=0;j<sides;j++){const a=j*tau/sides,p=add(points[i],add(mul(s,Math.cos(a)*radii[i]),mul(n,Math.sin(a)*radii[i])));this.vert(p,tint(c,.90+.19*(.5+.5*Math.cos(a))))}
  }
  for(let i=0;i<points.length-1;i++)for(let j=0;j<sides;j++){const a=start+i*sides+j,b=start+i*sides+(j+1)%sides;this.quad(a,a+sides,b+sides,b)}
  for(const i of [0,points.length-1]){const center=this.vert(points[i],c);for(let j=0;j<sides;j++){const a=start+i*sides+j,b=start+i*sides+(j+1)%sides;this.tri(center,i===0?b:a,i===0?a:b)}}
 }
 // Soft irregular ellipsoid from rings, with smooth shared vertices.
 blob(p,s,c,{segments=this.low?10:18,rings=this.low?6:10,wave=.045,phase=this.r()*tau}={}){
  const start=this.p.length/3;const bottom=this.vert(add(p,V(0,-s[1],0)),tint(c,.83));
  for(let k=1;k<rings;k++){
   const v=k*Math.PI/rings,sy=-Math.cos(v),rr=Math.sin(v);
   for(let j=0;j<segments;j++){
    const a=j*tau/segments,f=1+wave*(Math.sin(3*a+phase)*Math.sin(v*3)+.4*Math.cos(5*a-v*2+phase));
    this.vert(add(p,V(s[0]*rr*Math.cos(a)*f,s[1]*sy,s[2]*rr*Math.sin(a)*f)),tint(c,.88+.2*(sy+1)/2+.045*Math.sin(a*3+v*4+phase)));
   }
  }
  const top=this.vert(add(p,V(0,s[1],0)),tint(c,1.06));
  for(let j=0;j<segments;j++){let a=start+1+j,b=start+1+(j+1)%segments;this.tri(bottom,a,b);for(let k=0;k<rings-2;k++){let i=a+k*segments,l=b+k*segments;this.quad(i,i+segments,l+segments,l)}this.tri(top,b+(rings-2)*segments,a+(rings-2)*segments)}
 }
 // Curved tapered leaf/petal, with a raised midrib and shaped tip. No
 // flat camera-facing billboards: the 3D shape is readable from every side.
 leaf(p,d,normal,length,width,arch,c,{shape='leaf',rows=this.low?4:8}={}){
  const axes=frame(d,normal),[u,s,n]=axes,start=this.p.length/3,tip=shape==='petal'?.23:.03;
  for(let k=0;k<=rows;k++){
   const t=k/rows,w=width*Math.max(shape==='petal'?.09:.018,Math.sin(Math.PI*t)**(shape==='petal'?.42:.84))*(shape==='petal'?(.52+.72*t):1+(k%2?.035:-.015)),b=arch*Math.sin(t*Math.PI/2)+tip*arch*t*t;
   for(const v of [-1,0,1]){
    let q=add(p,add(mul(u,t*length),add(mul(s,w*v),mul(n,b+width*(v===0?.22:0)*Math.sin(Math.PI*t)))));
    this.vert(q,tint(c,(v===0?1.10:.92)+.05*Math.sin(t*5)));
   }
  }
  for(let k=0;k<rows;k++)for(let j=0;j<2;j++){const a=start+k*3+j;this.quad(a,a+1,a+4,a+3)}
 }
 // Tapered petals distributed around a real flower centre in any plane.
 flower(p,normal,r,c,pollen,count=8,{rose=false,micro=false}={}){
  const [n,s,u]=frame(normal,V(0,0,1)),layers=rose?3:1;
  for(let k=0;k<layers;k++)for(let i=0;i<count-(rose?k:0);i++){
   const a=(i/(count-(rose?k:0))+k*.08)*tau,d=add(mul(s,Math.cos(a)),mul(u,Math.sin(a))),scale=1-k*.22;
   this.leaf(add(p,add(mul(n,k*r*.12),mul(d,r*.07))),d,n,r*scale,r*(rose?.40:.24)*scale,r*(rose?.38:.13),tint(c,1-k*.08),{shape:'petal',rows:this.low||micro?3:7});
  }
  this.blob(add(p,mul(n,r*.065*(rose?2:1))),V(r*.19,r*.12,r*.19),pollen,{segments:this.low||micro?6:12,rings:micro?3:5,wave:.025});
  if(!this.low&&!rose&&!micro)for(let j=0;j<7;j++){const a=j*tau/7,q=add(p,add(mul(n,r*.14),mul(add(mul(s,Math.cos(a)),mul(u,Math.sin(a))),r*.13)));this.blob(q,V(r*.028,r*.032,r*.028),tint(pollen,1.23),{segments:5,rings:3,wave:0})}
 }
 // Use a low-poly rounded box (squircle corner grid) for stone and soil.
 box(p,s,c,r=.025){
  const axes=[0,1,2];for(let axis=0;axis<3;axis++)for(let sign of [-1,1]){
   const [a,b]=axes.filter(i=>i!==axis),start=this.p.length/3;
   let rows=this.low?3:5;
   for(let i=0;i<=rows;i++)for(let j=0;j<=rows;j++){
    const t=i/rows*2-1,u=j/rows*2-1,point=[0,0,0];point[axis]=s[axis]*sign;point[a]=s[a]*t;point[b]=s[b]*u;
    const q=point.map((x,k)=>clamp(x,-s[k]+r,s[k]-r)),v=unit(sub(point,q)),q2=add(q,mul(v,r));
    this.vert(add(p,q2),tint(c,(axis===1&&sign===1?1.07:.94)+.055*Math.sin(t*3+u*6)));
   }
   for(let i=0;i<rows;i++)for(let j=0;j<rows;j++){let z=start+i*(rows+1)+j,w=z+rows+1;const vi=[z,z+1,w+1,w];const a0=this.p.slice(vi[0]*3,vi[0]*3+3),a1=this.p.slice(vi[1]*3,vi[1]*3+3),a2=this.p.slice(vi[2]*3,vi[2]*3+3);if(cross(sub(a1,a0),sub(a2,a0))[axis]*sign<0)vi.reverse();this.quad(...vi)}
  }
 }
}
function cluster(m,p,s,colors,count){
 const r=m.r;m.blob(p,s,colors[0],{wave:.095});
 // Leaves attached to the actual envelope. Their bases are inserted
 // slightly into the sculpted volume, as foliage rather than loose beads.
 for(let i=0;i<count;i++){
  const a=i*2.39996+r()*.55,y=-.55+1.55*(i+.5)/count,rr=Math.sqrt(Math.max(0,1-y*y)),n=V(rr*Math.cos(a),y,rr*Math.sin(a)),pos=add(p,n.map((x,j)=>x*s[j]*.94)),d=unit(add(n,V(.7*(r()-.5),.13,.7*(r()-.5)))),l=(.105+.145*r())*Math.min(...s)/.26;
  m.leaf(pos,d,up,l,l*.38,l*.18,choose(colors,r),{rows:m.low?3:6})
 }
}
function orchard(m,q){
 const r=m.r,fol=palette(q.foliage),bark=color(q.bark),fruit=palette(q.fruit);
 m.tube([V(0,0,0),V(-.04,.39,.015),V(.03,.86,-.02),V(.065,1.31,.03)],[.17,.13,.105,.035],bark);
 for(let i=0;i<5;i++){const a=i*tau/5;const end=V(Math.cos(a)*.25,.012,Math.sin(a)*.25);m.tube([V(0,.09,0),mul(end,.55).map((v,k)=>k===1?.035:v),end],[.085,.06,.018],bark,m.low?5:7)}
 const crowns=[[-.52,1.52,.08,.40], [.46,1.58,.17,.43], [.03,1.58,-.49,.41], [.05,1.92,.16,.45],[-.32,1.94,-.25,.34],[.37,1.95,-.29,.32]];
 for(const [x,y,z,s] of crowns){
  const p=V(x,y,z);m.tube([V(.01,.80,0),V(x*.55,y*.78,z*.55),p],[.09,.06,.024],bark);
  cluster(m,p,V(s,s*.79,s*.91),fol,m.low?10:37);
  for(let j=0;j<(m.low?2:3);j++){const a=r()*tau,n=V(Math.cos(a),-.40,Math.sin(a)),top=add(p,n.map((v,k)=>v*s*.88));const end=add(top,V(.005,-.13,0));m.tube([top,end],[.015,.008],bark,5);let rad=.075+.028*r();m.blob(add(end,V(0,-rad*.85,0)),V(rad,rad*.92,rad),choose(fruit,r),{wave:.035,segments:m.low?8:12,rings:6});if(!m.low)m.leaf(top,V(Math.cos(a+.4),.2,Math.sin(a+.4)),up,.15,.045,.025,fol[2])}
 }
}
function cypress(m,q){
 const r=m.r,fol=palette(q.foliage),bark=color(q.bark);
 m.tube([V(0,0,0),V(.02,.45,0),V(0,1.6,0),V(.035,2.65,.02)],[.13,.11,.07,.018],bark);
 for(let k=0;k<9;k++){
  let t=k/9,y=.40+t*2.26,s=(.48*(1-t*.79))*(k===0?.87:1),p=V(.03*Math.sin(k*1.4),y,0);
  cluster(m,p,V(s,.34-t*.11,s*.90),fol,m.low?8:28);
 }
}
function flowers(m,q){
 const r=m.r,leaf=color(q.leaf),pollen=color(q.pollen),cols=palette(q.colors),base=q.border?.125:0;
 if(q.border)m.box(V(0,.055,0),V(1.23,.055,.42),color('#866c4e'),.025);
 for(let i=0;i<q.stems.length;i++){
  const [x,z,h]=q.stems[i],b=V(x,base,z),a=V(x+(r()-.5)*.11,base+h*.5,z+(r()-.5)*.10),top=V(x+(r()-.5)*.21,base+h+.12,z+(r()-.5)*.19);
  m.tube([b,a,top],[.025,.019,.016],leaf);
  for(let j=0;j<4;j++){let t=.12+j*.17,p=lerp(b,a,t*1.55),d=V(Math.cos(i+j*2.4),.28+.36*r(),Math.sin(i+j*2.4));m.leaf(p,d,up,.23+.07*r(),.054,.045,tint(leaf,1+j*.06))}
  const normal=unit(V((r()-.5)*.48,1,(r()-.5)*.48));m.blob(top,V(.07,.041,.07),leaf,{segments:8,rings:5});m.flower(add(top,V(0,.035,0)),normal,q.radius,cols[i%cols.length],pollen,q.petals)
 }
}
function spikes(m,q){
 const r=m.r,leaf=color(q.leaf),cols=palette(q.colors);
 for(let i=0;i<q.stems.length;i++){
  const [x,z,h]=q.stems[i],b=V(x,0,z),a=V(x+.03,h*.42,z-.035),top=V(x+(r()-.5)*.18,h,z+(r()-.5)*.16);
  m.tube([b,a,top],[.022,.016,.011],leaf);
  for(let j=0;j<6;j++)m.leaf(lerp(b,a,.1+j*.14),V(Math.cos(j*2.5+i),.64,Math.sin(j*2.5+i)),up,.35-j*.018,.038,.07,tint(leaf,1.1));
  for(let k=0;k<6;k++){const p=lerp(a,top,.54+k*.092),radius=.081*(1-k*.085);
   for(let j=0;j<(m.low?4:6);j++){const a=j*tau/(m.low?4:6)+k*.6,d=V(Math.cos(a),.35,Math.sin(a)),q=add(p,mul(d,radius*.67));m.blob(q,V(radius*.44,radius*.72,radius*.44),choose(cols,r),{segments:m.low?5:8,rings:4,wave:.02})}
  }m.blob(add(top,V(0,.038,0)),V(.042,.08,.042),cols[2],{segments:7,rings:4});
 }
}
function shrub(m,q){
 const r=m.r,leaf=color(q.leaf),cols=palette(q.colors);
 for(let i=0;i<q.heads.length;i++){
  const [x,z,h]=q.heads[i],center=V(x,h,z),b=V(x*.45,0,z*.45);
  m.tube([b,V(x*.7,h*.42,z*.74),center],[.04,.025,.017],tint(leaf,.82));
  for(let j=0;j<7;j++){const angle=j*2.39996,p=V(x*.75,h*.17+j*.035,z*.75),d=V(Math.cos(angle),.3+r()*.35,Math.sin(angle));m.leaf(p,d,up,.40+.17*r(),.13,.055,tint(leaf,.92+r()*.32))}
  m.blob(center,V(.31,.25,.31),cols[i%cols.length],{wave:.06});
  const count=m.low?15:39;
  for(let j=0;j<count;j++){const u=(j+.5)/count,y=-.20+1.2*u,rr=Math.sqrt(1-y*y),a=j*2.39996,n=V(rr*Math.cos(a),y,rr*Math.sin(a)),p=add(center,n.map((v,k)=>v*(k===1?.255:.317)));m.flower(p,n,m.low?.12:.096,cols[(i+j)%cols.length],color('#f0e3c8'),4,{micro:true})}
 }
}
function hedge(m,q){
 const r=m.r,cols=palette(q.foliage),width=q.width,roses=q.roses?palette(q.roses):null;
 for(let j=0;j<7;j++){
  const x=(j/6-.5)*(width-.35),p=V(x,.39+(j%2)*.03,0);
  cluster(m,p,V(.30,.36,.30),cols,m.low?9:29)
 }
 if(roses)for(let j=0;j<(m.low?8:15);j++){const x=(r()-.5)*(width-.12),a=r()*tau,p=V(x,.43+.28*Math.sin(a),.285*Math.cos(a)),n=unit(V(.04,Math.sin(a),Math.cos(a)));m.flower(p,n,.11+.035*r(),choose(roses,r),color('#e7b781'),m.low?5:7,{rose:true})}
}
function pond(m,q){
 const r=m.r,stone=palette(q.stone),water=palette(q.water),leaf=palette(q.lilies),blooms=palette(q.blossom),w=2.4,d=1.72;
 m.box(V(0,.065,0),V(w/2,.065,d/2),stone[0],.045);
 // Flat triangulated water with soft color variation, no animated shader.
 const nx=18,nz=12,start=m.p.length/3;
 for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){const x=(i/nx-.5)*(w-.31),z=(j/nz-.5)*(d-.31),v=.5+.22*Math.sin(x*5+z*3)+.18*Math.cos(z*7-x*3);m.vert(V(x,.195,z),lerp(water[0],water[2],clamp(v,0,1)))}
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const a=start+i*(nz+1)+j,b=a+nz+1;m.quad(a,a+1,b+1,b)}
 for(let k=0;k<3;k++)for(const side of [-1,1])m.box(V((k-1)*.80,.25,side*.79),V(.395,.145,.11),stone[k%3],.038);
 for(let k=0;k<2;k++)for(const side of [-1,1])m.box(V(side*1.13,.25,(k-.5)*.72),V(.11,.145,.352),stone[(k+1)%3],.036);
 for(const [x,z,s,f] of [[-.64,.24,.22,1],[.22,-.36,.25,1],[.65,.31,.18,0],[-.48,-.42,.14,0],[.41,.08,.12,0]]){
  // A rounded lily-pad outline with a genuine radial notch.
  const c=m.vert(V(x,.204,z),leaf[0]),n=m.low?15:25,start=m.p.length/3,phase=r()*tau;
  for(let j=0;j<=n;j++){const a=phase+.23+j/n*(tau-.46);m.vert(V(x+Math.cos(a)*s,.206+Math.sin(a*3)*.004,z+Math.sin(a)*s),j%5===0?leaf[0]:leaf[1])}
  for(let j=0;j<n;j++)m.tri(c,start+j+1,start+j);
  if(f)m.flower(V(x,.218,z),up,s*.60,blooms[Math.floor(r()*2)],color('#ebbd6a'),9,{rose:true});
 }
}
function wall(m,q){
 const r=m.r,stone=palette(q.stone),mortar=color(q.mortar),leaf=color(q.leaf);
 m.box(V(0,.35,0),V(1.0,.35,.20),mortar,.025);
 const rows=[[.55,.69,.76],[.36,.82,.82],[.67,.60,.73]];
 for(let i=0;i<rows.length;i++){
  let x=-1;
  for(const w of rows[i]){const d=.235+.018*r(),p=V(x+w/2,.116+i*.235,(r()-.5)*.02);m.box(p,V(w/2-.014,.111,d),choose(stone,r),.035+.025*r());x+=w}
 }
 for(let j=0;j<3;j++)m.box(V((j-1)*.69,.78,0),V(.34,.07,.29),stone[2],.04);
 for(let j=0;j<(m.low?5:13);j++){const x=(r()-.5)*1.85,z=j%2===0?.26:-.26,y=.10+r()*.23;const d=V(.4*(r()-.5),.35,z>0?.65:-.65);m.leaf(V(x,y,z),d,up,.10+.10*r(),.041,.025,leaf,{rows:m.low?3:6})}
}
function trellis(m,q){
 const r=m.r,wood=color(q.wood),light=color(q.light),leaf=color(q.leaf),flowers=palette(q.flowers);
 for(const x of [-.83,.83]){
  m.box(V(x,.095,0),V(.14,.095,.17),light,.025);
  m.box(V(x,1.00,0),V(.083,.84,.085),wood,.014);
  m.blob(V(x,1.91,0),V(.105,.105,.105),light,{wave:0});
 }
 // Arched top, open diamond lattice. Meeting bars are authored decorative
 // meshes, not added as overlapping checked Workshop solids.
 const arc=[];for(let j=0;j<=12;j++){const a=j*Math.PI/12;arc.push(V(.83*Math.cos(a),1.68+.42*Math.sin(a),0))}
 m.tube(arc,arc.map(()=>.071),wood,m.low?6:10);
 for(const sign of [-1,1])for(let k=-2;k<=2;k++){
  const offset=k*.48,a=[],b=[];
  for(let y=.25;y<=1.78;y+=.03){const x=offset+sign*(y-1.02)*.95;if(Math.abs(x)<=.75&&y<=1.63+.45*Math.sqrt(1-(x/.84)**2))a.push(V(x,y,.03*sign))}
  if(a.length>1)m.tube([a[0],a.at(-1)],[.027,.027],light,6);
 }
 for(const side of [-1,1]){
  const vine=[];for(let k=0;k<11;k++){const t=k/10;vine.push(V(side*(.82-.19*Math.sin(t*4)),t*1.85,.08+.09*Math.cos(t*12+side)))}
  m.tube(vine,vine.map((_,j)=>.018-j*.0008),leaf,6);
  for(let k=1;k<vine.length;k++){
   const p=vine[k];for(const s of [-1,1])m.leaf(p,V(s*.75,.22,.4),up,.17,.065,.04,tint(leaf,1.13));
   if(k%2===0)m.flower(add(p,V(0,.02,.03)),V(.15,.25,1),.102,choose(flowers,r),color('#e5b976'),5,{rose:true});
  }
 }
}
function birdhouse(m,q){
 const wood=color(q.wood),light=color(q.light),roof=color(q.roof),trim=color(q.trim);
 m.box(V(0,.065,0),V(.25,.065,.25),trim,.035);
 m.tube([V(0,.13,0),V(0,1.60,0)],[.082,.075],wood);
 m.box(V(0,1.665,0),V(.35,.055,.32),wood,.02);
 m.box(V(-.292,1.99,0),V(.035,.285,.29),light,.012);m.box(V(.292,1.99,0),V(.035,.285,.29),light,.012);m.box(V(0,1.99,-.26),V(.258,.285,.028),wood,.012);
 // Circular open entrance cut directly from a ring of front-panel quads.
 const y=2.02,z=.29,rad=.105,n=m.low?16:28,start=m.p.length/3;
 for(let j=0;j<n;j++){
  const a=j*tau/n,u=Math.cos(a),v=Math.sin(a),scale=Math.min(.259/Math.max(.0001,Math.abs(u)),.242/Math.max(.0001,Math.abs(v)));
  m.vert(V(u*rad,y+v*rad,z),wood);m.vert(V(u*scale,y+v*scale,z),light);
  m.vert(V(u*rad,y+v*rad,z-.045),tint(wood,.64));
 }
 for(let j=0;j<n;j++){const a=start+j*3,b=start+(j+1)%n*3;m.quad(a,b,b+1,a+1);m.quad(a,a+2,b+2,b)}
 m.box(V(0,1.99,-.20),V(.13,.13,.012),color('#4d4037'),.008);
 // Genuine gable and overlapping shingle courses.
 for(const sign of [-1,1]){
  const outer=V(sign*.43,2.255,0),ridge=V(0,2.61,0),dx=sub(ridge,outer);
  const rows=m.low?3:5,cols=m.low?4:6;
  for(let k=0;k<rows;k++)for(let j=0;j<cols;j++){
   const a=lerp(outer,ridge,k/rows),b=lerp(outer,ridge,(k+1)/rows),z0=-.41+j*.82/cols,z1=-.41+(j+1)*.82/cols-.006,col=tint(roof,.91+.13*m.r());
   const n=unit(V(sign*.65,.76,0)),offset=mul(n,.019*(k%2)+.014),v=[add(a,add(V(0,0,z0),offset)),add(a,add(V(0,0,z1),offset)),add(b,add(V(0,0,z1),offset)),add(b,add(V(0,0,z0),offset))].map(p=>m.vert(p,col));m.quad(...v)
  }
  for(const z of [-.405,.405])m.tube([V(sign*.44,2.24,z),V(0,2.62,z)],[.025,.025],trim,6);
 }
 for(const z of [-.28,.28]){const a=m.vert(V(-.32,2.26,z),light),b=m.vert(V(.32,2.26,z),light),c=m.vert(V(0,2.56,z),light);m.tri(a,b,c)}
 m.tube([V(0,1.84,.29),V(0,1.84,.45)],[.026,.022],wood,9);
 if(!m.low)for(const x of [-.23,.23])for(const y of [1.78,2.20])m.blob(V(x,y,.294),V(.014,.014,.009),color('#8c795a'),{segments:6,rings:4,wave:0});
}
function fern(m,q){
 const r=m.r,colors=palette(q.foliage);
 for(let j=0;j<q.fronds;j++){
  const a=j*tau/q.fronds+.1*r(),d=V(Math.cos(a),0,Math.sin(a)),side=V(-Math.sin(a),0,Math.cos(a)),length=.45+.25*r(),points=[];
  for(let k=0;k<=10;k++){const t=k/10;points.push(add(mul(d,length*t),V(0,.035+.46*Math.sin(t*Math.PI*.78),0)))}
  m.tube(points,points.map((_,i)=>.015*(1-i*.074)),colors[0],m.low?5:7);
  for(let k=2;k<=9;k++){const p=points[k],t=k/10,l=.20*Math.sin(Math.PI*t)*(.7+.3*r());for(const sign of [-1,1])m.leaf(p,add(mul(d,.54),mul(side,sign)),up,l,.032*(1-t*.46),.02,choose(colors,r),{rows:m.low?3:5})}
 }
}
function groundcover(m,q){
 const r=m.r,leaf=palette(q.foliage),flowers=palette(q.flowers);
 for(let i=0;i<(m.low?9:16);i++){
  const a=i*2.39996,rr=Math.sqrt((i+.5)/(m.low?9:16))*.55,p=V(rr*Math.cos(a),.04,rr*Math.sin(a)),c=choose(leaf,r);
  m.blob(p,V(.17,.06,.14),c,{wave:.04,segments:m.low?6:10,rings:4});
  for(let j=0;j<(m.low?3:6);j++){const phi=j*tau/6+a;m.leaf(p,V(Math.cos(phi),.18,Math.sin(phi)),up,.18,.05,.035,choose(leaf,r),{rows:3})}
  if(i%3===0)m.flower(add(p,V(0,.075,0)),up,.06,choose(flowers,r),color('#e8bb65'),5,{micro:true})
 }
}
function stepping(m,q){
 const r=m.r,stone=palette(q.stone),leaf=color(q.leaf);
 for(let j=0;j<3;j++){
  const z=(j-1)*.42,p=V(Math.sin(j*2.3)*.11,.075,z);m.blob(p,V(.29,.083,.195),stone[j%stone.length],{wave:.105,segments:m.low?10:22,rings:m.low?4:7});
  for(let k=0;k<3;k++){const a=r()*tau;const pos=add(p,V(Math.cos(a)*.23,.048,Math.sin(a)*.15));m.leaf(pos,V(Math.cos(a),.12,Math.sin(a)),up,.09,.027,.017,leaf,{rows:3})}
 }
}
const generators={orchard,cypress,flower:flowers,spikes,'flowering-shrub':shrub,hedge,pond,wall,trellis,birdhouse,fern,groundcover,stepping};
function pack(m,proxy){
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<m.p.length;i++){let k=i%3;min[k]=Math.min(min[k],m.p[i]);max[k]=Math.max(max[k],m.p[i])}
 const size=[...proxy.foot.slice(0,1),proxy.height,proxy.foot[1]].map(v=>v*.995);
 // Preserve the entire sculpt within the same checked envelope, bottom 0.
 const positions=new Uint16Array(m.p.length),colors=new Uint8Array(m.c.length),indices=new Uint16Array(m.i);
 const extent=max.map((v,i)=>v-min[i]);
 if(m.p.length/3>=65536)throw Error('Index limit exceeded');
 for(let i=0;i<m.p.length;i++){positions[i]=Math.round(clamp((m.p[i]-min[i%3])/extent[i%3],0,1)*65535);colors[i]=Math.round(clamp(m.c[i],0,1)*255)}
 const b64=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64');
 return {size:size.map(v=>+v.toFixed(6)),vertices:m.p.length/3,triangles:m.i.length/3,p:b64(positions),c:b64(colors),i:b64(indices)};
}
let total=0,town={};
async function output(file,doc){total+=doc.length;if(process.argv.includes('--check')){if(await readFile(file,'utf8')!==doc)throw Error('Stale botanical mesh: '+file)}else await writeFile(file,doc)}
for(const [id,q] of Object.entries(recipes)){
 const proxy=JSON.parse(await readFile(new URL('content/household/'+id+'.json',root),'utf8')),levels={};
 for(const [name,low] of [['close',false],['town',true]]){
  const m=new Mesh(q.seed,low);generators[q.kind](m,q);levels[name]=pack(m,proxy);
 }
 town[id]=levels.town;const doc=JSON.stringify({format:'sadies-botanical-mesh-v1',id,levels:{close:levels.close}})+'\n';await output(new URL(id+'.json',base),doc);
 console.log(id,levels.close.triangles,levels.town.triangles,doc.length);
}
await output(new URL('town.json',base),JSON.stringify({format:'sadies-botanical-town-v1',assets:town})+'\n');
console.log('Generated bytes:',total);
