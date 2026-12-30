# Peças comuns de quem tira o relevo 3D do desenho de um mapa do Tiled: gerar_relevo_pedreira.py e gerar_relevo_pico.py.
# Tudo em casas de 16 px (120 x 120), meio bloco do Tiled.
import base64, json, os
import numpy as np
from PIL import Image
from numpy.lib.stride_tricks import sliding_window_view as jan

N=120; ESC=1.3

def desenho(regiao,so=None): # so: nome da única camada a desenhar
    m=json.load(open(f'static/regions/{regiao}.tmj',encoding='utf8')); W=m['width']; H=m['height']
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
        if l['type']!='tilelayer' or not l.get('visible',True) or so and l['name']!=so: continue
        for k,g in enumerate(l['data']):
            if g:
                q=tile(g)
                if q: im.alpha_composite(q,(k%W*32,k//W*32))
    return im

def box(x,r):
    p=np.pad(x,((r+1,r),(r+1,r)),mode='edge').cumsum(0).cumsum(1); n=2*r+1; return (p[n:,n:]-p[:-n,n:]-p[n:,:-n]+p[:-n,:-n])/n/n
def casas(x,r): return box(x,r)[8::16,8::16]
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
def ret(m,x0,z0,x1,z1,v): m[round(z0*2):round(z1*2),round(x0*2):round(x1*2)]=v
def resolver(H,abertas,fixo,n):
    H=np.where(np.isnan(H),np.nanmean(H),H); w=np.array(viz(abertas.astype(float))); s=w.sum(0)
    for _ in range(n): v=(np.array(viz(H))*w).sum(0)/np.maximum(s,1); H=np.where(abertas&~fixo&(s>0),v,H)
    return H
def janela(a,k,f): return f(jan(np.pad(a,k,constant_values=np.nan),(2*k+1,2*k+1)).reshape(N,N,-1),-1)
def retangulos(alc):
    '''retângulos fechados: tudo que não se alcança andando'''
    resta=~alc; caixas=[]
    for y in range(N):
        for x in range(N):
            if not resta[y,x]: continue
            w=1
            while x+w<N and resta[y,x+w]: w+=1
            h=1
            while y+h<N and resta[y+h,x:x+w].all(): h+=1
            resta[y:y+h,x:x+w]=False; caixas+=[x,y,w,h]
    return caixas
u8=lambda v:np.clip(np.round(v),0,255).astype(np.uint8)
b64=lambda a:base64.b64encode(a.tobytes()).decode()
def milimetros(a): return np.clip(np.round((a*ESC+8)*1000),0,65535).astype('<u2')
