// Original procedural, non-musical sound effects. No source recordings.
// Pure deterministic Node PCM generator; 24 kHz mono retains compact assets.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const RATE=24000,TAU=2*Math.PI,OUT=resolve(process.argv.find(a=>a.startsWith('--out='))?.slice(6)??'content/sounds'),CHECK=process.argv.includes('--check');
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const arr=s=>new Float64Array(Math.round(s*RATE));
function noise(seed){let x=seed>>>0;return()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/2147483648-1}}
function envelope(t,d,a=.015,r=.08){return Math.sin(Math.PI*.5*clamp(t/a))**2*Math.sin(Math.PI*.5*clamp((d-t)/r))**2}
function add(dst,src,at,gain=1){const start=Math.round(at*RATE);for(let i=0;i<src.length;i++)if(start+i>=0&&start+i<dst.length)dst[start+i]+=src[i]*gain}
function shape(a,peak=.84){let p=0;for(const v of a)p=Math.max(p,Math.abs(v));if(p<1e-9)return a;const g=peak/p;return Float64Array.from(a,v=>v*g)}
function click({f=220,d=.15,decay=22,brightness=.35,seed=1}={}){
 const a=arr(d),rng=noise(seed);let lp=0;
 for(let i=0;i<a.length;i++){const t=i/RATE,e=Math.exp(-t*decay)*envelope(t,d,.002,.045);const n=rng();lp+=.35*(n-lp);a[i]=e*(.76*Math.sin(TAU*f*t)+.23*Math.sin(TAU*f*2.46*t+.4)+.13*Math.sin(TAU*f*3.8*t)+brightness*(n-lp)*Math.exp(-t*42))}
 return shape(a,.68)
}
function plop({f=230,d=.23,change=-.45,seed=2}={}){
 const a=arr(d),rng=noise(seed);let phase=0,l=0;
 for(let i=0;i<a.length;i++){const t=i/RATE,u=t/d,e=envelope(t,d,.006,.1)*Math.exp(-t*6.5),pitch=f*(1+change*u);phase+=TAU*pitch/RATE;const n=rng();l+=.08*(n-l);a[i]=e*(Math.sin(phase)+.27*Math.sin(phase*2+.4)*Math.exp(-t*13)+.13*l)}
 return shape(a,.72)
}
function swish({d=.48,seed=3,up=true,soft=.7}={}){
 const a=arr(d),rng=noise(seed);let lp=0,hp=0;
 for(let i=0;i<a.length;i++){const t=i/RATE,u=t/d,n=rng(),cut=up?lerp(.015,.14,u):lerp(.12,.012,u);lp+=cut*(n-lp);hp+=.006*(lp-hp);const e=envelope(t,d,.09,.13)*Math.sin(Math.PI*u)**.4;a[i]=e*(lp-hp)*soft}
 return shape(a,.56)
}
function grow({d=.52,seed=5}={}){const a=arr(d);add(a,swish({d,seed}),0,.55);add(a,plop({d:.25,f:170,change:.65,seed}),d-.25,.45);return shape(a,.74)}
// Glottal-like harmonic excitation through moving resonant formants. The
// pitch and vowel motion are authored curves, not a recording or speech.
function meow({dur=.62,pitch=245,seed=11,lift=.14,fall=.10,rough=.18}={}){
 const a=arr(dur),rng=noise(seed);let phase=0,jitter=0,shimmer=1,prev=0,air=0,airSlow=0,slow=0;
 const filter=[0,1,2,3].map(()=>({x1:0,x2:0,y1:0,y2:0}));
 const bp=(x,f,bw,k)=>{const v=filter[k],w=TAU*f/RATE,c=Math.sin(w)/(2*Math.max(.25,f/bw)),d=1+c;
  const y=(c*x-c*v.x2+2*Math.cos(w)*v.y1-(1-c)*v.y2)/d;v.x2=v.x1;v.x1=x;v.y2=v.y1;v.y1=y;return y};
 for(let i=0;i<a.length;i++){
  const t=i/RATE,u=t/dur,open=clamp((u-.08)/.20)*clamp((1-u)/.26),end=clamp((u-.68)/.32);
  slow+=.006*(rng()-slow);
  const pitchMod=1+lift*Math.sin(Math.PI*clamp(u/.70))-fall*end+.028*Math.sin(TAU*(5.2+rough*7)*t)+.035*slow+jitter;
  phase+=Math.max(110,pitch*pitchMod)/RATE;if(phase>=1){phase-=1;jitter=rng()*.038;shimmer=.90+.19*(rng()+1)/2}
  const oq=.48+.11*open,pulse=phase<oq?Math.sin(Math.PI*phase/oq)**1.6*shimmer:0;
  const n=rng();air+=.12*(n-air);airSlow+=.012*(air-airSlow);
  const drive=(pulse-prev)*2.5+.095*pulse+(air-airSlow)*.07;prev=pulse;
  // Catlike nasal second harmonic, stronger mid/high resonances when
  // the mouth opens, and an abrupt rounded closing vowel.
  const f1=lerp(410,560,open)+30*Math.sin(t*17),f2=lerp(1190,1740,open),f3=lerp(2450,2550,open),f4=lerp(3500,3710,open);
  const vocal=.83*bp(drive,f1,145,0)+.52*bp(drive,f2,260,1)+.43*bp(drive,f3,330,2)+.34*bp(drive,f4,440,3);
  const breath=(air-airSlow)*(.045+.20*rough)*(1-open*.45);
  const rasp=.15*Math.sin(TAU*phase*2)*pulse*(.6+.4*open);
  const syllable=.85+.15*Math.sin(Math.PI*clamp(u/.96))+.035*Math.sin(TAU*11*t);
  a[i]=envelope(t,dur,.025,.095)*syllable*Math.tanh((vocal+breath+rasp)*2.5)
 }
 return shape(a,.76)
}

function loopNoise({d=2.8,seed=7,kind='water'}={}){
 const a=arr(d),rng=noise(seed);let l=0,w=0,slow=0;
 for(let i=0;i<a.length;i++){const t=i/RATE,n=rng();l+=(kind==='breeze'?.018:.09)*(n-l);w+=.24*(n-w);slow+=.003*(l-slow);let y;
  if(kind==='water')y=(w-l)*.55+(l-slow)*.25;
  else y=(l-slow)*(.72+.20*Math.sin(TAU*t/d));
  a[i]=y
 }
 // Overlap a short crossfade at seam to remove a loop click.
 const n=Math.round(.12*RATE);for(let i=0;i<n;i++){const u=i/(n-1),v=lerp(a[a.length-n+i],a[i],u);a[i]=v}
 return shape(a,.62)
}
function race(){const d=2.4,a=arr(d);for(let i=0;i<a.length;i++){const t=i/RATE,u=t/d;let v=0;for(let k=0;k<4;k++){const f=96+24*k,phase=TAU*f*t+.55*Math.sin(TAU*(2+k)*u+k);v+=Math.sin(phase)*(.22+.12*Math.sin(TAU*u+k*1.4))+.09*Math.sin(phase*2)+.04*Math.sin(phase*3)}a[i]=v}return shape(a,.5)}
function birds(){const d=3.2,a=arr(d);for(const [at,f,dd] of [[.4,2050,.09],[.54,2350,.1],[1.62,1700,.12],[1.82,2150,.10],[2.65,2300,.1]]){const b=arr(dd);let ph=0;for(let i=0;i<b.length;i++){let t=i/RATE,u=t/dd;ph+=TAU*f*(.8+.35*Math.sin(Math.PI*u))/RATE;b[i]=envelope(t,dd,.014,.04)*(Math.sin(ph)+.14*Math.sin(ph*2))}add(a,b,at,.5)}return shape(a,.6)}
function transform(){const a=arr(.8);add(a,swish({d:.78,seed:90,up:true}),0,.6);add(a,plop({f:290,d:.32,change:.35,seed:92}),.46,.38);return shape(a,.72)}
// The owner supplied an original synthesized herd recording (Astra).
// Only this approved file is used; the reference video is never shipped.
const sourceHerd=await readFile(new URL('../content/sounds/actor-herd-source.wav',import.meta.url));
if(sourceHerd.toString('ascii',0,4)!=='RIFF'||sourceHerd.toString('ascii',8,12)!=='WAVE'||sourceHerd.readUInt16LE(20)!==1||sourceHerd.readUInt16LE(22)!==1||sourceHerd.readUInt32LE(24)!==RATE||sourceHerd.readUInt16LE(34)!==16||sourceHerd.toString('ascii',36,40)!=='data')throw Error('Invalid herd source');
const herdSource=Float64Array.from({length:sourceHerd.readUInt32LE(40)/2},(_,i)=>sourceHerd.readInt16LE(44+i*2)/32768);
const suppliedHerd=()=>shape(herdSource,.87);
const effects={
 'ui.select':()=>click({f:350,d:.095,decay:38,brightness:.22,seed:1}),
 'ui.undo':()=>plop({f:310,d:.18,change:-.52,seed:2}),
 'ui.blocked':()=>click({f:145,d:.14,decay:30,brightness:.1,seed:3}),
 'build.house':()=>grow({d:.46,seed:4}),
 'build.grow':()=>grow({d:.37,seed:5}),
 'build.erase':()=>swish({d:.35,seed:6,up:false}),
 'sculpt.move':()=>swish({d:.22,seed:7,up:true}),
 'sculpt.blocked':()=>click({f:112,d:.14,decay:35,brightness:.06,seed:8}),
 'path.grow':()=>grow({d:.58,seed:9}),
 'path.join':()=>plop({f:390,d:.18,change:.18,seed:10}),
 'nature.decorate':()=>plop({f:435,d:.2,change:-.1,seed:11}),
 'world.transform':transform,
 'world.autonomous':()=>grow({d:.94,seed:13}),
 'actor.cat':()=>meow({dur:.72,pitch:258,seed:14,lift:.15,fall:.11,rough:.16}),
 'actor.step':()=>click({f:125,d:.073,decay:55,brightness:.1,seed:15}),
 'actor.herd':suppliedHerd,
 'race.loop':race,
 'nature.water':()=>loopNoise({kind:'water',seed:17}),
 'nature.birds':birds,
 'town.breeze':()=>loopNoise({kind:'breeze',d:3.4,seed:19}),
};
function wav(samples){const b=Buffer.alloc(44+samples.length*2);b.write('RIFF',0);b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(RATE,24);b.writeUInt32LE(RATE*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(samples.length*2,40);for(let i=0;i<samples.length;i++)b.writeInt16LE(Math.round(clamp(samples[i],-1,1)*32767),44+i*2);return b}
const padding=Math.round(.055*RATE),clips={},samples=[];let cursor=padding;
for(const [id,make] of Object.entries(effects)){
 const clip=make();clips[id]={start:cursor,frames:clip.length};samples.push({clip,start:cursor});cursor+=clip.length+padding;
}
const bank=new Float64Array(cursor);for(const {clip,start} of samples)bank.set(clip,start);
const pcm=wav(bank),hash=b=>createHash('sha256').update(b).digest('hex');
const manifestPath=resolve(OUT,'town-sfx.json'),wavPath=resolve(OUT,'town-sfx.wav'),oggPath=resolve(OUT,'town-sfx.ogg');
if(!CHECK){
 await mkdir(OUT,{recursive:true});await writeFile(wavPath,pcm);
 const f=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',wavPath,'-c:a','libopus','-b:a','28k','-vbr','on','-application','audio',oggPath],{stdio:'inherit'});
 if(f.status!==0)throw Error('FFmpeg Opus encode failed');
}
const ogg=await readFile(oggPath),manifest={format:'sadies-original-sfx-atlas-v1',sampleRate:RATE,frames:bank.length,clips,pcmSha256:hash(pcm),oggSha256:hash(ogg),herdSourceSha256:hash(sourceHerd)};
const json=JSON.stringify(manifest,null,2)+'\n';
if(CHECK){if(!(await readFile(wavPath)).equals(pcm)||await readFile(manifestPath,'utf8')!==json)throw Error('Stale SFX bank');}
else await writeFile(manifestPath,json);
console.log(JSON.stringify({clips:Object.keys(clips).length,duration:bank.length/RATE,pcmBytes:pcm.length,compressedBytes:ogg.length,decodedMB:bank.length*4/1e6}));
