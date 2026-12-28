"""Construye assets/golfer.glb desde la malla base CC0 de MakeHuman (MPFB2):
cuerpo masculino adulto promedio, esqueleto game_engine (53 huesos), pesos de piel y
colores de ropa por vértice (polo, pantalón, zapatos, guante, piel)."""
import gzip, json, struct, sys, math
from collections import defaultdict
D=sys.argv[1]; OUT=sys.argv[2]
KEEP={'body','helper-l-eye','helper-r-eye'}
verts=[]; faces=[]; group=None; groups=defaultdict(set)
for line in open(D+'/3dobjs/base.obj'):
    if line.startswith('v '): verts.append([float(x) for x in line.split()[1:4]])
    elif line.startswith('g '): group=line.split()[1]
    elif line.startswith('f '):
        idx=[int(p.split('/')[0])-1 for p in line.split()[1:]]
        if group in KEEP: faces.append((group,idx))
        groups[group].update(idx)
# objetivos: hombre joven promedio = media de las tres etnias (como MakeHuman por defecto)
def target(name,w):
    for line in gzip.open(D+'/targets/'+name,'rt'):
        p=line.split()
        if len(p)==4 and not line.startswith('#'):
            i=int(p[0]); verts[i][0]+=w*float(p[1]); verts[i][1]+=w*float(p[2]); verts[i][2]+=w*float(p[3])
for e in ('african','asian','caucasian'): target(f'macrodetails/{e}-male-young.target.gz',1/3)
target('macrodetails/universal-male-young-averagemuscle-averageweight.target.gz',1)
# unidades: decímetros → metros; pies en y=0
S=0.1
miny=min(verts[i][1] for g,f in faces for i in f)
V=[[v[0]*S,(v[1]-miny)*S,v[2]*S] for v in verts]
def cube(name):
    ids=groups[name]; n=len(ids)
    return [sum(V[i][k] for i in ids)/n for k in range(3)]
rig=json.load(open(D+'/rigs/standard/rig.game_engine.json'))
W=json.load(open(D+'/rigs/standard/weights.game_engine.json'))['weights']
names=[n for n in rig]  # orden estable
# orden con padres antes que hijos
order=[]; 
def add(n):
    if n in order: return
    p=rig[n].get('parent')
    if p: add(p)
    order.append(n)
for n in names: add(n)
head={n:cube(rig[n]['head']['cube_name']) for n in order}
tail={n:(cube(rig[n]['tail']['cube_name']) if rig[n]['tail'].get('cube_name') else [head[n][0],head[n][1]+.05,head[n][2]]) for n in order}
extra={k:cube(k) for k in ('joint-l-eye','joint-r-eye','joint-head-2') if k in groups}
# vértices usados
used=sorted({i for g,f in faces for i in f}); vgroup={}
for g,f in faces:
    for i in f: vgroup[i]=g; remap={v:i for i,v in enumerate(used)}
bi={n:i for i,n in enumerate(order)}
vw=defaultdict(list)
for b,lst in W.items():
    for vi,w in lst:
        if vi in remap and w>0: vw[remap[vi]].append((w,bi[b]))
J=[];WT=[]
for i in range(len(used)):
    l=[(1.0,bi['head'])] if vgroup[used[i]]!='body' else (sorted(vw[i],reverse=True)[:4] or [(1.0,bi['pelvis'])])
    s=sum(w for w,_ in l); l=[(w/s,b) for w,b in l]+[(0,0)]*(4-len(l))
    J.append([b for _,b in l]); WT.append([w for w,_ in l])

# ---- colores: polo de manga corta, cinturón, pantalón, medias, zapatos, guante, pelo, ojos ----
P=[V[v] for v in used]
C={'polo':(0.94,0.95,0.96),'polo2':(0.83,0.86,0.89),'belt':(0.10,0.10,0.11),'pant':(0.20,0.25,0.33),'sock':(0.96,0.96,0.96),
   'shoe':(0.97,0.97,0.95),'sole':(0.25,0.25,0.26),'skin':(0.78,0.58,0.45),'glove':(0.99,0.99,0.98),'hair':(0.17,0.12,0.09),
   'eyew':(0.93,0.93,0.90),'iris':(0.20,0.14,0.10),'lip':(0.66,0.42,0.37)}
def proj_t(p,a,b):
    d=[b[k]-a[k] for k in range(3)]; L=sum(x*x for x in d)
    return sum((p[k]-a[k])*d[k] for k in range(3))/L
eyeL=cube('joint-l-eye'); eyeR=cube('joint-r-eye')
belt_y=head['pelvis'][1]+0.075
COL=[]
for i,p in enumerate(P):
    g=vgroup[used[i]]; n=order[J[i][0]]; x,y,z=p
    if g=='helper-hair': c='hair'
    elif g in ('helper-l-eye','helper-r-eye'):
        e=eyeL if g=='helper-l-eye' else eyeR
        c='iris' if z-e[2]>0.0085 else 'eyew'
    elif n.startswith(('foot','ball')): c='sole' if y<0.018 else 'shoe'
    elif n=='calf_l' or n=='calf_r':
        c='sock' if y<0.16 else 'pant'
    elif n.startswith('thigh'): c='pant'
    elif n.startswith(('spine','clavicle')) or n=='pelvis':
        c='pant' if y<belt_y-0.03 else 'belt' if y<belt_y+0.008 else 'polo'
    elif n.startswith('upperarm'):
        side=n[-1]; t=proj_t(p,head['upperarm_'+side],head['lowerarm_'+side])
        c='polo' if t<0.55 else 'skin'
    elif n.startswith(('hand','thumb','index','middle','ring','pinky')):
        c='glove' if n.endswith('_l') else 'skin'
    elif n=='neck_01': c='polo2' if y<head['neck_01'][1]+0.012 else 'skin'
    elif n=='head' and (y>eyeL[1]+0.032-max(0,(eyeL[2]-z)-0.06)*0.9 or (y>eyeL[1]-0.045 and z<eyeL[2]-0.085)) and not (abs(x)>0.062 and y<eyeL[1]+0.01 and z>eyeL[2]-0.11): c='hair'
    else: c='skin'
    COL.append(C[c])
tris=[]
for g,f in faces:
    f=[remap[i] for i in f]
    for k in range(1,len(f)-1): tris.append((f[0],f[k],f[k+1]))
N=[[0,0,0] for _ in P]
for a,b,c in tris:
    u=[P[b][k]-P[a][k] for k in range(3)]; v=[P[c][k]-P[a][k] for k in range(3)]
    n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
    for i in (a,b,c):
        for k in range(3): N[i][k]+=n[k]
for n in N:
    l=math.sqrt(sum(x*x for x in n)) or 1
    for k in range(3): n[k]/=l
r=lambda v:[round(x,5) for x in v]
meta={'license':'Malla base, pelo, ojos y esqueleto: MakeHuman/MPFB2 (CC0 1.0). Ajustes y colores: Green79.',
      'bones':[{'name':n,'parent':rig[n].get('parent') or None,'head':r(head[n]),'tail':r(tail[n])} for n in order],
      'eyes':[r(eyeL),r(eyeR)],'nV':len(P),'nT':len(tris)}
bin_=bytearray()
bin_+=b''.join(struct.pack('<3h',*(max(-32767,min(32767,round(x*10000))) for x in p)) for p in P)
bin_+=b''.join(struct.pack('<3b',*(round(x*127) for x in n)) for n in N)
bin_+=b''.join(struct.pack('<3B',*(round(x*255) for x in c)) for c in COL)
bin_+=b''.join(struct.pack('<4B',*j) for j in J)
def w8(ws):
    q=[round(w*255) for w in ws]; q[0]+=255-sum(q); return q
bin_+=b''.join(struct.pack('<4B',*w8(ws)) for ws in WT)
while len(bin_)%2: bin_.append(0)
bin_+=b''.join(struct.pack('<3H',*t) for t in tris)
js=json.dumps(meta,separators=(',',':')).encode()
while (8+len(js))%4: js+=b' '
open(OUT,'wb').write(b'G79H'+struct.pack('<I',len(js))+js+bin_)
print('vértices',len(P),'triángulos',len(tris),'KB',(8+len(js)+len(bin_))//1024,'altura',round(max(p[1] for p in P),3))
print('BODY: pelvis',r(head['pelvis']),'hombro',r(head['upperarm_l']),'codo',r(head['lowerarm_l']),'muñeca',r(head['hand_l']),'cadera',r(head['thigh_l']),'rodilla',r(head['calf_l']),'tobillo',r(head['foot_l']),'cuello',r(head['neck_01']),'cabeza',r(head['head']))
