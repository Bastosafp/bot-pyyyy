# Lê o desenho da Pedreira (static/regions/pedreira_granito.tmj) e gera static/capital3d/pedreira_dados.js.
# Uso, na raiz do projeto: python tools/gerar_relevo_pedreira.py   (precisa de numpy e Pillow)
# As listas FECHA, ABRE e ANC são ajustes à mão, em blocos do Tiled: paredão forçado, chão forçado e altura de cada patamar.
# Depois de rodar, gere de novo colisoes_pedreira.json (docs/capital-3d.md).
import base64, json, os
import numpy as np
from PIL import Image

m=json.load(open('static/regions/pedreira_granito.tmj',encoding='utf8')); W=m['width']; H=m['height']
ts=[]
for t in m['tilesets']:
    if t['tilewidth']==32: ts.append((t['firstgid'],t['columns'],t['tilecount'],Image.open(os.path.join('static/regions',t['image'])).convert('RGBA')))
im=Image.new('RGBA',(W*32,H*32))
def tile(g):
    f=g>>29; g&=0x1fffffff
    for a,c,n,i in reversed(ts):
        if g>=a and g<a+n:
            k=g-a; q=i.crop((k%c*32,k//c*32,k%c*32+32,k//c*32+32))
            if f&1: q=q.transpose(Image.TRANSPOSE)
            if f&4: q=q.transpose(Image.FLIP_LEFT_RIGHT)
            if f&2: q=q.transpose(Image.FLIP_TOP_BOTTOM)
            return q
for l in m['layers']:
    if l['type']!='tilelayer' or not l.get('visible',True): continue
    for k,g in enumerate(l['data']):
        if g:
            q=tile(g)
            if q: im.alpha_composite(q,(k%W*32,k//W*32))

a=np.asarray(im.convert('RGB')).astype(float)
def box(x,r):
    p=np.pad(x,((r+1,r),(r+1,r)),mode='edge').cumsum(0).cumsum(1); n=2*r+1; return (p[n:,n:]-p[:-n,n:]-p[n:,:-n]+p[:-n,:-n])/n/n
R,G,B=a[...,0],a[...,1],a[...,2]; L=(R+G+B)/3; sat=a.max(2)-a.min(2)
verde=((G>R+6)&(G>B+18)).astype(float); escuro=((L<112)&(verde<1)).astype(float); ocre=((R>150)&(R-B>95)).astype(float); areia=((R-B>32)&(L>120)&(ocre<1)).astype(float); granito=((R-B<=32)&(L>=128)&(verde<1)).astype(float)
def casas(x,r): return box(x,r)[8::16,8::16]
V,E,O,A,Gn=[casas(q,r) for q,r in((verde,10),(escuro,11),(ocre,8),(areia,10),(granito,10))]
N=120
def viz(m,k=1):
    p=np.pad(m,k); return [p[k:-k,2*k:],p[k:-k,:-2*k],p[2*k:,k:-k],p[:-2*k,k:-k]]
def dil(m): return m|np.any(viz(m),0)
def comps(m,diag=False):
    r=np.zeros(m.shape,int); n=0; out=[]
    for y,x in zip(*np.nonzero(m)):
        if r[y,x]: continue
        n+=1; q=[(y,x)]; r[y,x]=n
        for a,b in q:
            for c,d in ((a+1,b),(a-1,b),(a,b+1),(a,b-1)):
                if 0<=c<N and 0<=d<N and m[c,d] and not r[c,d]: r[c,d]=n; q.append((c,d))
        out.append(q)
    return out
rocha=(E>.42)&(V<=.4)
# fecha os veios ocres e as frestas claras que ficam entre duas colunas
for k in (1,2):
    p=np.pad(rocha,((0,0),(k,k))); rocha=rocha|(p[:,2*k:]&p[:,:-2*k]&~(V>.4))
def ret(m,x0,z0,x1,z1,v): m[round(z0*2):round(z1*2),round(x0*2):round(x1*2)]=v
FECHA=[(27.5,45.5,30,49.3),(26.6,0,27.8,5.3),(31.8,0,33,5.3),(12,22,13,25),(10,40,11.5,43),(41.5,26,43,32),(45,31.5,47,35),(33,43.7,37.8,45),(33.5,46.3,38,49.4),(46.8,40,49.5,43.5),(20.3,35,22,38.5),(18.6,27,20.5,31.5),(24,21.6,29.2,23.5),(48,8.4,50,12),(37.5,6.5,39,9.7),(26.5,9.8,29,12.3),(32,11.3,34,12.4)]
ABRE=[(41,37.3,42.7,38.8),(8.7,15,11,20.6),(29.6,21.3,31.9,27.2),(53.1,19,55.1,25.5),(30.9,43.4,32.9,50),(27.9,0,31.7,8)]
for r in FECHA: ret(rocha,*r,True)
for r in ABRE: ret(rocha,*r,False)
# centro das estradas do desenho: sempre livres, com pelo menos dois blocos de largura
ESTRADAS=[[(30,2),(30,19)],[(30,13.6),(27,13.8),(24,15.6),(21,17.6),(18,19.4),(14,20),(5,19.5)],[(30,19.5),(26,20.5),(22,22.5),(19,24.8),(17,27),(12,28),(6,30.5)],[(17.5,27),(17.6,32)],[(30,13.6),(34,13.2),(38,14.3),(41,16.3),(44,18.5),(46.5,20.3)],
[(30,19),(35,19.2),(40,21),(44,23.5),(50,26),(54,27.2),(57,30.5),(53,31.8),(49,31.4)],[(40,34.5),(43,35),(45.5,35.8),(47,37),(51,39),(53,41.5)],[(29,43.6),(26,44.4),(22,43.3),(18,42.2)],[(28,40.5),(22,38.8),(17,37),(10,36)],[(30,42.3),(38,42),(43,41.8),(46.6,42.8),(48,45),(47,49)],[(20,7.4),(26,7.4),(30,8.6),(35.5,7)],[(24,11.7),(18,12.6),(10,13.6)]]
for l in ESTRADAS:
    for (xa,za),(xb,zb) in zip(l,l[1:]):
        for k in range(41): x,z=xa+(xb-xa)*k/40,za+(zb-za)*k/40; ret(rocha,x-1,z-1,x+1,z+1,False)
for a,b,z0,z1 in ((8.2,8.7,15.6,20.3),(11,11.5,15.6,20.3),(29,29.6,21.5,27),(31.9,32.4,21.5,27),(52.6,53.1,20,25),(55.1,55.6,19.7,25),(30.3,30.9,43.7,49.6),(32.9,33.5,43.7,49.6)): ret(rocha,a,z0,b,z1,True)
pedras=[]
for c in comps(rocha):
    if len(c)<16:
        for y,x in c: rocha[y,x]=False
        y,x=np.mean(c,0)
        if len(c)>2: pedras.append((round((x+.5)/2,2),round((y+.5)/2,2),len(c)))
for c in comps(~rocha):
    if len(c)<5:
        for y,x in c: rocha[y,x]=True
ANC=[(30,.5,10),(30,7.5,10),(30,13.6,6.6),(30,18.5,4.8),(20,7,10.3),(9,9,10.2),(36,6.5,10.2),(10,13,8.4),(22,12.3,8.4),(50,14,8.4),(41,11.5,8.4),(53,18.6,8.4),(54,19.2,8.4),(10,15.2,8.4),
(24,15.5,6.5),(14,20.5,6.4),(5,19,6.4),(10,20.6,6.4),(38,14.2,6.6),(46,19.5,6.6),(30.7,21,4.8),(22,22,4.7),(12,27,4.4),(5,31,4.2),(38,20.5,4.7),(54,26,4.4),(58,31,4.2),(17.5,31,3.7),(20,38.5,2.4),(9,35.5,2.8),(15,37,2.7),(30.7,27.5,2.2),(30,34,2.2),(36,39,2.2),(24,33,2.3),(30,42.3,2),(32,43.2,2),(43,42.3,1.8),(50,37.5,3),(53,41,3),(45.2,35.6,2.5),(48,45,.8),(47.5,48.5,.1),(32,50.2,0),(15,48,0),(30,53,0),(44,51,0),(22,44,1.7),(28.5,43,1.9),
(1.5,2,15),(12,1,15),(25,1,14.6),(34.5,1,14.6),(48,1,15),(58,3,15),(54,6.7,13),(1,9,14),(.6,21,11.5),(.5,27,9),(1,37,8),(3.5,43,6),(1,51,4),(58.5,20,12),(58.5,12,14),(57,33,6),(58.5,38,7),(58.7,44,5),(54,47.5,2.5),(10,52.5,.4),(25,54.5,.3),(33,55,.3),(41,54,.6),(47,55,.4),(3,57,-3),(12,58,-3),(20,59.5,-3),(56,58,-3),(42,59.8,-3)]
H=np.full((N,N),np.nan); fixo=np.zeros((N,N),bool)
for x,z,h in ANC:
    j,i=min(119,int(z*2)),min(119,int(x*2)); 
    if rocha[j,i]: print('âncora em rocha',x,z)
    H[j,i]=h; fixo[j,i]=True
livre=~rocha
def resolver(H,abertas,fixo,n):
    H=np.where(np.isnan(H),np.nanmean(H),H); w=np.array(viz(abertas.astype(float))); s=w.sum(0)
    for _ in range(n): v=(np.array(viz(H))*w).sum(0)/np.maximum(s,1); H=np.where(abertas&~fixo&(s>0),v,H)
    return H
comanc=np.zeros((N,N),bool)
for c in comps(livre):
    if any(fixo[y,x] for y,x in c):
        for y,x in c: comanc[y,x]=True
    elif len(c)>12: print('sem altura',len(c),np.mean(c,0)[::-1]/2)
H=resolver(H,comanc,fixo,14000); H1=np.where(comanc,H,np.nan); H=resolver(H1,np.ones((N,N),bool),comanc,6000)
# alcançável a partir da entrada, sem subir na grama das bordas
q=[(6,60)]; alc=np.zeros((N,N),bool); alc[6,60]=True; rim=np.zeros((N,N),bool)
for r in [(0,0,4,16),(0,0,3.2,60),(57.5,33,60,60),(56.5,0,60,24),(0,55.8,60,60),(52,45.5,60,60),(0,49,5.5,60)]: ret(rim,*r,True)
dy=lambda a,b:abs(H[a]-H[b])
for a in q:
    for b in ((a[0]+1,a[1]),(a[0]-1,a[1]),(a[0],a[1]+1),(a[0],a[1]-1)):
        if 0<=b[0]<N and 0<=b[1]<N and livre[b] and not rim[b] and not alc[b] and dy(a,b)<.75: alc[b]=True; q.append(b)
# ---------- exporta ----------
ESC=1.3
from numpy.lib.stride_tricks import sliding_window_view as jan
def janela(a,k,f): return f(jan(np.pad(a,k,constant_values=np.nan),(2*k+1,2*k+1)).reshape(N,N,-1),-1)
import warnings; warnings.filterwarnings('ignore')
hi=janela(H1,4,np.nanmax); lo=janela(H1,4,np.nanmin); s=np.clip((H-lo)/np.maximum(hi-lo,.01),0,1); s=np.clip((s-.03)/.2,0,1); s=.3+.7*s
col=np.where(np.isnan(hi)|(hi-lo<.5),H+.35,lo+(hi-lo)*s); col=np.maximum(col,H+.1)
muro=np.zeros((N,N),bool)
for a,b,z0,z1 in ((8.2,8.7,15.6,20.3),(11,11.5,15.6,20.3),(29,29.6,21.5,27),(31.9,32.4,21.5,27),(52.6,53.1,20,25),(55.1,55.6,19.7,25),(30.3,30.9,43.7,49.6),(32.9,33.5,43.7,49.6)): ret(muro,a,z0,b,z1,True)
col[muro]=H[muro]+.45
H=np.where(rocha&~muro,np.where(np.isnan(lo),H-.4,np.minimum(lo,H))-.1,H) # o chão fica no nível de baixo, escondido pelas colunas
# retângulos fechados: tudo que não se alcança andando
resta=~alc; caixas=[]
for y in range(N):
    for x in range(N):
        if not resta[y,x]: continue
        w=1
        while x+w<N and resta[y,x+w]: w+=1
        h=1
        while y+h<N and resta[y+h,x:x+w].all(): h+=1
        resta[y:y+h,x:x+w]=False; caixas+=[x,y,w,h]
u8=lambda v:np.clip(np.round(v),0,255).astype(np.uint8)
b=lambda a:base64.b64encode(a.tobytes()).decode()
h16=np.clip(np.round((H*ESC+8)*1000),0,65535).astype('<u2'); c16=np.clip(np.round((col*ESC+8)*1000),0,65535).astype('<u2')
marca=rocha*1+alc*2+muro*4; perto=dil(dil(rocha))
fala=np.stack([u8(255*np.clip(Gn*1.25,0,1)),u8(255*np.clip(O*1.6,0,1)),u8(255*np.clip(V*1.7,0,1)),u8(marca)],-1)
open('static/capital3d/pedreira_dados.js','w',encoding='utf8',newline='\n').write('// Relevo e pisos da Pedreira em casas de 16 px (120 x 120), tirados do desenho de static/regions/pedreira_granito.tmj.\n// alto: chão; coluna: topo do basalto (milímetros + 8 m); piso: granito, ocre, mato, marcas (1 rocha, 2 dá para andar, 4 mureta); caixas: x, y, largura e altura fechadas.\nwindow.PEDREIRA = { alto: "%s", coluna: "%s", piso: "%s", caixas: %s, pedras: %s };\n'%(b(h16),b(c16),b(fala),str(caixas).replace(' ',''),str([float(v) for p in pedras for v in p]).replace(' ','')))
print('caixas',len(caixas)//4,'pedras',pedras)
