"""Turn a portal SVG exported from Affinity at any DPI (flattened, no transforms) back into the
1040 x 1600 layout the website's page.js needs. Usage: python3 -I normalize_portal.py in.svg out.svg
Arch coordinates in the output: 200 wide, x 0-200, bottom edge at y 500. Stops if anything is unexpected."""
import sys, re
import xml.etree.ElementTree as E
NS='http://www.w3.org/2000/svg'; E.register_namespace('',NS)
src,dst=sys.argv[1:]
r=E.parse(src).getroot()
W=float(r.get('viewBox').split()[2]); H=float(r.get('viewBox').split()[3])
# A slice from Kai's "Main page doorways" Affinity file has the doorway inside extra groups that only move it into place
# on the page, next to an invisible "Canvas size" box. Take those off so the doorway's own group is on top again.
ARCH='matrix(4,0,0,4,120,-600)'; kind=lambda e:e.tag.split('}')[-1]
up={c:e for e in r.iter() for c in e}; arch=next((e for e in r.iter() if e.get('transform')==ARCH),None)
if arch is not None and up[arch] is not r:
    # The doorway may have been moved or resized on the page. That's the layout's business (layout.py), so only its own drawing is kept here.
    e=arch
    while up[e] is not r:
        e=up[e]; t=e.get('transform')
        if t:
            m=re.fullmatch(r'matrix\(([-\d.e]+),([-\d.e]+),([-\d.e]+),([-\d.e]+),[-\d.e]+,[-\d.e]+\)',t); assert m,'the whole doorway was turned'
            a,b,c_,d=map(float,m.groups()); assert abs(b)+abs(c_)<1e-3*abs(a) and abs(a/d-1)<.01,'the whole doorway was turned or stretched'
        for c in e: assert c in up and (c is arch or arch in list(c.iter()) or kind(c)=='clipPath' or (c.get('id')or'').startswith('Canvas-size')),'something is drawn outside the doorway\'s own group: '+(c.get('id') or kind(c))
    i=list(r).index(e); r.remove(e); r.insert(i,arch); W,H=1040.,1600.
k=round(W/1040*24)/24                      # 300 DPI on a 96 DPI canvas is 4.1667; the viewBox itself is rounded
assert abs(W-1040*k)<2 and abs(H-1600*k)<2, 'canvas is not 1040 x 1600'
S=4*k; X0=120*k; Y0=-600*k
# Second kind of export: already 1040 x 1600 with the group transforms kept. Only the arch paths are
# rewritten (absolute commands), since page.js edits those two; everything else stays as exported.
native=k==1 and any(e.get('transform')=='matrix(4,0,0,4,120,-600)' for e in r)
if native: S=1; X0=Y0=0
f=lambda v:(re.sub(r'\.?0+$','',f'{v:.3f}') if '.' in f'{v:.3f}' else f'{v:.3f}').replace('-0','0') if abs(v)<.0005 else re.sub(r'\.?0+$','',f'{v:.3f}')
X=lambda v:f((v-X0)/S); Y=lambda v:f((v-Y0)/S); L=lambda v:f(v/S)
def path(d):
    out='';cx=cy=sx=sy=0.
    for c,a in re.findall(r'([a-zA-Z])([^a-zA-Z]*)',d):
        n=[float(v) for v in re.findall(r'-?\d*\.?\d+(?:e-?\d+)?',a)]; u=c.upper(); rel=c!=u
        if u=='Z': out+='Z';cx,cy=sx,sy;continue
        assert u in 'MLC', 'path command '+c
        m={'M':2,'L':2,'C':6}[u]; assert n and len(n)%m==0
        for i in range(0,len(n),m):
            p=[(n[j]+(cx if rel else 0),n[j+1]+(cy if rel else 0)) for j in range(i,i+m,2)]
            cx,cy=p[-1]; o='L' if u=='M' and i else u
            if o=='M': sx,sy=cx,cy
            out+=o+' '.join(f'{X(x)},{Y(y)}' for x,y in p)
    return out
if native:
    world=[e for e in r.iter() if (e.get('id')or'').endswith('World')]
    arch=[p for w in world for c in w.iter('{%s}clipPath'%NS) for p in c]+[e for e in r.iter() if (e.get('id')or'').endswith('Frame')]
    assert len(arch)==2
    for p in arch: p.set('d',path(p.get('d')))
for e in [] if native else r.iter():
    t=e.tag.split('}')[-1]
    assert t in('svg','g','path','circle','ellipse','rect','clipPath','defs','radialGradient','linearGradient','stop'),t
    assert 'transform' not in e.attrib, 'has transforms; not a flattened export'
    for a in list(e.attrib):
        v=e.get(a)
        if t=='svg':continue
        if a=='d': e.set(a,path(v))
        elif a=='gradientTransform':
            m=[float(x) for x in re.findall(r'-?[\d.]+(?:e-?\d+)?',v)]; assert len(m)==6 and v.startswith('matrix')
            e.set(a,'matrix('+','.join([L(x) for x in m[:4]]+[X(m[4]),Y(m[5])])+')')
        elif t in('radialGradient','linearGradient'): assert a!='gradientUnits' or v=='userSpaceOnUse'
        elif a in('cx','x'): e.set(a,X(float(v)))
        elif a in('cy','y'): e.set(a,Y(float(v)))
        elif a in('r','rx','ry','width','height'): e.set(a,L(float(v)))
        elif a=='style': e.set(a,re.sub(r'stroke-width:([\d.]+)px',lambda m:f'stroke-width:{L(float(m[1]))}px',v))
    if t in('radialGradient','linearGradient'): assert e.get('gradientTransform')
for n in('World','Frame','Spill','Floating'): assert any((e.get('id')or'').endswith(n) for e in r.iter()),'missing layer '+n
r.set('width','1040');r.set('height','1600');r.set('viewBox','0 0 1040 1600')
top=[e for e in r if e.tag.endswith('}g')]; assert len(top)==1
if not native: top[0].set('transform','matrix(4,0,0,4,120,-600)')
# Airborne bits: mushroom groups in Mossy-Spill placed above y -90 belong in Mossy-Floating, so they drift.
# Does nothing when Kai has already put them there.
spill=next(e for e in r.iter() if (e.get('id')or'').endswith('Spill')); fl=next(e for e in r.iter() if (e.get('id')or'').endswith('Floating'))
if native and spill.get('id')=='Mossy-Spill' and fl in list(spill):
    air=[e for e in spill if e.get('transform','').startswith('matrix') and float(e.get('transform')[7:-1].split(',')[5])<-90]
    for i,e in enumerate(air): spill.remove(e); fl.insert(i,e)
    print('moved into Floating:',len(air))
E.ElementTree(r).write(dst,encoding='unicode')
