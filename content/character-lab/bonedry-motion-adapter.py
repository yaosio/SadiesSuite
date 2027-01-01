"""Portable exact flat-palette motion ingress for BoneDry 0.2.0.
Use BoneDry's real clip importer/exporter on sampled procedural data.
No retarget, no bone-order guessing, no altered anatomical trajectories.
Requires Python 3 and the official BoneDry CLI only.
"""
import argparse, json, math, struct, subprocess, tempfile, bisect, hashlib, copy
from pathlib import Path

TYPES={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
COMP={5126:('f',4),5123:('H',2),5125:('I',4),5121:('B',1)}
def glb_read(path):
    raw=Path(path).read_bytes()
    magic,version,size=struct.unpack_from('<4sII',raw)
    assert (magic,version,size)==(b'glTF',2,len(raw)), 'not a GLB2 file'
    n,kind=struct.unpack_from('<I4s',raw,12)
    assert kind==b'JSON'
    g=json.loads(raw[20:20+n]);nb,kb=struct.unpack_from('<I4s',raw,20+n)
    assert kb==b'BIN\0' and len(raw)==28+n+nb and len(g['buffers'])==1
    return g,raw[28+n:]
def glb_write(path,g,data):
    assert len(data)%4==0
    g.setdefault('buffers',[{}]);g['buffers'][0]['byteLength']=len(data)
    j=json.dumps(g,separators=(',',':')).encode()
    j+=b' '*(-len(j)%4)
    Path(path).write_bytes(b'glTF'+struct.pack('<II',2,28+len(j)+len(data))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(data),b'BIN\0')+data)
def accessor(g,data,i):
    a=g['accessors'][i]
    assert 'sparse' not in a,'sparse animation accessors unsupported'
    v=g['bufferViews'][a['bufferView']]
    assert v['buffer']==0 and a['componentType'] in COMP
    c,n=COMP[a['componentType']];width=TYPES[a['type']]
    step=v.get('byteStride',width*n);start=v.get('byteOffset',0)+a.get('byteOffset',0)
    return [struct.unpack_from('<'+c*width,data,start+k*step) for k in range(a['count'])]
def clip_tracks(g,data,i):
    a=g['animations'][i];tracks={}
    for c in a['channels']:
        t=c['target'];name=g['nodes'][t['node']]['name'];key=(name,t['path']);s=a['samplers'][c['sampler']]
        assert key not in tracks and s.get('interpolation','LINEAR') in ('LINEAR','STEP'),'only unique LINEAR or constant STEP channels supported'
        tracks[key]=(accessor(g,data,s['input']),accessor(g,data,s['output']),s.get('interpolation','LINEAR'))
    return a.get('name','clip'),tracks

def norm(q):return math.sqrt(sum(x*x for x in q))
def diff3(a,b):return norm(tuple(x-y for x,y in zip(a,b)))
def diffq(a,b):
    # Small-angle numerically stable sign-invariant quaternion distance.
    a=[v/norm(a) for v in a];b=[v/norm(b) for v in b]
    return min(diff3(a,b),diff3(a,[-v for v in b]))
def nodes_for(g):
    assert len(g['skins'])==1, 'exactly one skin required'
    ids=g['skins'][0]['joints'];nodes=[g['nodes'][i] for i in ids]
    assert len({n['name'] for n in nodes})==len(nodes)
    assert not any(n.get('children') for n in nodes), 'source palette must be flat'
    assert all('matrix' not in n for n in nodes)
    return nodes
def p(g,name):
    matches=[n for n in g['nodes'] if n.get('name')==name]
    assert len(matches)==1,('missing/ambiguous node',name)
    return matches[0]
def verify_rest(source,target,tol=2e-5):
    for n in target:
        s=p(source,n['name'])
        assert not s.get('children') and 'matrix' not in s
        assert diff3(s.get('translation',(0,0,0)),n.get('translation',(0,0,0)))<tol,('rest translation mismatch',n['name'])
        assert diffq(s.get('rotation',(0,0,0,1)),n.get('rotation',(0,0,0,1)))<tol,('rest rotation mismatch',n['name'])
        assert diff3(s.get('scale',(1,1,1)),n.get('scale',(1,1,1)))<tol,('rest scale mismatch',n['name'])
def motion_only(source,data,target_nodes,index,dst):
    name,tracks=clip_tracks(source,data,index);g={'asset':{'version':'2.0','generator':'Exact BoneDry palette ingress'},'scene':0,'scenes':[{'nodes':list(range(len(target_nodes)))}],'nodes':[],'accessors':[],'bufferViews':[],'animations':[{'name':name,'samplers':[],'channels':[]}]};bin=bytearray();time_cache={}
    verify_rest(source,target_nodes)
    def add(vals,typ):
        f=len(g['bufferViews']);off=len(bin);width=TYPES[typ]
        for v in vals:
            assert len(v)==width and all(math.isfinite(x) for x in v)
            bin.extend(struct.pack('<'+'f'*width,*v))
        g['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':len(bin)-off})
        a={'bufferView':f,'count':len(vals),'componentType':5126,'type':typ}
        if typ=='SCALAR':a.update(min=[vals[0][0]],max=[vals[-1][0]])
        g['accessors'].append(a);return len(g['accessors'])-1
    expected={}
    canonical=max((t for t,v,i in tracks.values()),key=len)
    for i,t in enumerate(target_nodes):
        n={k:t[k] for k in ['name','rotation','translation','scale'] if k in t};g['nodes'].append(n)
        for path,typ in [('translation','VEC3'),('rotation','VEC4')]:
            k=(n['name'],path);times,vals,interp=tracks[k];assert len(times)>1 and len(times)==len(vals)
            if interp=='STEP' or len(times)!=len(canonical):
                compare=diffq if path=='rotation' else diff3
                assert all(compare(vals[0],v)<2e-5 for v in vals),'nonconstant sparse/STEP tracks unsupported'
                vals=[vals[0]]*len(canonical);times=canonical
            else:assert times==canonical,'nonuniform sample timeline'
            assert all(times[j][0]<times[j+1][0] for j in range(len(times)-1)) and abs(times[0][0])<1e-7
            if path=='rotation':
                assert all(abs(norm(q)-1)<1e-4 for q in vals)
                # q and -q encode the same rotation. Give the importer a
                # continuous hemisphere; verify output sign-independently.
                vals=list(vals)
                for j in range(1,len(vals)):
                    if sum(a*b for a,b in zip(vals[j-1],vals[j]))<0:vals[j]=tuple(-x for x in vals[j])
            time_key=tuple((j/30.,) for j in range(len(times)))
            if time_key not in time_cache:time_cache[time_key]=add(time_key,'SCALAR')
            a=g['animations'][0];a['samplers'].append({'input':time_cache[time_key],'output':add(vals,typ),'interpolation':'LINEAR'});a['channels'].append({'sampler':len(a['samplers'])-1,'target':{'node':i,'path':path}})
            expected[k]=(times,vals)
        scale=tracks.get((n['name'],'scale'))
        if scale:assert all(diff3(v,n.get('scale',(1,1,1)))<2e-5 for v in scale[1]),'nonconstant animation scale not supported by BoneDry'
    # Do not accept a hidden extra animated model node.
    assert all(k[0] in {n['name'] for n in target_nodes} and k[1] in {'translation','rotation','scale'} for k in tracks)
    glb_write(dst,g,bin);return expected,name,canonical

def verify_result(path,expected,target_nodes):
    g,data=glb_read(path);actual=nodes_for(g);assert [n['name'] for n in actual]==[n['name'] for n in target_nodes]
    name,tracks=clip_tracks(g,data,0);assert tracks.keys()==expected.keys()
    pos=rot=time=0.
    for key,(times,vals) in expected.items():
        t,v,_=tracks[key];assert len(t)==len(times)==len(v)==len(vals)
        time=max(time,max(abs(x[0]-j/30.) for j,x in enumerate(t)))
        if key[1]=='translation':pos=max(pos,max(map(lambda ab:diff3(*ab),zip(v,vals))))
        else:rot=max(rot,max(map(lambda ab:diffq(*ab),zip(v,vals))))
    assert pos<2e-5 and rot<2e-5 and time<2e-6,(pos,rot,time)
    assert len(g['meshes'])>=1
    return {'boneCount':len(actual),'channelCount':len(tracks),'clip':name,'maxTranslationErrorM':pos,'maxQuaternionChordError':rot,'maxTimeErrorSeconds':time,'skinnedMeshes':sum('skin' in n for n in g['nodes'])}


def rig_recipe(body,bones):
    def vec(a):
        assert len(a)==3 and all(math.isfinite(x) for x in a)
        return '('+','.join(f'{v:.6f}' for v in a)+')'
    code='body = load('+json.dumps(str(Path(body).resolve()))+')\nrig = skeleton("Sadie")'
    seen=set()
    for name,parts in bones.items():
        parent=parts['parent'];assert parent is None or parent in seen
        seen.add(name)
        parent_arg=', parent='+json.dumps(parent) if parent else ''
        code+='\n | bone('+json.dumps(name)+parent_arg+', head='+vec(parts['head'])+', tail='+vec(parts['tail'])+')'
    return code+'\n | bind_skin(mesh="body", res=64, mode="lbs")\n'
def bonedry_eval(binary,code,directory,output=None):
    cmd=[str(Path(binary).resolve()),'eval','-e',code,'--json']
    if output:cmd+=['--out',str(output)]
    result=subprocess.run(cmd,cwd=directory,check=True,capture_output=True,text=True)
    return json.loads(result.stdout)
def view_range(g,i):
    v=g['bufferViews'][i];return v.get('byteOffset',0),v.get('byteOffset',0)+v['byteLength']
def transplant(source,data,index,bone_tracks,canonical,changed_ranges):
    """Replace only exact motion accessor bytes; retain all art, scales,
    timestamps, original compact constant channels and GLB storage size."""
    a=source['animations'][index];times=[t[0] for t in canonical];flips=0;max_error=0.
    for channel in a['channels']:
        target=channel['target'];path=target['path']
        if path=='scale':continue
        key=(source['nodes'][target['node']]['name'],path);sampler=a['samplers'][channel['sampler']]
        ta,old=accessor(source,data,sampler['input']),accessor(source,data,sampler['output'])
        _,vals,_=bone_tracks[key];assert len(vals)==len(times)
        # Retain original accessor count and STEP compression for
        # truly constant bones: every copied value came from BoneDry.
        picked=[]
        for (t,) in ta:
            j=bisect.bisect_left(times,t);options=[i for i in [j-1,j] if 0<=i<len(times)]
            k=min(options,key=lambda i:abs(times[i]-t));assert abs(times[k]-t)<2e-6
            q=vals[k]
            if path=='rotation' and picked and sum(x*y for x,y in zip(picked[-1],q))<0:
                q=tuple(-v for v in q);flips+=1
            picked.append(q)
        compare=diffq if path=='rotation' else diff3
        error=max(compare(u,v) for u,v in zip(old,picked));max_error=max(error,max_error);assert error<2e-5
        if sampler.get('interpolation','LINEAR')=='STEP':
            assert all(compare(picked[0],v)<2e-5 for v in vals),'nonconstant STEP track would be changed'
        ai=sampler['output'];acc=source['accessors'][ai];vi=acc['bufferView'];v=source['bufferViews'][vi]
        assert acc['componentType']==5126 and acc['type'] in ['VEC3','VEC4'] and len(picked)==acc['count']
        width=TYPES[acc['type']];size=width*4*len(picked);start=v.get('byteOffset',0)+acc.get('byteOffset',0)
        # Ordinary generated GLBs have one dedicated tightly packed view
        # per animation output. Refuse interleaved/shared data rather than
        # silently corrupting a position, image, skin, or another clip.
        assert acc.get('byteOffset',0)==0 and v.get('byteStride',width*4)==width*4 and size==v['byteLength']
        assert sum(x.get('bufferView')==vi for x in source['accessors'])==1
        assert not any(im.get('bufferView')==vi for im in source.get('images',[]))
        assert sum(s.get('output')==ai or s.get('input')==ai for clip in source['animations'] for s in clip['samplers'])==1
        assert all(j==vi or max(start,view_range(source,j)[0])>=min(start+size,view_range(source,j)[1]) for j in range(len(source['bufferViews'])))
        # Ensure no non-animation primitive, skin or morph refers to
        # this accessor even if someone modified the authoring exporter.
        assert all(s.get('inverseBindMatrices')!=ai for s in source.get('skins',[]))
        assert all(pr.get('indices')!=ai and ai not in pr.get('attributes',{}).values() and all(ai not in t.values() for t in pr.get('targets',[])) for mesh in source.get('meshes',[]) for pr in mesh['primitives'])
        for j,val in enumerate(picked):struct.pack_into('<'+'f'*width,data,start+j*width*4,*val)
        changed_ranges.append((start,start+size))
    return {'transplantMaxPoseError':max_error,'quaternionHemisphereCorrections':flips}
def verify_packed(authored,result,ranges):
    src,old=glb_read(authored);dst,new=glb_read(result)
    # Geometry, material, scene, inverse binds, original accessors,
    # interpolation modes, durations and textures remain unchanged.
    assert src==dst and len(old)==len(new)
    at=0
    for a,b in sorted(ranges):assert a>=at and old[at:a]==new[at:a];at=b
    assert old[at:]==new[at:]
    stats=[]
    for i in range(len(src['animations'])):
        n,a=clip_tracks(src,old,i);nn,b=clip_tracks(dst,new,i);assert n==nn and a.keys()==b.keys()
        pos=rot=0.;scale=0.;scale_count=0
        for k,(t,v,interp) in a.items():
            tt,vv,ip=b[k];assert tt==t and ip==interp
            if k[1]=='translation':pos=max(pos,max(diff3(x,y) for x,y in zip(v,vv)))
            elif k[1]=='rotation':
                rot=max(rot,max(diffq(x,y) for x,y in zip(v,vv)))
                assert all(sum(x*y for x,y in zip(vv[j-1],vv[j]))>=-1e-7 for j in range(1,len(vv)))
            else:assert v==vv;scale_count+=1
        assert pos<2e-5 and rot<2e-5
        stats.append({'clip':n,'packedTranslationErrorM':pos,'packedQuaternionChordError':rot,'unchangedScaleChannels':scale_count})
    return stats
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--bonedry',required=True);p.add_argument('--authored',required=True,help='textured GLB with dense sampled flat-palette clips')
    p.add_argument('--body',required=True,help='unbound body GLB used to build the actual BoneDry rig');p.add_argument('--bones',required=True,help='original JSON bone definition')
    p.add_argument('--out',required=True);p.add_argument('--keep-intermediates',help='optional directory to retain BoneDry motion inputs and exported body clips')
    args=p.parse_args();authored=Path(args.authored).resolve();out=Path(args.out).resolve();assert out!=authored,'do not overwrite authored input'
    source,original=glb_read(authored);data=bytearray(original);recipe=rig_recipe(args.body,json.loads(Path(args.bones).read_text()))
    out.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='bonedry-motion-') as td:
        d=Path(td);bound=d/'bound.glb';binding=bonedry_eval(args.bonedry,recipe,d,bound);target=nodes_for(glb_read(bound)[0]);assert [n['name'] for n in target]==list(json.loads(Path(args.bones).read_text()))
        # BoneDry 0.2.0's GLB importer samples at 30Hz. Feed one author
        # sample per 30Hz index and restore ORIGINAL authored timestamp
        # when transplanting exported tracks. No 60→30Hz information loss.
        paths=[];code=recipe
        for i in range(len(source['animations'])):
            motion=d/f'clip-{i}-motion.glb';expected,name,canonical=motion_only(source,original,target,i,motion)
            clip=d/f'clip-{i}-bonedry.glb';paths.append((expected,name,canonical,motion,clip))
            code+=f'\nsrc{i} = load_anim('+json.dumps(str(motion))+f')\nexport("rig", "src{i}", out=['+json.dumps(str(clip))+'])\n'
        evaluation=bonedry_eval(args.bonedry,code,d)
        results=[];ranges=[]
        for i,(expected,name,canonical,motion,clip) in enumerate(paths):
            stats=verify_result(clip,expected,target);_,tracks=clip_tracks(*glb_read(clip),0)
            stats.update(transplant(source,data,i,tracks,canonical,ranges));stats.update({'sampleCount':len(canonical),'authoredDurationSeconds':canonical[-1][0],'boneDryIntermediateDurationSeconds':(len(canonical)-1)/30})
            results.append(stats)
        glb_write(out,source,data);final=verify_packed(authored,out,ranges)
        for r,s in zip(results,final):r.update(s)
        if args.keep_intermediates:
            import shutil
            keep=Path(args.keep_intermediates);keep.mkdir(parents=True,exist_ok=True)
            for f in [bound]+[p for row in paths for p in row[-2:]]:shutil.copyfile(f,keep/f.name)
        report={'boneDryVersion':subprocess.check_output([str(Path(args.bonedry).resolve()),'--version'],text=True).strip(),'boneCount':len(target),'clips':results,'geometrySkinMaterialsAndScalesUnchanged':True,'originalBinaryBytes':len(original),'packedBinaryBytes':len(data),'authoredSHA256':hashlib.sha256(authored.read_bytes()).hexdigest(),'outputSHA256':hashlib.sha256(out.read_bytes()).hexdigest(),'boneDryExports':len(evaluation.get('exported',[])),'bindingLinks':binding.get('links')}
        assert report['boneDryExports']==len(results)
        out.with_suffix('.bonedry.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))
if __name__=='__main__':main()
